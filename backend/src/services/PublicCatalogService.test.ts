import { describe, expect, it } from "vitest";
import { createInMemoryMapDeps } from "../test-utils/inMemoryRepos.js";
import { PublicCatalogService } from "./PublicCatalogService.js";

describe("PublicCatalogService", () => {
  it("serves config snapshot, enums, and assets directly from RAM", async () => {
    const mapDeps = createInMemoryMapDeps();
    const service = new PublicCatalogService(mapDeps.registry, mapDeps.cache);

    const snapshot = await service.getConfigSnapshot();
    expect(snapshot.app.brand.shortName).toBeTruthy();
    expect(snapshot.categories.categories.length).toBeGreaterThan(50);

    const enums = await service.getEnums();
    expect(Object.keys(enums.enums).length).toBeGreaterThan(0);

    const assets = await service.getAssets();
    expect(assets.sprites.baseUrl).toBe("/assets/sprites/leonida-v1");
  });
});
