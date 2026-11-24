import path from "node:path";
import { describe, expect, it } from "vitest";
import { ConfigRegistry } from "../config/ConfigRegistry.js";
import type {
  CategoryCountRecord,
  ICacheService,
  IChecklistRepository,
  IPinRepository,
  PinDetailRecord,
  PinSummaryRecord,
  RegionCountRecord,
} from "../domain/interfaces/index.js";
import { ChecklistService } from "./ChecklistService.js";
import { PinService } from "./PinService.js";

export function createInMemoryMapDeps(configDir?: string) {
  const resolvedDir =
    configDir ?? path.resolve(import.meta.dirname, "../../../config");
  const registry = new ConfigRegistry(resolvedDir);
  const categoriesBySlug = new Map(
    registry.getCategoriesConfig().categories.map((c) => [c.slug, c])
  );
  const regionsBySlug = new Map(
    registry.getRegionsConfig().regions.map((r) => [r.slug, r])
  );

  const now = Date.now();
  const detailRecords: PinDetailRecord[] = registry
    .getPinsSeedConfig()
    .pins.map((item, idx) => {
      const cat = categoriesBySlug.get(item.categorySlug);
      const reg = regionsBySlug.get(item.regionSlug);
      const videos = (item.videos ?? []).map((v, vIdx) => ({
        id: idx * 10 + vIdx + 1,
        provider: v.provider,
        videoId: v.videoId,
        originalUrl: v.originalUrl,
        startSeconds: v.startSeconds,
        titlePt: v.titlePt,
        creatorName: v.creatorName,
        creatorChannelUrl: v.creatorChannelUrl ?? null,
        thumbnailUrl: null,
        votesCount: 1,
      }));
      return {
        id: idx + 1,
        slug: item.slug,
        titlePt: item.titlePt,
        titleEn: item.titleEn ?? null,
        descriptionPt: item.descriptionPt,
        howToReachPt: item.howToReachPt ?? null,
        floridaRefPt: item.floridaRefPt ?? null,
        screenshotUrl: item.screenshotUrl ?? null,
        gamePhotoUrl: item.gamePhotoUrl ?? null,
        realPhotoUrl: item.realPhotoUrl ?? null,
        categorySlug: item.categorySlug,
        categoryNamePt: cat?.namePt ?? item.categorySlug,
        iconKey: cat?.iconKey ?? "landmark",
        colorHex: cat?.colorHex ?? "#ec4899",
        regionSlug: item.regionSlug,
        regionNamePt: reg?.namePt ?? item.regionSlug,
        x: item.x,
        y: item.y,
        elevationHint: item.elevationHint,
        verified: item.verified,
        hasVideo: videos.length > 0,
        videoCount: videos.length,
        createdAt: now,
        updatedAt: now,
        videos,
      };
    });

  const userChecklistsMap = new Map<number, Set<number>>();
  const redisMap = new Map<string, string>();

  const pinRepo: IPinRepository = {
    listPublishedPins: async (): Promise<PinSummaryRecord[]> =>
      detailRecords.map((item) => ({
        id: item.id,
        slug: item.slug,
        titlePt: item.titlePt,
        titleEn: item.titleEn,
        descriptionPt: item.descriptionPt,
        categorySlug: item.categorySlug,
        categoryNamePt: item.categoryNamePt,
        iconKey: item.iconKey,
        colorHex: item.colorHex,
        regionSlug: item.regionSlug,
        regionNamePt: item.regionNamePt,
        x: item.x,
        y: item.y,
        elevationHint: item.elevationHint,
        verified: item.verified,
        hasVideo: item.hasVideo,
        videoCount: item.videoCount,
      })),
    findPublishedBySlug: async (slug) =>
      detailRecords.find((item) => item.slug === slug) ?? null,
    findExistingPinIds: async (ids) => {
      const valid = new Set(detailRecords.map((item) => item.id));
      return ids.filter((id) => valid.has(id));
    },
    listCategoryCounts: async (): Promise<CategoryCountRecord[]> => {
      const counts = new Map<string, number>();
      for (const item of detailRecords) {
        counts.set(item.categorySlug, (counts.get(item.categorySlug) ?? 0) + 1);
      }
      return registry.getCategoriesConfig().categories.map((cat) => ({
        slug: cat.slug,
        count: counts.get(cat.slug) ?? 0,
      }));
    },
    listRegionCounts: async (): Promise<RegionCountRecord[]> => {
      const counts = new Map<string, number>();
      for (const item of detailRecords) {
        if (!item.regionSlug) continue;
        counts.set(item.regionSlug, (counts.get(item.regionSlug) ?? 0) + 1);
      }
      return registry.getRegionsConfig().regions.map((reg) => ({
        slug: reg.slug,
        count: counts.get(reg.slug) ?? 0,
      }));
    },
    updatePinMedia: async (input) => {
      const target = detailRecords.find((item) => item.slug === input.slug);
      if (!target) return null;
      if (input.gamePhotoUrl !== undefined) target.gamePhotoUrl = input.gamePhotoUrl;
      if (input.realPhotoUrl !== undefined) target.realPhotoUrl = input.realPhotoUrl;
      if (input.screenshotUrl !== undefined) target.screenshotUrl = input.screenshotUrl;
      return target;
    },
  };

  const checklistRepo: IChecklistRepository = {
    getFoundPinIds: async (userId) =>
      [...(userChecklistsMap.get(userId) ?? [])].sort((a, b) => a - b),
    addFoundPin: async (userId, pinId) => {
      const set = userChecklistsMap.get(userId) ?? new Set<number>();
      set.add(pinId);
      userChecklistsMap.set(userId, set);
    },
    removeFoundPin: async (userId, pinId) => {
      const set = userChecklistsMap.get(userId);
      if (!set) return false;
      return set.delete(pinId);
    },
    mergeFoundPins: async (userId, pinIds) => {
      const set = userChecklistsMap.get(userId) ?? new Set<number>();
      for (const id of pinIds) set.add(id);
      userChecklistsMap.set(userId, set);
      return [...set].sort((a, b) => a - b);
    },
    replaceFoundPins: async (userId, pinIds) => {
      const set = new Set<number>(pinIds);
      userChecklistsMap.set(userId, set);
      return [...set].sort((a, b) => a - b);
    },
  };

  const cache: ICacheService = {
    key: (...parts) => `gta6maps:${parts.join(":")}`,
    isCircuitOpen: () => false,
    getJson: async <T>(k: string) => {
      const v = redisMap.get(k);
      return v ? (JSON.parse(v) as T) : null;
    },
    setJson: async (k, val) => {
      redisMap.set(k, JSON.stringify(val));
    },
    del: async (k) => {
      redisMap.delete(k);
    },
    deleteByPrefix: async () => 0,
    checkRateLimit: async (_s, _id, limit) => ({
      allowed: true,
      remaining: limit - 1,
      resetAtEpochMs: Date.now() + 60_000,
    }),
    ping: async () => ({ ok: true, latencyMs: 1 }),
    close: async () => {},
  };

  return { registry, pinRepo, checklistRepo, cache, redisMap, detailRecords };
}

