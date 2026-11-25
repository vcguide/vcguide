import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type {
  CategoryCountRecord,
  IPinRepository,
  PinDetailRecord,
  PinSummaryRecord,
  RegionCountRecord,
  UpdatePinMediaInput,
} from "../domain/interfaces/index.js";
import type { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import {
  categories,
  pins,
  pinVideos,
  regions,
  users,
} from "../infrastructure/database/schema.js";

/**
 * Drizzle/PostgreSQL implementation of `IPinRepository`.
 * Keeps all SQL queries isolated from Controllers and Services.
 */
export class PinRepository implements IPinRepository {
  private readonly database: PostgresDatabase;

  constructor(database: PostgresDatabase) {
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
        x: pins.x,
        y: pins.y,
        elevationHint: pins.elevationHint,
        verified: pins.verified,
        videoCount: sql<number>`COALESCE(${approvedVideoCounts.videoCount}, 0)`,
      })
      .from(pins)
      .innerJoin(categories, eq(pins.categoryId, categories.id))
      .leftJoin(regions, eq(pins.regionId, regions.id))
      .leftJoin(approvedVideoCounts, eq(approvedVideoCounts.pinId, pins.id))
      .where(eq(pins.status, "published"))
      .orderBy(pins.id);

    return rows.map((row) => ({
      ...row,
      hasVideo: Number(row.videoCount) > 0,
      videoCount: Number(row.videoCount),
    }));
  }

  public async findPublishedBySlug(slug: string): Promise<PinDetailRecord | null> {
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
        x: pins.x,
        y: pins.y,
        elevationHint: pins.elevationHint,
        verified: pins.verified,
        createdAt: pins.createdAt,
        updatedAt: pins.updatedAt,
      })
      .from(pins)
      .innerJoin(categories, eq(pins.categoryId, categories.id))
      .leftJoin(regions, eq(pins.regionId, regions.id))
      .where(and(eq(pins.slug, slug), eq(pins.status, "published")))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    const videoRows = await db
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
      .orderBy(desc(pinVideos.votesCount), pinVideos.id);

    const authorIds = [
      ...new Set(
        [row.gamePhotoAuthorId, row.realPhotoAuthorId].filter(
          (id): id is number => typeof id === "number" && id > 0
        )
      ),
    ];
    const authorNameById = new Map<number, string>();
    if (authorIds.length > 0) {
      const authorRows = await db
        .select({ id: users.id, username: users.username })
        .from(users)
        .where(inArray(users.id, authorIds));
      for (const a of authorRows) {
        authorNameById.set(a.id, a.username);
      }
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
}
