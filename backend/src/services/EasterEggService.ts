import { createHash } from "node:crypto";
import { CacheKeys } from "../config/CacheKeys.js";
import type { EasterEggsMetaSnapshot } from "../config/ConfigSchemas.js";
import {
  computeGuideCompletion,
  type GuideCompletionSummary,
} from "../domain/algorithms/CatalogDomainUtils.js";
import { NotFoundError, RateLimitError } from "../domain/errors/AppError.js";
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

  public async listUserProgress(
    userId: number
  ): Promise<UserEasterEggStepProgressRecord[]> {
    return this.easterEggRepo.listUserProgress(userId);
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
}
