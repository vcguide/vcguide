import { randomUUID } from "node:crypto";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import type {
  ISessionRepository,
  SessionRecord,
} from "../domain/interfaces/index.js";
import type { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import { usersSessions } from "../infrastructure/database/schema.js";

export class SessionRepository implements ISessionRepository {
  private readonly database: PostgresDatabase;

  constructor(database: PostgresDatabase) {
    this.database = database;
  }

  public async create(input: {
    userId: number;
    proxyId: string | null;
    ip: string;
    version: string;
    platform: string;
    userAgent: string | null;
    expiresAt: number;
    loginTime: number;
  }): Promise<SessionRecord> {
    const sessionUuid = randomUUID();
    const inserted = await this.database
      .getDb()
      .insert(usersSessions)
      .values({
        sessionUuid,
        userId: input.userId,
        proxyId: input.proxyId,
        loginTime: input.loginTime,
        logoutTime: null,
        duration: null,
        status: "active",
        ip: input.ip,
        version: input.version,
        platform: input.platform,
        userAgent: input.userAgent,
        expiresAt: input.expiresAt,
        createdAt: input.loginTime,
        updatedAt: input.loginTime,
      })
      .returning();

    const row = inserted[0];
    if (!row) {
      throw new Error("Failed to create user session.");
    }
    return row;
  }

  public async findByUuid(sessionUuid: string): Promise<SessionRecord | null> {
    const rows = await this.database
      .getDb()
      .select()
      .from(usersSessions)
      .where(eq(usersSessions.sessionUuid, sessionUuid))
      .limit(1);
    return rows[0] ?? null;
  }

  public async listByUserId(userId: number, limit = 25): Promise<SessionRecord[]> {
    return this.database
      .getDb()
      .select()
      .from(usersSessions)
      .where(eq(usersSessions.userId, userId))
      .orderBy(desc(usersSessions.loginTime))
      .limit(limit);
  }

  public async revokeByUuid(sessionUuid: string, logoutTime: number): Promise<boolean> {
    const updated = await this.database
      .getDb()
      .update(usersSessions)
      .set({
        logoutTime,
        duration: sql`${logoutTime} - ${usersSessions.loginTime}`,
        status: "revoked",
        updatedAt: logoutTime,
      })
      .where(
        and(
          eq(usersSessions.sessionUuid, sessionUuid),
          eq(usersSessions.status, "active")
        )
      )
      .returning({ id: usersSessions.id });

    return updated.length > 0;
  }

  public async revokeByIdForUser(
    sessionId: number,
    userId: number,
    logoutTime: number
  ): Promise<string | null> {
    const updated = await this.database
      .getDb()
      .update(usersSessions)
      .set({
        logoutTime,
        duration: sql`${logoutTime} - ${usersSessions.loginTime}`,
        status: "revoked",
        updatedAt: logoutTime,
      })
      .where(
        and(
          eq(usersSessions.id, sessionId),
          eq(usersSessions.userId, userId),
          eq(usersSessions.status, "active")
        )
      )
      .returning({ sessionUuid: usersSessions.sessionUuid });

    return updated[0]?.sessionUuid ?? null;
  }

  public async listActiveUuidsByUserId(userId: number): Promise<string[]> {
    const rows = await this.database
      .getDb()
      .select({ sessionUuid: usersSessions.sessionUuid })
      .from(usersSessions)
      .where(
        and(
          eq(usersSessions.userId, userId),
          eq(usersSessions.status, "active")
        )
      );
    return rows.map((r) => r.sessionUuid);
  }

  public async revokeAllForUser(
    userId: number,
    logoutTime: number,
    excludeSessionUuid?: string
  ): Promise<string[]> {
    const conditions = [
      eq(usersSessions.userId, userId),
      eq(usersSessions.status, "active"),
    ];
    if (excludeSessionUuid) {
      conditions.push(ne(usersSessions.sessionUuid, excludeSessionUuid));
    }
    const updated = await this.database
      .getDb()
      .update(usersSessions)
      .set({
        logoutTime,
        duration: sql`${logoutTime} - ${usersSessions.loginTime}`,
        status: "revoked",
        updatedAt: logoutTime,
      })
      .where(and(...conditions))
      .returning({ sessionUuid: usersSessions.sessionUuid });

    return updated.map((r) => r.sessionUuid);
  }

  public async extendExpiration(
    sessionUuid: string,
    newExpiresAt: number,
    now: number
  ): Promise<boolean> {
    const updated = await this.database
      .getDb()
      .update(usersSessions)
      .set({
        expiresAt: newExpiresAt,
        updatedAt: now,
      })
      .where(
        and(
          eq(usersSessions.sessionUuid, sessionUuid),
          eq(usersSessions.status, "active")
        )
      )
      .returning({ id: usersSessions.id });

    return updated.length > 0;
  }
}
