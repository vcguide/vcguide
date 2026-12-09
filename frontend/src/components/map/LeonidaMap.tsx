"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import {
  Map as MapLibreMap,
  Marker,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
  type MapLayerMouseEvent,
} from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAssets } from "@/context/AssetContext";
import { useTranslation } from "@/context/TranslationContext";
import { buildRegionLabelsGeoJson } from "@/data/leonidaRegionLabels";
import { BASEMAP_PALETTES, buildLeonidaMapStyle } from "@/data/leonidaStyle";
import {
  clusterPinsAtZoom,
  type PinClusterGroup,
} from "@/data/pinClusterer";
import {
  projectPointToPlanarIdentity,
  unprojectPlanarIdentityToPoint,
} from "@/data/planarProjection";
import {
  useMapStore,
  type BasemapMode,
  type CustomMapNote,
} from "@/store/useMapStore";
import type {
  CategoryConfigItemDto,
  MapConfigDto,
  NeighborhoodGeoJsonCollectionDto,
  PinFeatureDto,
  RegionConfigItemDto,
  ThemeConfigDto,
} from "@/types/config";

interface LeonidaMapProps {
  mapConfig: MapConfigDto;
  themeConfig?: ThemeConfigDto;
  regions: RegionConfigItemDto[];
  categories?: CategoryConfigItemDto[];
  neighborhoods?: NeighborhoodGeoJsonCollectionDto;
  filteredPins: PinFeatureDto[];
  foundPinIds: number[];
  selectedPinSlug: string | null;
  selectedNeighborhoodSlug?: string | null;
  activeBasemap: BasemapMode;
  clusterPins?: boolean;
  routeLineCoordinates?: Array<[number, number]>;
  routeStops?: Array<{
    order: number;
    id: number;
    slug: string;
    coordinates: [number, number];
  }>;
  customNotes?: CustomMapNote[];
  flyTarget: { x: number; y: number; zoom: number; nonce: number } | null;
  zoomCommand: { delta: number; nonce: number } | null;
  onSelectPin: (slug: string) => void;
  onSelectNeighborhood?: (slug: string | null) => void;
  onAddPersonalNoteAt?: (coords: { x: number; y: number }) => void;
  onRemovePersonalNote?: (id: string) => void;
  draftPinCoords?: { x: number; y: number } | null;
  onChangeDraftPinCoords?: (coords: { x: number; y: number }) => void;
  previewPin?: {
    x: number;
    y: number;
    title: string;
    category?: string;
  } | null;
}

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
  ctx.fillStyle = "rgba(9, 9, 11, 0.65)";
  ctx.beginPath();
  ctx.roundRect(1, 1, width - 2, height - 2, 12);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.stroke();

  ctx.fillStyle = "#fafafa";
  ctx.fillText(text.toUpperCase(), width / 2, height / 2 + 1);

  return ctx.getImageData(0, 0, width, height);
}

function rasterizeClusterCountBadge(label: string): ImageData {
  const height = 34;
  const font = "800 22px ui-sans-serif, system-ui, -apple-system, sans-serif";
  const tmpCanvas = document.createElement("canvas");
  const tmpCtx = tmpCanvas.getContext("2d");
  if (!tmpCtx) return new ImageData(34, 34);

  tmpCtx.font = font;
  const textWidth = Math.ceil(tmpCtx.measureText(label).width);
  const width = Math.max(height, textWidth + 16);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new ImageData(width, height);

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(1.5, 1.5, width - 3, height - 3, (height - 3) / 2);
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = "#141026";
  ctx.stroke();

  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#141026";
  ctx.fillText(label, width / 2, height / 2 + 1);

  return ctx.getImageData(0, 0, width, height);
}

function syncRegionLabelImages(
  map: MapLibreMap,
  regions: RegionConfigItemDto[],
  language: string
): void {
  for (const reg of regions) {
    const imgId = `region-label-${reg.slug}`;
    const labelText =
      language === "en-US" && reg.nameEn ? reg.nameEn : reg.namePt;
    if (map.hasImage(imgId)) {
      map.removeImage(imgId);
    }
    map.addImage(imgId, rasterizeRegionLabelBadge(labelText), {
      pixelRatio: 2,
    });
  }
}

