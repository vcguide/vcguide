import { CacheKeys } from "../config/CacheKeys.js";
import { CoordinateUtils } from "../domain/algorithms/CoordinateUtils.js";
import { SafeUrlValidator } from "../domain/algorithms/SafeUrlValidator.js";
import {
  NotFoundError,
  RateLimitError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  ICacheService,
  ICommunityRepository,
  IConfigProvider,
  IPinMediaService,
  IPinRepository,
  PinDetailRecord,
} from "../domain/interfaces/index.js";

function canAutoApprovePhotos(actor: AuthenticatedUser): boolean {
  const perms = actor.permissions;
  return (
    perms.includes("*") ||
    perms.includes("submissions:auto_approve") ||
    perms.includes("moderation:review") ||
    perms.includes("pins:verify")
  );
}

export class PinMediaService implements IPinMediaService {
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

    const pinId = await this.pinRepo.findPublishedIdBySlug(input.pinSlug);
    if (!pinId) {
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

    const status: "approved" | "pending" = canAutoApprovePhotos(input.actor)
      ? "approved"
      : "pending";

    const result = await this.communityRepo.createPhotoSubmission({
      pinId,
      kind: input.kind,
      photoUrl: trimmed,
      status,
      submittedByUserId: input.actor.id,
    });

    if (status === "approved") {
      await this.cache.del(CacheKeys.pinDetail(input.pinSlug));
    }

    return result;
  }

  public async updatePinMedia(input: {
    slug: string;
    gamePhotoUrl?: string | null;
    realPhotoUrl?: string | null;
    screenshotUrl?: string | null;
    updatedByUserId?: number | null;
  }): Promise<PinDetailRecord & { coordinates: [number, number] }> {
    const urlFields: Array<[string, string | null | undefined]> = [
      ["gamePhotoUrl", input.gamePhotoUrl],
      ["realPhotoUrl", input.realPhotoUrl],
      ["screenshotUrl", input.screenshotUrl],
    ];
    for (const [field, val] of urlFields) {
      if (
        typeof val === "string" &&
        val.trim().length > 0 &&
        !SafeUrlValidator.isSafeImageSource(val, { allowHttp: true })
      ) {
        throw new ValidationError(undefined, [
          {
            name: field,
            reason:
              "Informe uma URL HTTPS válida ou uma imagem PNG/JPG/WebP válida.",
          },
        ]);
      }
    }

    const updated = await this.pinRepo.updatePinMedia(input);
    if (!updated) {
      throw new NotFoundError("map.pin.not_found");
    }

    const mapCfg = this.configProvider.getMapConfig();
    const planar = CoordinateUtils.toPlanarIdentity(
      { x: updated.x, y: updated.y },
      mapCfg.bounds,
      mapCfg.planarExtent
    );
    const payload = {
      ...updated,
      coordinates: [planar.lon, planar.lat] as [number, number],
    };

    const cacheKey = CacheKeys.pinDetail(input.slug);
    await this.cache.del(cacheKey);
    await this.cache.setJson(cacheKey, payload, 300);
    return payload;
  }
}
