"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import {
  Map as MapLibreMap,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
  type StyleSpecification,
} from "maplibre-gl";
import { useEffect, useMemo, useRef } from "react";
import { useAssets } from "@/context/AssetContext";
import { useTranslation } from "@/context/TranslationContext";
import {
  buildLeonidaBasemap,
  buildRegionLabelsGeoJson,
} from "@/data/leonidaBasemap";
import { projectPointToPlanarIdentity } from "@/data/planarProjection";
import type { BasemapMode } from "@/store/useMapStore";
import type {
  MapConfigDto,
  PinFeatureDto,
  RegionConfigItemDto,
} from "@/types/config";

interface LeonidaMapProps {
  mapConfig: MapConfigDto;
  regions: RegionConfigItemDto[];
  filteredPins: PinFeatureDto[];
  foundPinIds: number[];
  selectedPinSlug: string | null;
  activeBasemap: BasemapMode;
  flyTarget: { x: number; y: number; zoom: number; nonce: number } | null;
  zoomCommand: { delta: number; nonce: number } | null;
  onSelectPin: (slug: string) => void;
}

const BASEMAP_PALETTES: Record<
  BasemapMode,
  {
    ocean: string;
    shelf: string;
    land: string;
    forest: string;
    mountain: string;
    wetlands: string;
    urban: string;
    beach: string;
    water: string;
    road: string;
    bridge: string;
  }
> = {
  satellite: {
    ocean: "#1e81b0",
    shelf: "#2ca3c9",
    land: "#5d8b58",
    forest: "#35663e",
    mountain: "#6a7567",
    wetlands: "#466e4e",
    urban: "#7a7e82",
    beach: "#e8d59e",
    water: "#1f78a6",
    road: "#d4d4d8",
    bridge: "#e4e4e7",
  },
  atlas: {
    ocean: "#155e8a",
    shelf: "#1f76a3",
    land: "#d7d0be",
    forest: "#a8c196",
    mountain: "#b8b1a3",
    wetlands: "#9cbba2",
    urban: "#bfb9aa",
    beach: "#efe3c1",
    water: "#1a6c99",
    road: "#f59e0b",
    bridge: "#fb7185",
  },
  roads: {
    ocean: "#0c192c",
    shelf: "#102847",
    land: "#182235",
    forest: "#162d31",
    mountain: "#212b3d",
    wetlands: "#132934",
    urban: "#232f45",
    beach: "#333f54",
    water: "#0d223d",
    road: "#38bdf8",
    bridge: "#ec4899",
  },
};

function rasterizeRegionLabelBadge(text: string): ImageData {
  const canvas = document.createElement("canvas");
  const paddingX = 18;
  const font = "700 22px ui-sans-serif, system-ui, -apple-system, sans-serif";
  const tmpCtx = canvas.getContext("2d");
  if (!tmpCtx) return new ImageData(16, 16);

  tmpCtx.font = font;
  const metrics = tmpCtx.measureText(text.toUpperCase());
  const width = Math.ceil(metrics.width + paddingX * 2);
  const height = 38;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return new ImageData(width, height);

  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(9, 9, 11, 0.56)";
  ctx.beginPath();
  ctx.roundRect(1, 1, width - 2, height - 2, 12);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.stroke();

  ctx.fillStyle = "#fafafa";
  ctx.fillText(text.toUpperCase(), width / 2, height / 2 + 1);

  return ctx.getImageData(0, 0, width, height);
}

