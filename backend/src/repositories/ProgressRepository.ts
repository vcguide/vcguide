import { and, asc, desc, eq, sql } from "drizzle-orm";
import type {
  IAppDatabase,
  IProgressRepository,
  ProgressDomainType,
  SaveSlotRecord,
  UserProgressEntryRecord,
} from "../domain/interfaces/index.js";
import {
  userProgressEntries,
  userSaveSlots,
  users,
} from "../infrastructure/database/schema.js";

function generateShareSlug(userId: number): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return `vcg-${userId}-${ts}${rand}`;
}

export class ProgressRepository implements IProgressRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async ensureDefaultSaveSlot(userId: number): Promise<SaveSlotRecord> {
    const db = this.database.getDb();
    const existing = await this.listSaveSlots(userId);
    const defaultSlot = existing.find((s) => s.isDefault) ?? existing[0];
    if (defaultSlot) {
      return defaultSlot;
    }

    const now = Date.now();
    const [created] = await db
      .insert(userSaveSlots)
      .values({
        userId,
        name: "Main Save",
        isDefault: true,
        shareSlug: generateShareSlug(userId),
        isPublic: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (!created) {
      throw new Error("Failed to create default save slot.");
    }
    return created;
  }

  public async listSaveSlots(userId: number): Promise<SaveSlotRecord[]> {
    return this.database
      .getDb()
      .select()
      .from(userSaveSlots)
      .where(eq(userSaveSlots.userId, userId))
      .orderBy(desc(userSaveSlots.isDefault), asc(userSaveSlots.createdAt), asc(userSaveSlots.id));
  }

  public async findSaveSlotById(
    userId: number,
    slotId: number
  ): Promise<SaveSlotRecord | null> {
    const rows = await this.database
      .getDb()
      .select()
      .from(userSaveSlots)
      .where(and(eq(userSaveSlots.id, slotId), eq(userSaveSlots.userId, userId)))
      .limit(1);
    return rows[0] ?? null;
  }

  public async findSaveSlotByShareSlug(shareSlug: string): Promise<{
    slot: SaveSlotRecord;
    ownerUsername: string;
    ownerDisplayName: string | null;
  } | null> {
    const rows = await this.database
      .getDb()
      .select({
        slot: userSaveSlots,
        ownerUsername: users.username,
        ownerDisplayName: users.displayName,
      })
      .from(userSaveSlots)
      .innerJoin(users, eq(userSaveSlots.userId, users.id))
      .where(eq(userSaveSlots.shareSlug, shareSlug))
      .limit(1);

    const row = rows[0];
    if (!row || !row.slot.isPublic) return null;
    return row;
  }

  public async createSaveSlot(input: {
    userId: number;
    name: string;
    shareSlug: string;
    isPublic?: boolean;
  }): Promise<SaveSlotRecord> {
    const db = this.database.getDb();
    const existing = await this.listSaveSlots(input.userId);
    const now = Date.now();
    const [created] = await db
      .insert(userSaveSlots)
      .values({
        userId: input.userId,
        name: input.name,
        isDefault: existing.length === 0,
        shareSlug: input.shareSlug,
        isPublic: input.isPublic ?? true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (!created) {
      throw new Error("Failed to create save slot.");
    }
    return created;
  }

  public async updateSaveSlot(
    userId: number,
    slotId: number,
    input: { name?: string; isDefault?: boolean; isPublic?: boolean }
  ): Promise<SaveSlotRecord | null> {
    return this.database.withTransaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(userSaveSlots)
        .where(and(eq(userSaveSlots.id, slotId), eq(userSaveSlots.userId, userId)))
        .limit(1);
      if (!current) return null;

      const now = Date.now();
      if (input.isDefault === true) {
        await tx
          .update(userSaveSlots)
          .set({ isDefault: false, updatedAt: now })
          .where(eq(userSaveSlots.userId, userId));
      }

      const [updated] = await tx
        .update(userSaveSlots)
        .set({
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
          ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
          updatedAt: now,
        })
        .where(and(eq(userSaveSlots.id, slotId), eq(userSaveSlots.userId, userId)))
        .returning();

      return updated ?? null;
    });
  }

  public async deleteSaveSlot(userId: number, slotId: number): Promise<boolean> {
    const slots = await this.listSaveSlots(userId);
    if (slots.length <= 1) return false;
    const target = slots.find((s) => s.id === slotId);
    if (!target) return false;

    return this.database.withTransaction(async (tx) => {
      const deleted = await tx
        .delete(userSaveSlots)
        .where(and(eq(userSaveSlots.id, slotId), eq(userSaveSlots.userId, userId)))
        .returning({ id: userSaveSlots.id });
      if (deleted.length === 0) return false;

      if (target.isDefault) {
        const remaining = await tx
          .select()
          .from(userSaveSlots)
          .where(eq(userSaveSlots.userId, userId))
          .orderBy(asc(userSaveSlots.createdAt), asc(userSaveSlots.id))
          .limit(1);
        if (remaining[0]) {
          await tx
            .update(userSaveSlots)
            .set({ isDefault: true, updatedAt: Date.now() })
            .where(eq(userSaveSlots.id, remaining[0].id));
        }
      }
      return true;
    });
  }

  public async listEntries(saveSlotId: number): Promise<UserProgressEntryRecord[]> {
    const rows = await this.database
      .getDb()
      .select()
      .from(userProgressEntries)
      .where(eq(userProgressEntries.saveSlotId, saveSlotId))
      .orderBy(asc(userProgressEntries.domainType), asc(userProgressEntries.itemSlug));

    return rows.map((r) => ({
      ...r,
      domainType: r.domainType as ProgressDomainType,
    }));
  }

  public async upsertEntry(input: {
    userId: number;
    saveSlotId: number;
    domainType: ProgressDomainType;
    itemSlug: string;
    completedCount: number;
    completed: boolean;
    metadata?: Record<string, unknown>;
  }): Promise<UserProgressEntryRecord> {
    const now = Date.now();
    const [row] = await this.database
      .getDb()
      .insert(userProgressEntries)
      .values({
        userId: input.userId,
        saveSlotId: input.saveSlotId,
        domainType: input.domainType,
        itemSlug: input.itemSlug,
        completedCount: Math.max(0, Math.round(input.completedCount)),
        completed: input.completed,
        metadata: input.metadata ?? {},
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          userProgressEntries.saveSlotId,
          userProgressEntries.domainType,
          userProgressEntries.itemSlug,
        ],
        set: {
          completedCount: sql`EXCLUDED.completed_count`,
          completed: sql`EXCLUDED.completed`,
          metadata: sql`EXCLUDED.metadata`,
          updatedAt: now,
        },
      })
      .returning();

    if (!row) {
      throw new Error("Failed to upsert progress entry.");
    }
    return {
      ...row,
      domainType: row.domainType as ProgressDomainType,
    };
  }

