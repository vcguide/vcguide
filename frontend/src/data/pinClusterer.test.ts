import { describe, expect, it } from "vitest";
import type { PinFeatureDto } from "@/types/config";
import { clusterPinsAtZoom } from "./pinClusterer";

function makePin(
  id: number,
  lon: number,
  lat: number,
  categorySlug: string,
  iconKey: string,
  categoryNamePt = categorySlug
): PinFeatureDto {
  return {
    type: "Feature",
    id,
    geometry: {
      type: "Point",
      coordinates: [lon, lat],
    },
    properties: {
      id,
      slug: `pin-${id}`,
      titlePt: `Pin ${id}`,
      titleEn: `Pin ${id}`,
      descriptionPt: null,
      categorySlug,
      categoryNamePt,
      iconKey,
      colorHex: "#ec4899",
      regionSlug: "vice-city",
      regionNamePt: "Vice City",
      x: lon,
      y: lat,
      elevationHint: "surface",
      verified: true,
      hasVideo: false,
      videoCount: 0,
    },
  };
}

describe("clusterPinsAtZoom", () => {
  it("groups 4 nearby pins and displays the dominant category icon with numeric badge", () => {
    const pins = [
      makePin(1, 0.1, 0.1, "bars", "bar", "Bares"),
      makePin(2, 0.25, 0.15, "hidden-packages", "package", "Pacotes Ocultos"),
      makePin(3, 0.2, 0.2, "hidden-packages", "package", "Pacotes Ocultos"),
      makePin(4, 0.3, 0.1, "hidden-packages", "package", "Pacotes Ocultos"),
    ];

    const res = clusterPinsAtZoom(pins, {
      zoom: 2.35,
      enabled: true,
      maxClusterZoom: 5.2,
      radiusPx: 40,
    });

    expect(res.collection.features).toHaveLength(1);
    const cluster = res.collection.features[0];
    expect(cluster?.properties).toMatchObject({
      isCluster: true,
      clusterCount: 4,
      iconKey: "package",
      countBadgeImage: "cluster-badge-4",
      dominantCategorySlug: "hidden-packages",
      dominantCategoryNamePt: "Pacotes Ocultos",
      dominantCount: 3,
    });
    const key = String(cluster?.properties?.clusterKey);
    expect(res.clustersByKey.get(key)?.members).toHaveLength(4);
  });

  it("keeps well-separated pins as individual features with their numeric ids", () => {
    const pins = [
      makePin(10, -50, -40, "bars", "bar"),
      makePin(20, 50, 40, "stunt-jumps", "ramp"),
    ];

    const res = clusterPinsAtZoom(pins, {
      zoom: 2.35,
      enabled: true,
      maxClusterZoom: 5.2,
      radiusPx: 40,
    });

    expect(res.clustersByKey.size).toBe(0);
    expect(res.collection.features).toHaveLength(2);
    expect(res.collection.features.map((f) => f.id)).toEqual([10, 20]);
  });

  it("returns all individual pins untouched when clustering is disabled or zoomed past maxClusterZoom", () => {
    const pins = [
      makePin(1, 0, 0, "bars", "bar"),
      makePin(2, 0.01, 0.01, "bars", "bar"),
    ];

    const disabled = clusterPinsAtZoom(pins, {
      zoom: 2,
      enabled: false,
      maxClusterZoom: 5.2,
      radiusPx: 40,
    });
    expect(disabled.clustersByKey.size).toBe(0);
    expect(disabled.collection.features).toHaveLength(2);

    const zoomedIn = clusterPinsAtZoom(pins, {
      zoom: 5.2,
      enabled: true,
      maxClusterZoom: 5.2,
      radiusPx: 40,
    });
    expect(zoomedIn.clustersByKey.size).toBe(0);
    expect(zoomedIn.collection.features).toHaveLength(2);
  });

  it("caps badge label at 99+ when more than 99 pins cluster together", () => {
    const pins = Array.from({ length: 105 }, (_, idx) =>
      makePin(idx + 1, (idx % 5) * 0.01, Math.floor(idx / 5) * 0.01, "shops", "shop")
    );

    const res = clusterPinsAtZoom(pins, {
      zoom: 2,
      enabled: true,
      maxClusterZoom: 5.2,
      radiusPx: 40,
    });

    expect(res.collection.features).toHaveLength(1);
    expect(res.collection.features[0]?.properties?.clusterCount).toBe(105);
    expect(res.collection.features[0]?.properties?.countBadgeImage).toBe(
      "cluster-badge-99+"
    );
  });

  it("keeps the selected pin unclustered on top while clustering remaining nearby pins", () => {
    const pins = [
      makePin(1, 0.1, 0.1, "mod-shops", "mod-shops", "Oficinas"),
      makePin(2, 0.25, 0.15, "hidden-packages", "package", "Pacotes Ocultos"),
      makePin(3, 0.2, 0.2, "hidden-packages", "package", "Pacotes Ocultos"),
      makePin(4, 0.3, 0.1, "hidden-packages", "package", "Pacotes Ocultos"),
    ];

    const res = clusterPinsAtZoom(pins, {
      zoom: 2.35,
      enabled: true,
      maxClusterZoom: 5.2,
      radiusPx: 40,
      pinnedSelectedSlug: "pin-1",
    });

    expect(res.collection.features).toHaveLength(2);
    const cluster = res.collection.features.find(
      (f) => f.properties?.isCluster === true
    );
    const pinned = res.collection.features.find((f) => f.id === 1);
    expect(cluster?.properties?.clusterCount).toBe(3);
    expect(pinned?.properties?.isCluster).not.toBe(true);
    expect(pinned?.properties?.slug).toBe("pin-1");
  });
});
