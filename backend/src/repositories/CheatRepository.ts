import { eq } from "drizzle-orm";
import type {
  CheatCodeRecord,
  CreateCheatInput,
  IAppDatabase,
  ICheatRepository,
  UpdateCheatInput,
} from "../domain/interfaces/index.js";
import { cheatCodes } from "../infrastructure/database/schema.js";

/**
 * Drizzle/PostgreSQL implementation of `ICheatRepository`.
 */
export class CheatRepository implements ICheatRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async listAll(): Promise<CheatCodeRecord[]> {
    const db = this.database.getDb();
    return db.select().from(cheatCodes).orderBy(cheatCodes.id);
  }

  public async findBySlug(slug: string): Promise<CheatCodeRecord | null> {
    const rows = await this.database
      .getDb()
      .select()
      .from(cheatCodes)
      .where(eq(cheatCodes.slug, slug))
      .limit(1);
    return rows[0] ?? null;
  }

  public async createCheat(input: CreateCheatInput): Promise<CheatCodeRecord> {
    const now = Date.now();
    const [created] = await this.database
      .getDb()
      .insert(cheatCodes)
      .values({
        slug: input.slug,
        titlePt: input.titlePt,
        effectPt: input.effectPt,
        category: input.category,
        codePs5: input.codePs5 ?? null,
        codeXbox: input.codeXbox ?? null,
        codePc: input.codePc ?? null,
        phoneNumber: input.phoneNumber ?? null,
        verified: input.verified ?? false,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (!created) {
      throw new Error("Failed to insert cheat code.");
    }
    return created;
  }

  public async updateCheat(
    slug: string,
    input: UpdateCheatInput
  ): Promise<CheatCodeRecord | null> {
    const updateSet: Partial<typeof cheatCodes.$inferInsert> = {
      updatedAt: Date.now(),
    };
    if (input.titlePt !== undefined) updateSet.titlePt = input.titlePt;
    if (input.effectPt !== undefined) updateSet.effectPt = input.effectPt;
    if (input.category !== undefined) updateSet.category = input.category;
    if (input.codePs5 !== undefined) updateSet.codePs5 = input.codePs5;
    if (input.codeXbox !== undefined) updateSet.codeXbox = input.codeXbox;
    if (input.codePc !== undefined) updateSet.codePc = input.codePc;
    if (input.phoneNumber !== undefined) updateSet.phoneNumber = input.phoneNumber;
    if (input.verified !== undefined) updateSet.verified = input.verified;

    const updated = await this.database
      .getDb()
      .update(cheatCodes)
      .set(updateSet)
      .where(eq(cheatCodes.slug, slug))
      .returning();

    return updated[0] ?? null;
  }

  public async deleteCheat(slug: string): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(cheatCodes)
      .where(eq(cheatCodes.slug, slug))
      .returning({ id: cheatCodes.id });
    return deleted.length > 0;
  }
}
