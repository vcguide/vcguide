import { createHash, randomUUID } from "node:crypto";
import { CacheKeys } from "../config/CacheKeys.js";
import type { EasterEggsMetaSnapshot } from "../config/ConfigSchemas.js";
import {
  canAutoApproveCatalogSubmission,
  computeGuideCompletion,
  type GuideCompletionSummary,
  normalizeCatalogMedia,
  slugifyCatalogTitle,
} from "../domain/algorithms/CatalogDomainUtils.js";
import {
  NotFoundError,
  RateLimitError,
} from "../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  EasterEggGuideDetailRecord,
  EasterEggGuideSummaryRecord,
  EasterEggListQuery,
  EasterEggStepRecord,
  ICacheService,
  IConfigProvider,
  IEasterEggRepository,
  IEasterEggService,
  IPinRepository,
  PaginatedResult,
  UserEasterEggStepProgressRecord,
} from "../domain/interfaces/index.js";

function hashQuery(query: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(query))
    .digest("hex")
    .slice(0, 16);
}

/**
 * Application service for Leonida Easter Eggs, triggers, ordered step-by-step guides,
 * community step submissions, and synchronized player progress.
 */
export class EasterEggService implements IEasterEggService {
  private readonly easterEggRepo: IEasterEggRepository;
  private readonly pinRepo: IPinRepository;
  private readonly configProvider: IConfigProvider;
  private readonly cache: ICacheService;

  constructor(
    easterEggRepo: IEasterEggRepository,
    pinRepo: IPinRepository,
    configProvider: IConfigProvider,
    cache: ICacheService
  ) {
    this.easterEggRepo = easterEggRepo;
    this.pinRepo = pinRepo;
    this.configProvider = configProvider;
    this.cache = cache;
  }

  public getEasterEggsConfigMeta(): EasterEggsMetaSnapshot {
    return this.configProvider.getSnapshot().easterEggsMeta;
  }

  public async listGuides(
    query: EasterEggListQuery
  ): Promise<PaginatedResult<EasterEggGuideSummaryRecord>> {
    const cacheKey = CacheKeys.easterEggsCatalog(hashQuery(query));
    const cached =
      await this.cache.getJson<PaginatedResult<EasterEggGuideSummaryRecord>>(
        cacheKey
      );
    if (cached) return cached;

    const result = await this.easterEggRepo.listGuides(query);
    await this.cache.setJson(cacheKey, result, 180);
    return result;
  }

  public async getGuideBySlug(slug: string): Promise<EasterEggGuideDetailRecord> {
    const cacheKey = `${CacheKeys.prefixes.easterEggs}detail:${slug}`;
    const cached = await this.cache.getJson<EasterEggGuideDetailRecord>(cacheKey);
    if (cached) return cached;

    const guide = await this.easterEggRepo.findGuideBySlug(slug);
    if (!guide) {
      throw new NotFoundError("easter_egg.error.not_found");
    }

    await this.cache.setJson(cacheKey, guide, 300);
    return guide;
  }

  public async getGuideByPinSlug(
    pinSlug: string
  ): Promise<EasterEggGuideDetailRecord> {
    const cacheKey = CacheKeys.easterEggByPin(pinSlug);
    const cached = await this.cache.getJson<EasterEggGuideDetailRecord>(cacheKey);
    if (cached) return cached;

    const pinId = await this.pinRepo.findPublishedIdBySlug(pinSlug);
    if (!pinId) {
      throw new NotFoundError("map.pin.not_found");
    }

    const guide = await this.easterEggRepo.findGuideByPinId(pinId);
    if (!guide) {
      throw new NotFoundError("easter_egg.error.not_found");
    }

    await this.cache.setJson(cacheKey, guide, 300);
    return guide;
  }

