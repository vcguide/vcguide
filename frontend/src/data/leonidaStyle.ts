import type { StyleSpecification } from "maplibre-gl";
import type { LeonidaBasemapCollections } from "@/data/leonidaBasemap";
import type { BasemapMode } from "@/store/useMapStore";
import type { MapConfigDto } from "@/types/config";

export interface BasemapPalette {
  ocean: string;
  bathymetry: string;
  shelf: string;
  land: string;
  coastOutline: string;
  forest: string;
  mountain: string;
  farmland: string;
  wetlands: string;
  urban: string;
  beach: string;
  airport: string;
  water: string;
  road: string;
  street: string;
  bridge: string;
}

export const BASEMAP_PALETTES: Record<BasemapMode, BasemapPalette> = {
  satellite: {
    ocean: "#1e81b0",
    bathymetry: "#248ec0",
    shelf: "#2fa9ce",
    land: "#608e5a",
    coastOutline: "#f3e5b8",
    forest: "#35663e",
    mountain: "#6f7769",
    farmland: "#749c5d",
    wetlands: "#466e4e",
    urban: "#7a7e85",
    beach: "#edd9a2",
    airport: "#3f3f46",
    water: "#1c75a3",
    road: "#e4e4e7",
    street: "#a1a1aa",
    bridge: "#f4f4f5",
  },
  atlas: {
    ocean: "#155e8a",
    bathymetry: "#196c9b",
    shelf: "#227fad",
    land: "#dcd4c0",
    coastOutline: "#c2b699",
    forest: "#9fc090",
    mountain: "#b8b0a1",
    farmland: "#ced4ac",
    wetlands: "#96b8a0",
    urban: "#c0bab0",
    beach: "#f2e7c9",
    airport: "#9ca3af",
    water: "#196b96",
    road: "#f59e0b",
    street: "#94a3b8",
    bridge: "#fb7185",
  },
  roads: {
    ocean: "#0c192c",
    bathymetry: "#0f213a",
    shelf: "#132c4d",
    land: "#182338",
    coastOutline: "#38bdf8",
    forest: "#142c30",
    mountain: "#212b3d",
    farmland: "#1a2a36",
    wetlands: "#132936",
    urban: "#243049",
    beach: "#364156",
    airport: "#1e293b",
    water: "#0c2240",
    road: "#38bdf8",
    street: "#64748b",
    bridge: "#ec4899",
  },
};

/**
 * Builds a MapLibre StyleSpecification validated by `@maplibre/maplibre-gl-style-spec`
 * with zero `feature-state` usage in `layout` properties and zero external glyph font URLs.
 */
