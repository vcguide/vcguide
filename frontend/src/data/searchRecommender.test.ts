import { describe, expect, it } from "vitest";
import type { PinFeatureDto } from "@/types/config";
import {
  computeDecayScore,
  createEmptyBehaviorProfile,
  matchesPinSearchQuery,
  rankPinsForPlayer,
  recordAffinityInteraction,
} from "./searchRecommender";

const SAMPLE_PIN: PinFeatureDto = {
  type: "Feature",
  id: 10,
  geometry: { type: "Point", coordinates: [0, 0] },
  properties: {
    id: 10,
    slug: "ocean-view-bar",
    titlePt: "Bar Ocean View",
    titleEn: "Ocean View Lounge",
    descriptionPt: "Bar clássico na avenida principal",
    categorySlug: "bars",
    categoryNamePt: "Bares",
    iconKey: "bars",
    colorHex: "#ec4899",
    regionSlug: "vice-beach",
    regionNamePt: "Vice Beach",
    x: 2600,
    y: 1200,
    elevationHint: "ground",
    verified: true,
    hasVideo: false,
    videoCount: 0,
  },
};

describe("searchRecommender", () => {
  it("prevents stale affinity count resurrection after long inactivity", () => {
    const t0 = 1_700_000_000_000;
    const thirtyDaysLater = t0 + 30 * 24 * 3_600_000;

    const initial = {
      ...createEmptyBehaviorProfile(),
      categoryAffinity: {
        bars: { count: 25, lastUsedAt: t0 },
      },
    };

    const decayedBefore = computeDecayScore(
      initial.categoryAffinity.bars,
      thirtyDaysLater
    );
    expect(decayedBefore).toBeLessThan(0.05);

    const updated = recordAffinityInteraction(initial, {
      categorySlug: "bars",
      now: thirtyDaysLater,
    });
    expect(updated.categoryAffinity.bars!.count).toBeGreaterThanOrEqual(1);
    expect(updated.categoryAffinity.bars!.count).toBeLessThan(1.1);
  });

  it("supports typo tolerance (<=1 edit on tokens >=4 chars), extra category text, and deterministic tie-breaking", () => {
    expect(
      matchesPinSearchQuery(SAMPLE_PIN, "ocena baech", ["ocena", "baech"])
    ).toBe(true);
    expect(
      matchesPinSearchQuery(SAMPLE_PIN, "nightlife", ["nightlife"], "Nightlife Food & Drink")
    ).toBe(true);

    const pin2: PinFeatureDto = {
      ...SAMPLE_PIN,
      id: 2,
      properties: { ...SAMPLE_PIN.properties, id: 2, slug: "ocean-view-2" },
    };
    const ranked = rankPinsForPlayer(
      [SAMPLE_PIN, pin2],
      [],
      createEmptyBehaviorProfile(),
      "ocena"
    );
    expect(ranked.map((p) => p.id)).toEqual([2, 10]);
  });
});
