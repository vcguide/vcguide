import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { describe, expect, it } from "vitest";
import { buildRegionLabelsGeoJson } from "./leonidaBasemap";
import { buildLeonidaMapStyle } from "./leonidaStyle";

describe("buildLeonidaMapStyle", () => {
  const mapConfig = {
    version: "2.0.0",
    projection: "planar" as const,
    bounds: { minX: -16384, maxX: 16384, minY: -16384, maxY: 16384 },
    planarExtent: { minLon: -90, maxLon: 90, minLat: -90, maxLat: 90 },
    initialView: { centerX: -2200, centerY: 800, zoom: 3.15, minZoom: 2, maxZoom: 8 },
    clustering: { enabled: false, maxClusterZoom: 0, radiusPx: 36 },
    tileLayers: [],
  };

  it("passes MapLibre GL JS v6 style-spec validation with zero errors for every basemap mode", () => {
    const regionLabels = buildRegionLabelsGeoJson(
      [
        {
          slug: "vice-city",
          namePt: "Vice City",
          nameEn: "Vice City",
          descriptionPt: "Teste",
          centerX: 350,
          centerY: 1150,
          defaultZoom: 4.4,
          sortOrder: 1,
        },
      ],
      mapConfig.bounds,
      mapConfig.planarExtent
    );
    const emptyPins: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [],
    };

    for (const mode of ["satellite", "atlas", "roads"] as const) {
      const style = buildLeonidaMapStyle({
        mode,
        mapConfig,
        regionLabels,
        pins: emptyPins,
      });
      const errors = validateStyleMin(style);
      expect(errors).toEqual([]);
    }
  });
});
