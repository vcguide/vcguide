import { desc, eq, sql } from "drizzle-orm";
import type {
  CreatePinVideoInput,
  ICommunityRepository,
  PinSubmissionRecord,
  PinVideoRecord,
} from "../domain/interfaces/index.js";
import type { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import {
  pins,
  pinSubmissions,
  pinVideos,
  users,
} from "../infrastructure/database/schema.js";

/**
 * Drizzle/PostgreSQL implementation of `ICommunityRepository` for video guide
 * submissions, voting, and moderator review transactions.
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

      let affectedPinSlug: string | null = null;
      let targetPinTitlePt: string | null = null;
      if (existing.targetPinId) {
        const pinRows = await tx
          .select({ slug: pins.slug, titlePt: pins.titlePt })
          .from(pins)
          .where(eq(pins.id, existing.targetPinId))
          .limit(1);
        affectedPinSlug = pinRows[0]?.slug ?? null;
        targetPinTitlePt = pinRows[0]?.titlePt ?? null;
      }

      return {
        submission: {
          id: existing.id,
          targetPinId: existing.targetPinId,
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
}
