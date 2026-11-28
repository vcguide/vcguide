import { describe, expect, it } from "vitest";
import {
  computeGuideCompletion,
  deduplicateShoppingStoreStops,
  slugifyCatalogTitle,
} from "./CatalogDomainUtils.js";

describe("CatalogDomainUtils", () => {
  it("deduplicates outfit store stops while preserving order and summing totals", () => {
    const result = deduplicateShoppingStoreStops([
      {
        storePinId: 10,
        storePinSlug: "gps-clothing-6",
        storePinTitlePt: "Wonder Whale",
        priceUsd: 145,
      },
      {
        storePinId: 20,
        storePinSlug: "gps-clothing-3",
        storePinTitlePt: "Bargain World",
        priceUsd: 85,
      },
      {
        storePinId: 20,
        storePinSlug: "gps-clothing-3",
        storePinTitlePt: "Bargain World",
        priceUsd: 65,
      },
      {
        storePinId: 30,
        storePinSlug: "gps-footwear-3",
        storePinTitlePt: "Flip Flop House",
        priceUsd: 55,
      },
    ]);

    expect(result.totalStoresCount).toBe(3);
    expect(result.totalPriceUsd).toBe(350);
    expect(result.stops).toEqual([
      {
        order: 1,
        storePinId: 10,
        storePinSlug: "gps-clothing-6",
        storePinTitlePt: "Wonder Whale",
        itemsCount: 1,
        subtotalUsd: 145,
      },
      {
        order: 2,
        storePinId: 20,
        storePinSlug: "gps-clothing-3",
        storePinTitlePt: "Bargain World",
        itemsCount: 2,
        subtotalUsd: 150,
      },
      {
        order: 3,
        storePinId: 30,
        storePinSlug: "gps-footwear-3",
        storePinTitlePt: "Flip Flop House",
        itemsCount: 1,
        subtotalUsd: 55,
      },
    ]);
  });

  it("computes easter egg step completion safely against duplicates and empty guides", () => {
    expect(computeGuideCompletion([], [])).toEqual({
      completedCount: 0,
      totalSteps: 0,
      completionPercent: 0,
      isComplete: false,
    });

    expect(computeGuideCompletion([1, 1, 999, 2], [1, 2, 3])).toEqual({
      completedCount: 2,
      totalSteps: 3,
      completionPercent: 67,
      isComplete: false,
    });

    expect(computeGuideCompletion([1, 2, 3], [1, 2, 3])).toEqual({
      completedCount: 3,
      totalSteps: 3,
      completionPercent: 100,
      isComplete: true,
    });
  });

  it("slugifies accents and symbols cleanly", () => {
    expect(slugifyCatalogTitle("Noite de Gala em Capri!", "abc123")).toBe(
      "noite-de-gala-em-capri-abc123"
    );
    expect(slugifyCatalogTitle("   ---   ")).toBe("item");
  });
});
