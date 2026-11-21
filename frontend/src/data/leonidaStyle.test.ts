import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { describe, expect, it } from "vitest";
import {
  buildLeonidaBasemap,
  buildRegionLabelsGeoJson,
} from "./leonidaBasemap";
import { buildLeonidaMapStyle } from "./leonidaStyle";

describe("buildLeonidaMapStyle", () => {
  const mapConfig = {
    version: "1.1.0",
    projection: "planar" as const,
    bounds: { minX: 0, maxX: 8192, minY: 0, maxY: 8192 },
    planarExtent: { minLon: -90, maxLon: 90, minLat: -90, maxLat: 90 },
    initialView: { centerX: 3550, centerY: 4300, zoom: 1.15, minZoom: 0.4, maxZoom: 7.5 },
    clustering: { enabled: false, maxClusterZoom: 0, radiusPx: 42 },
    tileLayers: [],
  };

  it("passes MapLibre GL JS v6 style-spec validation with zero errors for every basemap mode", () => {
    const basemap = buildLeonidaBasemap(mapConfig.bounds, mapConfig.planarExtent);
    const regionLabels = buildRegionLabelsGeoJson(
      [
        {
          slug: "vice-city",
          namePt: "Vice City",
          nameEn: "Vice City",
          descriptionPt: "Teste",
          centerX: 5320,
          centerY: 5150,
          defaultZoom: 2.9,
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
        basemap,
        regionLabels,
        pins: emptyPins,
      });
      const errors = validateStyleMin(style);
      expect(errors).toEqual([]);
    }
  });
});
