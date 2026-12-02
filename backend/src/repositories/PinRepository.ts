import { and, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import type {
  AdminPinListFilter,
  AdminPinRecord,
  CategoryCountRecord,
  CreateAdminPinInput,
  IAppDatabase,
  IPinRepository,
  PaginatedResult,
  PinDetailRecord,
  PinSummaryRecord,
  RegionCountRecord,
  UpdateAdminPinInput,
  UpdatePinMediaInput,
} from "../domain/interfaces/index.js";
import {
  categories,
  neighborhoods,
  pins,
  pinVideos,
  regions,
  userChecklists,
  users,
} from "../infrastructure/database/schema.js";

function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&");
}

/**
 * Drizzle/PostgreSQL implementation of `IPinRepository`.
 * Keeps all SQL queries isolated from Controllers and Services.
 */
export class PinRepository implements IPinRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async listPublishedPins(): Promise<PinSummaryRecord[]> {
    const db = this.database.getDb();

    const approvedVideoCounts = db
      .select({
        pinId: pinVideos.pinId,
        videoCount: sql<number>`COUNT(*)::int`.as("video_count"),
      })
      .from(pinVideos)
      .where(eq(pinVideos.status, "approved"))
      .groupBy(pinVideos.pinId)
      .as("approved_video_counts");

    const rows = await db
      .select({
        id: pins.id,
        slug: pins.slug,
        titlePt: pins.titlePt,
        titleEn: pins.titleEn,
        descriptionPt: pins.descriptionPt,
        categorySlug: categories.slug,
        categoryNamePt: categories.namePt,
        iconKey: categories.iconKey,
        colorHex: categories.colorHex,
        regionSlug: regions.slug,
        regionNamePt: regions.namePt,
        neighborhoodSlug: neighborhoods.slug,
        neighborhoodNamePt: neighborhoods.namePt,
        x: pins.x,
        y: pins.y,
        elevationHint: pins.elevationHint,
        verified: pins.verified,
        isTrackable: pins.isTrackable,
        isMissable: pins.isMissable,
        videoCount: sql<number>`COALESCE(${approvedVideoCounts.videoCount}, 0)`,
      })
      .from(pins)
      .innerJoin(categories, eq(pins.categoryId, categories.id))
      .leftJoin(regions, eq(pins.regionId, regions.id))
      .leftJoin(neighborhoods, eq(pins.neighborhoodId, neighborhoods.id))
      .leftJoin(approvedVideoCounts, eq(approvedVideoCounts.pinId, pins.id))
      .where(eq(pins.status, "published"))
      .orderBy(pins.id);

