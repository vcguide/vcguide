import { CacheKeys } from "../config/CacheKeys.js";
import { SafeUrlValidator } from "../domain/algorithms/SafeUrlValidator.js";
import { VideoUrlParser } from "../domain/algorithms/VideoUrlParser.js";
import {
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  ICacheService,
  ICommunityRepository,
  IConfigProvider,
  IPinRepository,
  IPinService,
  IVideoGuideService,
  PinVideoRecord,
} from "../domain/interfaces/index.js";

function canAutoApproveVideos(actor: AuthenticatedUser): boolean {
  const perms = actor.permissions;
  return (
    perms.includes("*") ||
    perms.includes("submissions:auto_approve") ||
    perms.includes("moderation:review") ||
    perms.includes("pins:verify")
  );
}

function canManageVideos(actor: AuthenticatedUser): boolean {
  const perms = actor.permissions;
  return (
    perms.includes("*") ||
    perms.includes("videos:manage") ||
    perms.includes("moderation:review")
  );
}

export class VideoGuideService implements IVideoGuideService {
  private readonly communityRepo: ICommunityRepository;
  private readonly pinRepo: IPinRepository;
  private readonly configProvider: IConfigProvider;
  private readonly cache: ICacheService;
  private readonly pinCacheInvalidator?: Pick<
    IPinService,
    "invalidatePublishedMemoryCache"
  >;

  constructor(
    communityRepo: ICommunityRepository,
    pinRepo: IPinRepository,
    configProvider: IConfigProvider,
    cache: ICacheService,
    pinCacheInvalidator?: Pick<IPinService, "invalidatePublishedMemoryCache">
  ) {
    this.communityRepo = communityRepo;
    this.pinRepo = pinRepo;
    this.configProvider = configProvider;
    this.cache = cache;
    this.pinCacheInvalidator = pinCacheInvalidator;
  }

