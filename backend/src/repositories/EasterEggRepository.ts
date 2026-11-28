import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type {
  CreateEasterEggStepRepoInput,
  EasterEggGuideDetailRecord,
  EasterEggGuideSummaryRecord,
  EasterEggListQuery,
  EasterEggStepRecord,
  IAppDatabase,
  IEasterEggRepository,
  PaginatedResult,
  UserEasterEggStepProgressRecord,
} from "../domain/interfaces/index.js";
import {
  easterEggGuides,
  easterEggSteps,
  pins,
  userEasterEggProgress,
} from "../infrastructure/database/schema.js";

/**
 * Drizzle/PostgreSQL implementation of `IEasterEggRepository`.
 */
export class EasterEggRepository implements IEasterEggRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async listGuides(
    query: EasterEggListQuery
  ): Promise<PaginatedResult<EasterEggGuideSummaryRecord>> {
    const db = this.database.getDb();
    const conditions = [eq(easterEggGuides.status, "approved")];

    if (query.categoryCode) {
      conditions.push(eq(easterEggGuides.categoryCode, query.categoryCode));
    }
    if (query.difficulty) {
      conditions.push(eq(easterEggGuides.difficulty, query.difficulty));
    }
    if (query.q?.trim()) {
      const pattern = `%${query.q.trim()}%`;
      conditions.push(
        or(
          ilike(easterEggGuides.titlePt, pattern),
          ilike(easterEggGuides.titleEn, pattern),
          ilike(easterEggGuides.summaryPt, pattern),
          ilike(pins.titlePt, pattern)
        )!
      );
    }

    const whereClause = and(...conditions);
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(easterEggGuides)
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .where(whereClause);

    const rows = await db
      .select({
        guide: easterEggGuides,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
      })
      .from(easterEggGuides)
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .where(whereClause)
      .orderBy(desc(easterEggGuides.verified), asc(easterEggGuides.id))
      .limit(query.limit)
      .offset(query.offset);

    const guideIds = rows.map((r) => r.guide.id);
    const stepCountRows =
      guideIds.length > 0
        ? await db
            .select({
              guideId: easterEggSteps.guideId,
              count: sql<number>`count(*)::int`,
            })
            .from(easterEggSteps)
            .where(inArray(easterEggSteps.guideId, guideIds))
            .groupBy(easterEggSteps.guideId)
        : [];
    const stepsCountMap = new Map(
      stepCountRows.map((row) => [row.guideId, row.count])
    );

    const items: EasterEggGuideSummaryRecord[] = rows.map((row) => ({
      ...row.guide,
      pinSlug: row.pinSlug,
      pinTitlePt: row.pinTitlePt,
      stepsCount: stepsCountMap.get(row.guide.id) ?? 0,
    }));

    return {
      items,
      total: countRow?.count ?? 0,
      limit: query.limit,
      offset: query.offset,
    };
  }

  public async findGuideBySlug(
    slug: string
  ): Promise<EasterEggGuideDetailRecord | null> {
    const db = this.database.getDb();
    const [row] = await db
      .select({
        guide: easterEggGuides,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
      })
      .from(easterEggGuides)
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .where(
        and(eq(easterEggGuides.slug, slug), eq(easterEggGuides.status, "approved"))
      )
      .limit(1);

    if (!row) return null;
    return this.hydrateGuideDetail(row);
  }

  public async findGuideByPinId(
    pinId: number
  ): Promise<EasterEggGuideDetailRecord | null> {
    const db = this.database.getDb();
    const [row] = await db
      .select({
        guide: easterEggGuides,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
      })
      .from(easterEggGuides)
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .where(
        and(
          eq(easterEggGuides.pinId, pinId),
          eq(easterEggGuides.status, "approved")
        )
      )
      .limit(1);

    if (!row) return null;
    return this.hydrateGuideDetail(row);
  }

  public async findGuideById(
    guideId: number
  ): Promise<EasterEggGuideDetailRecord | null> {
    const db = this.database.getDb();
    const [row] = await db
      .select({
        guide: easterEggGuides,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
      })
      .from(easterEggGuides)
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .where(
        and(
          eq(easterEggGuides.id, guideId),
          eq(easterEggGuides.status, "approved")
        )
      )
      .limit(1);

    if (!row) return null;
    return this.hydrateGuideDetail(row);
  }

  public async createStep(
    input: CreateEasterEggStepRepoInput
  ): Promise<EasterEggStepRecord> {
    const db = this.database.getDb();
    const now = Date.now();
    const [created] = await db
      .insert(easterEggSteps)
      .values({
        guideId: input.guideId,
        stepOrder: input.stepOrder,
        titlePt: input.titlePt,
        titleEn: input.titleEn ?? null,
        instructionPt: input.instructionPt,
        instructionEn: input.instructionEn ?? null,
        actionVerb: input.actionVerb,
        requiredItemPt: input.requiredItemPt ?? null,
        requiredItemEn: input.requiredItemEn ?? null,
        pinId: input.pinId ?? null,
        createdAt: now,
      })
      .returning();

    if (!created) {
      throw new Error("Failed to insert easter egg step.");
    }

    let pinSlug: string | null = null;
    let pinTitlePt: string | null = null;
    if (created.pinId) {
      const [pinRow] = await db
        .select({ slug: pins.slug, titlePt: pins.titlePt })
        .from(pins)
        .where(eq(pins.id, created.pinId))
        .limit(1);
      pinSlug = pinRow?.slug ?? null;
      pinTitlePt = pinRow?.titlePt ?? null;
    }

    return {
      ...created,
      pinSlug,
      pinTitlePt,
    };
  }

  public async listUserProgress(
    userId: number
  ): Promise<UserEasterEggStepProgressRecord[]> {
    return this.database
      .getDb()
      .select({
        guideId: userEasterEggProgress.guideId,
        stepId: userEasterEggProgress.stepId,
        completedAt: userEasterEggProgress.completedAt,
      })
      .from(userEasterEggProgress)
      .where(eq(userEasterEggProgress.userId, userId))
      .orderBy(asc(userEasterEggProgress.completedAt));
  }

  public async markStepCompleted(
    userId: number,
    guideId: number,
    stepId: number
  ): Promise<UserEasterEggStepProgressRecord> {
    const now = Date.now();
    const [upserted] = await this.database
      .getDb()
      .insert(userEasterEggProgress)
      .values({
        userId,
        guideId,
        stepId,
        completedAt: now,
      })
      .onConflictDoUpdate({
        target: [userEasterEggProgress.userId, userEasterEggProgress.stepId],
        set: { guideId },
      })
      .returning({
        guideId: userEasterEggProgress.guideId,
        stepId: userEasterEggProgress.stepId,
        completedAt: userEasterEggProgress.completedAt,
      });

    if (!upserted) {
      throw new Error("Failed to mark easter egg step completed.");
    }
    return upserted;
  }

  public async unmarkStepCompleted(
    userId: number,
    guideId: number,
    stepId: number
  ): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(userEasterEggProgress)
      .where(
        and(
          eq(userEasterEggProgress.userId, userId),
          eq(userEasterEggProgress.guideId, guideId),
          eq(userEasterEggProgress.stepId, stepId)
        )
      )
      .returning({ id: userEasterEggProgress.id });
    return deleted.length > 0;
  }

  private async hydrateGuideDetail(row: {
    guide: typeof easterEggGuides.$inferSelect;
    pinSlug: string;
    pinTitlePt: string;
  }): Promise<EasterEggGuideDetailRecord> {
    const stepsRows = await this.database
      .getDb()
      .select({
        step: easterEggSteps,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
      })
      .from(easterEggSteps)
      .leftJoin(pins, eq(pins.id, easterEggSteps.pinId))
      .where(eq(easterEggSteps.guideId, row.guide.id))
      .orderBy(asc(easterEggSteps.stepOrder), asc(easterEggSteps.id));

    const steps: EasterEggStepRecord[] = stepsRows.map((entry) => ({
      ...entry.step,
      pinSlug: entry.pinSlug ?? null,
      pinTitlePt: entry.pinTitlePt ?? null,
    }));

    return {
      ...row.guide,
      pinSlug: row.pinSlug,
      pinTitlePt: row.pinTitlePt,
      stepsCount: steps.length,
      steps,
    };
  }
}