    return rows.map((row) => ({
      ...row,
      hasVideo: Number(row.videoCount) > 0,
      videoCount: Number(row.videoCount),
    }));
  }

  public async findPublishedIdBySlug(slug: string): Promise<number | null> {
    const rows = await this.database
      .getDb()
      .select({ id: pins.id })
      .from(pins)
      .where(and(eq(pins.slug, slug), eq(pins.status, "published")))
      .limit(1);
    return rows[0]?.id ?? null;
  }

  private async findDetailByWhere(whereExpr: SQL): Promise<PinDetailRecord | null> {
    const db = this.database.getDb();

    const rows = await db
      .select({
        id: pins.id,
        slug: pins.slug,
        titlePt: pins.titlePt,
        titleEn: pins.titleEn,
        descriptionPt: pins.descriptionPt,
        howToReachPt: pins.howToReachPt,
        floridaRefPt: pins.floridaRefPt,
        screenshotUrl: pins.screenshotUrl,
        gamePhotoUrl: pins.gamePhotoUrl,
        realPhotoUrl: pins.realPhotoUrl,
        gamePhotoAuthorId: pins.gamePhotoAuthorId,
        realPhotoAuthorId: pins.realPhotoAuthorId,
        categorySlug: categories.slug,
        categoryNamePt: categories.namePt,
        iconKey: categories.iconKey,
        colorHex: categories.colorHex,
        regionSlug: regions.slug,
        regionNamePt: regions.namePt,
        neighborhoodSlug: neighborhoods.slug,
        neighborhoodNamePt: neighborhoods.namePt,
        x: pins.x,
        y: pins.y,
        elevationHint: pins.elevationHint,
        verified: pins.verified,
        isTrackable: pins.isTrackable,
        isMissable: pins.isMissable,
        createdAt: pins.createdAt,
        updatedAt: pins.updatedAt,
      })
      .from(pins)
      .innerJoin(categories, eq(pins.categoryId, categories.id))
      .leftJoin(regions, eq(pins.regionId, regions.id))
      .leftJoin(neighborhoods, eq(pins.neighborhoodId, neighborhoods.id))
      .where(whereExpr)
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    const authorIds = [
      ...new Set(
        [row.gamePhotoAuthorId, row.realPhotoAuthorId].filter(
          (id): id is number => typeof id === "number" && id > 0
        )
      ),
    ];

    const [videoRows, authorRows] = await Promise.all([
      db
        .select({
          id: pinVideos.id,
          provider: pinVideos.provider,
          videoId: pinVideos.videoId,
          originalUrl: pinVideos.originalUrl,
          startSeconds: pinVideos.startSeconds,
          titlePt: pinVideos.titlePt,
          creatorName: pinVideos.creatorName,
          creatorChannelUrl: pinVideos.creatorChannelUrl,
          thumbnailUrl: pinVideos.thumbnailUrl,
          votesCount: pinVideos.votesCount,
        })
        .from(pinVideos)
        .where(and(eq(pinVideos.pinId, row.id), eq(pinVideos.status, "approved")))
        .orderBy(desc(pinVideos.votesCount), pinVideos.id),
      authorIds.length > 0
        ? db
            .select({ id: users.id, username: users.username })
            .from(users)
            .where(inArray(users.id, authorIds))
        : Promise.resolve([]),
    ]);

    const authorNameById = new Map<number, string>();
    for (const a of authorRows) {
      authorNameById.set(a.id, a.username);
    }

    return {
      ...row,
      gamePhotoAuthorUsername: row.gamePhotoAuthorId
        ? (authorNameById.get(row.gamePhotoAuthorId) ?? null)
        : null,
      realPhotoAuthorUsername: row.realPhotoAuthorId
        ? (authorNameById.get(row.realPhotoAuthorId) ?? null)
        : null,
      hasVideo: videoRows.length > 0,
      videoCount: videoRows.length,
      videos: videoRows,
    };
  }

  public async findPublishedBySlug(slug: string): Promise<PinDetailRecord | null> {
    return this.findDetailByWhere(
      and(eq(pins.slug, slug), eq(pins.status, "published")) as SQL
    );
  }

  public async findExistingPinIds(pinIds: number[]): Promise<number[]> {
    if (pinIds.length === 0) return [];
    const rows = await this.database
      .getDb()
      .select({ id: pins.id })
      .from(pins)
      .where(and(inArray(pins.id, pinIds), eq(pins.status, "published")));

    return rows.map((r) => r.id);
  }

  public async listCategoryCounts(): Promise<CategoryCountRecord[]> {
    const rows = await this.database
      .getDb()
      .select({
        slug: categories.slug,
        count: sql<number>`COUNT(${pins.id})::int`,
      })
      .from(categories)
      .leftJoin(
        pins,
        and(eq(pins.categoryId, categories.id), eq(pins.status, "published"))
      )
      .groupBy(categories.slug, categories.sortOrder)
      .orderBy(categories.sortOrder);

    return rows.map((r) => ({ slug: r.slug, count: Number(r.count) }));
  }

  public async listRegionCounts(): Promise<RegionCountRecord[]> {
    const rows = await this.database
      .getDb()
      .select({
        slug: regions.slug,
        count: sql<number>`COUNT(${pins.id})::int`,
      })
      .from(regions)
      .leftJoin(
        pins,
        and(eq(pins.regionId, regions.id), eq(pins.status, "published"))
      )
      .groupBy(regions.slug, regions.sortOrder)
      .orderBy(regions.sortOrder);

    return rows.map((r) => ({ slug: r.slug, count: Number(r.count) }));
  }

  public async getPinRarityStats(): Promise<{
    totalUsersWithChecklist: number;
    countsByPinId: Record<number, number>;
  }> {
    const db = this.database.getDb();
    const [[totalRow], pinRows] = await Promise.all([
      db
        .select({ c: sql<number>`COUNT(DISTINCT ${userChecklists.userId})::int` })
        .from(userChecklists),
      db
        .select({
          pinId: userChecklists.pinId,
          c: sql<number>`COUNT(*)::int`,
        })
        .from(userChecklists)
        .groupBy(userChecklists.pinId),
    ]);

    const countsByPinId: Record<number, number> = {};
    for (const row of pinRows) {
      countsByPinId[row.pinId] = Number(row.c);
    }
    return {
      totalUsersWithChecklist: Number(totalRow?.c ?? 0),
      countsByPinId,
    };
  }

  public async updatePinMedia(
    input: UpdatePinMediaInput
  ): Promise<PinDetailRecord | null> {
    const db = this.database.getDb();
    const now = Date.now();

    const updateSet: Record<string, unknown> = { updatedAt: now };
    if (input.gamePhotoUrl !== undefined) {
      updateSet.gamePhotoUrl = input.gamePhotoUrl;
    }
    if (input.realPhotoUrl !== undefined) {
      updateSet.realPhotoUrl = input.realPhotoUrl;
    }
    if (input.screenshotUrl !== undefined) {
      updateSet.screenshotUrl = input.screenshotUrl;
    }
    if (input.updatedByUserId !== undefined) {
      updateSet.updatedByUserId = input.updatedByUserId;
    }

    await db.update(pins).set(updateSet).where(eq(pins.slug, input.slug));
    return this.findPublishedBySlug(input.slug);
  }

  public async listAdminPins(
    filter?: AdminPinListFilter
  ): Promise<PaginatedResult<AdminPinRecord>> {
    const db = this.database.getDb();
    const limit = Math.max(1, Math.min(filter?.limit ?? 50, 200));
    const offset = Math.max(0, filter?.offset ?? 0);

    const conditions: SQL[] = [];
    if (filter?.status && filter.status !== "ALL") {
      conditions.push(eq(pins.status, filter.status));
    }
    if (filter?.categorySlug) {
      conditions.push(eq(categories.slug, filter.categorySlug));
    }
    if (filter?.regionSlug) {
      conditions.push(eq(regions.slug, filter.regionSlug));
    }
    const q = filter?.query?.trim();
    if (q) {
      const escaped = `%${escapeLikePattern(q)}%`;
      conditions.push(
        or(
          ilike(pins.titlePt, escaped),
          ilike(pins.titleEn, escaped),
          ilike(pins.slug, escaped)
        ) as SQL
      );
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const approvedVideoCounts = db
      .select({
        pinId: pinVideos.pinId,
        videoCount: sql<number>`COUNT(*)::int`.as("video_count"),
      })
      .from(pinVideos)
      .where(eq(pinVideos.status, "approved"))
      .groupBy(pinVideos.pinId)
      .as("admin_video_counts");

    const [rows, [countRow]] = await Promise.all([
      db
        .select({
          id: pins.id,
          slug: pins.slug,
          titlePt: pins.titlePt,
          titleEn: pins.titleEn,
          descriptionPt: pins.descriptionPt,
          howToReachPt: pins.howToReachPt,
          floridaRefPt: pins.floridaRefPt,
          screenshotUrl: pins.screenshotUrl,
          gamePhotoUrl: pins.gamePhotoUrl,
          realPhotoUrl: pins.realPhotoUrl,
          categorySlug: categories.slug,
          categoryNamePt: categories.namePt,
          iconKey: categories.iconKey,
          colorHex: categories.colorHex,
          regionSlug: regions.slug,
          regionNamePt: regions.namePt,
          neighborhoodSlug: neighborhoods.slug,
          neighborhoodNamePt: neighborhoods.namePt,
          x: pins.x,
          y: pins.y,
          elevationHint: pins.elevationHint,
          verified: pins.verified,
          isTrackable: pins.isTrackable,
          isMissable: pins.isMissable,
          status: pins.status,
          createdAt: pins.createdAt,
          updatedAt: pins.updatedAt,
          videoCount: sql<number>`COALESCE(${approvedVideoCounts.videoCount}, 0)`,
        })
        .from(pins)
        .innerJoin(categories, eq(pins.categoryId, categories.id))
        .leftJoin(regions, eq(pins.regionId, regions.id))
        .leftJoin(neighborhoods, eq(pins.neighborhoodId, neighborhoods.id))
        .leftJoin(approvedVideoCounts, eq(approvedVideoCounts.pinId, pins.id))
        .where(whereClause)
        .orderBy(desc(pins.id))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: sql<number>`COUNT(*)::int` })
        .from(pins)
        .innerJoin(categories, eq(pins.categoryId, categories.id))
        .leftJoin(regions, eq(pins.regionId, regions.id))
        .where(whereClause),
    ]);

    return {
      items: rows.map((row) => ({
        ...row,
        hasVideo: Number(row.videoCount) > 0,
        videoCount: Number(row.videoCount),
      })),
      total: Number(countRow?.total ?? 0),
      limit,
      offset,
    };
  }

  public async createPin(input: CreateAdminPinInput): Promise<PinDetailRecord> {
    const db = this.database.getDb();
    const now = Date.now();

    const [[catRow], regionRows] = await Promise.all([
      db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.slug, input.categorySlug))
        .limit(1),
      input.regionSlug
        ? db
            .select({ id: regions.id })
            .from(regions)
            .where(eq(regions.slug, input.regionSlug))
            .limit(1)
        : Promise.resolve([]),
    ]);

    if (!catRow) {
      throw new Error(`Category not found: ${input.categorySlug}`);
    }

    const [created] = await db
      .insert(pins)
      .values({
        slug: input.slug,
        titlePt: input.titlePt,
        titleEn: input.titleEn ?? null,
        descriptionPt: input.descriptionPt ?? null,
        howToReachPt: input.howToReachPt ?? null,
        floridaRefPt: input.floridaRefPt ?? null,
        categoryId: catRow.id,
        regionId: regionRows[0]?.id ?? null,
        x: input.x,
        y: input.y,
        elevationHint: input.elevationHint ?? "ground",
        status: input.status ?? "published",
        verified: input.verified ?? false,
        screenshotUrl: input.screenshotUrl ?? null,
        gamePhotoUrl: input.gamePhotoUrl ?? null,
        realPhotoUrl: input.realPhotoUrl ?? null,
        createdByUserId: input.createdByUserId ?? null,
        updatedByUserId: input.createdByUserId ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: pins.id });

    if (!created) {
      throw new Error("Failed to insert pin.");
    }

    const detail = await this.findDetailByWhere(eq(pins.id, created.id));
    if (!detail) {
      throw new Error("Created pin not found.");
    }
    return detail;
  }

  public async updatePin(
    id: number,
    input: UpdateAdminPinInput
  ): Promise<PinDetailRecord | null> {
    const db = this.database.getDb();
    const now = Date.now();

    const updateSet: Partial<typeof pins.$inferInsert> = {
      updatedAt: now,
    };

    if (input.titlePt !== undefined) updateSet.titlePt = input.titlePt;
    if (input.titleEn !== undefined) updateSet.titleEn = input.titleEn;
    if (input.descriptionPt !== undefined) updateSet.descriptionPt = input.descriptionPt;
    if (input.howToReachPt !== undefined) updateSet.howToReachPt = input.howToReachPt;
    if (input.floridaRefPt !== undefined) updateSet.floridaRefPt = input.floridaRefPt;
    if (input.x !== undefined) updateSet.x = input.x;
    if (input.y !== undefined) updateSet.y = input.y;
    if (input.elevationHint !== undefined) updateSet.elevationHint = input.elevationHint;
    if (input.status !== undefined) updateSet.status = input.status;
    if (input.verified !== undefined) updateSet.verified = input.verified;
    if (input.screenshotUrl !== undefined) updateSet.screenshotUrl = input.screenshotUrl;
    if (input.gamePhotoUrl !== undefined) updateSet.gamePhotoUrl = input.gamePhotoUrl;
    if (input.realPhotoUrl !== undefined) updateSet.realPhotoUrl = input.realPhotoUrl;
    if (input.updatedByUserId !== undefined) {
      updateSet.updatedByUserId = input.updatedByUserId;
    }

    if (input.categorySlug !== undefined) {
      const [catRow] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.slug, input.categorySlug))
        .limit(1);
      if (!catRow) {
        throw new Error(`Category not found: ${input.categorySlug}`);
      }
      updateSet.categoryId = catRow.id;
    }

    if (input.regionSlug !== undefined) {
      if (input.regionSlug === null) {
        updateSet.regionId = null;
      } else {
        const [regRow] = await db
          .select({ id: regions.id })
          .from(regions)
          .where(eq(regions.slug, input.regionSlug))
          .limit(1);
        updateSet.regionId = regRow?.id ?? null;
      }
    }

    const updated = await db
      .update(pins)
      .set(updateSet)
      .where(eq(pins.id, id))
      .returning({ id: pins.id });

    if (!updated[0]) return null;
    return this.findDetailByWhere(eq(pins.id, id));
  }

  public async archivePin(
    id: number,
    updatedByUserId?: number | null
  ): Promise<boolean> {
    const updated = await this.database
      .getDb()
      .update(pins)
      .set({
        status: "archived",
        updatedByUserId: updatedByUserId ?? null,
        updatedAt: Date.now(),
      })
      .where(eq(pins.id, id))
      .returning({ id: pins.id });
    return updated.length > 0;
  }

  public async deletePinHard(id: number): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(pins)
      .where(eq(pins.id, id))
      .returning({ id: pins.id });
    return deleted.length > 0;
  }
}