export default function LeonidaMap({
  mapConfig,
  themeConfig,
  regions,
  categories = [],
  neighborhoods,
  filteredPins,
  foundPinIds,
  selectedPinSlug,
  selectedNeighborhoodSlug = null,
  activeBasemap,
  clusterPins = false,
  routeLineCoordinates = [],
  routeStops = [],
  customNotes = [],
  flyTarget,
  zoomCommand,
  onSelectPin,
  onSelectNeighborhood,
  onAddPersonalNoteAt,
  onRemovePersonalNote,
  draftPinCoords = null,
  onChangeDraftPinCoords,
  previewPin = null,
}: LeonidaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const mapReadyRef = useRef(false);
  const prevFoundRef = useRef<Set<number>>(new Set());
  const prevSelectedIdRef = useRef<number | null>(null);
  const selectedIdsHistoryRef = useRef<Set<number>>(new Set());
  const prevHoveredNeighborhoodIdRef = useRef<number | null>(null);
  const prevSelectedNeighborhoodIdRef = useRef<number | null>(null);
  const onSelectPinRef = useRef(onSelectPin);
  const onSelectNeighborhoodRef = useRef(onSelectNeighborhood);
  const onAddNoteRef = useRef(onAddPersonalNoteAt);
  const onRemoveNoteRef = useRef(onRemovePersonalNote);
  const draftActiveRef = useRef(Boolean(draftPinCoords));
  const [hoveredNeighborhood, setHoveredNeighborhood] = useState<{
    name: string;
    contextLabel: string;
    totalPins: number;
  } | null>(null);

  useEffect(() => {
    onSelectPinRef.current = onSelectPin;
    onSelectNeighborhoodRef.current = onSelectNeighborhood;
    onAddNoteRef.current = onAddPersonalNoteAt;
    onRemoveNoteRef.current = onRemovePersonalNote;
    draftActiveRef.current = Boolean(draftPinCoords);
  }, [
    onSelectPin,
    onSelectNeighborhood,
    onAddPersonalNoteAt,
    onRemovePersonalNote,
    draftPinCoords,
  ]);

  const assets = useAssets();
  const { language, t } = useTranslation();
  const languageRef = useRef(language);
  const tRef = useRef(t);
  const categoriesRef = useRef(categories);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);

  const regionLabelsCollection = useMemo(
    () =>
      buildRegionLabelsGeoJson(
        regions,
        mapConfig.bounds,
        mapConfig.planarExtent
      ),
    [regions, mapConfig]
  );

  const [zoomBucket, setZoomBucket] = useState(
    () => Math.round(mapConfig.initialView.zoom * 2) / 2
  );

  const clusteredPinsResult = useMemo(
    () =>
      clusterPinsAtZoom(filteredPins, {
        zoom: zoomBucket,
        enabled: clusterPins,
        maxClusterZoom: mapConfig.clustering.maxClusterZoom,
        radiusPx: mapConfig.clustering.radiusPx,
        pinnedSelectedSlug: selectedPinSlug,
      }),
    [
      filteredPins,
      zoomBucket,
      clusterPins,
      mapConfig.clustering.maxClusterZoom,
      mapConfig.clustering.radiusPx,
      selectedPinSlug,
    ]
  );

  const neighborhoodsFeatureCollection = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: "FeatureCollection",
      features: (neighborhoods?.features ?? []) as unknown as GeoJSON.Feature[],
    }),
    [neighborhoods]
  );

  const latestPinsRef = useRef(clusteredPinsResult.collection);
  const clustersByKeyRef = useRef<Map<string, PinClusterGroup>>(
    clusteredPinsResult.clustersByKey
  );
  const latestNeighborhoodsRef = useRef(neighborhoodsFeatureCollection);
  const latestNeighborhoodsDtoRef = useRef(neighborhoods);
  const latestSelectedNeighborhoodSlugRef = useRef(selectedNeighborhoodSlug);
  const latestFoundRef = useRef(foundPinIds);
  const latestSelectedSlugRef = useRef(selectedPinSlug);
  const latestFilteredPinsRef = useRef(filteredPins);
  const latestRouteLineRef = useRef(routeLineCoordinates);
  const latestRouteStopsRef = useRef(routeStops);
  const latestCustomNotesRef = useRef(customNotes);
  const latestMapConfigRef = useRef(mapConfig);
  const latestFlyTargetRef = useRef(flyTarget);
  const lastAppliedFlyNonceRef = useRef<number | null>(null);

  useEffect(() => {
    latestPinsRef.current = clusteredPinsResult.collection;
    clustersByKeyRef.current = clusteredPinsResult.clustersByKey;
    latestNeighborhoodsRef.current = neighborhoodsFeatureCollection;
    latestNeighborhoodsDtoRef.current = neighborhoods;
    latestSelectedNeighborhoodSlugRef.current = selectedNeighborhoodSlug;
    latestFoundRef.current = foundPinIds;
    latestSelectedSlugRef.current = selectedPinSlug;
    latestFilteredPinsRef.current = filteredPins;
    latestRouteLineRef.current = routeLineCoordinates;
    latestRouteStopsRef.current = routeStops;
    latestCustomNotesRef.current = customNotes;
    latestMapConfigRef.current = mapConfig;
    latestFlyTargetRef.current = flyTarget;
  }, [
    clusteredPinsResult,
    neighborhoodsFeatureCollection,
    neighborhoods,
    selectedNeighborhoodSlug,
    foundPinIds,
    selectedPinSlug,
    filteredPins,
    routeLineCoordinates,
    routeStops,
    customNotes,
    mapConfig,
    flyTarget,
  ]);

  const applyFlyTarget = (
    map: MapLibreMap,
    target: { x: number; y: number; zoom: number; nonce: number },
    cfg: MapConfigDto
  ) => {
    lastAppliedFlyNonceRef.current = target.nonce;
    const coords = projectPointToPlanarIdentity(
      target.x,
      target.y,
      cfg.bounds,
      cfg.planarExtent
    );
    const isDesktop =
      typeof window !== "undefined" ? window.innerWidth >= 768 : true;
    const hasDrawer = Boolean(
      latestSelectedSlugRef.current || latestSelectedNeighborhoodSlugRef.current
    );
    const sidebarOpenNow = useMapStore.getState().sidebarOpen;
    const padding = isDesktop
      ? {
          top: 24,
          bottom: 24,
          left: sidebarOpenNow ? 360 : 24,
          right: hasDrawer ? 408 : 24,
        }
      : {
          top: 64,
          bottom: hasDrawer ? 260 : 24,
          left: 16,
          right: 16,
        };

    map.flyTo({
      center: coords,
      zoom: target.zoom,
      duration: 700,
      essential: true,
      padding,
    });
  };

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

    const spriteUrl =
      typeof window !== "undefined"
        ? assets.getSpriteBaseUrl(window.location.origin)
        : undefined;

    const styleSpec = buildLeonidaMapStyle({
      mode: activeBasemap,
      mapConfig,
      themeConfig,
      spriteUrl,
      regionLabels: { type: "FeatureCollection", features: [] },
      neighborhoods: { type: "FeatureCollection", features: [] },
      pins: { type: "FeatureCollection", features: [] },
      clusterPins,
    });

    const map = new MapLibreMap({
      container: containerRef.current,
      style: styleSpec,
      center: initialCenter,
      zoom: mapConfig.initialView.zoom,
      minZoom: mapConfig.initialView.minZoom,
      maxZoom: mapConfig.initialView.maxZoom,
      pixelRatio:
        typeof window !== "undefined"
          ? Math.min(window.devicePixelRatio || 1, 2)
          : 1,
      renderWorldCopies: false,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });

    map.on("zoom", () => {
      const next = Math.round(map.getZoom() * 2) / 2;
      setZoomBucket((prev) => (prev === next ? prev : next));
    });

    map.on("dragend", () => {
      const center = map.getCenter();
      if (
        center.lng < -115 ||
        center.lng > 115 ||
        center.lat < -82 ||
        center.lat > 82
      ) {
        map.easeTo({
          center: [
            Math.max(-115, Math.min(115, center.lng)),
            Math.max(-82, Math.min(82, center.lat)),
          ],
          duration: 280,
        });
      }
    });

    let destroyed = false;

    const hoverPopup = new Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 18,
      className: "vice-map-popup",
    });

    map.on("error", (errEvent) => {
      console.error("[VCGuide][MapLibre]", errEvent?.error ?? errEvent);
    });

    map.on("styleimagemissing", (e) => {
      if (!e.id || map.hasImage(e.id)) return;
      if (e.id.startsWith("cluster-badge-")) {
        const label = e.id.slice("cluster-badge-".length) || "•";
        map.addImage(e.id, rasterizeClusterCountBadge(label), { pixelRatio: 2 });
        return;
      }
      if (e.id.startsWith("pin-")) {
        void assets.registerSingleFallbackBadge(map, e.id);
        return;
      }
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ec4899";
        ctx.beginPath();
        ctx.arc(16, 16, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
        map.addImage(e.id, ctx.getImageData(0, 0, 32, 32), { pixelRatio: 2 });
      }
    });

    map.on("load", () => {
      if (destroyed) return;
      syncRegionLabelImages(map, regions, languageRef.current);

      if (destroyed) return;
      mapReadyRef.current = true;

      const regionSrc = map.getSource("regionLabels") as GeoJSONSource | undefined;
      if (regionSrc) {
        regionSrc.setData(regionLabelsCollection);
      }

      const nbhSrc = map.getSource("neighborhoods") as GeoJSONSource | undefined;
      if (nbhSrc) {
        nbhSrc.setData(latestNeighborhoodsRef.current);
      }

      if (latestSelectedNeighborhoodSlugRef.current && latestNeighborhoodsDtoRef.current) {
        const matchNbh = latestNeighborhoodsDtoRef.current.features.find(
          (f) => f.properties.slug === latestSelectedNeighborhoodSlugRef.current
        );
        if (matchNbh) {
          map.setFeatureState(
            { source: "neighborhoods", id: matchNbh.id },
            { selected: true }
          );
          prevSelectedNeighborhoodIdRef.current = matchNbh.id;
        }
      }

      const source = map.getSource("pins") as GeoJSONSource | undefined;
      if (source) {
        source.setData(latestPinsRef.current);
      }

      for (const id of latestFoundRef.current) {
        map.setFeatureState({ source: "pins", id }, { found: true });
      }
      prevFoundRef.current = new Set(latestFoundRef.current);

      if (latestSelectedSlugRef.current) {
        const selectedFeature = latestFilteredPinsRef.current.find(
          (f) => f.properties.slug === latestSelectedSlugRef.current
        );
        if (selectedFeature) {
          map.setFeatureState(
            { source: "pins", id: selectedFeature.id },
            { selected: true }
          );
          prevSelectedIdRef.current = selectedFeature.id;
          selectedIdsHistoryRef.current.add(selectedFeature.id);
        }
      }

      const routeLineSrc = map.getSource("route-line") as GeoJSONSource | undefined;
      if (routeLineSrc) {
        const lineFeatures: GeoJSON.Feature[] =
          latestRouteLineRef.current.length >= 2
            ? [
                {
                  type: "Feature",
                  properties: {},
                  geometry: {
                    type: "LineString",
                    coordinates: latestRouteLineRef.current,
                  },
                },
              ]
            : [];
        routeLineSrc.setData({ type: "FeatureCollection", features: lineFeatures });
      }

      const routeStopsSrc = map.getSource("route-stops") as GeoJSONSource | undefined;
      if (routeStopsSrc) {
        const stopFeatures: GeoJSON.Feature[] = latestRouteStopsRef.current.map(
          (stop) => ({
            type: "Feature",
            properties: {
              order: stop.order,
              id: stop.id,
              slug: stop.slug,
            },
            geometry: {
              type: "Point",
              coordinates: stop.coordinates,
            },
          })
        );
        routeStopsSrc.setData({
          type: "FeatureCollection",
          features: stopFeatures,
        });
      }

      const notesSrc = map.getSource("custom-notes") as GeoJSONSource | undefined;
      if (notesSrc) {
        const cfg = latestMapConfigRef.current;
        const noteFeatures: GeoJSON.Feature[] = latestCustomNotesRef.current.map(
          (note) => ({
            type: "Feature",
            properties: {
              id: note.id,
              title: note.title,
              note: note.note,
            },
            geometry: {
              type: "Point",
              coordinates: projectPointToPlanarIdentity(
                note.x,
                note.y,
                cfg.bounds,
                cfg.planarExtent
              ),
            },
          })
        );
        notesSrc.setData({ type: "FeatureCollection", features: noteFeatures });
      }

      if (
        latestFlyTargetRef.current &&
        lastAppliedFlyNonceRef.current !== latestFlyTargetRef.current.nonce
      ) {
        applyFlyTarget(map, latestFlyTargetRef.current, latestMapConfigRef.current);
      }
    });

    const pickPopup = new Popup({
      closeButton: false,
      closeOnClick: true,
      offset: 16,
      maxWidth: "300px",
      className: "vice-map-popup",
    });

    const selectAndFocusFeature = (
      feature: GeoJSON.Feature,
      targetZoom?: number
    ) => {
      const slug = feature.properties?.slug as string | undefined;
      if (!slug) return;
      if (feature.geometry.type === "Point") {
        map.easeTo({
          center: feature.geometry.coordinates as [number, number],
          zoom: targetZoom ?? Math.max(map.getZoom(), 4.8),
          duration: 360,
        });
      }
      onSelectPinRef.current(slug);
    };

    const showPinListPopup = (
      features: GeoJSON.Feature[],
      anchor: [number, number],
      headerText: string
    ) => {
      const container = document.createElement("div");
      container.style.cssText =
        "font-family:ui-sans-serif,system-ui,sans-serif;padding:4px;min-width:240px;";

      const headerRow = document.createElement("div");
      headerRow.style.cssText =
        "display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;";

      const header = document.createElement("div");
      header.style.cssText =
        "font-size:11px;font-weight:700;color:#f472b6;text-transform:uppercase;letter-spacing:0.04em;";
      header.textContent = headerText;

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.setAttribute(
        "aria-label",
        tRef.current("ui.map.close_list", "Fechar lista")
      );
      closeBtn.style.cssText =
        "display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);color:#d4d4d8;font-size:14px;line-height:1;cursor:pointer;flex-shrink:0;";
      closeBtn.textContent = "×";
      closeBtn.addEventListener("click", () => pickPopup.remove());

      headerRow.appendChild(header);
      headerRow.appendChild(closeBtn);
      container.appendChild(headerRow);

      const list = document.createElement("div");
      list.style.cssText =
        "display:flex;flex-direction:column;gap:4px;max-height:240px;overflow-y:auto;";

      for (const feat of features) {
        const props = feat.properties ?? {};
        const btn = document.createElement("button");
        btn.type = "button";
        btn.style.cssText =
          "display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;text-align:left;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);color:#fafafa;font-size:12px;font-weight:600;cursor:pointer;";
        const titleSpan = document.createElement("span");
        titleSpan.style.cssText =
          "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
        const localizedTitle =
          languageRef.current === "en-US" && props.titleEn
            ? props.titleEn
            : props.titlePt;
        titleSpan.textContent = String(localizedTitle ?? props.slug ?? "Pin");

        const catObj = categoriesRef.current.find(
          (c) => c.slug === String(props.categorySlug ?? "")
        );
        const localizedCat =
          languageRef.current === "en-US" && catObj?.nameEn
            ? catObj.nameEn
            : String(props.categoryNamePt ?? "");

        const catSpan = document.createElement("span");
        catSpan.style.cssText =
          "font-size:10px;color:#a1a1aa;flex-shrink:0;";
        catSpan.textContent = localizedCat;

        btn.appendChild(titleSpan);
        btn.appendChild(catSpan);
        btn.addEventListener("click", () => {
          pickPopup.remove();
          selectAndFocusFeature(feat, Math.max(map.getZoom(), 5.0));
        });
        list.appendChild(btn);
      }

      container.appendChild(list);
      pickPopup.setLngLat(anchor).setDOMContent(container).addTo(map);
    };

    const handleClusterClick = (e: MapLayerMouseEvent) => {
      hoverPopup.remove();
      pickPopup.remove();
      const feature = e.features?.[0];
      const clusterKey = feature?.properties?.clusterKey as string | undefined;
      if (!clusterKey) return;
      const group = clustersByKeyRef.current.get(clusterKey);
      if (!group) return;

      const spanLon = group.bounds[1][0] - group.bounds[0][0];
      const spanLat = group.bounds[1][1] - group.bounds[0][1];
      const cfg = latestMapConfigRef.current;

      if (
        group.count > 8 &&
        (spanLon > 0.08 || spanLat > 0.08) &&
        map.getZoom() < cfg.clustering.maxClusterZoom
      ) {
        map.fitBounds(group.bounds, {
          padding: 72,
          maxZoom: Math.min(cfg.clustering.maxClusterZoom + 0.3, map.getZoom() + 1.8),
          duration: 420,
        });
        return;
      }

      if (map.getZoom() < 4.5) {
        map.easeTo({
          center: group.coordinates,
          zoom: Math.min(map.getZoom() + 1.2, 5.0),
          duration: 360,
        });
      }

      const sortedMembers = [...group.members].sort((a, b) => {
        const titleA = String(
          languageRef.current === "en-US" && a.properties.titleEn
            ? a.properties.titleEn
            : a.properties.titlePt
        );
        const titleB = String(
          languageRef.current === "en-US" && b.properties.titleEn
            ? b.properties.titleEn
            : b.properties.titlePt
        );
        return titleA.localeCompare(titleB);
      });

      const headerText = tRef.current(
        "ui.map.nearby_overlap_header",
        `${group.count} locais agrupados`,
        { count: group.count }
      );
      showPinListPopup(
        sortedMembers as unknown as GeoJSON.Feature[],
        group.coordinates,
        headerText
      );
    };

    map.on("click", "pins-cluster-icon", handleClusterClick);
    map.on("click", "pins-cluster-badge", handleClusterClick);

    map.on("click", "pins-symbol", (e) => {
      hoverPopup.remove();
      pickPopup.remove();

      const radius = 14;
      const bbox: [[number, number], [number, number]] = [
        [e.point.x - radius, e.point.y - radius],
        [e.point.x + radius, e.point.y + radius],
      ];
      const nearbyRaw = map.queryRenderedFeatures(bbox, {
        layers: ["pins-symbol"],
      });

      /* Deduplicate by slug and sort by Euclidean pixel distance to click */
      const seen = new Set<string>();
      const candidates: Array<{
        feature: GeoJSON.Feature;
        distPx: number;
      }> = [];

      for (const f of nearbyRaw) {
        const slug = f.properties?.slug as string | undefined;
        if (!slug || seen.has(slug) || f.geometry.type !== "Point") continue;
        seen.add(slug);
        const projected = map.project(
          f.geometry.coordinates as [number, number]
        );
        const distPx = Math.hypot(
          projected.x - e.point.x,
          projected.y - e.point.y
        );
        candidates.push({ feature: f, distPx });
      }

      candidates.sort((a, b) => a.distPx - b.distPx);
      const top = candidates[0];
      if (!top) return;

      const currentZoom = map.getZoom();

      /* If zoomed out and multiple pins overlap within 14px, smart-zoom & show disambiguation picker */
      if (candidates.length > 1 && currentZoom < 4.4) {
        const nextZoom = Math.min(currentZoom + 1.45, 5.2);
        if (top.feature.geometry.type === "Point") {
          map.easeTo({
            center: top.feature.geometry.coordinates as [number, number],
            zoom: nextZoom,
            duration: 380,
          });
        }

        const topSlice = candidates.slice(0, 6);
        const headerText = tRef.current(
          "ui.map.nearby_overlap_header",
          `${candidates.length} locais próximos`,
          { count: candidates.length }
        );
        if (top.feature.geometry.type === "Point") {
          showPinListPopup(
            topSlice.map((item) => item.feature),
            top.feature.geometry.coordinates as [number, number],
            headerText
          );
        }
        return;
      }

      selectAndFocusFeature(top.feature);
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

      const wrapper = document.createElement("div");
      wrapper.style.cssText =
        "font-family:ui-sans-serif,system-ui,sans-serif;padding:2px 4px;max-width:230px;";

      const titleEl = document.createElement("div");
      titleEl.style.cssText =
        "font-size:13px;font-weight:700;color:#fafafa;line-height:1.25;";
      const hoverTitle =
        languageRef.current === "en-US" && props.titleEn
          ? props.titleEn
          : props.titlePt;
      titleEl.textContent = String(hoverTitle ?? "");
      wrapper.appendChild(titleEl);

      const metaEl = document.createElement("div");
      metaEl.style.cssText =
        "font-size:11px;color:#d4d4d8;margin-top:3px;display:flex;flex-wrap:wrap;gap:4px;";

      const catObj = categoriesRef.current.find(
        (c) => c.slug === String(props.categorySlug ?? "")
      );
      const catSpan = document.createElement("span");
      catSpan.textContent =
        languageRef.current === "en-US" && catObj?.nameEn
          ? catObj.nameEn
          : String(props.categoryNamePt ?? "");
      metaEl.appendChild(catSpan);

      if (isFound) {
        const foundSpan = document.createElement("span");
        foundSpan.style.cssText = "color:#34d399;font-size:11px;font-weight:600";
        foundSpan.textContent = `• ${tRef.current("ui.map.found_badge", "Encontrado")}`;
        metaEl.appendChild(foundSpan);
      }

      if (props.hasVideo === true || props.hasVideo === "true") {
        const videoSpan = document.createElement("span");
        videoSpan.style.cssText = "color:#f472b6;font-size:11px;font-weight:600";
        videoSpan.textContent = `• ${tRef.current("ui.map.video_guide_badge", "Guia em Vídeo")}`;
        metaEl.appendChild(videoSpan);
      }

      wrapper.appendChild(metaEl);
      hoverPopup.setLngLat(coords).setDOMContent(wrapper).addTo(map);
    });

    map.on("mouseleave", "pins-symbol", () => {
      map.getCanvas().style.cursor = "";
      hoverPopup.remove();
    });

    const handleClusterMouseEnter = (e: MapLayerMouseEvent) => {
      map.getCanvas().style.cursor = "pointer";
      const feature = e.features?.[0];
      if (!feature || feature.geometry.type !== "Point") return;
      const props = feature.properties ?? {};
      const count = Number(props.clusterCount ?? 0);
      const catSlug = String(props.dominantCategorySlug ?? "");
      const catObj = categoriesRef.current.find((c) => c.slug === catSlug);
      const dominantCat =
        languageRef.current === "en-US" && catObj?.nameEn
          ? catObj.nameEn
          : String(props.dominantCategoryNamePt ?? "");
      const clusterEl = document.createElement("div");
      clusterEl.style.cssText = "font-size:12px;font-weight:600;color:#fafafa;";
      clusterEl.textContent = tRef.current(
        "ui.map.cluster_tooltip",
        `${count} locais agrupados${dominantCat ? ` • ${dominantCat}` : ""} — clique para ver ou aproximar`,
        { count }
      );
      hoverPopup
        .setLngLat(feature.geometry.coordinates as [number, number])
        .setDOMContent(clusterEl)
        .addTo(map);
    };

    const handleClusterMouseLeave = () => {
      map.getCanvas().style.cursor = "";
      hoverPopup.remove();
    };

    map.on("mouseenter", "pins-cluster-icon", handleClusterMouseEnter);
    map.on("mouseleave", "pins-cluster-icon", handleClusterMouseLeave);
    map.on("mouseenter", "pins-cluster-badge", handleClusterMouseEnter);
    map.on("mouseleave", "pins-cluster-badge", handleClusterMouseLeave);

    /* Right-click anywhere on map to drop a personal note pin */
    map.on("contextmenu", (e) => {
      e.preventDefault();
      const worldPt = unprojectPlanarIdentityToPoint(
        e.lngLat.lng,
        e.lngLat.lat,
        mapConfig.bounds,
        mapConfig.planarExtent
      );
      onAddNoteRef.current?.(worldPt);
    });

    /* Click personal note pin to inspect or delete */
    map.on("click", "custom-notes-circle", (e) => {
      const feature = e.features?.[0];
      if (!feature || feature.geometry.type !== "Point") return;
      const props = feature.properties ?? {};
      const noteId = String(props.id ?? "");
      const container = document.createElement("div");
      container.style.cssText =
        "font-family:ui-sans-serif,system-ui,sans-serif;padding:4px;min-width:190px;";

      const titleEl = document.createElement("div");
      titleEl.style.cssText =
        "font-size:13px;font-weight:700;color:#fbbf24;margin-bottom:4px;";
      titleEl.textContent = String(
        props.title ?? tRef.current("ui.map.personal_note_title", "Nota Pessoal")
      );
      container.appendChild(titleEl);

      if (props.note) {
        const bodyEl = document.createElement("div");
        bodyEl.style.cssText =
          "font-size:11px;color:#e4e4e7;margin-bottom:8px;line-height:1.35;";
        bodyEl.textContent = String(props.note);
        container.appendChild(bodyEl);
      }

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.style.cssText =
        "width:100%;padding:5px 8px;border-radius:7px;background:rgba(239,68,68,0.2);border:1px solid rgba(239,68,68,0.45);color:#fca5a5;font-size:11px;font-weight:700;cursor:pointer;";
      delBtn.textContent = tRef.current("ui.map.remove_note", "Remover Nota");
      delBtn.addEventListener("click", () => {
        pickPopup.remove();
        onRemoveNoteRef.current?.(noteId);
      });
      container.appendChild(delBtn);

      pickPopup
        .setLngLat(feature.geometry.coordinates as [number, number])
        .setDOMContent(container)
        .addTo(map);
    });

    map.on("mouseenter", "custom-notes-circle", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "custom-notes-circle", () => {
      map.getCanvas().style.cursor = "";
    });

    const pickNeighborhoodForZoom = (
      features: GeoJSON.Feature[],
      currentZoom: number
    ) => {
      if (features.length === 0) return null;
      const allDto = latestNeighborhoodsDtoRef.current?.features ?? [];
      const pickSmallest = (list: GeoJSON.Feature[]) => {
        let best: GeoJSON.Feature | null = null;
        let bestArea = Infinity;
        for (const f of list) {
          const area = Number(f.properties?.areaScore ?? Infinity);
          if (!best || area < bestArea) {
            best = f;
            bestArea = area;
          }
        }
        return best;
      };

      const tierOf = (f: GeoJSON.Feature): "county" | "city" | "district" => {
        const raw = f.properties?.tier;
        if (raw === "county" || raw === "city" || raw === "district") return raw;
        return f.properties?.isCounty ? "county" : "district";
      };

      const asGeoFeature = (
        dto: NonNullable<typeof latestNeighborhoodsDtoRef.current>["features"][number]
      ) =>
        ({
          type: "Feature",
          id: dto.id,
          properties: dto.properties,
          geometry: dto.geometry,
        }) as unknown as GeoJSON.Feature;

      const byTier = {
        county: features.filter((f) => tierOf(f) === "county"),
        city: features.filter((f) => tierOf(f) === "city"),
        district: features.filter((f) => tierOf(f) === "district"),
      };

      // County zoom level (< 3.05): always resolve to County
      if (currentZoom < 3.05) {
        if (byTier.county.length > 0) return byTier.county[0]!;
        const fallbackHit = pickSmallest(features);
        const cCode = fallbackHit?.properties?.countyCode as string | undefined;
        if (cCode) {
          const countyDto = allDto.find(
            (n) => (n.properties.tier === "county" || n.properties.isCounty) && n.properties.countyCode === cCode
          );
          if (countyDto) return asGeoFeature(countyDto);
        }
        return fallbackHit;
      }

      // City / Mini-city zoom level (3.05 .. 4.15): prefer City, promote parentCitySlug, fallback County
      if (currentZoom < 4.15) {
        if (byTier.city.length > 0) return pickSmallest(byTier.city);
        const distHit = pickSmallest(byTier.district);
        const parentSlug = distHit?.properties?.parentCitySlug as string | undefined;
        if (parentSlug) {
          const cityDto = allDto.find((n) => n.properties.slug === parentSlug);
          if (cityDto) return asGeoFeature(cityDto);
        }
        if (byTier.county.length > 0) return byTier.county[0]!;
        return distHit ?? features[0]!;
      }

      // Street / District zoom level (>= 4.15): most specific District -> City -> County
      return (
        pickSmallest(byTier.district) ??
        pickSmallest(byTier.city) ??
        byTier.county[0] ??
        pickSmallest(features)
      );
    };

    map.on("mousemove", "neighborhoods-fill", (e) => {
      if (draftActiveRef.current) return;
      const features = e.features ?? [];
      const best = pickNeighborhoodForZoom(features, map.getZoom());
      if (!best) return;
      const nId = Number(best.id ?? best.properties?.id);
      if (
        prevHoveredNeighborhoodIdRef.current !== null &&
        prevHoveredNeighborhoodIdRef.current !== nId
      ) {
        map.setFeatureState(
          { source: "neighborhoods", id: prevHoveredNeighborhoodIdRef.current },
          { hovered: false }
        );
      }
      if (Number.isFinite(nId)) {
        map.setFeatureState(
          { source: "neighborhoods", id: nId },
          { hovered: true }
        );
        prevHoveredNeighborhoodIdRef.current = nId;
      }

      const props = best.properties ?? {};
      const name = String(
        languageRef.current === "en-US" && props.nameEn
          ? props.nameEn
          : props.namePt ?? ""
      );
      const tier = props.tier ?? (props.isCounty ? "county" : "district");
      const countyName = String(props.countyNamePt ?? "");
      const parentCityName = props.parentCityNamePt
        ? String(props.parentCityNamePt)
        : null;
      const contextLabel =
        tier === "county"
          ? languageRef.current === "en-US"
            ? "County"
            : "Condado"
          : parentCityName
            ? `${parentCityName} • ${countyName}`
            : countyName;
      const totalPins = Number(props.totalPins ?? 0);
      setHoveredNeighborhood((prev) =>
        prev?.name === name &&
        prev?.contextLabel === contextLabel &&
        prev?.totalPins === totalPins
          ? prev
          : { name, contextLabel, totalPins }
      );
    });

    map.on("mouseleave", "neighborhoods-fill", () => {
      if (prevHoveredNeighborhoodIdRef.current !== null) {
        map.setFeatureState(
          { source: "neighborhoods", id: prevHoveredNeighborhoodIdRef.current },
          { hovered: false }
        );
        prevHoveredNeighborhoodIdRef.current = null;
      }
      setHoveredNeighborhood(null);
    });

    map.on("click", (e) => {
      if (draftActiveRef.current) return;
      const hitOverlay = map.queryRenderedFeatures(e.point, {
        layers: [
          "pins-symbol",
          "pins-cluster-icon",
          "pins-cluster-badge",
          "custom-notes-circle",
        ],
      });
      if (hitOverlay.length > 0) return;

      let hitNeighborhoods = map.queryRenderedFeatures(e.point, {
        layers: ["neighborhoods-fill"],
      });
      if (hitNeighborhoods.length === 0) {
        const tolerance = 14;
        hitNeighborhoods = map.queryRenderedFeatures(
          [
            [e.point.x - tolerance, e.point.y - tolerance],
            [e.point.x + tolerance, e.point.y + tolerance],
          ],
          { layers: ["neighborhoods-fill"] }
        );
      }
      if (hitNeighborhoods.length === 0) return;
      const best = pickNeighborhoodForZoom(hitNeighborhoods, map.getZoom());
      const slug = best?.properties?.slug as string | undefined;
      if (slug) {
        onSelectNeighborhoodRef.current?.(slug);
      }
    });

    mapRef.current = map;

    return () => {
      destroyed = true;
      hoverPopup.remove();
      pickPopup.remove();
      map.remove();
      mapRef.current = null;
      mapReadyRef.current = false;
    };
    // Intentionally mounted once; updates flow through dedicated effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 2. Update filtered GeoJSON source when filters/search change (never re-run on foundPinIds toggle!) */
  const foundPinIdsRef = useRef(foundPinIds);
  useEffect(() => {
    foundPinIdsRef.current = foundPinIds;
  }, [foundPinIds]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    const source = map.getSource("pins") as GeoJSONSource | undefined;
    if (!source) return;
    source.setData(clusteredPinsResult.collection);

    for (const id of foundPinIdsRef.current) {
      map.setFeatureState({ source: "pins", id }, { found: true });
    }
  }, [clusteredPinsResult]);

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

    const nextFeature = selectedPinSlug
      ? filteredPins.find((f) => f.properties.slug === selectedPinSlug) ?? null
      : null;
    const nextId = nextFeature ? nextFeature.id : null;

    if (prevSelectedIdRef.current !== null) {
      selectedIdsHistoryRef.current.add(prevSelectedIdRef.current);
    }

    for (const prevId of Array.from(selectedIdsHistoryRef.current)) {
      if (prevId !== nextId) {
        map.setFeatureState({ source: "pins", id: prevId }, { selected: false });
        map.removeFeatureState({ source: "pins", id: prevId }, "selected");
        selectedIdsHistoryRef.current.delete(prevId);
      }
    }

    if (nextId !== null) {
      map.setFeatureState({ source: "pins", id: nextId }, { selected: true });
      prevSelectedIdRef.current = nextId;
      selectedIdsHistoryRef.current.add(nextId);
    } else {
      prevSelectedIdRef.current = null;
    }
  }, [selectedPinSlug, filteredPins, clusteredPinsResult]);

  /* 5. Ensure ocean background color & bilingual region labels stay synced */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    const oceanColor =
      themeConfig?.gradients.oceanWater ??
      (BASEMAP_PALETTES[activeBasemap] ?? BASEMAP_PALETTES.satellite).ocean;
    map.setPaintProperty("bg-ocean", "background-color", oceanColor);
  }, [activeBasemap, themeConfig]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    syncRegionLabelImages(map, regions, language);
    map.triggerRepaint();
  }, [language, regions]);

  /* 5b. Sync neighborhoods polygons & active selected highlight */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    const src = map.getSource("neighborhoods") as GeoJSONSource | undefined;
    if (!src) return;
    src.setData(neighborhoodsFeatureCollection);
  }, [neighborhoodsFeatureCollection]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;

    if (prevSelectedNeighborhoodIdRef.current !== null) {
      map.setFeatureState(
        { source: "neighborhoods", id: prevSelectedNeighborhoodIdRef.current },
        { selected: false }
      );
      prevSelectedNeighborhoodIdRef.current = null;
    }

    if (selectedNeighborhoodSlug && neighborhoods) {
      const match = neighborhoods.features.find(
        (f) => f.properties.slug === selectedNeighborhoodSlug
      );
      if (match) {
        map.setFeatureState(
          { source: "neighborhoods", id: match.id },
          { selected: true }
        );
        prevSelectedNeighborhoodIdRef.current = match.id;
      }
    }
  }, [selectedNeighborhoodSlug, neighborhoods]);

  /* 6. Imperative Region Jump / Reset camera */
  useEffect(() => {
    const map = mapRef.current;
    if (
      !map ||
      !mapReadyRef.current ||
      !flyTarget ||
      lastAppliedFlyNonceRef.current === flyTarget.nonce
    ) {
      return;
    }
    applyFlyTarget(map, flyTarget, mapConfig);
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

  /* 8. Sync street-level GPS route polyline & stop circles */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    const src = map.getSource("route-line") as GeoJSONSource | undefined;
    if (src) {
      const features: GeoJSON.Feature[] =
        routeLineCoordinates.length >= 2
          ? [
            {
              type: "Feature",
              properties: {},
              geometry: {
                type: "LineString",
                coordinates: routeLineCoordinates,
              },
            },
          ]
          : [];
      src.setData({ type: "FeatureCollection", features });
    }

    const stopsSrc = map.getSource("route-stops") as GeoJSONSource | undefined;
    if (stopsSrc) {
      const stopFeatures: GeoJSON.Feature[] = routeStops.map((stop) => ({
        type: "Feature",
        properties: {
          order: stop.order,
          id: stop.id,
          slug: stop.slug,
        },
        geometry: {
          type: "Point",
          coordinates: stop.coordinates,
        },
      }));
      stopsSrc.setData({ type: "FeatureCollection", features: stopFeatures });
    }
  }, [routeLineCoordinates, routeStops]);

  /* 9. Sync personal custom note pins */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    const src = map.getSource("custom-notes") as GeoJSONSource | undefined;
    if (!src) return;
    const features: GeoJSON.Feature[] = customNotes.map((note) => ({
      type: "Feature",
      properties: {
        id: note.id,
        title: note.title,
        note: note.note,
      },
      geometry: {
        type: "Point",
        coordinates: projectPointToPlanarIdentity(
          note.x,
          note.y,
          mapConfig.bounds,
          mapConfig.planarExtent
        ),
      },
    }));
    src.setData({ type: "FeatureCollection", features });
  }, [customNotes, mapConfig]);

  /* 10. Interactive Draggable & Click-to-Place Draft Pin (for + Marcador) */
  const draftMarkerRef = useRef<Marker | null>(null);
  const onChangeDraftRef = useRef(onChangeDraftPinCoords);
  useEffect(() => {
    onChangeDraftRef.current = onChangeDraftPinCoords;
  }, [onChangeDraftPinCoords]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!draftPinCoords) {
      if (draftMarkerRef.current) {
        draftMarkerRef.current.remove();
        draftMarkerRef.current = null;
      }
      return;
    }

    const projected = projectPointToPlanarIdentity(
      draftPinCoords.x,
      draftPinCoords.y,
      mapConfig.bounds,
      mapConfig.planarExtent
    );

    if (!draftMarkerRef.current) {
      const el = document.createElement("div");
      el.style.width = "36px";
      el.style.height = "36px";
      el.style.cursor = "grab";
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";

      const outerDot = document.createElement("div");
      outerDot.style.position = "relative";
      outerDot.style.display = "flex";
      outerDot.style.alignItems = "center";
      outerDot.style.justifyContent = "center";
      outerDot.style.width = "32px";
      outerDot.style.height = "32px";
      outerDot.style.borderRadius = "9999px";
      outerDot.style.background = "#38bdf8";
      outerDot.style.border = "3px solid #ffffff";
      outerDot.style.boxShadow =
        "0 0 0 6px rgba(56,189,248,0.32),0 6px 18px rgba(0,0,0,0.65)";

      const innerDot = document.createElement("div");
      innerDot.style.width = "10px";
      innerDot.style.height = "10px";
      innerDot.style.borderRadius = "9999px";
      innerDot.style.background = "#141026";
      outerDot.appendChild(innerDot);
      el.appendChild(outerDot);

      const marker = new Marker({ element: el, draggable: true })
        .setLngLat(projected)
        .addTo(map);

      const syncFromMarker = () => {
        const ll = marker.getLngLat();
        const pt = unprojectPlanarIdentityToPoint(
          ll.lng,
          ll.lat,
          mapConfig.bounds,
          mapConfig.planarExtent
        );
        onChangeDraftRef.current?.({
          x: Math.round(pt.x),
          y: Math.round(pt.y),
        });
      };

      marker.on("drag", syncFromMarker);
      marker.on("dragend", syncFromMarker);
      draftMarkerRef.current = marker;
    } else {
      draftMarkerRef.current.setLngLat(projected);
    }

    const handleMapClickMove = (ev: { lngLat: { lng: number; lat: number } }) => {
      const pt = unprojectPlanarIdentityToPoint(
        ev.lngLat.lng,
        ev.lngLat.lat,
        mapConfig.bounds,
        mapConfig.planarExtent
      );
      onChangeDraftRef.current?.({
        x: Math.round(pt.x),
        y: Math.round(pt.y),
      });
    };

    map.on("click", handleMapClickMove);
    return () => {
      map.off("click", handleMapClickMove);
    };
  }, [draftPinCoords, mapConfig]);

  useEffect(() => {
    return () => {
      if (draftMarkerRef.current) {
        draftMarkerRef.current.remove();
        draftMarkerRef.current = null;
      }
    };
  }, []);

  /* 11. Moderation preview marker for pending/edited pin coordinates */
  const previewMarkerRef = useRef<Marker | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !previewPin) {
      if (previewMarkerRef.current) {
        previewMarkerRef.current.remove();
        previewMarkerRef.current = null;
      }
      return;
    }

    const projected = projectPointToPlanarIdentity(
      previewPin.x,
      previewPin.y,
      mapConfig.bounds,
      mapConfig.planarExtent
    );

    if (previewMarkerRef.current) {
      previewMarkerRef.current.remove();
      previewMarkerRef.current = null;
    }

    const wrapper = document.createElement("div");
    wrapper.style.display = "flex";
    wrapper.style.flexDirection = "column";
    wrapper.style.alignItems = "center";
    wrapper.style.pointerEvents = "none";

    const badge = document.createElement("div");
    badge.style.marginBottom = "6px";
    badge.style.padding = "3px 8px";
    badge.style.borderRadius = "9999px";
    badge.style.background = "rgba(20, 16, 38, 0.94)";
    badge.style.border = "1.5px solid #fbbf24";
    badge.style.color = "#fef3c7";
    badge.style.fontSize = "11px";
    badge.style.fontWeight = "700";
    badge.style.whiteSpace = "nowrap";
    badge.style.maxWidth = "220px";
    badge.style.overflow = "hidden";
    badge.style.textOverflow = "ellipsis";
    badge.style.boxShadow = "0 4px 12px rgba(0,0,0,0.55)";
    badge.textContent = previewPin.title;

    const pinDot = document.createElement("div");
    pinDot.style.width = "24px";
    pinDot.style.height = "24px";
    pinDot.style.borderRadius = "9999px";
    pinDot.style.background = "#f59e0b";
    pinDot.style.border = "3px solid #ffffff";
    pinDot.style.boxShadow =
      "0 0 0 6px rgba(245,158,11,0.35), 0 6px 16px rgba(0,0,0,0.65)";

    wrapper.appendChild(badge);
    wrapper.appendChild(pinDot);

    previewMarkerRef.current = new Marker({
      element: wrapper,
      anchor: "bottom",
    })
      .setLngLat(projected)
      .addTo(map);

    return () => {
      if (previewMarkerRef.current) {
        previewMarkerRef.current.remove();
        previewMarkerRef.current = null;
      }
    };
  }, [previewPin, mapConfig]);

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        className="h-full w-full outline-none"
        style={{
          backgroundColor:
            themeConfig?.gradients.oceanWater ??
            BASEMAP_PALETTES[activeBasemap].ocean,
        }}
        aria-label={t("ui.map.aria_label", "Mapa interativo de Leonida e Vice City")}
      />

      {hoveredNeighborhood && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-white/20 bg-[#141026]/90 px-3.5 py-1.5 text-xs text-white shadow-2xl backdrop-blur-md md:flex">
          <span className="size-2 rounded-full bg-pink-400" />
          <span className="font-gta font-bold tracking-wider uppercase">
            {hoveredNeighborhood.name}
          </span>
          <span className="text-white/55">•</span>
          <span className="text-sky-300">
            {hoveredNeighborhood.contextLabel}
          </span>
          <span className="text-white/55">•</span>
          <span className="text-white/80">
            {hoveredNeighborhood.totalPins}{" "}
            {t(
              "ui.map.pins_unit",
              language === "en-US" ? "places" : "locais"
            )}
          </span>
        </div>
      )}
    </div>
  );
}
