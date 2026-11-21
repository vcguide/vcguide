import { and, asc, eq, notInArray } from "drizzle-orm";
import type { IChecklistRepository } from "../domain/interfaces/index.js";
import type { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import { userChecklists } from "../infrastructure/database/schema.js";

/**
 * Drizzle/PostgreSQL implementation of `IChecklistRepository` with
 * transactional multi-pin merge/replace operations (`user_checklists`).
 */
export class ChecklistRepository implements IChecklistRepository {
  private readonly database: PostgresDatabase;

  constructor(database: PostgresDatabase) {
    this.database = database;
  }

  public async getFoundPinIds(userId: number): Promise<number[]> {
    const rows = await this.database
      .getDb()
      .select({ pinId: userChecklists.pinId })
      .from(userChecklists)
      .where(eq(userChecklists.userId, userId))
      .orderBy(asc(userChecklists.pinId));

    return rows.map((r) => r.pinId);
  }

  public async addFoundPin(
    userId: number,
    pinId: number,
    foundAt: number
  ): Promise<void> {
    await this.database
      .getDb()
      .insert(userChecklists)
      .values({ userId, pinId, foundAt })
      .onConflictDoNothing({
        target: [userChecklists.userId, userChecklists.pinId],
      });
  }

  public async removeFoundPin(userId: number, pinId: number): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(userChecklists)
      .where(
        and(
          eq(userChecklists.userId, userId),
          eq(userChecklists.pinId, pinId)
        )
      )
      .returning({ id: userChecklists.id });

    return deleted.length > 0;
  }

  public async mergeFoundPins(
    userId: number,
    pinIds: number[],
    foundAt: number
  ): Promise<number[]> {
    return this.database.withTransaction(async (tx) => {
      if (pinIds.length > 0) {
        await tx
          .insert(userChecklists)
          .values(pinIds.map((pinId) => ({ userId, pinId, foundAt })))
          .onConflictDoNothing({
            target: [userChecklists.userId, userChecklists.pinId],
          });
      }

      const rows = await tx
        .select({ pinId: userChecklists.pinId })
        .from(userChecklists)
        .where(eq(userChecklists.userId, userId))
        .orderBy(asc(userChecklists.pinId));

      return rows.map((r) => r.pinId);
    });
  }

  public async replaceFoundPins(
    userId: number,
    pinIds: number[],
    foundAt: number
  ): Promise<number[]> {
    return this.database.withTransaction(async (tx) => {
      if (pinIds.length === 0) {
        await tx
          .delete(userChecklists)
          .where(eq(userChecklists.userId, userId));
        return [];
      }

      await tx
        .delete(userChecklists)
        .where(
          and(
            eq(userChecklists.userId, userId),
            notInArray(userChecklists.pinId, pinIds)
          )
        );

      await tx
        .insert(userChecklists)
        .values(pinIds.map((pinId) => ({ userId, pinId, foundAt })))
        .onConflictDoNothing({
          target: [userChecklists.userId, userChecklists.pinId],
        });

      const rows = await tx
        .select({ pinId: userChecklists.pinId })
        .from(userChecklists)
        .where(eq(userChecklists.userId, userId))
        .orderBy(asc(userChecklists.pinId));

      return rows.map((r) => r.pinId);
    });
  }
}