  public async submitGuide(input: {
    pinSlug: string;
    categoryCode: string;
    difficulty: string;
    titlePt: string;
    titleEn?: string | null;
    summaryPt: string;
    summaryEn?: string | null;
    triggerTimeWindow?: string | null;
    triggerWeather?: string | null;
    chapterRequirementPt?: string | null;
    chapterRequirementEn?: string | null;
    rewardDescriptionPt?: string | null;
    rewardDescriptionEn?: string | null;
    coverImageUrl?: string | null;
    imageUrls?: string[];
    videoUrl?: string | null;
    spoilerWarning?: boolean;
    steps: Array<{
      titlePt: string;
      titleEn?: string | null;
      instructionPt: string;
      instructionEn?: string | null;
      actionVerb?: string;
      requiredItemPt?: string | null;
      requiredItemEn?: string | null;
      pinSlug?: string | null;
    }>;
    actor: AuthenticatedUser;
  }): Promise<EasterEggGuideDetailRecord> {
    const rate = await this.cache.checkRateLimit(
      "easter_egg_submit",
      String(input.actor.id),
      10,
      3600
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const media = normalizeCatalogMedia({
      imageUrls: input.imageUrls,
      primaryImageUrl: input.coverImageUrl,
      videoUrl: input.videoUrl,
      providersConfig: this.configProvider.getVideoProvidersConfig(),
    });

    const mainPinId = await this.pinRepo.findPublishedIdBySlug(input.pinSlug);
    if (!mainPinId) {
      throw new NotFoundError("map.pin.not_found");
    }

    const resolvedSteps: Array<{
      titlePt: string;
      titleEn?: string | null;
      instructionPt: string;
      instructionEn?: string | null;
      actionVerb: string;
      requiredItemPt?: string | null;
      requiredItemEn?: string | null;
      pinId?: number | null;
    }> = [];

    for (const step of input.steps) {
      let stepPinId: number | null = null;
      if (step.pinSlug) {
        const foundPinId = await this.pinRepo.findPublishedIdBySlug(step.pinSlug);
        if (!foundPinId) {
          throw new NotFoundError("map.pin.not_found");
        }
        stepPinId = foundPinId;
      }
      resolvedSteps.push({
        titlePt: step.titlePt.trim(),
        titleEn: step.titleEn?.trim() ?? null,
        instructionPt: step.instructionPt.trim(),
        instructionEn: step.instructionEn?.trim() ?? null,
        actionVerb: step.actionVerb?.trim() || "visit",
        requiredItemPt: step.requiredItemPt?.trim() ?? null,
        requiredItemEn: step.requiredItemEn?.trim() ?? null,
        pinId: stepPinId,
      });
    }

    const autoApproved = canAutoApproveCatalogSubmission(
      input.actor.permissions,
      "easter_eggs:moderate"
    );
    const slug = slugifyCatalogTitle(input.titlePt, randomUUID().slice(0, 6));

    const created = await this.easterEggRepo.createGuide({
      slug,
      pinId: mainPinId,
      categoryCode: input.categoryCode,
      difficulty: input.difficulty,
      titlePt: input.titlePt.trim(),
      titleEn: input.titleEn?.trim() ?? null,
      summaryPt: input.summaryPt.trim(),
      summaryEn: input.summaryEn?.trim() ?? null,
      triggerTimeWindow: input.triggerTimeWindow?.trim() ?? null,
      triggerWeather: input.triggerWeather?.trim() ?? null,
      chapterRequirementPt: input.chapterRequirementPt?.trim() ?? null,
      chapterRequirementEn: input.chapterRequirementEn?.trim() ?? null,
      rewardDescriptionPt: input.rewardDescriptionPt?.trim() ?? null,
      rewardDescriptionEn: input.rewardDescriptionEn?.trim() ?? null,
      coverImageUrl: media.primaryImageUrl,
      imageUrls: media.imageUrls,
      videoUrl: media.videoUrl,
      authorUserId: input.actor.id,
      spoilerWarning: Boolean(input.spoilerWarning),
      verified: autoApproved,
      status: autoApproved ? "approved" : "pending",
      steps: resolvedSteps,
    });

    if (autoApproved) {
      await this.cache.deleteByPrefix(CacheKeys.prefixes.easterEggs);
    }
    return created;
  }

  public async listGuidesForModeration(
    status: "pending" | "approved" | "rejected" = "pending"
  ): Promise<EasterEggGuideSummaryRecord[]> {
    return this.easterEggRepo.listGuidesByStatus(status);
  }

  public async reviewGuide(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<EasterEggGuideSummaryRecord> {
    const updated = await this.easterEggRepo.reviewGuide(id, decision);
    if (!updated) {
      throw new NotFoundError("easter_egg.error.not_found");
    }
    await this.cache.deleteByPrefix(CacheKeys.prefixes.easterEggs);
    return updated;
  }

  public async listUserProgress(
    userId: number
  ): Promise<UserEasterEggStepProgressRecord[]> {
    return this.easterEggRepo.listUserProgress(userId);
  }

  public async listUserLikedGuides(
    userId: number
  ): Promise<EasterEggGuideSummaryRecord[]> {
    return this.easterEggRepo.listUserLikedGuides(userId);
  }

  public async toggleVote(
    slug: string,
    actorId: number
  ): Promise<{
    guideId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  }> {
    const result = await this.easterEggRepo.toggleGuideVote(slug, actorId);
    if (!result) {
      throw new NotFoundError("easter_egg.error.not_found");
    }
    await this.cache.deleteByPrefix(CacheKeys.prefixes.easterEggs);
    return result;
  }

  public async markStepCompleted(
    userId: number,
    guideId: number,
    stepId: number
  ): Promise<{
    progress: UserEasterEggStepProgressRecord;
    summary: GuideCompletionSummary;
  }> {
    const guide = await this.easterEggRepo.findGuideById(guideId);
    if (!guide) {
      throw new NotFoundError("easter_egg.error.not_found");
    }
    const stepExists = guide.steps.some((s) => s.id === stepId);
    if (!stepExists) {
      throw new NotFoundError("easter_egg.step.not_found");
    }

    const progress = await this.easterEggRepo.markStepCompleted(
      userId,
      guideId,
      stepId
    );
    const allUserProgress = await this.easterEggRepo.listUserProgress(userId);
    const completedForGuide = allUserProgress
      .filter((entry) => entry.guideId === guideId)
      .map((entry) => entry.stepId);

    const summary = computeGuideCompletion(
      completedForGuide,
      guide.steps.map((s) => s.id)
    );

    return { progress, summary };
  }

  public async unmarkStepCompleted(
    userId: number,
    guideId: number,
    stepId: number
  ): Promise<{
    guideId: number;
    stepId: number;
    summary: GuideCompletionSummary;
  }> {
    const guide = await this.easterEggRepo.findGuideById(guideId);
    if (!guide) {
      throw new NotFoundError("easter_egg.error.not_found");
    }
    const stepExists = guide.steps.some((s) => s.id === stepId);
    if (!stepExists) {
      throw new NotFoundError("easter_egg.step.not_found");
    }

    await this.easterEggRepo.unmarkStepCompleted(userId, guideId, stepId);
    const allUserProgress = await this.easterEggRepo.listUserProgress(userId);
    const completedForGuide = allUserProgress
      .filter((entry) => entry.guideId === guideId)
      .map((entry) => entry.stepId);

    const summary = computeGuideCompletion(
      completedForGuide,
      guide.steps.map((s) => s.id)
    );

    return { guideId, stepId, summary };
  }

  public async submitStep(input: {
    guideId: number;
    titlePt: string;
    titleEn?: string | null;
    instructionPt: string;
    instructionEn?: string | null;
    actionVerb?: string;
    requiredItemPt?: string | null;
    requiredItemEn?: string | null;
    pinSlug?: string | null;
    actor: AuthenticatedUser;
  }): Promise<EasterEggStepRecord> {
    const rate = await this.cache.checkRateLimit(
      "easter_egg_step_submit",
      String(input.actor.id),
      10,
      3600
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const guide = await this.easterEggRepo.findGuideById(input.guideId);
    if (!guide) {
      throw new NotFoundError("easter_egg.error.not_found");
    }

    let stepPinId: number | null = null;
    if (input.pinSlug) {
      const resolvedPinId = await this.pinRepo.findPublishedIdBySlug(input.pinSlug);
      if (!resolvedPinId) {
        throw new NotFoundError("map.pin.not_found");
      }
      stepPinId = resolvedPinId;
    }

    const nextOrder =
      guide.steps.reduce((max, step) => Math.max(max, step.stepOrder), 0) + 1;

    const created = await this.easterEggRepo.createStep({
      guideId: input.guideId,
      stepOrder: nextOrder,
      titlePt: input.titlePt.trim(),
      titleEn: input.titleEn?.trim() ?? null,
      instructionPt: input.instructionPt.trim(),
      instructionEn: input.instructionEn?.trim() ?? null,
      actionVerb: input.actionVerb?.trim() || "visit",
      requiredItemPt: input.requiredItemPt?.trim() ?? null,
      requiredItemEn: input.requiredItemEn?.trim() ?? null,
      pinId: stepPinId,
    });

    await this.cache.deleteByPrefix(CacheKeys.prefixes.easterEggs);
    return created;
  }

  public async updateAdminGuide(
    id: number,
    input: {
      categoryCode?: string;
      difficulty?: string;
      titlePt?: string;
      titleEn?: string | null;
      summaryPt?: string;
      summaryEn?: string | null;
      triggerTimeWindow?: string | null;
      triggerWeather?: string | null;
      chapterRequirementPt?: string | null;
      chapterRequirementEn?: string | null;
      rewardDescriptionPt?: string | null;
      rewardDescriptionEn?: string | null;
      coverImageUrl?: string | null;
      imageUrls?: string[];
      videoUrl?: string | null;
      spoilerWarning?: boolean;
      verified?: boolean;
      status?: "pending" | "approved" | "rejected";
      steps?: Array<{
        titlePt: string;
        titleEn?: string | null;
        instructionPt: string;
        instructionEn?: string | null;
        actionVerb?: string;
        requiredItemPt?: string | null;
        requiredItemEn?: string | null;
        pinSlug?: string | null;
      }>;
    }
  ): Promise<EasterEggGuideDetailRecord> {
    let nextCoverImageUrl = input.coverImageUrl;
    let nextImageUrls = input.imageUrls;
    let nextVideoUrl = input.videoUrl;

    if (
      input.imageUrls !== undefined ||
      input.coverImageUrl !== undefined ||
      input.videoUrl !== undefined
    ) {
      const normalized = normalizeCatalogMedia({
        imageUrls: input.imageUrls,
        primaryImageUrl:
          input.imageUrls !== undefined && input.imageUrls.length === 0
            ? undefined
            : input.coverImageUrl,
        videoUrl: input.videoUrl,
        providersConfig: this.configProvider.getVideoProvidersConfig(),
      });
      if (input.imageUrls !== undefined || input.coverImageUrl !== undefined) {
        nextImageUrls = normalized.imageUrls;
        nextCoverImageUrl = normalized.primaryImageUrl;
      }
      if (input.videoUrl !== undefined) {
        nextVideoUrl = normalized.videoUrl;
      }
    }

    let resolvedSteps:
      | Array<{
          titlePt: string;
          titleEn?: string | null;
          instructionPt: string;
          instructionEn?: string | null;
          actionVerb: string;
          requiredItemPt?: string | null;
          requiredItemEn?: string | null;
          pinId?: number | null;
        }>
      | undefined;

    if (input.steps !== undefined) {
      resolvedSteps = [];
      for (const step of input.steps) {
        let stepPinId: number | null = null;
        if (step.pinSlug) {
          const foundPinId = await this.pinRepo.findPublishedIdBySlug(step.pinSlug);
          if (!foundPinId) {
            throw new NotFoundError("map.pin.not_found");
          }
          stepPinId = foundPinId;
        }
        resolvedSteps.push({
          titlePt: step.titlePt.trim(),
          titleEn: step.titleEn?.trim() ?? null,
          instructionPt: step.instructionPt.trim(),
          instructionEn: step.instructionEn?.trim() ?? null,
          actionVerb: step.actionVerb?.trim() || "visit",
          requiredItemPt: step.requiredItemPt?.trim() ?? null,
          requiredItemEn: step.requiredItemEn?.trim() ?? null,
          pinId: stepPinId,
        });
      }
    }

    const updated = await this.easterEggRepo.updateGuide(id, {
      categoryCode: input.categoryCode,
      difficulty: input.difficulty,
      titlePt: input.titlePt?.trim(),
      titleEn:
        input.titleEn !== undefined ? (input.titleEn?.trim() || null) : undefined,
      summaryPt: input.summaryPt?.trim(),
      summaryEn:
        input.summaryEn !== undefined ? (input.summaryEn?.trim() || null) : undefined,
      triggerTimeWindow:
        input.triggerTimeWindow !== undefined
          ? (input.triggerTimeWindow?.trim() || null)
          : undefined,
      triggerWeather:
        input.triggerWeather !== undefined
          ? (input.triggerWeather?.trim() || null)
          : undefined,
      chapterRequirementPt:
        input.chapterRequirementPt !== undefined
          ? (input.chapterRequirementPt?.trim() || null)
          : undefined,
      chapterRequirementEn:
        input.chapterRequirementEn !== undefined
          ? (input.chapterRequirementEn?.trim() || null)
          : undefined,
      rewardDescriptionPt:
        input.rewardDescriptionPt !== undefined
          ? (input.rewardDescriptionPt?.trim() || null)
          : undefined,
      rewardDescriptionEn:
        input.rewardDescriptionEn !== undefined
          ? (input.rewardDescriptionEn?.trim() || null)
          : undefined,
      coverImageUrl: nextCoverImageUrl,
      imageUrls: nextImageUrls,
      videoUrl: nextVideoUrl,
      spoilerWarning: input.spoilerWarning,
      verified: input.verified,
      status: input.status,
      steps: resolvedSteps,
    });
    if (!updated) {
      throw new NotFoundError("easter_egg.error.not_found");
    }
    await this.cache.deleteByPrefix(CacheKeys.prefixes.easterEggs);
    return updated;
  }

  public async deleteAdminGuide(id: number): Promise<void> {
    const deleted = await this.easterEggRepo.deleteGuide(id);
    if (!deleted) {
      throw new NotFoundError("easter_egg.error.not_found");
    }
    await this.cache.deleteByPrefix(CacheKeys.prefixes.easterEggs);
  }
}
