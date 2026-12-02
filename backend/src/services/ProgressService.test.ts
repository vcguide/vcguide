import path from "node:path";
import { describe, expect, it } from "vitest";
import { CacheKeys } from "../config/CacheKeys.js";
import { ConfigRegistry } from "../config/ConfigRegistry.js";
import { ProgressService } from "./ProgressService.js";
import {
  createInMemoryCache,
  createInMemoryMapDeps,
  createInMemoryProgressRepo,
  createInMemoryVehicleRepo,
} from "../test-utils/inMemoryRepos.js";

describe("ProgressService", () => {
  const configDir = path.resolve(process.cwd(), "../config");

  it("loads the full 100% progress catalog with Redis caching and manages multi-save sync", async () => {
    const registry = new ConfigRegistry(configDir);
    const { cache, redisMap } = createInMemoryCache();
    const { checklistRepo } = createInMemoryMapDeps(configDir);
    const vehicleRepo = createInMemoryVehicleRepo(registry);
    const progressRepo = createInMemoryProgressRepo();

    const service = new ProgressService(
      progressRepo,
      checklistRepo,
      vehicleRepo,
      registry,
      cache
    );

    const catalog = await service.getCatalog();
    expect(catalog.summary.totalRequiredFor100).toBe(35);
    expect(catalog.collectibleSets.length).toBe(20);
    expect(catalog.vehicleCollections.length).toBe(43);
    expect(catalog.wildlife.length).toBe(255);
    expect(catalog.trophies.length).toBe(55);
    expect(catalog.challenges.length).toBe(80);
    expect(redisMap.has(CacheKeys.progressCatalog())).toBe(true);

    const initial = await service.getUserProgress(1);
    expect(initial.activeSaveSlot.name).toBe("Main Save");
    expect(initial.saveSlots).toHaveLength(1);

    const slot2 = await service.createSaveSlot(1, { name: "Platina Sem Cheats" });
    expect(slot2.name).toBe("Platina Sem Cheats");

    const updated = await service.upsertEntry(1, slot2.id, {
      domainType: "trophy",
      itemSlug: "vice-got-a-price",
      completedCount: 1,
      completed: true,
    });
    expect(updated.activeSaveSlot.id).toBe(slot2.id);
    expect(updated.entries).toHaveLength(1);
    expect(updated.entries[0]?.completed).toBe(true);

    const synced = await service.syncProgress(1, slot2.id, [
      {
        domainType: "wildlife",
        itemSlug: "wildlife-fish-1",
        completedCount: 1,
        completed: true,
      },
      {
        domainType: "challenge",
        itemSlug: "challenge-combat-1",
        completedCount: 25,
        completed: false,
      },
    ]);
    expect(synced.entries).toHaveLength(3);

    const shared = await service.getSharedProgress(slot2.shareSlug);
    expect(shared.entries).toHaveLength(3);
  });
});
