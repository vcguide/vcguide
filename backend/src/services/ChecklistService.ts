import { CoordinateUtils } from "../domain/algorithms/CoordinateUtils.js";
import { NotFoundError } from "../domain/errors/AppError.js";
import type {
  ICacheService,
  IChecklistRepository,
  IPinRepository,
} from "../domain/interfaces/index.js";

const CHECKLIST_CACHE_TTL_SECONDS = 86_400;

export type ChecklistSyncMode = "merge" | "replace_cloud" | "cloud_only";

export interface CachedChecklistPayload {
  pinIds: number[];
  updatedAt: number;
}

export interface ChecklistSyncResult {
  pinIds: number[];
  mode: ChecklistSyncMode;
  addedCount: number;
  totalCount: number;
  syncedAt: number;
}

/**
 * POO service managing user checklist persistence in PostgreSQL (`user_checklists`)
 * with ultra-fast Redis (`gta6maps:user:<userId>:checklist`) read-through caching.
 */
export class ChecklistService {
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
    const cleanedInput = [
      ...new Set(localPinIds.filter((id) => Number.isInteger(id) && id > 0)),
    ];
    const validLocalIds = await this.pinRepo.findExistingPinIds(cleanedInput);
    const currentCloudIds = await this.checklistRepo.getFoundPinIds(userId);

    let finalIds: number[];
    let addedCount = 0;

    if (mode === "merge") {
      const merged = CoordinateUtils.mergeChecklists(
        validLocalIds,
        currentCloudIds
      );
      finalIds = await this.checklistRepo.mergeFoundPins(userId, merged, now);
      const cloudSet = new Set(currentCloudIds);
      addedCount = finalIds.filter((id) => !cloudSet.has(id)).length;
    } else if (mode === "replace_cloud") {
      finalIds = await this.checklistRepo.replaceFoundPins(
        userId,
        validLocalIds,
        now
      );
      const cloudSet = new Set(currentCloudIds);
      addedCount = finalIds.filter((id) => !cloudSet.has(id)).length;
    } else {
      finalIds = [...new Set(currentCloudIds)].sort((a, b) => a - b);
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
    const latestIds = await this.checklistRepo.getFoundPinIds(userId);
    const payload: CachedChecklistPayload = {
      pinIds: [...new Set(latestIds)].sort((a, b) => a - b),
      updatedAt: now,
    };
    await this.cache.setJson(
      this.checklistCacheKey(userId),
      payload,
      CHECKLIST_CACHE_TTL_SECONDS
    );
    return payload;
  }

  public async unmarkFound(
    userId: number,
    pinId: number
  ): Promise<CachedChecklistPayload> {
    const now = Date.now();
    await this.checklistRepo.removeFoundPin(userId, pinId);
    const latestIds = await this.checklistRepo.getFoundPinIds(userId);
    const payload: CachedChecklistPayload = {
      pinIds: [...new Set(latestIds)].sort((a, b) => a - b),
      updatedAt: now,
    };
    await this.cache.setJson(
      this.checklistCacheKey(userId),
      payload,
      CHECKLIST_CACHE_TTL_SECONDS
    );
    return payload;
  }

  private checklistCacheKey(userId: number): string {
    return this.cache.key("user", userId, "checklist");
  }
}