describe("PinService & ChecklistService", () => {
  it("generates GeoJSON pins with numeric IDs & planar coords and caches in Redis", async () => {
    const deps = createInMemoryMapDeps();
    const pinService = new PinService(deps.pinRepo, deps.registry, deps.cache);

    const collection = await pinService.getPublishedPinsGeoJson();
    expect(collection.totalCount).toBe(2836);
    expect(collection.features[0]?.id).toBe(1);
    expect(collection.features[0]?.geometry.type).toBe("Point");
    expect(deps.redisMap.has("gta6maps:pins:published:v5")).toBe(true);

    const filtered = await pinService.getPublishedPinsGeoJson({
      q: "Woodhatch",
    });
    expect(filtered.features.some((f) => f.properties.slug === "gps-ammu-nation-1")).toBe(true);

    const detail = await pinService.getPinBySlug("gps-ammu-nation-1");
    expect(detail.videos.length).toBeGreaterThanOrEqual(1);
    expect(deps.redisMap.has("gta6maps:pin:gps-ammu-nation-1")).toBe(true);
  });

  it("merges localStorage progress into cloud Postgres+Redis and reads through Redis", async () => {
    const deps = createInMemoryMapDeps();
    const checklistService = new ChecklistService(
      deps.checklistRepo,
      deps.pinRepo,
      deps.cache
    );

    await deps.checklistRepo.addFoundPin(1, 3, Date.now());
    const syncMerge = await checklistService.syncChecklist(
      1,
      [1, 2, 999999],
      "merge"
    );

    expect(syncMerge.pinIds).toEqual([1, 2, 3]);
    expect(syncMerge.addedCount).toBe(2);
    expect(deps.redisMap.has("gta6maps:user:1:checklist")).toBe(true);

    /* Redis read-through cache hit, then PG fallback on cache miss */
    deps.redisMap.delete("gta6maps:user:1:checklist");
    const fetched = await checklistService.getChecklist(1);
    expect(fetched.pinIds).toEqual([1, 2, 3]);
    expect(deps.redisMap.has("gta6maps:user:1:checklist")).toBe(true);

    await checklistService.markFound(1, 5);
    expect((await checklistService.getChecklist(1)).pinIds).toEqual([1, 2, 3, 5]);

    await checklistService.unmarkFound(1, 2);
    expect((await checklistService.getChecklist(1)).pinIds).toEqual([1, 3, 5]);

    const replaced = await checklistService.syncChecklist(1, [4], "replace_cloud");
    expect(replaced.pinIds).toEqual([4]);

    await expect(checklistService.markFound(1, 999999)).rejects.toMatchObject({
      code: "NOT_FOUND",
      messageKey: "map.pin.not_found",
    });
  });
});
