import { describe, expect, it } from "vitest";
import type { PinFeatureDto, RegionConfigItemDto } from "@/types/config";
import {
  createEmptyBehaviorProfile,
  rankPinsForPlayer,
  rankRegionsForPlayer,
  recordAffinityInteraction,
} from "./searchRecommender";

describe("searchRecommender", () => {
  const regions: RegionConfigItemDto[] = [
    {
      slug: "vice-city",
      namePt: "Vice City",
      nameEn: "Vice City",
      descriptionPt: "Centro",
      centerX: 1000,
      centerY: 1000,
      defaultZoom: 4,
      sortOrder: 1,
    },
    {
      slug: "port-gellhorn",
      namePt: "Port Gellhorn",
      nameEn: "Port Gellhorn",
      descriptionPt: "Oeste",
      centerX: -4500,
      centerY: 2000,
      defaultZoom: 4,
      sortOrder: 2,
    },
  ];

  const pins: PinFeatureDto[] = [
    {
      type: "Feature",
      id: 1,
      geometry: { type: "Point", coordinates: [0, 0] },
      properties: {
        id: 1,
        slug: "bar-vice",
        titlePt: "Vice Lounge Bar",
        titleEn: "Vice Lounge Bar",
        descriptionPt: null,
        categorySlug: "bars",
        categoryNamePt: "Bares",
        iconKey: "bars",
        colorHex: "#ec4899",
        regionSlug: "vice-city",
        regionNamePt: "Vice City",
        x: 1000,
        y: 1000,
        elevationHint: "ground",
        verified: true,
        hasVideo: false,
        videoCount: 0,
      },
    },
    {
      type: "Feature",
      id: 2,
      geometry: { type: "Point", coordinates: [0, 0] },
      properties: {
        id: 2,
        slug: "gun-gellhorn",
        titlePt: "Gellhorn Outfitters",
        titleEn: "Gellhorn Outfitters",
        descriptionPt: null,
        categorySlug: "ammu-nation",
        categoryNamePt: "Lojas de Armas",
        iconKey: "ammu-nation",
        colorHex: "#ef4444",
        regionSlug: "port-gellhorn",
        regionNamePt: "Port Gellhorn",
        x: -4500,
        y: 2000,
        elevationHint: "ground",
        verified: true,
        hasVideo: false,
        videoCount: 0,
      },
    },
  ];

  it("ranks player's frequently visited regions and recommends unfound pins in favorite categories", () => {
    const now = Date.now();
    let profile = createEmptyBehaviorProfile();
    profile = recordAffinityInteraction(profile, {
      regionSlug: "port-gellhorn",
      categorySlug: "ammu-nation",
      query: "armas",
      now,
    });
    profile = recordAffinityInteraction(profile, {
      regionSlug: "port-gellhorn",
      categorySlug: "ammu-nation",
      now,
    });

    const rankedRegions = rankRegionsForPlayer(regions, profile, "", now);
    expect(rankedRegions[0]?.region.slug).toBe("port-gellhorn");

    const recommended = rankPinsForPlayer(pins, [], profile, "", now);
    expect(recommended[0]?.properties.slug).toBe("gun-gellhorn");
  });
});
