import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type {
  CreateEasterEggGuideRepoInput,
  CreateEasterEggStepRepoInput,
  EasterEggGuideDetailRecord,
  EasterEggGuideSummaryRecord,
  EasterEggListQuery,
  EasterEggStepRecord,
  IAppDatabase,
  IEasterEggRepository,
  PaginatedResult,
  UpdateEasterEggAdminRepoInput,
  UserEasterEggStepProgressRecord,
} from "../domain/interfaces/index.js";
import {
  easterEggGuides,
  easterEggSteps,
  pins,
  userEasterEggProgress,
  userEasterEggVotes,
  users,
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
        authorUsername: users.username,
      })
      .from(easterEggGuides)
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .leftJoin(users, eq(users.id, easterEggGuides.authorUserId))
      .where(whereClause)
      .orderBy(desc(easterEggGuides.verified), asc(easterEggGuides.id))
      .limit(query.limit)
      .offset(query.offset);

    const items = await this.hydrateSummaryRows(rows);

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
    return this.findGuideBySlugInternal(slug, false);
  }

  private async findGuideBySlugInternal(
    slug: string,
    includeNonApproved: boolean
  ): Promise<EasterEggGuideDetailRecord | null> {
    const db = this.database.getDb();
    const [row] = await db
      .select({
        guide: easterEggGuides,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
        authorUsername: users.username,
      })
      .from(easterEggGuides)
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .leftJoin(users, eq(users.id, easterEggGuides.authorUserId))
      .where(
        includeNonApproved
          ? eq(easterEggGuides.slug, slug)
          : and(eq(easterEggGuides.slug, slug), eq(easterEggGuides.status, "approved"))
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
        authorUsername: users.username,
      })
      .from(easterEggGuides)
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .leftJoin(users, eq(users.id, easterEggGuides.authorUserId))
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
        authorUsername: users.username,
      })
      .from(easterEggGuides)
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .leftJoin(users, eq(users.id, easterEggGuides.authorUserId))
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

  public async createGuide(
    input: CreateEasterEggGuideRepoInput
  ): Promise<EasterEggGuideDetailRecord> {
    const createdSlug = await this.database.withTransaction(async (tx) => {
      const now = Date.now();
      const [created] = await tx
        .insert(easterEggGuides)
        .values({
          slug: input.slug,
          pinId: input.pinId,
          categoryCode: input.categoryCode,
          difficulty: input.difficulty,
          titlePt: input.titlePt,
          titleEn: input.titleEn ?? null,
          summaryPt: input.summaryPt,
          summaryEn: input.summaryEn ?? null,
          triggerTimeWindow: input.triggerTimeWindow ?? null,
          triggerWeather: input.triggerWeather ?? null,
          chapterRequirementPt: input.chapterRequirementPt ?? null,
          chapterRequirementEn: input.chapterRequirementEn ?? null,
          rewardDescriptionPt: input.rewardDescriptionPt ?? null,
          rewardDescriptionEn: input.rewardDescriptionEn ?? null,
          coverImageUrl: input.coverImageUrl ?? input.imageUrls?.[0] ?? null,
          imageUrls:
            input.imageUrls && input.imageUrls.length > 0
              ? input.imageUrls
              : input.coverImageUrl
                ? [input.coverImageUrl]
                : [],
          videoUrl: input.videoUrl ?? null,
          authorUserId: input.authorUserId,
          spoilerWarning: input.spoilerWarning,
          verified: input.verified,
          status: input.status,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      if (!created) {
        throw new Error("Failed to insert easter egg guide.");
      }

      if (input.steps.length > 0) {
        await tx.insert(easterEggSteps).values(
          input.steps.map((step, index) => ({
            guideId: created.id,
            stepOrder: index + 1,
            titlePt: step.titlePt,
            titleEn: step.titleEn ?? null,
            instructionPt: step.instructionPt,
            instructionEn: step.instructionEn ?? null,
            actionVerb: step.actionVerb,
            requiredItemPt: step.requiredItemPt ?? null,
            requiredItemEn: step.requiredItemEn ?? null,
            pinId: step.pinId ?? null,
            createdAt: now,
          }))
        );
      }

      return created.slug;
    });

    const reloaded = await this.findGuideBySlugInternal(createdSlug, true);
    if (!reloaded) {
      throw new Error("Created easter egg guide could not be reloaded.");
    }
    return reloaded;
  }

  public async listGuidesByStatus(
    status: "pending" | "approved" | "rejected"
  ): Promise<EasterEggGuideSummaryRecord[]> {
    const rows = await this.database
      .getDb()
      .select({
        guide: easterEggGuides,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
        authorUsername: users.username,
      })
      .from(easterEggGuides)
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .leftJoin(users, eq(users.id, easterEggGuides.authorUserId))
      .where(eq(easterEggGuides.status, status))
      .orderBy(desc(easterEggGuides.createdAt), desc(easterEggGuides.id))
      .limit(100);

    return this.hydrateSummaryRows(rows);
  }

  public async reviewGuide(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<EasterEggGuideSummaryRecord | null> {
    const [updated] = await this.database
      .getDb()
      .update(easterEggGuides)
      .set({
        status: decision,
        verified: decision === "approved",
        updatedAt: Date.now(),
      })
      .where(eq(easterEggGuides.id, id))
      .returning();

    if (!updated) return null;
    const rows = await this.database
      .getDb()
      .select({
        guide: easterEggGuides,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
        authorUsername: users.username,
      })
      .from(easterEggGuides)
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .leftJoin(users, eq(users.id, easterEggGuides.authorUserId))
      .where(eq(easterEggGuides.id, updated.id))
      .limit(1);

    const [summary] = await this.hydrateSummaryRows(rows);
    return summary ?? null;
  }

  public async updateGuide(
    id: number,
    input: UpdateEasterEggAdminRepoInput
  ): Promise<EasterEggGuideDetailRecord | null> {
    const updatedSlug = await this.database.withTransaction(async (tx) => {
      const now = Date.now();
      const updateSet: Partial<typeof easterEggGuides.$inferInsert> = {
        updatedAt: now,
      };
      if (input.categoryCode !== undefined) updateSet.categoryCode = input.categoryCode;
      if (input.difficulty !== undefined) updateSet.difficulty = input.difficulty;
      if (input.titlePt !== undefined) updateSet.titlePt = input.titlePt;
      if (input.titleEn !== undefined) updateSet.titleEn = input.titleEn;
      if (input.summaryPt !== undefined) updateSet.summaryPt = input.summaryPt;
      if (input.summaryEn !== undefined) updateSet.summaryEn = input.summaryEn;
      if (input.triggerTimeWindow !== undefined) {
        updateSet.triggerTimeWindow = input.triggerTimeWindow;
      }
      if (input.triggerWeather !== undefined) {
        updateSet.triggerWeather = input.triggerWeather;
      }
      if (input.chapterRequirementPt !== undefined) {
        updateSet.chapterRequirementPt = input.chapterRequirementPt;
      }
      if (input.chapterRequirementEn !== undefined) {
        updateSet.chapterRequirementEn = input.chapterRequirementEn;
      }
      if (input.rewardDescriptionPt !== undefined) {
        updateSet.rewardDescriptionPt = input.rewardDescriptionPt;
      }
      if (input.rewardDescriptionEn !== undefined) {
        updateSet.rewardDescriptionEn = input.rewardDescriptionEn;
      }
      if (input.coverImageUrl !== undefined) {
        updateSet.coverImageUrl = input.coverImageUrl;
      }
      if (input.imageUrls !== undefined) {
        updateSet.imageUrls = input.imageUrls;
        if (input.coverImageUrl === undefined) {
          updateSet.coverImageUrl = input.imageUrls[0] ?? null;
        }
      }
      if (input.videoUrl !== undefined) updateSet.videoUrl = input.videoUrl;
      if (input.spoilerWarning !== undefined) {
        updateSet.spoilerWarning = input.spoilerWarning;
      }
      if (input.verified !== undefined) updateSet.verified = input.verified;
      if (input.status !== undefined) updateSet.status = input.status;

      const [updated] = await tx
        .update(easterEggGuides)
        .set(updateSet)
        .where(eq(easterEggGuides.id, id))
        .returning({ id: easterEggGuides.id, slug: easterEggGuides.slug });

      if (!updated) return null;

      if (input.steps !== undefined) {
        await tx.delete(easterEggSteps).where(eq(easterEggSteps.guideId, id));
        if (input.steps.length > 0) {
          await tx.insert(easterEggSteps).values(
            input.steps.map((step, index) => ({
              guideId: id,
              stepOrder: index + 1,
              titlePt: step.titlePt,
              titleEn: step.titleEn ?? null,
              instructionPt: step.instructionPt,
              instructionEn: step.instructionEn ?? null,
              actionVerb: step.actionVerb,
              requiredItemPt: step.requiredItemPt ?? null,
              requiredItemEn: step.requiredItemEn ?? null,
              pinId: step.pinId ?? null,
              createdAt: now,
            }))
          );
        }
      }

      return updated.slug;
    });

    if (!updatedSlug) return null;
    return this.findGuideBySlugInternal(updatedSlug, true);
  }

  public async deleteGuide(id: number): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(easterEggGuides)
      .where(eq(easterEggGuides.id, id))
      .returning({ id: easterEggGuides.id });
    return deleted.length > 0;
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

  public async listUserLikedGuides(
    userId: number
  ): Promise<EasterEggGuideSummaryRecord[]> {
    const rows = await this.database
      .getDb()
      .select({
        guide: easterEggGuides,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
        authorUsername: users.username,
      })
      .from(userEasterEggVotes)
      .innerJoin(
        easterEggGuides,
        eq(easterEggGuides.id, userEasterEggVotes.guideId)
      )
      .innerJoin(pins, eq(pins.id, easterEggGuides.pinId))
      .leftJoin(users, eq(users.id, easterEggGuides.authorUserId))
      .where(
        and(
          eq(userEasterEggVotes.userId, userId),
          eq(easterEggGuides.status, "approved")
        )
      )
      .orderBy(desc(userEasterEggVotes.createdAt))
      .limit(100);
    return this.hydrateSummaryRows(rows);
  }

  public async toggleGuideVote(
    slug: string,
    userId: number
  ): Promise<{
    guideId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  } | null> {
    return this.database.withTransaction(async (tx) => {
      const [guide] = await tx
        .select({
          id: easterEggGuides.id,
          slug: easterEggGuides.slug,
        })
        .from(easterEggGuides)
        .where(
          and(
            eq(easterEggGuides.slug, slug),
            eq(easterEggGuides.status, "approved")
          )
        )
        .limit(1);

      if (!guide) return null;

      const [existing] = await tx
        .select({ id: userEasterEggVotes.id })
        .from(userEasterEggVotes)
        .where(
          and(
            eq(userEasterEggVotes.userId, userId),
            eq(userEasterEggVotes.guideId, guide.id)
          )
        )
        .limit(1);

      const now = Date.now();
      let voted: boolean;

      if (existing) {
        await tx
          .delete(userEasterEggVotes)
          .where(eq(userEasterEggVotes.id, existing.id));
        voted = false;
      } else {
        await tx.insert(userEasterEggVotes).values({
          userId,
          guideId: guide.id,
          createdAt: now,
        });
        voted = true;
      }

      const [countRow] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(userEasterEggVotes)
        .where(eq(userEasterEggVotes.guideId, guide.id));
      const nextVotesCount = countRow?.count ?? 0;

      await tx
        .update(easterEggGuides)
        .set({ votesCount: nextVotesCount, updatedAt: now })
        .where(eq(easterEggGuides.id, guide.id));

      return {
        guideId: guide.id,
        slug: guide.slug,
        voted,
        votesCount: nextVotesCount,
      };
    });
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

  private async hydrateSummaryRows(
    rows: Array<{
      guide: typeof easterEggGuides.$inferSelect;
      pinSlug: string;
      pinTitlePt: string;
      authorUsername: string | null;
    }>
  ): Promise<EasterEggGuideSummaryRecord[]> {
    if (rows.length === 0) return [];
    const guideIds = rows.map((r) => r.guide.id);
    const stepCountRows = await this.database
      .getDb()
      .select({
        guideId: easterEggSteps.guideId,
        count: sql<number>`count(*)::int`,
      })
      .from(easterEggSteps)
      .where(inArray(easterEggSteps.guideId, guideIds))
      .groupBy(easterEggSteps.guideId);
    const stepsCountMap = new Map(
      stepCountRows.map((row) => [row.guideId, row.count])
    );

    return rows.map((row) => {
      const imageUrls =
        Array.isArray(row.guide.imageUrls) && row.guide.imageUrls.length > 0
          ? row.guide.imageUrls
          : row.guide.coverImageUrl
            ? [row.guide.coverImageUrl]
            : [];
      return {
        ...row.guide,
        coverImageUrl: row.guide.coverImageUrl ?? imageUrls[0] ?? null,
        imageUrls,
        videoUrl: row.guide.videoUrl ?? null,
        authorUsername: row.authorUsername ?? null,
        pinSlug: row.pinSlug,
        pinTitlePt: row.pinTitlePt,
        stepsCount: stepsCountMap.get(row.guide.id) ?? 0,
      };
    });
  }

  private async hydrateGuideDetail(row: {
    guide: typeof easterEggGuides.$inferSelect;
    pinSlug: string;
    pinTitlePt: string;
    authorUsername: string | null;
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

    const imageUrls =
      Array.isArray(row.guide.imageUrls) && row.guide.imageUrls.length > 0
        ? row.guide.imageUrls
        : row.guide.coverImageUrl
          ? [row.guide.coverImageUrl]
          : [];

    return {
      ...row.guide,
      coverImageUrl: row.guide.coverImageUrl ?? imageUrls[0] ?? null,
      imageUrls,
      videoUrl: row.guide.videoUrl ?? null,
      authorUsername: row.authorUsername ?? null,
      pinSlug: row.pinSlug,
      pinTitlePt: row.pinTitlePt,
      stepsCount: steps.length,
      steps,
    };
  }
}