  public async bulkMergeEntries(
    userId: number,
    saveSlotId: number,
    entries: Array<{
      domainType: ProgressDomainType;
      itemSlug: string;
      completedCount: number;
      completed: boolean;
      metadata?: Record<string, unknown>;
    }>
  ): Promise<UserProgressEntryRecord[]> {
    if (entries.length === 0) {
      return this.listEntries(saveSlotId);
    }

    const db = this.database.getDb();
    const now = Date.now();
    const values = entries.map((e) => ({
      userId,
      saveSlotId,
      domainType: e.domainType,
      itemSlug: e.itemSlug,
      completedCount: Math.max(0, Math.round(e.completedCount)),
      completed: e.completed,
      metadata: e.metadata ?? {},
      updatedAt: now,
    }));

    const BATCH = 200;
    for (let i = 0; i < values.length; i += BATCH) {
      await db
        .insert(userProgressEntries)
        .values(values.slice(i, i + BATCH))
        .onConflictDoUpdate({
          target: [
            userProgressEntries.saveSlotId,
            userProgressEntries.domainType,
            userProgressEntries.itemSlug,
          ],
          set: {
            completedCount: sql`GREATEST(${userProgressEntries.completedCount}, EXCLUDED.completed_count)`,
            completed: sql`(${userProgressEntries.completed} OR EXCLUDED.completed)`,
            metadata: sql`${userProgressEntries.metadata} || EXCLUDED.metadata`,
            updatedAt: now,
          },
        });
    }

    return this.listEntries(saveSlotId);
  }
}
