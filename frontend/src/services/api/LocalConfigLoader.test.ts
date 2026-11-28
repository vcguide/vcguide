import { describe, expect, it } from "vitest";
import { LocalConfigLoader } from "./LocalConfigLoader";

describe("LocalConfigLoader — Catalog Fallback Builders", () => {
  it("builds valid Fashion, Vehicles, and Easter Eggs fallback catalogs from JSON configs", () => {
    const pins = LocalConfigLoader.getPinsSeedConfig().pins;
    const validPinSlugs = new Set(pins.map((p) => p.slug));

    const fashion = LocalConfigLoader.buildFallbackFashionCatalog();
    expect(fashion.meta.characters.length).toBeGreaterThanOrEqual(3);
    expect(fashion.meta.slots.length).toBeGreaterThanOrEqual(9);
    expect(fashion.items.length).toBeGreaterThanOrEqual(10);
    expect(fashion.outfits.length).toBeGreaterThanOrEqual(4);
    for (const outfit of fashion.outfits) {
      expect(outfit.items.length).toBeGreaterThan(0);
      expect(outfit.shoppingStops.length).toBeGreaterThan(0);
      for (const stop of outfit.shoppingStops) {
        expect(validPinSlugs.has(stop.storePinSlug)).toBe(true);
      }
    }

    const vehicles = LocalConfigLoader.buildFallbackVehiclesCatalog();
    expect(vehicles.meta.classes.length).toBeGreaterThanOrEqual(9);
    expect(vehicles.vehicles.length).toBeGreaterThanOrEqual(8);
    for (const v of vehicles.vehicles) {
      expect(v.locations.length).toBeGreaterThan(0);
      for (const loc of v.locations) {
        expect(validPinSlugs.has(loc.pinSlug)).toBe(true);
      }
    }

    const easterEggs = LocalConfigLoader.buildFallbackEasterEggsCatalog();
    expect(easterEggs.meta.categories.length).toBeGreaterThanOrEqual(5);
    expect(easterEggs.guides.length).toBeGreaterThanOrEqual(6);
    for (const guide of easterEggs.guides) {
      expect(validPinSlugs.has(guide.pinSlug)).toBe(true);
      expect(guide.steps.length).toBeGreaterThan(0);
    }
  });
});
