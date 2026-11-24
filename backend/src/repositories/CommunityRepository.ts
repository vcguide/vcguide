import { and, desc, eq, or, sql } from "drizzle-orm";
import type {
  CreateNewPinSubmissionInput,
  CreatePinPhotoSubmissionInput,
  CreatePinVideoInput,
  ICommunityRepository,
  PinSubmissionRecord,
  PinTipRecord,
  PinVideoRecord,
  PublicUserProfileRecord,
} from "../domain/interfaces/index.js";
import type { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import {
  categories,
  pins,
  pinSubmissions,
  pinTips,
  pinVideos,
  regions,
  roles,
  userChecklists,
  users,
} from "../infrastructure/database/schema.js";

/**
 * Drizzle/PostgreSQL implementation of `ICommunityRepository` for video guides,
 * community photo submissions with author credit, moderation review, and public user profiles.
 */
export class CommunityRepository implements ICommunityRepository {
  private readonly database: PostgresDatabase;

  constructor(database: PostgresDatabase) {
    this.database = database;
  }

  public async createVideoWithSubmission(input: CreatePinVideoInput): Promise<{
    video: PinVideoRecord;
    submissionId: number;
    status: "approved" | "pending";
  }> {
    const now = Date.now();
    return this.database.withTransaction(async (tx) => {
      const [insertedVideo] = await tx
        .insert(pinVideos)
        .values({
          pinId: input.pinId,
          provider: input.provider,
          videoId: input.videoId,
          originalUrl: input.originalUrl,
          startSeconds: input.startSeconds,
          titlePt: input.titlePt,
          creatorName: input.creatorName,
          creatorChannelUrl: input.creatorChannelUrl,
          thumbnailUrl: input.thumbnailUrl,
          status: input.status,
          votesCount: 1,
          submittedByUserId: input.submittedByUserId,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      if (!insertedVideo) {
        throw new Error("Failed to insert pin video record.");
      }

      const [insertedSubmission] = await tx
        .insert(pinSubmissions)
        .values({
          targetPinId: input.pinId,
          submissionType: "video_guide",
          payload: {
            pinVideoId: insertedVideo.id,
            provider: input.provider,
            videoId: input.videoId,
            originalUrl: input.originalUrl,
            startSeconds: input.startSeconds,
            titlePt: input.titlePt,
            creatorName: input.creatorName,
          },
          status: input.status,
          submittedByUserId: input.submittedByUserId,
          reviewedByUserId:
            input.status === "approved" ? input.submittedByUserId : null,
          createdAt: now,
          reviewedAt: input.status === "approved" ? now : null,
        })
        .returning({ id: pinSubmissions.id });

      return {
        video: {
          id: insertedVideo.id,
          provider: insertedVideo.provider,
          videoId: insertedVideo.videoId,
          originalUrl: insertedVideo.originalUrl,
          startSeconds: insertedVideo.startSeconds,
          titlePt: insertedVideo.titlePt,
          creatorName: insertedVideo.creatorName,
          creatorChannelUrl: insertedVideo.creatorChannelUrl,
          thumbnailUrl: insertedVideo.thumbnailUrl,
          votesCount: insertedVideo.votesCount,
        },
        submissionId: insertedSubmission?.id ?? 0,
        status: input.status,
      };
    });
  }

  public async createPhotoSubmission(
    input: CreatePinPhotoSubmissionInput
  ): Promise<{
    submissionId: number;
    status: "approved" | "pending";
    kind: "game" | "real";
    photoUrl: string;
  }> {
    const now = Date.now();
    return this.database.withTransaction(async (tx) => {
      if (input.status === "approved") {
        await tx
          .update(pins)
          .set(
            input.kind === "game"
              ? {
                  gamePhotoUrl: input.photoUrl,
                  gamePhotoAuthorId: input.submittedByUserId,
                  updatedByUserId: input.submittedByUserId,
                  updatedAt: now,
                }
              : {
                  realPhotoUrl: input.photoUrl,
                  realPhotoAuthorId: input.submittedByUserId,
                  updatedByUserId: input.submittedByUserId,
                  updatedAt: now,
                }
          )
          .where(eq(pins.id, input.pinId));
      }

      const [inserted] = await tx
        .insert(pinSubmissions)
        .values({
          targetPinId: input.pinId,
          submissionType: "pin_photo",
          payload: {
            kind: input.kind,
            photoUrl: input.photoUrl,
          },
          status: input.status,
          submittedByUserId: input.submittedByUserId,
          reviewedByUserId:
            input.status === "approved" ? input.submittedByUserId : null,
          createdAt: now,
          reviewedAt: input.status === "approved" ? now : null,
        })
        .returning({ id: pinSubmissions.id });

      return {
        submissionId: inserted?.id ?? 0,
        status: input.status,
        kind: input.kind,
        photoUrl: input.photoUrl,
      };
    });
  }

  public async createNewPinSubmission(
    input: CreateNewPinSubmissionInput
  ): Promise<{ submissionId: number; status: "pending" }> {
    const now = Date.now();
    const db = this.database.getDb();
    const [inserted] = await db
      .insert(pinSubmissions)
      .values({
        targetPinId: null,
        submissionType: "new_pin",
        payload: {
          titlePt: input.titlePt,
          categorySlug: input.categorySlug,
          regionSlug: input.regionSlug ?? null,
          descriptionPt: input.descriptionPt ?? null,
          x: input.x,
          y: input.y,
        },
        status: "pending",
        submittedByUserId: input.submittedByUserId,
        reviewedByUserId: null,
        createdAt: now,
        reviewedAt: null,
      })
      .returning({ id: pinSubmissions.id });

    return {
      submissionId: inserted?.id ?? 0,
      status: "pending",
    };
  }

  public async publishDirectPin(input: {
    titlePt: string;
    categorySlug: string;
    regionSlug?: string | null;
    descriptionPt?: string | null;
    x: number;
    y: number;
  }): Promise<{ pinId: number; pinSlug: string }> {
    const now = Date.now();
    const db = this.database.getDb();

    const [catRow] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, input.categorySlug))
      .limit(1);
    const resolvedCat =
      catRow ?? (await db.select({ id: categories.id }).from(categories).limit(1))[0];
    if (!resolvedCat) {
      throw new Error("Nenhuma categoria configurada no banco.");
    }

    let regionId: number | null = null;
    if (input.regionSlug) {
      const [regRow] = await db
        .select({ id: regions.id })
        .from(regions)
        .where(eq(regions.slug, input.regionSlug))
        .limit(1);
      regionId = regRow?.id ?? null;
    }

    const baseSlug = input.titlePt
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 72);
    const uniqueSlug = `custom-${baseSlug || "local"}-${now}`;

    const [created] = await db
      .insert(pins)
      .values({
        slug: uniqueSlug,
        categoryId: resolvedCat.id,
        regionId,
        titlePt: input.titlePt,
        descriptionPt: input.descriptionPt ?? null,
        x: input.x,
        y: input.y,
        status: "published",
        verified: true,
        createdByUserId: null,
        updatedByUserId: null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: pins.id, slug: pins.slug });

    return {
      pinId: created?.id ?? 0,
      pinSlug: created?.slug ?? uniqueSlug,
    };
  }

  public async incrementVideoVotes(videoId: number): Promise<{
    videoId: number;
    pinSlug: string;
    votesCount: number;
  } | null> {
    const db = this.database.getDb();
    const now = Date.now();
    const updated = await db
      .update(pinVideos)
      .set({
        votesCount: sql`${pinVideos.votesCount} + 1`,
        updatedAt: now,
      })
      .where(eq(pinVideos.id, videoId))
      .returning({
        id: pinVideos.id,
        pinId: pinVideos.pinId,
        votesCount: pinVideos.votesCount,
      });

    const row = updated[0];
    if (!row) return null;

    const pinRows = await db
      .select({ slug: pins.slug })
      .from(pins)
      .where(eq(pins.id, row.pinId))
      .limit(1);

    return {
      videoId: row.id,
      pinSlug: pinRows[0]?.slug ?? "",
      votesCount: row.votesCount,
    };
  }

  public async listSubmissions(status?: string): Promise<PinSubmissionRecord[]> {
    const db = this.database.getDb();
    const baseQuery = db
      .select({
        id: pinSubmissions.id,
        targetPinId: pinSubmissions.targetPinId,
        targetPinSlug: pins.slug,
        targetPinTitlePt: pins.titlePt,
        submissionType: pinSubmissions.submissionType,
        payload: pinSubmissions.payload,
        status: pinSubmissions.status,
        moderatorNotes: pinSubmissions.moderatorNotes,
        submittedByUserId: pinSubmissions.submittedByUserId,
        submittedByUsername: users.username,
        reviewedByUserId: pinSubmissions.reviewedByUserId,
        createdAt: pinSubmissions.createdAt,
        reviewedAt: pinSubmissions.reviewedAt,
      })
      .from(pinSubmissions)
      .leftJoin(pins, eq(pinSubmissions.targetPinId, pins.id))
      .leftJoin(users, eq(pinSubmissions.submittedByUserId, users.id));

    const rows = status
      ? await baseQuery
          .where(eq(pinSubmissions.status, status))
          .orderBy(desc(pinSubmissions.createdAt))
          .limit(100)
      : await baseQuery.orderBy(desc(pinSubmissions.createdAt)).limit(100);

    return rows.map((r) => ({
      ...r,
      payload: r.payload ?? {},
    }));
  }

  public async listUserSubmissions(
    userId: number
  ): Promise<PinSubmissionRecord[]> {
    const db = this.database.getDb();
    const rows = await db
      .select({
        id: pinSubmissions.id,
        targetPinId: pinSubmissions.targetPinId,
        targetPinSlug: pins.slug,
        targetPinTitlePt: pins.titlePt,
        submissionType: pinSubmissions.submissionType,
        payload: pinSubmissions.payload,
        status: pinSubmissions.status,
        moderatorNotes: pinSubmissions.moderatorNotes,
        submittedByUserId: pinSubmissions.submittedByUserId,
        submittedByUsername: users.username,
        reviewedByUserId: pinSubmissions.reviewedByUserId,
        createdAt: pinSubmissions.createdAt,
        reviewedAt: pinSubmissions.reviewedAt,
      })
      .from(pinSubmissions)
      .leftJoin(pins, eq(pinSubmissions.targetPinId, pins.id))
      .leftJoin(users, eq(pinSubmissions.submittedByUserId, users.id))
      .where(eq(pinSubmissions.submittedByUserId, userId))
      .orderBy(desc(pinSubmissions.createdAt))
      .limit(50);

    return rows.map((r) => ({
      ...r,
      payload: r.payload ?? {},
    }));
  }

  public async reviewSubmission(input: {
    submissionId: number;
    decision: "approved" | "rejected";
    reviewerUserId: number;
    moderatorNotes?: string | null;
  }): Promise<{
    submission: PinSubmissionRecord;
    affectedPinSlug: string | null;
  } | null> {
    const now = Date.now();
    return this.database.withTransaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(pinSubmissions)
        .where(eq(pinSubmissions.id, input.submissionId))
        .limit(1);

      const existing = existingRows[0];
      if (!existing) return null;

      await tx
        .update(pinSubmissions)
        .set({
          status: input.decision,
          moderatorNotes: input.moderatorNotes ?? null,
          reviewedByUserId: input.reviewerUserId,
          reviewedAt: now,
        })
        .where(eq(pinSubmissions.id, input.submissionId));

      const pinVideoId = Number(existing.payload?.pinVideoId);
      if (
        existing.submissionType === "video_guide" &&
        Number.isInteger(pinVideoId) &&
        pinVideoId > 0
      ) {
        await tx
          .update(pinVideos)
          .set({
            status: input.decision,
            updatedAt: now,
          })
          .where(eq(pinVideos.id, pinVideoId));
      }

      if (
        existing.submissionType === "pin_photo" &&
        input.decision === "approved" &&
        existing.targetPinId
      ) {
        const kind = existing.payload?.kind === "real" ? "real" : "game";
        const photoUrl = String(existing.payload?.photoUrl ?? "").trim();
        if (photoUrl) {
          await tx
            .update(pins)
            .set(
              kind === "game"
                ? {
                    gamePhotoUrl: photoUrl,
                    gamePhotoAuthorId: existing.submittedByUserId,
                    updatedByUserId: input.reviewerUserId,
                    updatedAt: now,
                  }
                : {
                    realPhotoUrl: photoUrl,
                    realPhotoAuthorId: existing.submittedByUserId,
                    updatedByUserId: input.reviewerUserId,
                    updatedAt: now,
                  }
            )
            .where(eq(pins.id, existing.targetPinId));
        }
      }

      let affectedPinSlug: string | null = null;
      let targetPinTitlePt: string | null = null;
      let resolvedTargetPinId: number | null = existing.targetPinId;

      if (
        existing.submissionType === "new_pin" &&
        input.decision === "approved" &&
        !existing.targetPinId
      ) {
        const titlePt = String(existing.payload?.titlePt ?? "").trim();
        const categorySlug = String(existing.payload?.categorySlug ?? "").trim();
        const regionSlug = existing.payload?.regionSlug
          ? String(existing.payload.regionSlug).trim()
          : null;
        const descriptionPt = existing.payload?.descriptionPt
          ? String(existing.payload.descriptionPt).trim()
          : null;
        const x = Number(existing.payload?.x ?? 0);
        const y = Number(existing.payload?.y ?? 0);

        const [catRow] = categorySlug
          ? await tx
              .select({ id: categories.id })
              .from(categories)
              .where(eq(categories.slug, categorySlug))
              .limit(1)
          : [];
        const fallbackCat = catRow
          ? catRow
          : (await tx.select({ id: categories.id }).from(categories).limit(1))[0];

        if (fallbackCat && titlePt) {
          let regionId: number | null = null;
          if (regionSlug) {
            const [regRow] = await tx
              .select({ id: regions.id })
              .from(regions)
              .where(eq(regions.slug, regionSlug))
              .limit(1);
            regionId = regRow?.id ?? null;
          }

          const baseSlug = titlePt
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 80);
          const uniqueSlug = `community-${baseSlug || "local"}-${existing.id}`;

          const [createdPin] = await tx
            .insert(pins)
            .values({
              slug: uniqueSlug,
              categoryId: fallbackCat.id,
              regionId,
              titlePt,
              descriptionPt,
              x: Number.isFinite(x) ? x : 0,
              y: Number.isFinite(y) ? y : 0,
              status: "published",
              verified: true,
              createdByUserId: existing.submittedByUserId,
              updatedByUserId: input.reviewerUserId,
              createdAt: now,
              updatedAt: now,
            })
            .returning({ id: pins.id, slug: pins.slug, titlePt: pins.titlePt });

          if (createdPin) {
            resolvedTargetPinId = createdPin.id;
            affectedPinSlug = createdPin.slug;
            targetPinTitlePt = createdPin.titlePt;
            await tx
              .update(pinSubmissions)
              .set({ targetPinId: createdPin.id })
              .where(eq(pinSubmissions.id, existing.id));
          }
        }
      }

      if (resolvedTargetPinId && !affectedPinSlug) {
        const pinRows = await tx
          .select({ slug: pins.slug, titlePt: pins.titlePt })
          .from(pins)
          .where(eq(pins.id, resolvedTargetPinId))
          .limit(1);
        affectedPinSlug = pinRows[0]?.slug ?? null;
        targetPinTitlePt = pinRows[0]?.titlePt ?? null;
      }

      return {
        submission: {
          id: existing.id,
          targetPinId: resolvedTargetPinId,
          targetPinSlug: affectedPinSlug,
          targetPinTitlePt,
          submissionType: existing.submissionType,
          payload: existing.payload ?? {},
          status: input.decision,
          moderatorNotes: input.moderatorNotes ?? null,
          submittedByUserId: existing.submittedByUserId,
          submittedByUsername: null,
          reviewedByUserId: input.reviewerUserId,
          createdAt: existing.createdAt,
          reviewedAt: now,
        },
        affectedPinSlug,
      };
    });
  }

  public async getPublicUserProfile(
    username: string
  ): Promise<PublicUserProfileRecord | null> {
    const db = this.database.getDb();
    const cleanHandle = username.replace(/^@+/, "").trim().toLowerCase();
    if (!cleanHandle) return null;

    const userRows = await db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        plan: users.plan,
        createdAt: users.createdAt,
        roleCode: roles.code,
        roleNamePt: roles.namePt,
        rolePrefix: roles.prefix,
        roleColorHex: roles.colorHex,
      })
      .from(users)
      .leftJoin(roles, eq(users.roleId, roles.id))
      .where(sql`LOWER(${users.username}) = ${cleanHandle}`)
      .limit(1);

    const userRow = userRows[0];
    if (!userRow) return null;

    const [foundCountRow] = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(userChecklists)
      .where(eq(userChecklists.userId, userRow.id));

    const [totalPinsRow] = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(pins)
      .where(eq(pins.status, "published"));

    const [photosCountRow] = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(pins)
      .where(
        or(
          eq(pins.gamePhotoAuthorId, userRow.id),
          eq(pins.realPhotoAuthorId, userRow.id)
        )
      );

    const [videosCountRow] = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(pinVideos)
      .where(
        and(
          eq(pinVideos.submittedByUserId, userRow.id),
          eq(pinVideos.status, "approved")
        )
      );

    const recentPhotoPins = await db
      .select({
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
        categorySlug: categories.slug,
        regionSlug: regions.slug,
        updatedAt: pins.updatedAt,
      })
      .from(pins)
      .innerJoin(categories, eq(pins.categoryId, categories.id))
      .leftJoin(regions, eq(pins.regionId, regions.id))
      .where(
        or(
          eq(pins.gamePhotoAuthorId, userRow.id),
          eq(pins.realPhotoAuthorId, userRow.id)
        )
      )
      .orderBy(desc(pins.updatedAt))
      .limit(10);

    const recentVideos = await db
      .select({
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
        categorySlug: categories.slug,
        regionSlug: regions.slug,
        titlePt: pinVideos.titlePt,
        createdAt: pinVideos.createdAt,
      })
      .from(pinVideos)
      .innerJoin(pins, eq(pinVideos.pinId, pins.id))
      .innerJoin(categories, eq(pins.categoryId, categories.id))
      .leftJoin(regions, eq(pins.regionId, regions.id))
      .where(
        and(
          eq(pinVideos.submittedByUserId, userRow.id),
          eq(pinVideos.status, "approved")
        )
      )
      .orderBy(desc(pinVideos.createdAt))
      .limit(10);

    const foundPinsCount = Number(foundCountRow?.count ?? 0);
    const totalPinsCount = Number(totalPinsRow?.count ?? 2546);
    const completionPercent =
      totalPinsCount > 0
        ? Math.min(100, Math.round((foundPinsCount / totalPinsCount) * 1000) / 10)
        : 0;

    const recentContributions = [
      ...recentPhotoPins.map((p) => ({
        type: "photo" as const,
        pinSlug: p.pinSlug,
        pinTitlePt: p.pinTitlePt,
        categorySlug: p.categorySlug,
        regionSlug: p.regionSlug,
        label: "Foto aprovada",
        createdAt: p.updatedAt,
      })),
      ...recentVideos.map((v) => ({
        type: "video" as const,
        pinSlug: v.pinSlug,
        pinTitlePt: v.pinTitlePt,
        categorySlug: v.categorySlug,
        regionSlug: v.regionSlug,
        label: v.titlePt,
        createdAt: v.createdAt,
      })),
    ]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 12);

    return {
      id: userRow.id,
      username: userRow.username,
      displayName: userRow.displayName,
      avatarUrl: userRow.avatarUrl,
      plan: userRow.plan,
      createdAt: userRow.createdAt,
      role: userRow.roleCode
        ? {
            code: userRow.roleCode,
            namePt: userRow.roleNamePt ?? userRow.roleCode,
            prefix: userRow.rolePrefix ?? "",
            colorHex: userRow.roleColorHex ?? "#94a3b8",
          }
        : null,
      stats: {
        foundPinsCount,
        totalPinsCount,
        completionPercent,
        approvedPhotosCount: Number(photosCountRow?.count ?? 0),
        approvedVideosCount: Number(videosCountRow?.count ?? 0),
      },
      recentContributions,
    };
  }

  public async listPinTips(pinId: number): Promise<PinTipRecord[]> {
    const db = this.database.getDb();
    const rows = await db
      .select({
        id: pinTips.id,
        pinId: pinTips.pinId,
        content: pinTips.content,
        votesCount: pinTips.votesCount,
        authorUsername: users.username,
        createdAt: pinTips.createdAt,
      })
      .from(pinTips)
      .leftJoin(users, eq(pinTips.userId, users.id))
      .where(and(eq(pinTips.pinId, pinId), eq(pinTips.status, "approved")))
      .orderBy(desc(pinTips.votesCount), desc(pinTips.createdAt))
      .limit(20);
    return rows;
  }

  public async createPinTip(input: {
    pinId: number;
    userId: number;
    content: string;
  }): Promise<PinTipRecord> {
    const db = this.database.getDb();
    const now = Date.now();
    const [inserted] = await db
      .insert(pinTips)
      .values({
        pinId: input.pinId,
        userId: input.userId,
        content: input.content,
        votesCount: 1,
        status: "approved",
        createdAt: now,
      })
      .returning();

    const [userRow] = await db
      .select({ username: users.username })
      .from(users)
      .where(eq(users.id, input.userId))
      .limit(1);

    return {
      id: inserted?.id ?? 0,
      pinId: input.pinId,
      content: input.content,
      votesCount: 1,
      authorUsername: userRow?.username ?? null,
      createdAt: now,
    };
  }

  public async incrementTipVotes(
    tipId: number
  ): Promise<{ tipId: number; votesCount: number } | null> {
    const db = this.database.getDb();
    const updated = await db
      .update(pinTips)
      .set({
        votesCount: sql`${pinTips.votesCount} + 1`,
      })
      .where(eq(pinTips.id, tipId))
      .returning({
        id: pinTips.id,
        votesCount: pinTips.votesCount,
      });

    const row = updated[0];
    if (!row) return null;
    return { tipId: row.id, votesCount: row.votesCount };
  }
}
