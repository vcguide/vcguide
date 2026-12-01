import { and, desc, eq } from "drizzle-orm";
import type {
  IAppDatabase,
  IPersonalNoteRepository,
  PersonalNoteRecord,
  PersonalNoteTargetType,
} from "../domain/interfaces/index.js";
import { userPersonalNotes } from "../infrastructure/database/schema.js";

/**
 * Drizzle/PostgreSQL repository for strict user-scoped private personal notes.
 */
export class PersonalNoteRepository implements IPersonalNoteRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async listByUserId(
    userId: number,
    targetType?: PersonalNoteTargetType
  ): Promise<PersonalNoteRecord[]> {
    const whereClause = targetType
      ? and(
          eq(userPersonalNotes.userId, userId),
          eq(userPersonalNotes.targetType, targetType)
        )
      : eq(userPersonalNotes.userId, userId);

    const rows = await this.database
      .getDb()
      .select()
      .from(userPersonalNotes)
      .where(whereClause)
      .orderBy(desc(userPersonalNotes.updatedAt), desc(userPersonalNotes.id))
      .limit(500);

    return rows.map((row) => ({
      ...row,
      targetType: row.targetType as PersonalNoteTargetType,
    }));
  }

  public async upsertNote(input: {
    userId: number;
    targetType: PersonalNoteTargetType;
    targetSlug: string;
    targetTitle?: string | null;
    content: string;
  }): Promise<PersonalNoteRecord> {
    const now = Date.now();
    const [upserted] = await this.database
      .getDb()
      .insert(userPersonalNotes)
      .values({
        userId: input.userId,
        targetType: input.targetType,
        targetSlug: input.targetSlug,
        targetTitle: input.targetTitle ?? null,
        content: input.content,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          userPersonalNotes.userId,
          userPersonalNotes.targetType,
          userPersonalNotes.targetSlug,
        ],
        set: {
          content: input.content,
          ...(input.targetTitle !== undefined
            ? { targetTitle: input.targetTitle }
            : {}),
          updatedAt: now,
        },
      })
      .returning();

    if (!upserted) {
      throw new Error("Failed to upsert personal note.");
    }

    return {
      ...upserted,
      targetType: upserted.targetType as PersonalNoteTargetType,
    };
  }

  public async deleteNote(
    userId: number,
    targetType: PersonalNoteTargetType,
    targetSlug: string
  ): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(userPersonalNotes)
      .where(
        and(
          eq(userPersonalNotes.userId, userId),
          eq(userPersonalNotes.targetType, targetType),
          eq(userPersonalNotes.targetSlug, targetSlug)
        )
      )
      .returning({ id: userPersonalNotes.id });

    return deleted.length > 0;
  }
}
