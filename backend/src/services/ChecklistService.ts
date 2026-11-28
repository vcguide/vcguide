import { CacheKeys } from "../config/CacheKeys.js";
import { NotFoundError } from "../domain/errors/AppError.js";
import type {
  CachedChecklistPayloadDto,
  ChecklistSyncModeDto,
  ChecklistSyncResultDto,
  ICacheService,
  IChecklistRepository,
  IChecklistService,
  IPinRepository,
} from "../domain/interfaces/index.js";

const CHECKLIST_CACHE_TTL_SECONDS = 86_400;

export type ChecklistSyncMode = ChecklistSyncModeDto;
export type CachedChecklistPayload = CachedChecklistPayloadDto;
export type ChecklistSyncResult = ChecklistSyncResultDto;

/**
 * POO service managing user checklist persistence in PostgreSQL (`user_checklists`)
 * with ultra-fast Redis (`gta6maps:user:<userId>:checklist`) read-through caching.
 */
export class ChecklistService implements IChecklistService {
  private readonly checklistRepo: IChecklistRepository;
  private readonly pinRepo: IPinRepository;
  private readonly cache: ICacheService;

  constructor(
    checklistRepo: IChecklistRepository,
    pinRepo: IPinRepository,
    cache: ICacheService
  ) {
    this.checklistRepo = checklistRepo;
    this.pinRepo = pinRepo;
    this.cache = cache;
  }

  public async getChecklist(userId: number): Promise<CachedChecklistPayload> {
    const cacheKey = this.checklistCacheKey(userId);
    const cached = await this.cache.getJson<CachedChecklistPayload>(cacheKey);
    if (cached) {
      return cached;
    }

    const pinIds = await this.checklistRepo.getFoundPinIds(userId);
    const sorted = [...new Set(pinIds)].sort((a, b) => a - b);
    const payload: CachedChecklistPayload = {
      pinIds: sorted,
      updatedAt: Date.now(),
    };
    await this.cache.setJson(cacheKey, payload, CHECKLIST_CACHE_TTL_SECONDS);
    return payload;
  }

  public async syncChecklist(
    userId: number,
    localPinIds: readonly number[],
    mode: ChecklistSyncMode
  ): Promise<ChecklistSyncResult> {
    const now = Date.now();
    let finalIds: number[];
    let addedCount = 0;

    if (mode === "cloud_only") {
      const currentCloudIds = await this.checklistRepo.getFoundPinIds(userId);
      finalIds = [...new Set(currentCloudIds)].sort((a, b) => a - b);
    } else {
      const cleanedInput = [
        ...new Set(localPinIds.filter((id) => Number.isInteger(id) && id > 0)),
      ];
      const [validLocalIds, currentCloudIds] = await Promise.all([
        this.pinRepo.findExistingPinIds(cleanedInput),
        this.checklistRepo.getFoundPinIds(userId),
      ]);
      const cloudSet = new Set(currentCloudIds);

      if (mode === "merge") {
        const deltaIds = validLocalIds.filter((id) => !cloudSet.has(id));
        finalIds =
          deltaIds.length > 0
            ? await this.checklistRepo.mergeFoundPins(userId, deltaIds, now)
            : [...cloudSet].sort((a, b) => a - b);
        addedCount = finalIds.filter((id) => !cloudSet.has(id)).length;
      } else {
        finalIds = await this.checklistRepo.replaceFoundPins(
          userId,
          validLocalIds,
          now
        );
        addedCount = finalIds.filter((id) => !cloudSet.has(id)).length;
      }
    }

    const cachePayload: CachedChecklistPayload = {
      pinIds: finalIds,
      updatedAt: now,
    };
    await this.cache.setJson(
      this.checklistCacheKey(userId),
      cachePayload,
      CHECKLIST_CACHE_TTL_SECONDS
    );

    return {
      pinIds: finalIds,
      mode,
      addedCount,
      totalCount: finalIds.length,
      syncedAt: now,
    };
  }

  public async markFound(
    userId: number,
    pinId: number
  ): Promise<CachedChecklistPayload> {
    const existing = await this.pinRepo.findExistingPinIds([pinId]);
    if (!existing.includes(pinId)) {
      throw new NotFoundError("map.pin.not_found");
    }

    const now = Date.now();
    await this.checklistRepo.addFoundPin(userId, pinId, now);
    await this.cache.del(this.checklistCacheKey(userId));
    const latestIds = await this.checklistRepo.getFoundPinIds(userId);
    return {
      pinIds: [...new Set(latestIds)].sort((a, b) => a - b),
      updatedAt: now,
    };
  }

  public async unmarkFound(
    userId: number,
    pinId: number
  ): Promise<CachedChecklistPayload> {
    const now = Date.now();
    await this.checklistRepo.removeFoundPin(userId, pinId);
    await this.cache.del(this.checklistCacheKey(userId));
    const latestIds = await this.checklistRepo.getFoundPinIds(userId);
    return {
      pinIds: [...new Set(latestIds)].sort((a, b) => a - b),
      updatedAt: now,
    };
  }

  public async clearChecklist(userId: number): Promise<CachedChecklistPayload> {
    const now = Date.now();
    await this.checklistRepo.replaceFoundPins(userId, [], now);
    await this.cache.del(this.checklistCacheKey(userId));
    return {
      pinIds: [],
      updatedAt: now,
    };
  }

  private checklistCacheKey(userId: number): string {
    return CacheKeys.userChecklist(userId);
  }
}