  public async submitVideoGuide(input: {
    pinSlug: string;
    url: string;
    titlePt: string;
    creatorName: string;
    creatorChannelUrl?: string | null;
    startSeconds?: number;
    actor: AuthenticatedUser;
  }): Promise<{
    video: PinVideoRecord;
    submissionId: number;
    status: "approved" | "pending";
  }> {
    const limits = this.configProvider.getAppConfig().rateLimits;
    const rate = await this.cache.checkRateLimit(
      "video_submit",
      String(input.actor.id),
      limits.submissionMaxRequests,
      limits.submissionWindowSeconds
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const pinId = await this.pinRepo.findPublishedIdBySlug(input.pinSlug);
    if (!pinId) {
      throw new NotFoundError("map.pin.not_found");
    }

    const providersConfig = this.configProvider.getVideoProvidersConfig();
    const parsed = VideoUrlParser.parse(
      input.url,
      providersConfig,
      input.startSeconds
    );
    if (!parsed) {
      throw new ValidationError(undefined, [
        {
          name: "url",
          reason:
            "URL de vídeo não reconhecida ou provedor não autorizado (YouTube, Shorts, TikTok ou Instagram Reels).",
        },
      ]);
    }

    let safeChannelUrl: string | null = null;
    if (input.creatorChannelUrl && input.creatorChannelUrl.trim().length > 0) {
      if (!SafeUrlValidator.isSafeHttpUrl(input.creatorChannelUrl, { allowHttp: false })) {
        throw new ValidationError(undefined, [
          {
            name: "creatorChannelUrl",
            reason: "URL do canal deve usar HTTPS e domínio válido.",
          },
        ]);
      }
      safeChannelUrl = input.creatorChannelUrl.trim();
    }

    const status: "approved" | "pending" = canAutoApproveVideos(input.actor)
      ? "approved"
      : "pending";
    const thumbnailUrl = parsed.provider.startsWith("youtube")
      ? `https://i.ytimg.com/vi/${parsed.videoId}/hqdefault.jpg`
      : null;

    const result = await this.communityRepo.createVideoWithSubmission({
      pinId,
      provider: parsed.provider,
      videoId: parsed.videoId,
      originalUrl: parsed.originalUrl,
      startSeconds: parsed.startSeconds,
      titlePt: input.titlePt.trim(),
      creatorName: input.creatorName.trim(),
      creatorChannelUrl: safeChannelUrl,
      thumbnailUrl,
      status,
      submittedByUserId: input.actor.id,
    });

    if (status === "approved") {
      this.pinCacheInvalidator?.invalidatePublishedMemoryCache();
      await Promise.all([
        this.cache.del(CacheKeys.pinDetail(input.pinSlug)),
        this.cache.del(CacheKeys.pinsPublished()),
        this.cache.del(CacheKeys.catalogSummary()),
      ]);
    }

    return result;
  }

  public async voteVideo(
    videoId: number,
    actorId: number
  ): Promise<{ videoId: number; votesCount: number }> {
    const rate = await this.cache.checkRateLimit(
      "video_vote",
      `${actorId}:${videoId}`,
      3,
      60
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const updated = await this.communityRepo.incrementVideoVotes(
      videoId,
      actorId
    );
    if (!updated) {
      throw new NotFoundError("video.error.not_found");
    }

    if (updated.pinSlug) {
      await this.cache.del(CacheKeys.pinDetail(updated.pinSlug));
    }

    return {
      videoId: updated.videoId,
      votesCount: updated.votesCount,
    };
  }

  public async unvoteVideo(
    videoId: number,
    actorId: number
  ): Promise<{ videoId: number; votesCount: number }> {
    const updated = await this.communityRepo.removeVideoVote(videoId, actorId);
    if (!updated) {
      throw new NotFoundError("video.error.not_found");
    }

    if (updated.pinSlug) {
      await this.cache.del(CacheKeys.pinDetail(updated.pinSlug));
    }

    return {
      videoId: updated.videoId,
      votesCount: updated.votesCount,
    };
  }

  public async updateVideo(input: {
    videoId: number;
    titlePt?: string;
    url?: string;
    creatorName?: string;
    creatorChannelUrl?: string | null;
    startSeconds?: number;
    actor: AuthenticatedUser;
  }): Promise<PinVideoRecord> {
    const isModerator = canManageVideos(input.actor);
    const providersConfig = this.configProvider.getVideoProvidersConfig();

    let parsedProvider: string | undefined;
    let parsedVideoId: string | undefined;
    let parsedOriginalUrl: string | undefined;
    let parsedThumb: string | null | undefined;
    let resolvedStart = input.startSeconds;

    if (input.url !== undefined) {
      const parsed = VideoUrlParser.parse(
        input.url,
        providersConfig,
        input.startSeconds
      );
      if (!parsed) {
        throw new ValidationError(undefined, [
          {
            name: "url",
            reason:
              "URL de vídeo não reconhecida ou provedor não autorizado (YouTube, Shorts, TikTok ou Instagram Reels).",
          },
        ]);
      }
      parsedProvider = parsed.provider;
      parsedVideoId = parsed.videoId;
      parsedOriginalUrl = parsed.originalUrl;
      parsedThumb = parsed.provider.startsWith("youtube")
        ? `https://i.ytimg.com/vi/${parsed.videoId}/hqdefault.jpg`
        : null;
      if (resolvedStart === undefined) {
        resolvedStart = parsed.startSeconds;
      }
    }

    let safeChannelUrl: string | null | undefined;
    if (input.creatorChannelUrl !== undefined) {
      if (
        input.creatorChannelUrl === null ||
        input.creatorChannelUrl.trim() === ""
      ) {
        safeChannelUrl = null;
      } else if (
        SafeUrlValidator.isSafeHttpUrl(input.creatorChannelUrl, { allowHttp: false })
      ) {
        safeChannelUrl = input.creatorChannelUrl.trim();
      } else {
        throw new ValidationError(undefined, [
          {
            name: "creatorChannelUrl",
            reason: "URL do canal deve usar HTTPS e domínio válido.",
          },
        ]);
      }
    }

    const updated = await this.communityRepo.updateVideo({
      videoId: input.videoId,
      actorUserId: input.actor.id,
      isModerator,
      titlePt: input.titlePt?.trim(),
      creatorName: input.creatorName?.trim(),
      creatorChannelUrl: safeChannelUrl,
      startSeconds: resolvedStart,
      provider: parsedProvider,
      videoIdParsed: parsedVideoId,
      originalUrl: parsedOriginalUrl,
      thumbnailUrl: parsedThumb,
    });

    if (updated === "forbidden") {
      throw new ForbiddenError("auth.error.forbidden");
    }
    if (!updated) {
      throw new NotFoundError("video.error.not_found");
    }

    this.pinCacheInvalidator?.invalidatePublishedMemoryCache();
    await Promise.all([
      ...(updated.pinSlug
        ? [this.cache.del(CacheKeys.pinDetail(updated.pinSlug))]
        : []),
      this.cache.del(CacheKeys.pinsPublished()),
      this.cache.del(CacheKeys.catalogSummary()),
    ]);

    return updated.video;
  }

  public async deleteVideo(
    videoId: number,
    actor: AuthenticatedUser
  ): Promise<void> {
    const isModerator = canManageVideos(actor);
    const deleted = await this.communityRepo.deleteVideo(
      videoId,
      actor.id,
      isModerator
    );
    if (!deleted) {
      if (!isModerator) {
        throw new ForbiddenError("auth.error.forbidden");
      }
      throw new NotFoundError("video.error.not_found");
    }

    this.pinCacheInvalidator?.invalidatePublishedMemoryCache();
    await Promise.all([
      ...(deleted.pinSlug
        ? [this.cache.del(CacheKeys.pinDetail(deleted.pinSlug))]
        : []),
      this.cache.del(CacheKeys.pinsPublished()),
      this.cache.del(CacheKeys.catalogSummary()),
    ]);
  }
}
