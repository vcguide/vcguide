import { SafeUrlValidator } from "../domain/algorithms/SafeUrlValidator.js";
import { VideoUrlParser } from "../domain/algorithms/VideoUrlParser.js";
import {
  NotFoundError,
  RateLimitError,
  ValidationError,
} from "../domain/errors/AppError.js";
import { PINS_CACHE_KEY_VERSION } from "./PinService.js";
import type {
  AuthenticatedUser,
  ICacheService,
  ICommunityRepository,
  IConfigProvider,
  IPinRepository,
  PinSubmissionRecord,
  PinTipRecord,
  PinVideoRecord,
  PublicUserProfileRecord,
} from "../domain/interfaces/index.js";

function canAutoApproveSubmissions(actor: AuthenticatedUser): boolean {
  const perms = actor.permissions;
  return (
    perms.includes("*") ||
    perms.includes("submissions:auto_approve") ||
    perms.includes("moderation:review") ||
    perms.includes("pins:verify")
  );
}

function canPublishDirectPins(actor: AuthenticatedUser): boolean {
  return (
    actor.permissions.includes("*") ||
    actor.permissions.includes("pins:publish_direct")
  );
}

/**
 * POO service orchestrating community video guide submissions, voting,
 * rate limiting via Redis, and moderator approval workflows.
 */
export class CommunityService {
  private readonly communityRepo: ICommunityRepository;
  private readonly pinRepo: IPinRepository;
  private readonly configProvider: IConfigProvider;
  private readonly cache: ICacheService;

