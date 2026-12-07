import { and, desc, eq, or, sql, type SQL } from "drizzle-orm";
import type {
  CreateNewPinSubmissionInput,
  CreatePinPhotoSubmissionInput,
  CreatePinVideoInput,
  IAppDatabase,
  ICommunityRepository,
  PaginatedResult,
  PinSubmissionRecord,
  PinTipRecord,
  PinVideoRecord,
  PublicUserProfileRecord,
} from "../domain/interfaces/index.js";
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
  userTipVotes,
  userVideoVotes,
} from "../infrastructure/database/schema.js";

export class CommunityRepository implements ICommunityRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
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
        throw new Error("Failed to insert pin video.");
      }

      const [submission] = await tx
        .insert(pinSubmissions)
        .values({
          targetPinId: input.pinId,
          submissionType: "video",
          payload: {
            pinVideoId: insertedVideo.id,
            provider: input.provider,
            videoId: input.videoId,
            originalUrl: input.originalUrl,
            startSeconds: input.startSeconds,
            titlePt: input.titlePt,
            creatorName: input.creatorName,
            creatorChannelUrl: input.creatorChannelUrl,
            thumbnailUrl: input.thumbnailUrl,
          },
          status: input.status,
          submittedByUserId: input.submittedByUserId,
          reviewedByUserId:
            input.status === "approved" ? input.submittedByUserId : null,
          reviewedAt: input.status === "approved" ? now : null,
          createdAt: now,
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
        submissionId: submission?.id ?? 0,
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

      const [submission] = await tx
        .insert(pinSubmissions)
        .values({
          targetPinId: input.pinId,
          submissionType: "photo",
          payload: {
            kind: input.kind,
            photoUrl: input.photoUrl,
          },
          status: input.status,
          submittedByUserId: input.submittedByUserId,
          reviewedByUserId:
            input.status === "approved" ? input.submittedByUserId : null,
          reviewedAt: input.status === "approved" ? now : null,
          createdAt: now,
        })
        .returning({ id: pinSubmissions.id });

      return {
        submissionId: submission?.id ?? 0,
        status: input.status,
        kind: input.kind,
        photoUrl: input.photoUrl,
      };
    });
  }

  public async createNewPinSubmission(
    input: CreateNewPinSubmissionInput
  ): Promise<{ submissionId: number; status: "pending" }> {
    const db = this.database.getDb();
    const now = Date.now();
    const [submission] = await db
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
        createdAt: now,
      })
      .returning({ id: pinSubmissions.id });

    return {
      submissionId: submission?.id ?? 0,
      status: "pending",
    };
  }

  public async publishDirectPin(input: {
    slug: string;
    titlePt: string;
    categorySlug: string;
    regionSlug?: string | null;
    descriptionPt?: string | null;
    x: number;
    y: number;
    createdByUserId?: number | null;
  }): Promise<{ pinId: number; pinSlug: string }> {
    const db = this.database.getDb();
    const now = Date.now();

    const [catRow] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, input.categorySlug))
      .limit(1);

    if (!catRow) {
      throw new Error(`Category not found: ${input.categorySlug}`);
    }

    const regionRows = input.regionSlug
      ? await db
          .select({ id: regions.id })
          .from(regions)
          .where(eq(regions.slug, input.regionSlug))
          .limit(1)
      : [];

    const [created] = await db
      .insert(pins)
      .values({
        slug: input.slug,
        titlePt: input.titlePt,
        titleEn: input.titlePt,
        descriptionPt: input.descriptionPt ?? null,
        categoryId: catRow.id,
        regionId: regionRows[0]?.id ?? null,
        x: input.x,
        y: input.y,
        elevationHint: "ground",
        status: "published",
        verified: true,
        createdByUserId: input.createdByUserId ?? null,
        updatedByUserId: input.createdByUserId ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: pins.id, slug: pins.slug });

    return {
      pinId: created?.id ?? 0,
      pinSlug: created?.slug ?? input.slug,
    };
  }

  public async incrementVideoVotes(
    videoId: number,
    userId?: number
  ): Promise<{ videoId: number; pinSlug: string; votesCount: number } | null> {
    const now = Date.now();
    return this.database.withTransaction(async (tx) => {
      const [existingVideo] = await tx
        .select({
          id: pinVideos.id,
          pinId: pinVideos.pinId,
          votesCount: pinVideos.votesCount,
        })
        .from(pinVideos)
        .where(eq(pinVideos.id, videoId))
        .limit(1);

      if (!existingVideo) return null;

      let votesCount = existingVideo.votesCount;
      let shouldIncrement = true;

      if (userId) {
        const insertedVote = await tx
          .insert(userVideoVotes)
          .values({
            userId,
            videoId,
            createdAt: now,
          })
          .onConflictDoNothing({
            target: [userVideoVotes.userId, userVideoVotes.videoId],
          })
          .returning({ id: userVideoVotes.id });
        shouldIncrement = insertedVote.length > 0;
      }

      if (shouldIncrement) {
        const [updated] = await tx
          .update(pinVideos)
          .set({
            votesCount: sql`${pinVideos.votesCount} + 1`,
            updatedAt: now,
          })
          .where(eq(pinVideos.id, videoId))
          .returning({ votesCount: pinVideos.votesCount });

        if (updated) {
          votesCount = updated.votesCount;
        }
      }

      const [pinRow] = await tx
        .select({ slug: pins.slug })
        .from(pins)
        .where(eq(pins.id, existingVideo.pinId))
        .limit(1);

      return {
        videoId: existingVideo.id,
        pinSlug: pinRow?.slug ?? "",
        votesCount,
      };
    });
  }

  public async removeVideoVote(
    videoId: number,
    userId: number
  ): Promise<{ videoId: number; pinSlug: string; votesCount: number } | null> {
    const now = Date.now();
    return this.database.withTransaction(async (tx) => {
      const [existingVideo] = await tx
        .select({
          id: pinVideos.id,
          pinId: pinVideos.pinId,
          votesCount: pinVideos.votesCount,
        })
        .from(pinVideos)
        .where(eq(pinVideos.id, videoId))
        .limit(1);

      if (!existingVideo) return null;

      const removed = await tx
        .delete(userVideoVotes)
        .where(
          and(
            eq(userVideoVotes.userId, userId),
            eq(userVideoVotes.videoId, videoId)
          )
        )
        .returning({ id: userVideoVotes.id });

      let votesCount = existingVideo.votesCount;
      if (removed.length > 0) {
        const [updated] = await tx
          .update(pinVideos)
          .set({
            votesCount: sql`GREATEST(0, ${pinVideos.votesCount} - 1)`,
            updatedAt: now,
          })
          .where(eq(pinVideos.id, videoId))
          .returning({ votesCount: pinVideos.votesCount });
        if (updated) {
          votesCount = updated.votesCount;
        }
      }

      const [pinRow] = await tx
        .select({ slug: pins.slug })
        .from(pins)
        .where(eq(pins.id, existingVideo.pinId))
        .limit(1);

      return {
        videoId: existingVideo.id,
        pinSlug: pinRow?.slug ?? "",
        votesCount,
      };
    });
  }

  public async deleteVideo(
    videoId: number,
    actorUserId: number,
    isModerator: boolean
  ): Promise<{ pinSlug: string } | null> {
    return this.database.withTransaction(async (tx) => {
      const [existing] = await tx
        .select({
          id: pinVideos.id,
          pinId: pinVideos.pinId,
          submittedByUserId: pinVideos.submittedByUserId,
        })
        .from(pinVideos)
        .where(eq(pinVideos.id, videoId))
        .limit(1);

      if (!existing) return null;
      if (!isModerator && existing.submittedByUserId !== actorUserId) {
        return null;
      }

      const [pinRow] = await tx
        .select({ slug: pins.slug })
        .from(pins)
        .where(eq(pins.id, existing.pinId))
        .limit(1);

      await tx.delete(pinVideos).where(eq(pinVideos.id, videoId));
      return { pinSlug: pinRow?.slug ?? "" };
    });
  }

  public async updateVideo(input: {
    videoId: number;
    actorUserId: number;
    isModerator: boolean;
    titlePt?: string;
    creatorName?: string;
    creatorChannelUrl?: string | null;
    startSeconds?: number;
    provider?: string;
    videoIdParsed?: string;
    originalUrl?: string;
    thumbnailUrl?: string | null;
  }): Promise<{ video: PinVideoRecord; pinSlug: string } | "forbidden" | null> {
    return this.database.withTransaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(pinVideos)
        .where(eq(pinVideos.id, input.videoId))
        .limit(1);

      if (!existing) return null;
      if (!input.isModerator && existing.submittedByUserId !== input.actorUserId) {
        return "forbidden";
      }

      const updateSet: Partial<typeof pinVideos.$inferInsert> = {
        updatedAt: Date.now(),
      };
      if (input.titlePt !== undefined) updateSet.titlePt = input.titlePt;
      if (input.creatorName !== undefined) updateSet.creatorName = input.creatorName;
      if (input.creatorChannelUrl !== undefined) {
        updateSet.creatorChannelUrl = input.creatorChannelUrl;
      }
      if (input.startSeconds !== undefined) updateSet.startSeconds = input.startSeconds;
      if (input.provider !== undefined) updateSet.provider = input.provider;
      if (input.videoIdParsed !== undefined) updateSet.videoId = input.videoIdParsed;
      if (input.originalUrl !== undefined) updateSet.originalUrl = input.originalUrl;
      if (input.thumbnailUrl !== undefined) updateSet.thumbnailUrl = input.thumbnailUrl;

      const [updated] = await tx
        .update(pinVideos)
        .set(updateSet)
        .where(eq(pinVideos.id, input.videoId))
        .returning();

      if (!updated) return null;

      const [pinRow] = await tx
        .select({ slug: pins.slug })
        .from(pins)
        .where(eq(pins.id, updated.pinId))
        .limit(1);

      return {
        pinSlug: pinRow?.slug ?? "",
        video: {
          id: updated.id,
          provider: updated.provider,
          videoId: updated.videoId,
          originalUrl: updated.originalUrl,
          startSeconds: updated.startSeconds,
          titlePt: updated.titlePt,
          creatorName: updated.creatorName,
          creatorChannelUrl: updated.creatorChannelUrl,
          thumbnailUrl: updated.thumbnailUrl,
          votesCount: updated.votesCount,
        },
      };
    });
  }

  public async findSubmissionById(
    id: number
  ): Promise<PinSubmissionRecord | null> {
    const rows = await this.database
      .getDb()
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
      .where(eq(pinSubmissions.id, id))
      .limit(1);

    const r = rows[0];
    if (!r) return null;
    return {
      ...r,
      payload: r.payload ?? {},
    };
  }

  public async listSubmissions(status?: string): Promise<PinSubmissionRecord[]> {
    const result = await this.listSubmissionsPaginated({
      status,
      limit: 100,
      offset: 0,
    });
    return result.items;
  }

  public async listSubmissionsPaginated(options?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<PinSubmissionRecord>> {
    const db = this.database.getDb();
    const limit = Math.max(1, Math.min(options?.limit ?? 50, 200));
    const offset = Math.max(0, options?.offset ?? 0);
    const whereClause: SQL | undefined =
      options?.status && options.status !== "ALL"
        ? eq(pinSubmissions.status, options.status)
        : undefined;

    const [rows, [countRow]] = await Promise.all([
      db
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
        .where(whereClause)
        .orderBy(desc(pinSubmissions.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: sql<number>`COUNT(*)::int` })
        .from(pinSubmissions)
        .where(whereClause),
    ]);

    return {
      items: rows.map((r) => ({
        ...r,
        payload: r.payload ?? {},
      })),
      total: Number(countRow?.total ?? 0),
      limit,
      offset,
    };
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

  public async cancelPendingSubmission(
    submissionId: number,
    userId: number
  ): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(pinSubmissions)
      .where(
        and(
          eq(pinSubmissions.id, submissionId),
          eq(pinSubmissions.submittedByUserId, userId),
          eq(pinSubmissions.status, "pending")
        )
      )
      .returning({ id: pinSubmissions.id });

    return deleted.length > 0;
  }

  public async updateSubmissionAdmin(input: {
    submissionId: number;
    payload?: Record<string, unknown>;
    moderatorNotes?: string | null;
  }): Promise<PinSubmissionRecord | null> {
    const existing = await this.findSubmissionById(input.submissionId);
    if (!existing) return null;

    const mergedPayload = input.payload
      ? { ...(existing.payload ?? {}), ...input.payload }
      : existing.payload;
    const updateSet: Partial<typeof pinSubmissions.$inferInsert> = {};
    if (input.payload !== undefined) {
      updateSet.payload = mergedPayload;
    }
    if (input.moderatorNotes !== undefined) {
      updateSet.moderatorNotes = input.moderatorNotes;
    }

    await this.database.withTransaction(async (tx) => {
      if (Object.keys(updateSet).length > 0) {
        await tx
          .update(pinSubmissions)
          .set(updateSet)
          .where(eq(pinSubmissions.id, input.submissionId));
      }

      if (
        existing.status === "approved" &&
        existing.submissionType === "new_pin" &&
        existing.targetPinId &&
        input.payload &&
        mergedPayload
      ) {
        const pinUpdate: Partial<typeof pins.$inferInsert> = {
          updatedAt: Date.now(),
        };

        if (
          typeof mergedPayload.titlePt === "string" &&
          mergedPayload.titlePt.trim()
        ) {
          const cleanTitle = mergedPayload.titlePt.trim();
          pinUpdate.titlePt = cleanTitle;
          pinUpdate.titleEn =
            typeof mergedPayload.titleEn === "string" &&
            mergedPayload.titleEn.trim()
              ? mergedPayload.titleEn.trim()
              : cleanTitle;
        }
        if ("descriptionPt" in input.payload) {
          pinUpdate.descriptionPt =
            typeof mergedPayload.descriptionPt === "string"
              ? mergedPayload.descriptionPt.trim() || null
              : null;
        }
        if ("x" in input.payload && Number.isFinite(Number(mergedPayload.x))) {
          pinUpdate.x = Math.round(Number(mergedPayload.x));
        }
        if ("y" in input.payload && Number.isFinite(Number(mergedPayload.y))) {
          pinUpdate.y = Math.round(Number(mergedPayload.y));
        }
        if (
          typeof mergedPayload.categorySlug === "string" &&
          mergedPayload.categorySlug.trim()
        ) {
          const [catRow] = await tx
            .select({ id: categories.id })
            .from(categories)
            .where(eq(categories.slug, mergedPayload.categorySlug.trim()))
            .limit(1);
          if (catRow) {
            pinUpdate.categoryId = catRow.id;
          }
        }
        if ("regionSlug" in input.payload) {
          const rawRegion =
            typeof mergedPayload.regionSlug === "string"
              ? mergedPayload.regionSlug.trim()
              : "";
          if (rawRegion) {
            const [regRow] = await tx
              .select({ id: regions.id })
              .from(regions)
              .where(eq(regions.slug, rawRegion))
              .limit(1);
            pinUpdate.regionId = regRow?.id ?? null;
          } else {
            pinUpdate.regionId = null;
          }
        }

        await tx
          .update(pins)
          .set(pinUpdate)
          .where(eq(pins.id, existing.targetPinId));
      }
    });

    return this.findSubmissionById(input.submissionId);
  }

  public async deleteSubmissionAdmin(submissionId: number): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(pinSubmissions)
      .where(eq(pinSubmissions.id, submissionId))
      .returning({ id: pinSubmissions.id });
    return deleted.length > 0;
  }

  public async reviewSubmission(input: {
    submissionId: number;
    decision: "approved" | "rejected";
    reviewerUserId: number;
    moderatorNotes?: string | null;
    approvedPinSlug?: string;
  }): Promise<
    | {
        submission: PinSubmissionRecord;
        affectedPinSlug: string | null;
      }
    | { outcome: "already_reviewed" }
    | { outcome: "invalid_payload"; field: string; reason: string }
    | null
  > {
    const now = Date.now();
    return this.database.withTransaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(pinSubmissions)
        .where(eq(pinSubmissions.id, input.submissionId))
        .limit(1)
        .for("update");

      const existing = existingRows[0];
      if (!existing) return null;
      if (existing.status !== "pending") {
        return { outcome: "already_reviewed" as const };
      }

      let prevalidatedNewPin: {
        slug: string;
        titlePt: string;
        categoryId: number;
        regionSlug: string | null;
        descriptionPt: string | null;
        x: number;
        y: number;
      } | null = null;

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

        if (!titlePt) {
          return {
            outcome: "invalid_payload" as const,
            field: "titlePt",
            reason: "Título da submissão inválido.",
          };
        }

        const [catRow] = categorySlug
          ? await tx
              .select({ id: categories.id })
              .from(categories)
              .where(eq(categories.slug, categorySlug))
              .limit(1)
          : [];
        if (!catRow) {
          return {
            outcome: "invalid_payload" as const,
            field: "categorySlug",
            reason: "Categoria da submissão inválida.",
          };
        }

        prevalidatedNewPin = {
          slug: input.approvedPinSlug ?? `community-pin-${existing.id}`,
          titlePt,
          categoryId: catRow.id,
          regionSlug,
          descriptionPt,
          x,
          y,
        };
      }

      const updatedSubmissionRows = await tx
        .update(pinSubmissions)
        .set({
          status: input.decision,
          moderatorNotes: input.moderatorNotes ?? null,
          reviewedByUserId: input.reviewerUserId,
          reviewedAt: now,
        })
        .where(
          and(
            eq(pinSubmissions.id, input.submissionId),
            eq(pinSubmissions.status, "pending")
          )
        )
        .returning({ id: pinSubmissions.id });

      if (updatedSubmissionRows.length === 0) {
        return { outcome: "already_reviewed" as const };
      }

      let affectedPinSlug: string | null = null;
      let resolvedTargetPinId = existing.targetPinId;

      if (existing.targetPinId) {
        const [pinRow] = await tx
          .select({ slug: pins.slug })
          .from(pins)
          .where(eq(pins.id, existing.targetPinId))
          .limit(1);
        affectedPinSlug = pinRow?.slug ?? null;
      }

      if (existing.submissionType === "video") {
        const pinVideoId = Number(existing.payload?.pinVideoId ?? 0);
        if (pinVideoId > 0) {
          await tx
            .update(pinVideos)
            .set({
              status: input.decision === "approved" ? "approved" : "rejected",
              updatedAt: now,
            })
            .where(eq(pinVideos.id, pinVideoId));
        }
      } else if (
        existing.submissionType === "photo" &&
        input.decision === "approved" &&
        existing.targetPinId
      ) {
        const kind = existing.payload?.kind === "real" ? "real" : "game";
        const photoUrl = String(existing.payload?.photoUrl ?? "");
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
      } else if (prevalidatedNewPin) {
        const { slug, titlePt, regionSlug, descriptionPt, x, y, categoryId } =
          prevalidatedNewPin;
        const regRows = regionSlug
          ? await tx
              .select({ id: regions.id })
              .from(regions)
              .where(eq(regions.slug, regionSlug))
              .limit(1)
          : [];

        const [createdPin] = await tx
          .insert(pins)
          .values({
            slug,
            titlePt,
            titleEn: titlePt,
            descriptionPt,
            categoryId,
            regionId: regRows[0]?.id ?? null,
            x,
            y,
            elevationHint: "ground",
            status: "published",
            verified: false,
            createdByUserId: existing.submittedByUserId,
            updatedByUserId: input.reviewerUserId,
            createdAt: now,
            updatedAt: now,
          })
          .returning({ id: pins.id, slug: pins.slug });

        if (createdPin) {
          affectedPinSlug = createdPin.slug;
          resolvedTargetPinId = createdPin.id;
          await tx
            .update(pinSubmissions)
            .set({ targetPinId: createdPin.id })
            .where(eq(pinSubmissions.id, existing.id));
        }
      }

      let targetPinTitlePt: string | null = null;
      if (resolvedTargetPinId) {
        const [pinRow] = await tx
          .select({ titlePt: pins.titlePt })
          .from(pins)
          .where(eq(pins.id, resolvedTargetPinId))
          .limit(1);
        targetPinTitlePt = pinRow?.titlePt ?? null;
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

    const [
      [foundCountRow],
      [totalPinsRow],
      [photosCountRow],
      [videosCountRow],
      recentPhotoPins,
      recentVideos,
    ] = await Promise.all([
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(userChecklists)
        .where(eq(userChecklists.userId, userRow.id)),
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(pins)
        .where(eq(pins.status, "published")),
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(pins)
        .where(
          or(
            eq(pins.gamePhotoAuthorId, userRow.id),
            eq(pins.realPhotoAuthorId, userRow.id)
          )
        ),
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(pinVideos)
        .where(
          and(
            eq(pinVideos.submittedByUserId, userRow.id),
            eq(pinVideos.status, "approved")
          )
        ),
      db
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
        .limit(8),
      db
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
        .limit(8),
    ]);

    const foundPinsCount = Number(foundCountRow?.count ?? 0);
    const totalPinsCount = Number(totalPinsRow?.count ?? 0);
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
        label: p.pinTitlePt,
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
            namePt: userRow.roleNamePt ?? "Membro",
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
    return db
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
      .limit(30);
  }

  public async createPinTip(input: {
    pinId: number;
    userId: number;
    content: string;
    authorUsername?: string | null;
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

    return {
      id: inserted?.id ?? 0,
      pinId: input.pinId,
      content: input.content,
      votesCount: 1,
      authorUsername: input.authorUsername ?? null,
      createdAt: now,
    };
  }

  public async updateTip(
    tipId: number,
    userId: number,
    content: string,
    isModerator = false
  ): Promise<PinTipRecord | null> {
    const db = this.database.getDb();
    const whereClause = isModerator
      ? eq(pinTips.id, tipId)
      : and(eq(pinTips.id, tipId), eq(pinTips.userId, userId));

    const updated = await db
      .update(pinTips)
      .set({ content })
      .where(whereClause)
      .returning();

    const row = updated[0];
    if (!row) return null;

    let authorUsername: string | null = null;
    if (row.userId) {
      const [authorRow] = await db
        .select({ username: users.username })
        .from(users)
        .where(eq(users.id, row.userId))
        .limit(1);
      authorUsername = authorRow?.username ?? null;
    }

    return {
      id: row.id,
      pinId: row.pinId,
      content: row.content,
      votesCount: row.votesCount,
      authorUsername,
      createdAt: row.createdAt,
    };
  }

  public async deleteTip(
    tipId: number,
    actorUserId: number,
    isModerator: boolean
  ): Promise<boolean> {
    const db = this.database.getDb();
    const whereClause = isModerator
      ? eq(pinTips.id, tipId)
      : and(eq(pinTips.id, tipId), eq(pinTips.userId, actorUserId));

    const deleted = await db
      .delete(pinTips)
      .where(whereClause)
      .returning({ id: pinTips.id });

    return deleted.length > 0;
  }

  public async incrementTipVotes(
    tipId: number,
    userId?: number
  ): Promise<{ tipId: number; votesCount: number } | null> {
    const now = Date.now();
    return this.database.withTransaction(async (tx) => {
      const [existingTip] = await tx
        .select({ id: pinTips.id, votesCount: pinTips.votesCount })
        .from(pinTips)
        .where(eq(pinTips.id, tipId))
        .limit(1);

      if (!existingTip) return null;

      let votesCount = existingTip.votesCount;
      let shouldIncrement = true;

      if (userId) {
        const insertedVote = await tx
          .insert(userTipVotes)
          .values({
            userId,
            tipId,
            createdAt: now,
          })
          .onConflictDoNothing({
            target: [userTipVotes.userId, userTipVotes.tipId],
          })
          .returning({ id: userTipVotes.id });
        shouldIncrement = insertedVote.length > 0;
      }

      if (shouldIncrement) {
        const [updated] = await tx
          .update(pinTips)
          .set({
            votesCount: sql`${pinTips.votesCount} + 1`,
          })
          .where(eq(pinTips.id, tipId))
          .returning({ votesCount: pinTips.votesCount });
        if (updated) {
          votesCount = updated.votesCount;
        }
      }

      return { tipId: existingTip.id, votesCount };
    });
  }

  public async removeTipVote(
    tipId: number,
    userId: number
  ): Promise<{ tipId: number; votesCount: number } | null> {
    return this.database.withTransaction(async (tx) => {
      const [existingTip] = await tx
        .select({ id: pinTips.id, votesCount: pinTips.votesCount })
        .from(pinTips)
        .where(eq(pinTips.id, tipId))
        .limit(1);

      if (!existingTip) return null;

      const removed = await tx
        .delete(userTipVotes)
        .where(
          and(eq(userTipVotes.userId, userId), eq(userTipVotes.tipId, tipId))
        )
        .returning({ id: userTipVotes.id });

      let votesCount = existingTip.votesCount;
      if (removed.length > 0) {
        const [updated] = await tx
          .update(pinTips)
          .set({
            votesCount: sql`GREATEST(0, ${pinTips.votesCount} - 1)`,
          })
          .where(eq(pinTips.id, tipId))
          .returning({ votesCount: pinTips.votesCount });
        if (updated) {
          votesCount = updated.votesCount;
        }
      }

      return { tipId: existingTip.id, votesCount };
    });
  }
}
