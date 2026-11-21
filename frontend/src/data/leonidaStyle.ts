import type { StyleSpecification } from "maplibre-gl";
import type { BasemapMode } from "@/store/useMapStore";
import type { MapConfigDto } from "@/types/config";

export interface BasemapPalette {
  ocean: string;
}

export const BASEMAP_PALETTES: Record<BasemapMode, BasemapPalette> = {
  satellite: {
    ocean: "#2f90b0",
  },
  atlas: {
    ocean: "#4d6182",
  },
  roads: {
    ocean: "#2c66a5",
  },
};

/**
 * Builds a MapLibre StyleSpecification rendering real self-hosted GTADB.org
 * GTA VI raster tile sets (`day`, `dupzor,51`, `yanis,18` under CC BY 4.0)
 * in `identity` projection (`z_maplibre = z_gtadb + 2`), plus GPU symbol pins.
 */
export function buildLeonidaMapStyle(options: {
  mode: BasemapMode;
  mapConfig: MapConfigDto;
  regionLabels: GeoJSON.FeatureCollection;
  pins: GeoJSON.FeatureCollection;
}): StyleSpecification {
  const palette = BASEMAP_PALETTES[options.mode];

  return {
    version: 8,
    projection: { type: "identity" },
    sources: {
      "tiles-satellite": {
        type: "raster",
        tiles: ["/api/tiles/satellite/{z}/{x}/{y}"],
        tileSize: 256,
        minzoom: 2,
        maxzoom: 8,
      },
      "tiles-atlas": {
        type: "raster",
        tiles: ["/api/tiles/atlas/{z}/{x}/{y}"],
        tileSize: 256,
        minzoom: 2,
        maxzoom: 7,
      },
      "tiles-roads": {
        type: "raster",
        tiles: ["/api/tiles/roads/{z}/{x}/{y}"],
        tileSize: 256,
        minzoom: 2,
        maxzoom: 7,
      },
      regionLabels: {
        type: "geojson",
        data: options.regionLabels,
      },
      pins: {
        type: "geojson",
        data: options.pins,
        cluster: options.mapConfig.clustering.enabled,
        ...(options.mapConfig.clustering.enabled
          ? {
              clusterMaxZoom: options.mapConfig.clustering.maxClusterZoom,
              clusterRadius: options.mapConfig.clustering.radiusPx,
            }
          : {}),
      },
    },
    layers: [
      {
        id: "bg-ocean",
        type: "background",
        paint: { "background-color": palette.ocean },
      },
      {
        id: "raster-satellite",
        type: "raster",
        source: "tiles-satellite",
        layout: {
          visibility: options.mode === "satellite" ? "visible" : "none",
        },
        paint: {
          "raster-fade-duration": 150,
        },
      },
      {
        id: "raster-atlas",
        type: "raster",
        source: "tiles-atlas",
        layout: {
          visibility: options.mode === "atlas" ? "visible" : "none",
        },
        paint: {
          "raster-fade-duration": 150,
        },
      },
      {
        id: "raster-roads",
        type: "raster",
        source: "tiles-roads",
        layout: {
          visibility: options.mode === "roads" ? "visible" : "none",
        },
        paint: {
          "raster-fade-duration": 150,
        },
      },
      {
        id: "region-labels-symbol",
        type: "symbol",
        source: "regionLabels",
        layout: {
          "icon-image": ["concat", "region-label-", ["get", "slug"]],
          "icon-size": 0.78,
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
        paint: {
          "icon-opacity": 0.88,
        },
      },
      {
        id: "pins-cluster-halo",
        type: "circle",
        source: "pins",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#ec4899",
          "circle-opacity": 0.25,
          "circle-radius": [
            "step",
            ["get", "point_count"],
            24,
            10,
            30,
            25,
            36,
          ],
        },
      },
      {
        id: "pins-cluster-core",
        type: "circle",
        source: "pins",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": [
            "step",
            ["get", "point_count"],
            "#c026d3",
            10,
            "#f43f5e",
            25,
            "#f97316",
          ],
          "circle-radius": [
            "step",
            ["get", "point_count"],
            15,
            10,
            19,
            25,
            23,
          ],
          "circle-stroke-width": 2.5,
          "circle-stroke-color": "#ffffff",
        },
      },
      {
        id: "pins-selected-ring",
        type: "circle",
        source: "pins",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-radius": 20,
          "circle-color": "#ffffff",
          "circle-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            0.42,
            0,
          ],
          "circle-stroke-width": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            3.2,
            0,
          ],
          "circle-stroke-color": "#f97316",
        },
      },
      {
        id: "pins-symbol",
        type: "symbol",
        source: "pins",
        filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": ["concat", "pin-", ["get", "iconKey"]],
          "icon-size": [
            "interpolate",
            ["linear"],
            ["zoom"],
            2.0,
            0.38,
            3.2,
            0.54,
            4.5,
            0.76,
            6.0,
            0.98,
          ],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
        paint: {
          "icon-opacity": [
            "case",
            ["boolean", ["feature-state", "found"], false],
            0.32,
            1,
          ],
        },
      },
    ],
  };
}