  constructor(
    communityRepo: ICommunityRepository,
    pinRepo: IPinRepository,
    configProvider: IConfigProvider,
    cache: ICacheService
  ) {
    this.communityRepo = communityRepo;
    this.pinRepo = pinRepo;
    this.configProvider = configProvider;
    this.cache = cache;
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

    const pin = await this.pinRepo.findPublishedBySlug(input.pinSlug);
    if (!pin) {
      throw new NotFoundError("map.pin.not_found");
    }

    const providersConfig = this.configProvider.getVideoProvidersConfig();
    const parsed = VideoUrlParser.parse(
      input.url,
      providersConfig,
      input.startSeconds
    );
    if (!parsed) {
      throw new ValidationError(
        "Provedor de vídeo não permitido na configuração atual.",
        [
          {
            name: "url",
            reason:
              "Use um link válido do YouTube, YouTube Shorts, TikTok ou Instagram Reels.",
          },
        ],
        "video.provider.unsupported"
      );
    }

    const cleanChannelUrl = input.creatorChannelUrl?.trim() || null;
    if (
      cleanChannelUrl &&
      !SafeUrlValidator.isSafeHttpUrl(cleanChannelUrl, { allowHttp: false })
    ) {
      throw new ValidationError(undefined, [
        {
          name: "creatorChannelUrl",
          reason: "A URL do canal do criador deve iniciar com https://.",
        },
      ]);
    }

    const providerMeta = providersConfig.providers.find(
      (p) => p.id === parsed.provider
    );
    const thumbnailUrl = providerMeta?.thumbnailUrlTemplate
      ? providerMeta.thumbnailUrlTemplate.replace("{videoId}", parsed.videoId)
      : null;

    const status: "approved" | "pending" = canAutoApproveSubmissions(input.actor)
      ? "approved"
      : "pending";

    const result = await this.communityRepo.createVideoWithSubmission({
      pinId: pin.id,
      provider: parsed.provider,
      videoId: parsed.videoId,
      originalUrl: parsed.originalUrl,
      startSeconds: parsed.startSeconds,
      titlePt: input.titlePt.trim(),
      creatorName: input.creatorName.trim(),
      creatorChannelUrl: cleanChannelUrl,
      thumbnailUrl,
      status,
      submittedByUserId: input.actor.id,
    });

    if (status === "approved") {
      await Promise.all([
        this.cache.del(this.cache.key("pin", input.pinSlug)),
        this.cache.del(this.cache.key("pins", "published", PINS_CACHE_KEY_VERSION)),
        this.cache.del(this.cache.key("catalog", "summary", PINS_CACHE_KEY_VERSION)),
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
      await this.cache.del(this.cache.key("pin", updated.pinSlug));
    }

    return {
      videoId: updated.videoId,
      votesCount: updated.votesCount,
    };
  }

  public async listSubmissions(status?: string): Promise<PinSubmissionRecord[]> {
    return this.communityRepo.listSubmissions(status);
  }

  public async listUserSubmissions(
    userId: number
  ): Promise<PinSubmissionRecord[]> {
    if (!this.communityRepo.listUserSubmissions) return [];
    return this.communityRepo.listUserSubmissions(userId);
  }

  public async reviewSubmission(input: {
    submissionId: number;
    decision: "approved" | "rejected";
    reviewerUserId: number;
    moderatorNotes?: string | null;
  }): Promise<PinSubmissionRecord> {
    const reviewed = await this.communityRepo.reviewSubmission(input);
    if (!reviewed) {
      throw new NotFoundError("submission.error.not_found");
    }

    if (reviewed.affectedPinSlug) {
      await Promise.all([
        this.cache.del(this.cache.key("pin", reviewed.affectedPinSlug)),
        this.cache.del(this.cache.key("pins", "published", PINS_CACHE_KEY_VERSION)),
        this.cache.del(this.cache.key("catalog", "summary", PINS_CACHE_KEY_VERSION)),
      ]);
    }

    return reviewed.submission;
  }

  public async submitPinPhoto(input: {
    pinSlug: string;
    kind: "game" | "real";
    photoUrl: string;
    actor: AuthenticatedUser;
  }): Promise<{
    submissionId: number;
    status: "approved" | "pending";
    kind: "game" | "real";
    photoUrl: string;
  }> {
    const limits = this.configProvider.getAppConfig().rateLimits;
    const rate = await this.cache.checkRateLimit(
      "photo_submit",
      String(input.actor.id),
      limits.submissionMaxRequests,
      limits.submissionWindowSeconds
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const pin = await this.pinRepo.findPublishedBySlug(input.pinSlug);
    if (!pin) {
      throw new NotFoundError("map.pin.not_found");
    }

    const trimmed = input.photoUrl.trim();
    if (!SafeUrlValidator.isSafeImageSource(trimmed, { allowHttp: true })) {
      throw new ValidationError(undefined, [
        {
          name: "photoUrl",
          reason:
            "Informe uma URL de imagem HTTPS válida ou envie uma imagem PNG/JPG/WebP.",
        },
      ]);
    }

    const status: "approved" | "pending" = canAutoApproveSubmissions(input.actor)
      ? "approved"
      : "pending";

    const result = await this.communityRepo.createPhotoSubmission({
      pinId: pin.id,
      kind: input.kind,
      photoUrl: trimmed,
      status,
      submittedByUserId: input.actor.id,
    });

    if (status === "approved") {
      await this.cache.del(this.cache.key("pin", input.pinSlug));
    }

    return result;
  }

  public async submitNewPin(input: {
    titlePt: string;
    categorySlug: string;
    regionSlug?: string | null;
    descriptionPt?: string | null;
    x: number;
    y: number;
    actor: AuthenticatedUser;
  }): Promise<{
    submissionId: number;
    status: "pending" | "published";
    pinId?: number;
    pinSlug?: string;
  }> {
    const cleanCategory = input.categorySlug.trim();
    const validCategory = this.configProvider
      .getCategoriesConfig()
      .categories.some((c) => c.slug === cleanCategory);
    if (!validCategory) {
      throw new ValidationError(undefined, [
        { name: "categorySlug", reason: "Categoria informada não existe no catálogo." },
      ]);
    }

    const isAdminDirect = canPublishDirectPins(input.actor);

    if (isAdminDirect && this.communityRepo.publishDirectPin) {
      const created = await this.communityRepo.publishDirectPin({
        titlePt: input.titlePt.trim(),
        categorySlug: cleanCategory,
        regionSlug: input.regionSlug?.trim() || null,
        descriptionPt: input.descriptionPt?.trim() || null,
        x: Math.round(input.x),
        y: Math.round(input.y),
        createdByUserId: input.actor.id,
      });
      await Promise.all([
        this.cache.del(this.cache.key("pins", "published", PINS_CACHE_KEY_VERSION)),
        this.cache.del(this.cache.key("catalog", "summary", PINS_CACHE_KEY_VERSION)),
      ]);
      return {
        submissionId: 0,
        status: "published",
        pinId: created.pinId,
        pinSlug: created.pinSlug,
      };
    }

    const limits = this.configProvider.getAppConfig().rateLimits;
    const rate = await this.cache.checkRateLimit(
      "new_pin_submit",
      String(input.actor.id),
      limits.submissionMaxRequests,
      limits.submissionWindowSeconds
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    return this.communityRepo.createNewPinSubmission({
      titlePt: input.titlePt.trim(),
      categorySlug: input.categorySlug.trim(),
      regionSlug: input.regionSlug?.trim() || null,
      descriptionPt: input.descriptionPt?.trim() || null,
      x: Math.round(input.x),
      y: Math.round(input.y),
      submittedByUserId: input.actor.id,
    });
  }

  public async getPublicUserProfile(
    username: string
  ): Promise<PublicUserProfileRecord> {
    const profile = await this.communityRepo.getPublicUserProfile(username);
    if (!profile) {
      throw new NotFoundError("user.error.not_found");
    }
    return profile;
  }

  public async listPinTips(pinSlug: string): Promise<PinTipRecord[]> {
    const pin = await this.pinRepo.findPublishedBySlug(pinSlug);
    if (!pin) {
      throw new NotFoundError("map.pin.not_found");
    }
    if (!this.communityRepo.listPinTips) return [];
    return this.communityRepo.listPinTips(pin.id);
  }

  public async createPinTip(input: {
    pinSlug: string;
    content: string;
    actor: AuthenticatedUser;
  }): Promise<PinTipRecord> {
    const rate = await this.cache.checkRateLimit(
      "pin_tip_submit",
      String(input.actor.id),
      10,
      3600
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const pin = await this.pinRepo.findPublishedBySlug(input.pinSlug);
    if (!pin) {
      throw new NotFoundError("map.pin.not_found");
    }
    if (!this.communityRepo.createPinTip) {
      throw new Error("Pin tips repository not configured.");
    }
    return this.communityRepo.createPinTip({
      pinId: pin.id,
      userId: input.actor.id,
      content: input.content.trim(),
    });
  }

  public async votePinTip(
    tipId: number,
    actorId: number
  ): Promise<{ tipId: number; votesCount: number }> {
    const rate = await this.cache.checkRateLimit(
      "pin_tip_vote",
      `${actorId}:${tipId}`,
      3,
      60
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }
    if (!this.communityRepo.incrementTipVotes) {
      throw new NotFoundError("map.pin.not_found");
    }
    const updated = await this.communityRepo.incrementTipVotes(tipId, actorId);
    if (!updated) {
      throw new NotFoundError("map.pin.not_found");
    }
    return updated;
  }
}
