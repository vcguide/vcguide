import { describe, expect, it } from "vitest";
import { CacheKeys } from "../config/CacheKeys.js";
import { createInMemoryMapDeps } from "../test-utils/inMemoryRepos.js";
import { ChecklistService } from "./ChecklistService.js";
import { PinService } from "./PinService.js";

export { createInMemoryMapDeps };

describe("PinService & ChecklistService", () => {
  it("generates GeoJSON pins with numeric IDs & planar coords and caches in Redis", async () => {
    const deps = createInMemoryMapDeps();
    const pinService = new PinService(deps.pinRepo, deps.registry, deps.cache);

    const collection = await pinService.getPublishedPinsGeoJson();
    expect(collection.totalCount).toBe(7956);
    expect(collection.features[0]?.id).toBe(1);
    expect(collection.features[0]?.geometry.type).toBe("Point");
    expect(deps.redisMap.has(CacheKeys.pinsPublished())).toBe(true);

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

  it("coalesces concurrent GeoJSON builds and skips redundant catalog SQL queries", async () => {
    const deps = createInMemoryMapDeps();
    let listPublishedCalls = 0;
    let categoryCountCalls = 0;
    const origListPublished = deps.pinRepo.listPublishedPins;

    deps.pinRepo.listPublishedPins = async () => {
      listPublishedCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return origListPublished();
    };
    deps.pinRepo.listCategoryCounts = async () => {
      categoryCountCalls += 1;
      return [];
    };

    const pinService = new PinService(deps.pinRepo, deps.registry, deps.cache);
    const [a, b, c] = await Promise.all([
      pinService.getPublishedPinsGeoJson(),
      pinService.getPublishedPinsGeoJson(),
      pinService.getPublishedPinsGeoJson(),
    ]);
    expect(listPublishedCalls).toBe(1);
    expect(a.totalCount).toBe(7956);
    expect(b.contentHash).toBe(a.contentHash);
    expect(c.contentHash).toBe(a.contentHash);

    const summary = await pinService.getCatalogSummary();
    expect(categoryCountCalls).toBe(0);
    expect(summary.totalPins).toBe(7956);
  });

  it("skips pin validation in cloud_only mode, merges delta only, and invalidates via DEL", async () => {
    const deps = createInMemoryMapDeps();
    let findExistingCalls = 0;
    let mergeCalls = 0;
    let lastMergedIds: number[] = [];
    const origFindExisting = deps.pinRepo.findExistingPinIds;
    const origMerge = deps.checklistRepo.mergeFoundPins;

    deps.pinRepo.findExistingPinIds = async (ids) => {
      findExistingCalls += 1;
      return origFindExisting(ids);
    };
    deps.checklistRepo.mergeFoundPins = async (userId, ids, foundAt) => {
      mergeCalls += 1;
      lastMergedIds = ids;
      return origMerge(userId, ids, foundAt);
    };

    const checklistService = new ChecklistService(
      deps.checklistRepo,
      deps.pinRepo,
      deps.cache
    );
    await deps.checklistRepo.addFoundPin(2, 3, Date.now());

    const cloudOnly = await checklistService.syncChecklist(2, [1, 2], "cloud_only");
    expect(cloudOnly.pinIds).toEqual([3]);
    expect(findExistingCalls).toBe(0);

    const merged = await checklistService.syncChecklist(2, [1, 2, 3], "merge");
    expect(mergeCalls).toBe(1);
    expect(lastMergedIds).toEqual([1, 2]);
    expect(merged.pinIds).toEqual([1, 2, 3]);

    await checklistService.markFound(2, 5);
    expect(deps.redisMap.has("gta6maps:user:2:checklist")).toBe(false);

    const cleared = await checklistService.clearChecklist(2);
    expect(cleared.pinIds).toEqual([]);
  });
});
