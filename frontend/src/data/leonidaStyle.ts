import type { StyleSpecification } from "maplibre-gl";
import type { BasemapMode } from "@/store/useMapStore";
import type { MapConfigDto, ThemeConfigDto } from "@/types/config";

export interface BasemapPalette {
  ocean: string;
}

export const BASEMAP_PALETTES: Record<BasemapMode, BasemapPalette> = {
  satellite: {
    ocean: "#2f90b0",
  },
};

export function buildPinLayers(
  foundOpacity: number
): StyleSpecification["layers"] {
  return [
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
        "circle-stroke-color": "#38bdf8",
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
          0.34,
          3.0,
          0.46,
          4.2,
          0.66,
          5.5,
          0.86,
          7.0,
          1.0,
        ],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
      },
      paint: {
        "icon-opacity": [
          "case",
          ["boolean", ["feature-state", "found"], false],
          foundOpacity,
          1,
        ],
      },
    },
  ];
}

/**
 * Builds a MapLibre StyleSpecification rendering the default GTA VI Leonida
 * raster tile layer (`satellite`) in `identity` projection (`z_maplibre = z_gtadb + 2`),
 * plus GPU symbol pins with smart low-zoom separation and click responsiveness.
 */
export function buildLeonidaMapStyle(options: {
  mode: BasemapMode;
  mapConfig: MapConfigDto;
  themeConfig?: ThemeConfigDto;
  spriteUrl?: string;
  regionLabels: GeoJSON.FeatureCollection;
  neighborhoods?: GeoJSON.FeatureCollection;
  pins: GeoJSON.FeatureCollection;
  clusterPins?: boolean;
}): StyleSpecification {
  const oceanColor =
    options.themeConfig?.gradients.oceanWater ??
    BASEMAP_PALETTES[options.mode]?.ocean ??
    BASEMAP_PALETTES.satellite.ocean;
  const foundOpacity =
    options.themeConfig?.semantics.foundPinOpacity ?? 0.32;
  const clusteringEnabled =
    options.clusterPins ?? options.mapConfig.clustering.enabled;
  const activeLayer =
    options.mapConfig.tileLayers.find(
      (layer) => layer.enabled && layer.id === options.mode
    ) ??
    options.mapConfig.tileLayers.find((layer) => layer.enabled && layer.default) ??
    options.mapConfig.tileLayers.find((layer) => layer.enabled);

  const tileUrl = activeLayer?.tileUrlTemplate ?? "/api/tiles/satellite/{z}/{x}/{y}";
  const tileSize = activeLayer?.tileSize ?? 128;
  const minZoom = activeLayer?.minZoom ?? 2;
  const maxZoom = activeLayer?.maxZoom ?? 8;

  return {
    version: 8,
    projection: { type: "identity" },
    ...(options.spriteUrl ? { sprite: options.spriteUrl } : {}),
    sources: {
      "tiles-satellite": {
        type: "raster",
        tiles: [tileUrl],
        tileSize,
        minzoom: minZoom,
        maxzoom: maxZoom,
      },
      neighborhoods: {
        type: "geojson",
        data: options.neighborhoods ?? {
          type: "FeatureCollection",
          features: [],
        },
        promoteId: "id",
      },
      regionLabels: {
        type: "geojson",
        data: options.regionLabels,
      },
      "route-line": {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [],
        },
      },
      "route-stops": {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [],
        },
      },
      "custom-notes": {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [],
        },
      },
      pins: {
        type: "geojson",
        data: options.pins,
        cluster: clusteringEnabled,
        ...(clusteringEnabled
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
        paint: { "background-color": oceanColor },
      },
      {
        id: "raster-satellite",
        type: "raster",
        source: "tiles-satellite",
        layout: {
          visibility: "visible",
        },
        paint: {
          "raster-fade-duration": 120,
          "raster-resampling": "linear",
        },
      },
      {
        id: "neighborhoods-fill",
        type: "fill",
        source: "neighborhoods",
        paint: {
          "fill-color": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            "#ec4899",
            ["boolean", ["feature-state", "hovered"], false],
            "#a855f7",
            "#38bdf8",
          ],
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            0.22,
            ["boolean", ["feature-state", "hovered"], false],
            0.14,
            0,
          ],
        },
      },
      {
        id: "neighborhoods-outline-glow",
        type: "line",
        source: "neighborhoods",
        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint: {
          "line-color": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            "#ec4899",
            ["boolean", ["feature-state", "hovered"], false],
            "#a855f7",
            "#38bdf8",
          ],
          "line-width": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            6,
            ["boolean", ["feature-state", "hovered"], false],
            5,
            0,
          ],
          "line-blur": 3.5,
          "line-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            0.48,
            ["boolean", ["feature-state", "hovered"], false],
            0.35,
            0,
          ],
        },
      },
      {
        id: "neighborhoods-outline",
        type: "line",
        source: "neighborhoods",
        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint: {
          "line-color": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            "#f472b6",
            ["boolean", ["feature-state", "hovered"], false],
            "#c084fc",
            "rgba(255,255,255,0.22)",
          ],
          "line-width": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            2.4,
            ["boolean", ["feature-state", "hovered"], false],
            1.8,
            0.65,
          ],
          "line-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            0.96,
            ["boolean", ["feature-state", "hovered"], false],
            0.88,
            0.24,
          ],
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
        id: "route-line-glow",
        type: "line",
        source: "route-line",
        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint: {
          "line-color": "#7c5cff",
          "line-width": 8,
          "line-opacity": 0.45,
        },
      },
      {
        id: "route-line-core",
        type: "line",
        source: "route-line",
        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint: {
          "line-color": "#38bdf8",
          "line-width": 3.5,
          "line-opacity": 0.98,
        },
      },
      {
        id: "route-stops-circle",
        type: "circle",
        source: "route-stops",
        paint: {
          "circle-radius": 10,
          "circle-color": "#ffffff",
          "circle-stroke-width": 2.5,
          "circle-stroke-color": "#4d358c",
        },
      },
      {
        id: "custom-notes-circle",
        type: "circle",
        source: "custom-notes",
        paint: {
          "circle-radius": 9,
          "circle-color": "#f59e0b",
          "circle-stroke-width": 2.5,
          "circle-stroke-color": "#ffffff",
        },
      },
      ...buildPinLayers(foundOpacity),
    ],
  };
}
