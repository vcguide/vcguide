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
      id: "pins-selected-glow",
      type: "circle",
      source: "pins",
      filter: ["!", ["boolean", ["get", "isCluster"], false]],
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          1.1,
          26,
          3.0,
          34,
          6.0,
          42,
        ],
        "circle-color": "#ec4899",
        "circle-blur": 0.7,
        "circle-opacity": [
          "case",
          ["boolean", ["feature-state", "selected"], false],
          0.45,
          0,
        ],
      },
    },
    {
      id: "pins-selected-ring",
      type: "circle",
      source: "pins",
      filter: ["!", ["boolean", ["get", "isCluster"], false]],
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          1.1,
          16,
          3.0,
          20,
          6.0,
          26,
        ],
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
      filter: ["!", ["boolean", ["get", "isCluster"], false]],
      layout: {
        "icon-image": ["concat", "pin-", ["get", "iconKey"]],
        "icon-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          1.1,
          0.56,
          2.0,
          0.68,
          3.0,
          0.82,
          4.5,
          0.98,
          6.0,
          1.12,
          8.0,
          1.25,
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
    {
      id: "pins-cluster-icon",
      type: "symbol",
      source: "pins",
      filter: ["==", ["boolean", ["get", "isCluster"], false], true],
      layout: {
        "icon-image": ["concat", "pin-", ["get", "iconKey"]],
        "icon-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          1.1,
          0.64,
          2.0,
          0.78,
          3.0,
          0.94,
          4.5,
          1.1,
          5.5,
          1.18,
        ],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
      },
    },
    {
      id: "pins-cluster-badge",
      type: "symbol",
      source: "pins",
      filter: ["==", ["boolean", ["get", "isCluster"], false], true],
      layout: {
        "icon-image": ["get", "countBadgeImage"],
        "icon-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          1.1,
          0.78,
          2.5,
          0.9,
          4.5,
          1.0,
        ],
        "icon-offset": [-14, -14],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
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
            "#38bdf8",
            "#38bdf8",
          ],
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            0.2,
            ["boolean", ["feature-state", "hovered"], false],
            0.1,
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
            "#38bdf8",
            "#38bdf8",
          ],
          "line-width": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            7,
            ["boolean", ["feature-state", "hovered"], false],
            6,
            0,
          ],
          "line-blur": 4,
          "line-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            0.45,
            ["boolean", ["feature-state", "hovered"], false],
            0.32,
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
            "#f9a8d4",
            ["boolean", ["feature-state", "hovered"], false],
            "#e0f2fe",
            "rgba(255,255,255,0)",
          ],
          "line-width": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            2.6,
            ["boolean", ["feature-state", "hovered"], false],
            2,
            0,
          ],
          "line-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            0.98,
            ["boolean", ["feature-state", "hovered"], false],
            0.92,
            0,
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
