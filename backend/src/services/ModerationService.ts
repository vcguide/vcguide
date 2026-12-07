import { CacheKeys } from "../config/CacheKeys.js";
import { SafeUrlValidator } from "../domain/algorithms/SafeUrlValidator.js";
import {
  ConflictError,
  NotFoundError,
  RateLimitError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  ICacheService,
  ICommunityRepository,
  IConfigProvider,
  IModerationService,
  IPinService,
  NearbyPinDuplicateDto,
  PaginatedResult,
  PinSubmissionRecord,
} from "../domain/interfaces/index.js";

function canPublishDirectPins(actor: AuthenticatedUser): boolean {
  return (
    actor.permissions.includes("*") ||
    actor.permissions.includes("pins:publish_direct")
  );
}

function slugifyPinTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export class ModerationService implements IModerationService {
  private readonly communityRepo: ICommunityRepository;
  private readonly configProvider: IConfigProvider;
  private readonly cache: ICacheService;
  private readonly pinCacheInvalidator?: Pick<
    IPinService,
    "invalidatePublishedMemoryCache"
  > & Partial<Pick<IPinService, "findNearbyDuplicatePins">>;

  constructor(
    communityRepo: ICommunityRepository,
    configProvider: IConfigProvider,
    cache: ICacheService,
    pinCacheInvalidator?: Pick<IPinService, "invalidatePublishedMemoryCache"> &
      Partial<Pick<IPinService, "findNearbyDuplicatePins">>
  ) {
    this.communityRepo = communityRepo;
    this.configProvider = configProvider;
    this.cache = cache;
    this.pinCacheInvalidator = pinCacheInvalidator;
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
    possibleDuplicates?: NearbyPinDuplicateDto[];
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

    const roundedX = Math.round(input.x);
    const roundedY = Math.round(input.y);
    const possibleDuplicates = this.pinCacheInvalidator?.findNearbyDuplicatePins
      ? await this.pinCacheInvalidator.findNearbyDuplicatePins(
          roundedX,
          roundedY,
          cleanCategory,
          120
        )
      : [];

    if (canPublishDirectPins(input.actor)) {
      const cleanTitle = input.titlePt.trim();
      const baseSlug = slugifyPinTitle(cleanTitle) || "marcador";
      const created = await this.communityRepo.publishDirectPin({
        slug: `custom-${baseSlug}-${Date.now().toString(36)}`,
        titlePt: cleanTitle,
        categorySlug: cleanCategory,
        regionSlug: input.regionSlug?.trim() || null,
        descriptionPt: input.descriptionPt?.trim() || null,
        x: roundedX,
        y: roundedY,
        createdByUserId: input.actor.id,
      });
      this.pinCacheInvalidator?.invalidatePublishedMemoryCache();
      await Promise.all([
        this.cache.del(CacheKeys.pinsPublished()),
        this.cache.del(CacheKeys.catalogSummary()),
      ]);
      return {
        submissionId: 0,
        status: "published",
        pinId: created.pinId,
        pinSlug: created.pinSlug,
        ...(possibleDuplicates.length > 0 ? { possibleDuplicates } : {}),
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

    const createdSub = await this.communityRepo.createNewPinSubmission({
      titlePt: input.titlePt.trim(),
      categorySlug: cleanCategory,
      regionSlug: input.regionSlug?.trim() || null,
      descriptionPt: input.descriptionPt?.trim() || null,
      x: roundedX,
      y: roundedY,
      submittedByUserId: input.actor.id,
    });
    return {
      ...createdSub,
      ...(possibleDuplicates.length > 0 ? { possibleDuplicates } : {}),
    };
  }

  public async listSubmissions(status?: string): Promise<PinSubmissionRecord[]> {
    return this.communityRepo.listSubmissions(status);
  }

  public async listSubmissionsPaginated(options?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<PinSubmissionRecord>> {
    return this.communityRepo.listSubmissionsPaginated(options);
  }

  public async getSubmissionById(id: number): Promise<PinSubmissionRecord> {
    const submission = await this.communityRepo.findSubmissionById(id);
    if (!submission) {
      throw new NotFoundError("submission.error.not_found");
    }
    return submission;
  }

  public async listUserSubmissions(
    userId: number
  ): Promise<PinSubmissionRecord[]> {
    return this.communityRepo.listUserSubmissions(userId);
  }

  public async cancelPendingSubmission(
    submissionId: number,
    userId: number
  ): Promise<void> {
    const cancelled = await this.communityRepo.cancelPendingSubmission(
      submissionId,
      userId
    );
    if (!cancelled) {
      throw new NotFoundError("submission.error.not_found");
    }
  }

  public async reviewSubmission(input: {
    submissionId: number;
    decision: "approved" | "rejected";
    reviewerUserId: number;
    moderatorNotes?: string | null;
  }): Promise<PinSubmissionRecord> {
    let approvedPinSlug: string | undefined;
    if (input.decision === "approved") {
      const pending = await this.communityRepo.findSubmissionById(
        input.submissionId
      );
      if (pending?.submissionType === "new_pin" && pending.payload?.titlePt) {
        const base = slugifyPinTitle(String(pending.payload.titlePt)) || "pin";
        approvedPinSlug = `community-${base}-${pending.id}`;
      }
    }

    const reviewed = await this.communityRepo.reviewSubmission({
      ...input,
      approvedPinSlug,
    });
    if (!reviewed) {
      throw new NotFoundError("submission.error.not_found");
    }

    if ("outcome" in reviewed) {
      if (reviewed.outcome === "already_reviewed") {
        throw new ConflictError(
          "submission.error.already_reviewed",
          "Esta submissão já foi revisada anteriormente."
        );
      }
      throw new ValidationError(undefined, [
        { name: reviewed.field, reason: reviewed.reason },
      ]);
    }

    if (input.decision === "approved" && reviewed.affectedPinSlug) {
      this.pinCacheInvalidator?.invalidatePublishedMemoryCache();
      await Promise.all([
        this.cache.del(CacheKeys.pinDetail(reviewed.affectedPinSlug)),
        this.cache.del(CacheKeys.pinsPublished()),
        this.cache.del(CacheKeys.catalogSummary()),
      ]);
    }

    return reviewed.submission;
  }

  public async updateSubmissionAdmin(input: {
    submissionId: number;
    payload?: Record<string, unknown>;
    moderatorNotes?: string | null;
  }): Promise<PinSubmissionRecord> {
    if (input.payload) {
      if (typeof input.payload.photoUrl === "string") {
        const photoUrl = input.payload.photoUrl.trim();
        if (photoUrl && !SafeUrlValidator.isSafeImageSource(photoUrl)) {
          throw new ValidationError(undefined, [
            { name: "photoUrl", reason: "URL ou imagem inválida." },
          ]);
        }
      }
      if (
        typeof input.payload.categorySlug === "string" &&
        input.payload.categorySlug.trim()
      ) {
        const cleanCategory = input.payload.categorySlug.trim();
        const validCategory = this.configProvider
          .getCategoriesConfig()
          .categories.some((c) => c.slug === cleanCategory);
        if (!validCategory) {
          throw new ValidationError(undefined, [
            {
              name: "categorySlug",
              reason: "Categoria informada não existe no catálogo.",
            },
          ]);
        }
      }
      if (input.payload.x !== undefined) {
        const xVal = Number(input.payload.x);
        if (!Number.isFinite(xVal) || xVal < -16384 || xVal > 16384) {
          throw new ValidationError(undefined, [
            {
              name: "x",
              reason: "Coordenada X deve estar entre -16384 e 16384.",
            },
          ]);
        }
      }
      if (input.payload.y !== undefined) {
        const yVal = Number(input.payload.y);
        if (!Number.isFinite(yVal) || yVal < -16384 || yVal > 16384) {
          throw new ValidationError(undefined, [
            {
              name: "y",
              reason: "Coordenada Y deve estar entre -16384 e 16384.",
            },
          ]);
        }
      }
    }

    const updated = await this.communityRepo.updateSubmissionAdmin({
      submissionId: input.submissionId,
      payload: input.payload,
      moderatorNotes: input.moderatorNotes,
    });
    if (!updated) {
      throw new NotFoundError("submission.error.not_found");
    }

    if (updated.status === "approved" && updated.targetPinSlug) {
      this.pinCacheInvalidator?.invalidatePublishedMemoryCache();
      await Promise.all([
        this.cache.del(CacheKeys.pinDetail(updated.targetPinSlug)),
        this.cache.del(CacheKeys.pinsPublished()),
        this.cache.del(CacheKeys.catalogSummary()),
      ]);
    }

    return updated;
  }

  public async deleteSubmissionAdmin(submissionId: number): Promise<void> {
    const deleted = await this.communityRepo.deleteSubmissionAdmin(submissionId);
    if (!deleted) {
      throw new NotFoundError("submission.error.not_found");
    }
  }
}