export default function LeonidaMap({
  mapConfig,
  regions,
  filteredPins,
  foundPinIds,
  selectedPinSlug,
  activeBasemap,
  flyTarget,
  zoomCommand,
  onSelectPin,
}: LeonidaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const mapReadyRef = useRef(false);
  const prevFoundRef = useRef<Set<number>>(new Set());
  const prevSelectedIdRef = useRef<number | null>(null);
  const onSelectPinRef = useRef(onSelectPin);

  useEffect(() => {
    onSelectPinRef.current = onSelectPin;
  }, [onSelectPin]);

  const assets = useAssets();
  const { t } = useTranslation();

  const basemapCollections = useMemo(
    () => buildLeonidaBasemap(mapConfig.bounds, mapConfig.planarExtent),
    [mapConfig]
  );

  const regionLabelsCollection = useMemo(
    () =>
      buildRegionLabelsGeoJson(
        regions,
        mapConfig.bounds,
        mapConfig.planarExtent
      ),
    [regions, mapConfig]
  );

  const pinsFeatureCollection = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: "FeatureCollection",
      features: filteredPins as unknown as GeoJSON.Feature[],
    }),
    [filteredPins]
  );

  const initialCenter = useMemo(
    () =>
      projectPointToPlanarIdentity(
        mapConfig.initialView.centerX,
        mapConfig.initialView.centerY,
        mapConfig.bounds,
        mapConfig.planarExtent
      ),
    [mapConfig]
  );

  /* 1. Initialize MapLibre GL JS v6 engine once */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    setWorkerUrl("/maplibre-gl-worker.mjs");
    const palette = BASEMAP_PALETTES[activeBasemap];

    const styleSpec: StyleSpecification = {
      version: 8,
      projection: { type: "identity" },
      sources: {
        shelf: { type: "geojson", data: basemapCollections.coastalShelf },
        landmass: { type: "geojson", data: basemapCollections.landmass },
        biomes: { type: "geojson", data: basemapCollections.biomes },
        waterBodies: { type: "geojson", data: basemapCollections.waterBodies },
        roads: { type: "geojson", data: basemapCollections.roads },
        regionLabels: { type: "geojson", data: regionLabelsCollection },
        pins: {
          type: "geojson",
          data: pinsFeatureCollection,
          cluster: mapConfig.clustering.enabled,
          clusterMaxZoom: mapConfig.clustering.maxClusterZoom,
          clusterRadius: mapConfig.clustering.radiusPx,
        },
      },
      layers: [
        {
          id: "bg-ocean",
          type: "background",
          paint: { "background-color": palette.ocean },
        },
        {
          id: "coastal-shelf-fill",
          type: "fill",
          source: "shelf",
          paint: { "fill-color": palette.shelf, "fill-opacity": 0.48 },
        },
        {
          id: "landmass-fill",
          type: "fill",
          source: "landmass",
          paint: { "fill-color": palette.land },
        },
        {
          id: "biome-forest",
          type: "fill",
          source: "biomes",
          filter: ["==", ["get", "biome"], "forest"],
          paint: { "fill-color": palette.forest, "fill-opacity": 0.8 },
        },
        {
          id: "biome-mountain",
          type: "fill",
          source: "biomes",
          filter: ["==", ["get", "biome"], "mountain"],
          paint: { "fill-color": palette.mountain, "fill-opacity": 0.72 },
        },
        {
          id: "biome-wetlands",
          type: "fill",
          source: "biomes",
          filter: ["==", ["get", "biome"], "wetlands"],
          paint: { "fill-color": palette.wetlands, "fill-opacity": 0.75 },
        },
        {
          id: "biome-urban",
          type: "fill",
          source: "biomes",
          filter: ["==", ["get", "biome"], "urban"],
          paint: { "fill-color": palette.urban, "fill-opacity": 0.85 },
        },
        {
          id: "biome-beach",
          type: "fill",
          source: "biomes",
          filter: ["==", ["get", "biome"], "beach"],
          paint: { "fill-color": palette.beach, "fill-opacity": 0.95 },
        },
        {
          id: "biome-airport",
          type: "fill",
          source: "biomes",
          filter: ["==", ["get", "biome"], "airport"],
          paint: { "fill-color": "#3f3f46", "fill-opacity": 0.9 },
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
          paint: { "line-color": palette.water, "line-width": 4 },
        },
        {
          id: "roads-arterial",
          type: "line",
          source: "roads",
          filter: ["==", ["get", "roadClass"], "arterial"],
          paint: {
            "line-color": palette.road,
            "line-width": 2.2,
            "line-opacity": 0.82,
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
            "line-opacity": 0.95,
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
            "line-width": 5,
            "line-dasharray": [2, 1],
          },
        },
        {
          id: "region-labels-symbol",
          type: "symbol",
          source: "regionLabels",
          layout: {
            "icon-image": ["concat", "region-label-", ["get", "slug"]],
            "icon-size": 0.8,
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
          },
          paint: {
            "icon-opacity": 0.88,
          },
        },
        /* Clustered pin halo + core */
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
        /* Selected glow ring under active pin */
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
              3,
              0,
            ],
            "circle-stroke-color": "#f97316",
          },
        },
        /* Unclustered GPU Symbol layer rendered from POO AssetRegistry textures */
        {
          id: "pins-symbol",
          type: "symbol",
          source: "pins",
          filter: ["!", ["has", "point_count"]],
          layout: {
            "icon-image": ["concat", "pin-", ["get", "iconKey"]],
            "icon-size": [
              "case",
              ["boolean", ["feature-state", "selected"], false],
              1.18,
              0.92,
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

    const map = new MapLibreMap({
      container: containerRef.current,
      style: styleSpec,
      center: initialCenter,
      zoom: mapConfig.initialView.zoom,
      minZoom: mapConfig.initialView.minZoom,
      maxZoom: mapConfig.initialView.maxZoom,
      maxBounds: [
        [mapConfig.planarExtent.minLon - 8, mapConfig.planarExtent.minLat - 8],
        [mapConfig.planarExtent.maxLon + 8, mapConfig.planarExtent.maxLat + 8],
      ],
      renderWorldCopies: false,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });

    const hoverPopup = new Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 18,
      className: "vice-map-popup",
    });

    map.on("load", async () => {
      await assets.registerMapBadgeImages(map);
      for (const reg of regions) {
        const imgId = `region-label-${reg.slug}`;
        if (!map.hasImage(imgId)) {
          map.addImage(imgId, rasterizeRegionLabelBadge(reg.namePt), {
            pixelRatio: 2,
          });
        }
      }
      mapReadyRef.current = true;

      /* Apply initial found/selected feature-states */
      for (const id of foundPinIds) {
        map.setFeatureState({ source: "pins", id }, { found: true });
      }
      prevFoundRef.current = new Set(foundPinIds);
    });

    map.on("click", "pins-cluster-core", async (e) => {
      const feature = e.features?.[0];
      if (!feature || feature.geometry.type !== "Point") return;
      const clusterId = Number(feature.properties?.cluster_id);
      const src = map.getSource("pins") as GeoJSONSource | undefined;
      if (!src || !Number.isFinite(clusterId)) return;

      const nextZoom = await src.getClusterExpansionZoom(clusterId);
      map.easeTo({
        center: feature.geometry.coordinates as [number, number],
        zoom: Math.max(nextZoom, map.getZoom() + 1.2),
        duration: 420,
      });
    });

    map.on("click", "pins-symbol", (e) => {
      const feature = e.features?.[0];
      const slug = feature?.properties?.slug as string | undefined;
      if (!slug) return;
      if (feature?.geometry.type === "Point") {
        map.easeTo({
          center: feature.geometry.coordinates as [number, number],
          zoom: Math.max(map.getZoom(), 3.6),
          duration: 380,
        });
      }
      onSelectPinRef.current(slug);
    });

    map.on("mouseenter", "pins-symbol", (e) => {
      map.getCanvas().style.cursor = "pointer";
      const feature = e.features?.[0];
      if (!feature || feature.geometry.type !== "Point") return;
      const props = feature.properties ?? {};
      const coords = (feature.geometry.coordinates as [number, number]).slice() as [
        number,
        number,
      ];
      const isFound = prevFoundRef.current.has(Number(props.id));
      const videoBadge =
        props.hasVideo === true || props.hasVideo === "true"
          ? `<span style="color:#f472b6;font-size:11px;font-weight:600">• Guia em Vídeo</span>`
          : "";
      const foundText = isFound
        ? `<span style="color:#34d399;font-size:11px;font-weight:600">• ${t(
            "ui.map.found_badge",
            "Encontrado"
          )}</span>`
        : "";

      const html = `
        <div style="font-family:ui-sans-serif,system-ui,sans-serif;padding:2px 4px;max-width:220px;">
          <div style="font-size:13px;font-weight:700;color:#fafafa;line-height:1.25;">${String(
            props.titlePt ?? ""
          )}</div>
          <div style="font-size:11px;color:#d4d4d8;margin-top:3px;display:flex;flex-wrap:wrap;gap:4px;">
            <span>${String(props.categoryNamePt ?? "")}</span>
            ${foundText}
            ${videoBadge}
          </div>
        </div>
      `;
      hoverPopup.setLngLat(coords).setHTML(html).addTo(map);
    });

    map.on("mouseleave", "pins-symbol", () => {
      map.getCanvas().style.cursor = "";
      hoverPopup.remove();
    });

    map.on("mouseenter", "pins-cluster-core", (e) => {
      map.getCanvas().style.cursor = "pointer";
      const feature = e.features?.[0];
      if (!feature || feature.geometry.type !== "Point") return;
      const count = Number(feature.properties?.point_count ?? 0);
      hoverPopup
        .setLngLat(feature.geometry.coordinates as [number, number])
        .setHTML(
          `<div style="font-size:12px;font-weight:600;color:#fafafa;">${count} locais nesta área — clique para aproximar</div>`
        )
        .addTo(map);
    });

    map.on("mouseleave", "pins-cluster-core", () => {
      map.getCanvas().style.cursor = "";
      hoverPopup.remove();
    });

    mapRef.current = map;

    return () => {
      hoverPopup.remove();
      map.remove();
      mapRef.current = null;
      mapReadyRef.current = false;
    };
    // Intentionally mounted once; dynamic updates run via dedicated effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 2. Update filtered GeoJSON source when filters/search change */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    const source = map.getSource("pins") as GeoJSONSource | undefined;
    if (!source) return;
    source.setData(pinsFeatureCollection);

    /* Reapply active states after source data update */
    for (const id of foundPinIds) {
      map.setFeatureState({ source: "pins", id }, { found: true });
    }
  }, [pinsFeatureCollection, foundPinIds]);

  /* 3. Fast <1ms feature-state sync for found checklist without rebuilding GeoJSON */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;

    const nextSet = new Set(foundPinIds);
    for (const id of nextSet) {
      if (!prevFoundRef.current.has(id)) {
        map.setFeatureState({ source: "pins", id }, { found: true });
      }
    }
    for (const prevId of prevFoundRef.current) {
      if (!nextSet.has(prevId)) {
        map.setFeatureState({ source: "pins", id: prevId }, { found: false });
      }
    }
    prevFoundRef.current = nextSet;
  }, [foundPinIds]);

  /* 4. Sync selected pin highlight ring via feature-state */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;

    if (prevSelectedIdRef.current !== null) {
      map.setFeatureState(
        { source: "pins", id: prevSelectedIdRef.current },
        { selected: false }
      );
      prevSelectedIdRef.current = null;
    }

    if (selectedPinSlug) {
      const found = filteredPins.find(
        (f) => f.properties.slug === selectedPinSlug
      );
      if (found) {
        map.setFeatureState(
          { source: "pins", id: found.id },
          { selected: true }
        );
        prevSelectedIdRef.current = found.id;
      }
    }
  }, [selectedPinSlug, filteredPins]);

  /* 5. Zero-reload basemap theme swap via paint properties */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    const p = BASEMAP_PALETTES[activeBasemap];

    map.setPaintProperty("bg-ocean", "background-color", p.ocean);
    map.setPaintProperty("coastal-shelf-fill", "fill-color", p.shelf);
    map.setPaintProperty("landmass-fill", "fill-color", p.land);
    map.setPaintProperty("biome-forest", "fill-color", p.forest);
    map.setPaintProperty("biome-mountain", "fill-color", p.mountain);
    map.setPaintProperty("biome-wetlands", "fill-color", p.wetlands);
    map.setPaintProperty("biome-urban", "fill-color", p.urban);
    map.setPaintProperty("biome-beach", "fill-color", p.beach);
    map.setPaintProperty("water-lakes", "fill-color", p.water);
    map.setPaintProperty("water-rivers", "line-color", p.water);
    map.setPaintProperty("roads-arterial", "line-color", p.road);
    map.setPaintProperty("roads-highway", "line-color", p.road);
    map.setPaintProperty("roads-bridge", "line-color", p.bridge);
  }, [activeBasemap]);

  /* 6. Imperative Region Jump / Reset camera */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    const coords = projectPointToPlanarIdentity(
      flyTarget.x,
      flyTarget.y,
      mapConfig.bounds,
      mapConfig.planarExtent
    );
    map.flyTo({
      center: coords,
      zoom: flyTarget.zoom,
      duration: 650,
    });
  }, [flyTarget, mapConfig]);

  /* 7. Zoom +/- controls */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !zoomCommand) return;
    if (zoomCommand.delta > 0) {
      map.zoomIn({ duration: 240 });
    } else {
      map.zoomOut({ duration: 240 });
    }
  }, [zoomCommand]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full bg-[#1e81b0] outline-none"
      aria-label="Mapa interativo de Leonida e Vice City"
    />
  );
}
