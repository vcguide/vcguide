import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { describe, expect, it } from "vitest";
import { buildRegionLabelsGeoJson } from "./leonidaRegionLabels";
import { buildLeonidaMapStyle } from "./leonidaStyle";

describe("buildLeonidaMapStyle", () => {
  const mapConfig = {
    version: "2.0.0",
    projection: "planar" as const,
    bounds: { minX: -16384, maxX: 16384, minY: -16384, maxY: 16384 },
    planarExtent: { minLon: -90, maxLon: 90, minLat: -90, maxLat: 90 },
    initialView: { centerX: -2200, centerY: 800, zoom: 3.15, minZoom: 2, maxZoom: 8 },
    clustering: { enabled: false, maxClusterZoom: 0, radiusPx: 36 },
    tileLayers: [
      {
        id: "satellite",
        labelPt: "Padrão (Leonida)",
        tileUrlTemplate: "/api/tiles/custom-sat/{z}/{x}/{y}",
        tileSize: 256,
        minZoom: 3,
        maxZoom: 7,
        attribution: "GTA6 Maps",
        default: true,
        enabled: true,
      },
    ],
  };

  it("passes MapLibre GL JS v6 style-spec validation with zero errors and reads tileLayers from config", () => {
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

    const style = buildLeonidaMapStyle({
      mode: "satellite",
      mapConfig,
      regionLabels,
      pins: emptyPins,
    });
    const errors = validateStyleMin(style);
    expect(errors).toEqual([]);
    const rasterSrc = style.sources["tiles-satellite"] as {
      tiles: string[];
      tileSize: number;
      minzoom: number;
      maxzoom: number;
    };
    expect(rasterSrc.tiles).toEqual(["/api/tiles/custom-sat/{z}/{x}/{y}"]);
    expect(rasterSrc.tileSize).toBe(256);
    expect(rasterSrc.minzoom).toBe(3);
    expect(rasterSrc.maxzoom).toBe(7);
  });
});
