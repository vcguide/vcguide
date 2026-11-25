import { desc, eq, or, sql } from "drizzle-orm";
import type {
  CreateUserRepoInput,
  IpHistoryEntry,
  IUserRepository,
  UserPersonalDataExport,
  UserRecord,
} from "../domain/interfaces/index.js";
import type { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import {
  pinSubmissions,
  roleHistory,
  userChecklists,
  userRoles,
  users,
  usersPreferences,
  usersSessions,
} from "../infrastructure/database/schema.js";

export class UserRepository implements IUserRepository {
  private readonly database: PostgresDatabase;

  constructor(database: PostgresDatabase) {
    this.database = database;
  }

  public async findById(id: number): Promise<UserRecord | null> {
    const rows = await this.database
      .getDb()
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  public async findByUsernameLower(username: string): Promise<UserRecord | null> {
    const clean = username.trim().replace(/^@+/, "").toLowerCase();
    const rows = await this.database
      .getDb()
      .select()
      .from(users)
      .where(sql`LOWER(${users.username}) = ${clean}`)
      .limit(1);
    return rows[0] ?? null;
  }

  public async findByEmailLower(email: string): Promise<UserRecord | null> {
    const clean = email.trim().toLowerCase();
    const rows = await this.database
      .getDb()
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = ${clean}`)
      .limit(1);
    return rows[0] ?? null;
  }

  public async findByUsernameOrEmail(identifier: string): Promise<UserRecord | null> {
    const clean = identifier.trim().replace(/^@+/, "").toLowerCase();
    const rows = await this.database
      .getDb()
      .select()
      .from(users)
      .where(
        or(
          sql`LOWER(${users.username}) = ${clean}`,
          sql`LOWER(${users.email}) = ${clean}`
        )
      )
      .limit(1);
    return rows[0] ?? null;
  }

  public async createWithDefaults(input: CreateUserRepoInput): Promise<UserRecord> {
    const now = Date.now();
    const initialHistory: IpHistoryEntry[] = [{ ip: input.ip, lastSeenAt: now }];

    return this.database.withTransaction(async (tx) => {
      const inserted = await tx
        .insert(users)
        .values({
          username: input.username,
          displayName: input.displayName ?? input.username,
          email: input.email.toLowerCase(),
          passwordHash: input.passwordHash,
          roleId: input.roleId,
          plan: input.plan,
          status: input.status,
          firstLogin: null,
          lastLogin: null,
          firstIp: input.ip,
          lastIp: input.ip,
          registeredIp: input.ip,
          ipHistory: initialHistory,
          firstProxy: input.proxy,
          lastProxy: input.proxy,
          firstVersion: input.version,
          lastVersion: input.version,
          firstPlatform: input.platform,
          lastPlatform: input.platform,
          lastSessionId: null,
          preferredLanguage: input.preferredLanguage,
          avatarUrl: null,
          registeredAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      const createdUser = inserted[0];
      if (!createdUser) {
        throw new Error("Failed to insert user record.");
      }

      await tx.insert(usersPreferences).values({
        userId: createdUser.id,
        fastLogin: input.fastLogin,
        hideFoundPins: false,
        defaultMapLayer: "satellite",
        updatedAt: now,
      });

      await tx.insert(userRoles).values({
        userId: createdUser.id,
        roleId: input.roleId,
        status: "active",
        grantedByUserId: null,
        expiresAt: null,
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(roleHistory).values({
        userId: createdUser.id,
        roleId: input.roleId,
        action: "granted",
        actorUserId: null,
        reason: "Cadastro inicial de conta",
        createdAt: now,
      });

      return createdUser;
    });
  }

  public async recordLoginActivity(input: {
    userId: number;
    sessionId: number;
    ip: string;
    proxy: string | null;
    version: string;
    platform: string;
    ipHistory: IpHistoryEntry[];
    loginAt: number;
    fastLogin?: boolean;
  }): Promise<UserRecord> {
    return this.database.withTransaction(async (tx) => {
      const updated = await tx
        .update(users)
        .set({
          firstLogin: sql`COALESCE(${users.firstLogin}, ${input.loginAt})`,
          lastLogin: input.loginAt,
          lastIp: input.ip,
          ipHistory: input.ipHistory,
          firstProxy: sql`COALESCE(${users.firstProxy}, ${input.proxy})`,
          lastProxy: input.proxy,
          lastVersion: input.version,
          lastPlatform: input.platform,
          lastSessionId: input.sessionId,
          updatedAt: input.loginAt,
        })
        .where(eq(users.id, input.userId))
        .returning();

      const row = updated[0];
      if (!row) {
        throw new Error(`User ${input.userId} not found during login update.`);
      }

      if (input.fastLogin !== undefined) {
        await tx
          .update(usersPreferences)
          .set({
            fastLogin: input.fastLogin,
            updatedAt: input.loginAt,
          })
          .where(eq(usersPreferences.userId, input.userId));
      }

      return row;
    });
  }

  public async getFastLoginPreference(userId: number): Promise<boolean> {
    const rows = await this.database
      .getDb()
      .select({ fastLogin: usersPreferences.fastLogin })
      .from(usersPreferences)
      .where(eq(usersPreferences.userId, userId))
      .limit(1);
    return rows[0]?.fastLogin ?? true;
  }

  public async updatePreferences(input: {
    userId: number;
    preferredLanguage?: string;
    hideFoundPins?: boolean;
    updatedAt: number;
  }): Promise<UserRecord> {
    return this.database.withTransaction(async (tx) => {
      if (input.hideFoundPins !== undefined) {
        await tx
          .update(usersPreferences)
          .set({
            hideFoundPins: input.hideFoundPins,
            updatedAt: input.updatedAt,
          })
          .where(eq(usersPreferences.userId, input.userId));
      }

      const updateFields: Partial<typeof users.$inferInsert> = {
        updatedAt: input.updatedAt,
      };
      if (input.preferredLanguage !== undefined) {
        updateFields.preferredLanguage = input.preferredLanguage;
      }

      const updated = await tx
        .update(users)
        .set(updateFields)
        .where(eq(users.id, input.userId))
        .returning();

      const row = updated[0];
      if (!row) {
        throw new Error(`User ${input.userId} not found during preferences update.`);
      }
      return row;
    });
  }

  public async updateProfile(input: {
    userId: number;
    displayName: string;
    updatedAt: number;
  }): Promise<UserRecord> {
    const updated = await this.database
      .getDb()
      .update(users)
      .set({
        displayName: input.displayName,
        updatedAt: input.updatedAt,
      })
      .where(eq(users.id, input.userId))
      .returning();

    const row = updated[0];
    if (!row) {
      throw new Error(`User ${input.userId} not found during profile update.`);
    }
    return row;
  }

  public async updatePasswordHash(input: {
    userId: number;
    passwordHash: string;
    updatedAt: number;
  }): Promise<void> {
    await this.database
      .getDb()
      .update(users)
      .set({
        passwordHash: input.passwordHash,
        updatedAt: input.updatedAt,
      })
      .where(eq(users.id, input.userId));
  }

  public async exportUserData(
    userId: number
  ): Promise<UserPersonalDataExport | null> {
    const db = this.database.getDb();
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const user = userRows[0];
    if (!user) return null;

    const { passwordHash: _omitted, ...safeUser } = user;
    void _omitted;

    const [prefRows, sessionRows, checklistRows, submissionCountRows] =
      await Promise.all([
        db
          .select({
            fastLogin: usersPreferences.fastLogin,
            hideFoundPins: usersPreferences.hideFoundPins,
            defaultMapLayer: usersPreferences.defaultMapLayer,
            updatedAt: usersPreferences.updatedAt,
          })
          .from(usersPreferences)
          .where(eq(usersPreferences.userId, userId))
          .limit(1),
        db
          .select({
            id: usersSessions.id,
            status: usersSessions.status,
            ip: usersSessions.ip,
            platform: usersSessions.platform,
            version: usersSessions.version,
            loginTime: usersSessions.loginTime,
            logoutTime: usersSessions.logoutTime,
            expiresAt: usersSessions.expiresAt,
          })
          .from(usersSessions)
          .where(eq(usersSessions.userId, userId))
          .orderBy(desc(usersSessions.loginTime))
          .limit(100),
        db
          .select({ pinId: userChecklists.pinId })
          .from(userChecklists)
          .where(eq(userChecklists.userId, userId)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(pinSubmissions)
          .where(eq(pinSubmissions.submittedByUserId, userId)),
      ]);

    return {
      exportedAt: Date.now(),
      user: safeUser,
      preferences: prefRows[0] ?? null,
      sessions: sessionRows,
      checklistPinIds: checklistRows.map((row) => row.pinId),
      submissionsCount: submissionCountRows[0]?.count ?? 0,
    };
  }

  public async deleteUserById(userId: number): Promise<boolean> {
    return this.database.getDb().transaction(async (tx) => {
      await tx
        .update(users)
        .set({ lastSessionId: null, updatedAt: Date.now() })
        .where(eq(users.id, userId));

      const deleted = await tx
        .delete(users)
        .where(eq(users.id, userId))
        .returning({ id: users.id });

      return deleted.length > 0;
    });
  }
}
