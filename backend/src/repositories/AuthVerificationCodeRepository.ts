import { and, desc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import type {
  AuthVerificationCodeRecord,
  AuthVerificationPurpose,
  IAppDatabase,
  IAuthVerificationCodeRepository,
} from "../domain/interfaces/index.js";
import { authVerificationCodes } from "../infrastructure/database/schema.js";

function mapRow(
  row: typeof authVerificationCodes.$inferSelect
): AuthVerificationCodeRecord {
  return {
    id: row.id,
    userId: row.userId,
    purpose: row.purpose as AuthVerificationPurpose,
    codeHash: row.codeHash,
    attempts: row.attempts,
    maxAttempts: row.maxAttempts,
    expiresAt: row.expiresAt,
    consumedAt: row.consumedAt,
    createdIp: row.createdIp,
    createdAt: row.createdAt,
  };
}

export class AuthVerificationCodeRepository
  implements IAuthVerificationCodeRepository
{
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async createAndInvalidatePrevious(input: {
    userId: number;
    purpose: AuthVerificationPurpose;
    codeHash: string;
    maxAttempts: number;
    expiresAt: number;
    createdIp: string | null;
    now: number;
  }): Promise<AuthVerificationCodeRecord> {
    return this.database.withTransaction(async (tx) => {
      await tx
        .update(authVerificationCodes)
        .set({ consumedAt: input.now })
        .where(
          and(
            eq(authVerificationCodes.userId, input.userId),
            eq(authVerificationCodes.purpose, input.purpose),
            isNull(authVerificationCodes.consumedAt)
          )
        );

      const inserted = await tx
        .insert(authVerificationCodes)
        .values({
          userId: input.userId,
          purpose: input.purpose,
          codeHash: input.codeHash,
          attempts: 0,
          maxAttempts: input.maxAttempts,
          expiresAt: input.expiresAt,
          consumedAt: null,
          createdIp: input.createdIp,
          createdAt: input.now,
        })
        .returning();

      const row = inserted[0];
      if (!row) {
        throw new Error("Failed to insert auth verification code.");
      }
      return mapRow(row);
    });
  }

  public async findLatestActive(
    userId: number,
    purpose: AuthVerificationPurpose,
    now: number
  ): Promise<AuthVerificationCodeRecord | null> {
    const rows = await this.database
      .getDb()
      .select()
      .from(authVerificationCodes)
      .where(
        and(
          eq(authVerificationCodes.userId, userId),
          eq(authVerificationCodes.purpose, purpose),
          isNull(authVerificationCodes.consumedAt),
          gt(authVerificationCodes.expiresAt, now)
        )
      )
      .orderBy(desc(authVerificationCodes.createdAt), desc(authVerificationCodes.id))
      .limit(1);

    return rows[0] ? mapRow(rows[0]) : null;
  }

  public async findLatestByUserAndPurpose(
    userId: number,
    purpose: AuthVerificationPurpose
  ): Promise<AuthVerificationCodeRecord | null> {
    const rows = await this.database
      .getDb()
      .select()
      .from(authVerificationCodes)
      .where(
        and(
          eq(authVerificationCodes.userId, userId),
          eq(authVerificationCodes.purpose, purpose)
        )
      )
      .orderBy(desc(authVerificationCodes.createdAt), desc(authVerificationCodes.id))
      .limit(1);

    return rows[0] ? mapRow(rows[0]) : null;
  }

  public async incrementAttempts(id: number): Promise<number> {
    const updated = await this.database
      .getDb()
      .update(authVerificationCodes)
      .set({ attempts: sql`${authVerificationCodes.attempts} + 1` })
      .where(eq(authVerificationCodes.id, id))
      .returning({ attempts: authVerificationCodes.attempts });

    return updated[0]?.attempts ?? 0;
  }

  public async markConsumed(id: number, consumedAt: number): Promise<boolean> {
    const updated = await this.database
      .getDb()
      .update(authVerificationCodes)
      .set({ consumedAt })
      .where(
        and(
          eq(authVerificationCodes.id, id),
          isNull(authVerificationCodes.consumedAt)
        )
      )
      .returning({ id: authVerificationCodes.id });

    return updated.length > 0;
  }

  public async invalidateAllForUser(
    userId: number,
    purpose: AuthVerificationPurpose,
    consumedAt: number
  ): Promise<number> {
    const updated = await this.database
      .getDb()
      .update(authVerificationCodes)
      .set({ consumedAt })
      .where(
        and(
          eq(authVerificationCodes.userId, userId),
          eq(authVerificationCodes.purpose, purpose),
          isNull(authVerificationCodes.consumedAt)
        )
      )
      .returning({ id: authVerificationCodes.id });

    return updated.length;
  }

  public async deleteExpired(olderThanEpochMs: number): Promise<number> {
    const deleted = await this.database
      .getDb()
      .delete(authVerificationCodes)
      .where(lt(authVerificationCodes.expiresAt, olderThanEpochMs))
      .returning({ id: authVerificationCodes.id });

    return deleted.length;
  }
}