export function buildLeonidaMapStyle(options: {
  mode: BasemapMode;
  mapConfig: MapConfigDto;
  basemap: LeonidaBasemapCollections;
  regionLabels: GeoJSON.FeatureCollection;
  pins: GeoJSON.FeatureCollection;
}): StyleSpecification {
  const palette = BASEMAP_PALETTES[options.mode];

  return {
    version: 8,
    projection: { type: "identity" },
    sources: {
      bathymetry: { type: "geojson", data: options.basemap.bathymetry },
      shelf: { type: "geojson", data: options.basemap.coastalShelf },
      landmass: { type: "geojson", data: options.basemap.landmass },
      biomes: { type: "geojson", data: options.basemap.biomes },
      waterBodies: { type: "geojson", data: options.basemap.waterBodies },
      roads: { type: "geojson", data: options.basemap.roads },
      regionLabels: { type: "geojson", data: options.regionLabels },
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
        id: "bathymetry-fill",
        type: "fill",
        source: "bathymetry",
        paint: { "fill-color": palette.bathymetry, "fill-opacity": 0.45 },
      },
      {
        id: "coastal-shelf-fill",
        type: "fill",
        source: "shelf",
        paint: { "fill-color": palette.shelf, "fill-opacity": 0.52 },
      },
      {
        id: "landmass-fill",
        type: "fill",
        source: "landmass",
        paint: { "fill-color": palette.land },
      },
      {
        id: "biome-farmland",
        type: "fill",
        source: "biomes",
        filter: ["==", ["get", "biome"], "farmland"],
        paint: { "fill-color": palette.farmland, "fill-opacity": 0.72 },
      },
      {
        id: "biome-forest",
        type: "fill",
        source: "biomes",
        filter: ["==", ["get", "biome"], "forest"],
        paint: { "fill-color": palette.forest, "fill-opacity": 0.85 },
      },
      {
        id: "biome-mountain",
        type: "fill",
        source: "biomes",
        filter: ["==", ["get", "biome"], "mountain"],
        paint: { "fill-color": palette.mountain, "fill-opacity": 0.78 },
      },
      {
        id: "biome-wetlands",
        type: "fill",
        source: "biomes",
        filter: ["==", ["get", "biome"], "wetlands"],
        paint: { "fill-color": palette.wetlands, "fill-opacity": 0.78 },
      },
      {
        id: "biome-urban",
        type: "fill",
        source: "biomes",
        filter: ["==", ["get", "biome"], "urban"],
        paint: { "fill-color": palette.urban, "fill-opacity": 0.88 },
      },
      {
        id: "biome-beach",
        type: "fill",
        source: "biomes",
        filter: ["==", ["get", "biome"], "beach"],
        paint: { "fill-color": palette.beach, "fill-opacity": 0.96 },
      },
      {
        id: "biome-airport",
        type: "fill",
        source: "biomes",
        filter: ["==", ["get", "biome"], "airport"],
        paint: { "fill-color": palette.airport, "fill-opacity": 0.94 },
      },
      {
        id: "landmass-outline",
        type: "line",
        source: "landmass",
        paint: {
          "line-color": palette.coastOutline,
          "line-width": 1.6,
          "line-opacity": 0.65,
        },
      },
      {
        id: "water-lakes",
        type: "fill",
        source: "waterBodies",
        filter: ["==", ["get", "water"], "lake"],
        paint: { "fill-color": palette.water },
      },
      {
        id: "water-rivers",
        type: "line",
        source: "waterBodies",
        filter: ["==", ["get", "water"], "river"],
        paint: { "line-color": palette.water, "line-width": 3.5 },
      },
      {
        id: "roads-street",
        type: "line",
        source: "roads",
        filter: ["==", ["get", "roadClass"], "street"],
        paint: {
          "line-color": palette.street,
          "line-width": 1.3,
          "line-opacity": 0.65,
        },
      },
      {
        id: "roads-arterial",
        type: "line",
        source: "roads",
        filter: ["==", ["get", "roadClass"], "arterial"],
        paint: {
          "line-color": palette.road,
          "line-width": 2.2,
          "line-opacity": 0.84,
        },
      },
      {
        id: "roads-highway",
        type: "line",
        source: "roads",
        filter: ["==", ["get", "roadClass"], "highway"],
        paint: {
          "line-color": palette.road,
          "line-width": 3.4,
          "line-opacity": 0.96,
        },
      },
      {
        id: "roads-bridge",
        type: "line",
        source: "roads",
        filter: ["==", ["get", "roadClass"], "bridge"],
        paint: {
          "line-color": palette.bridge,
          "line-width": 4,
        },
      },
      {
        id: "roads-runway",
        type: "line",
        source: "roads",
        filter: ["==", ["get", "roadClass"], "runway"],
        paint: {
          "line-color": "#f4f4f5",
          "line-width": 4.5,
          "line-dasharray": [2, 1],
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
          "icon-opacity": 0.9,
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
          "circle-radius": 22,
          "circle-color": "#ffffff",
          "circle-opacity": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            0.38,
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
            0.5,
            0.52,
            1.4,
            0.72,
            3.0,
            0.96,
          ],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
        paint: {
          "icon-opacity": [
            "case",
            ["boolean", ["feature-state", "found"], false],
            0.34,
            1,
          ],
        },
      },
    ],
  };
}
