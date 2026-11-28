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
    expect(snapshot.fashionMeta.characters.length).toBeGreaterThanOrEqual(3);
    expect(snapshot.fashionMeta.slots.length).toBeGreaterThanOrEqual(9);
    expect(snapshot.vehiclesMeta.classes.length).toBeGreaterThanOrEqual(9);
    expect(snapshot.easterEggsMeta.categories.length).toBeGreaterThanOrEqual(5);

    const enums = await service.getEnums();
    expect(Object.keys(enums.enums).length).toBeGreaterThan(0);

    const assets = await service.getAssets();
    expect(assets.sprites.baseUrl).toBe("/assets/sprites/leonida-v1");
  });

  it("cross-validates fashion, vehicles, and easter-egg seeds against pins.seed.json", () => {
    const mapDeps = createInMemoryMapDeps();
    const pinSlugs = new Set(
      mapDeps.registry.getPinsSeedConfig().pins.map((p) => p.slug)
    );

    const fashion = mapDeps.registry.getFashionConfig();
    const itemSlugs = new Set<string>();
    for (const store of fashion.stores) {
      expect(pinSlugs.has(store.pinSlug)).toBe(true);
    }
    for (const item of fashion.items) {
      expect(pinSlugs.has(item.storePinSlug)).toBe(true);
      expect(itemSlugs.has(item.slug)).toBe(false);
      itemSlugs.add(item.slug);
    }
    for (const outfit of fashion.outfits) {
      expect(outfit.items.length).toBeGreaterThan(0);
      for (const piece of outfit.items) {
        expect(itemSlugs.has(piece.itemSlug)).toBe(true);
      }
    }

    const vehicles = mapDeps.registry.getVehiclesConfig();
    for (const vehicle of vehicles.vehicles) {
      expect(vehicle.locations.length).toBeGreaterThan(0);
      if (vehicle.recommendedModShopPinSlug) {
        expect(pinSlugs.has(vehicle.recommendedModShopPinSlug)).toBe(true);
      }
      for (const loc of vehicle.locations) {
        expect(pinSlugs.has(loc.pinSlug)).toBe(true);
      }
    }

    const easterEggs = mapDeps.registry.getEasterEggsConfig();
    for (const guide of easterEggs.guides) {
      expect(pinSlugs.has(guide.pinSlug)).toBe(true);
      expect(guide.steps.length).toBeGreaterThan(0);
      for (const step of guide.steps) {
        if (step.pinSlug) {
          expect(pinSlugs.has(step.pinSlug)).toBe(true);
        }
      }
    }
  });
});
