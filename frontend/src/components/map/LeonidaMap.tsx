"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import {
  Map as MapLibreMap,
  Marker,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
} from "maplibre-gl";
import { useEffect, useMemo, useRef } from "react";
import { useAssets } from "@/context/AssetContext";
import { useTranslation } from "@/context/TranslationContext";
import { buildRegionLabelsGeoJson } from "@/data/leonidaRegionLabels";
import {
  BASEMAP_PALETTES,
  buildLeonidaMapStyle,
} from "@/data/leonidaStyle";
import {
  buildSafeMaxBounds,
  projectPointToPlanarIdentity,
  unprojectPlanarIdentityToPoint,
} from "@/data/planarProjection";
import type { BasemapMode, CustomMapNote } from "@/store/useMapStore";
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
  onAddPersonalNoteAt?: (coords: { x: number; y: number }) => void;
  onRemovePersonalNote?: (id: string) => void;
  draftPinCoords?: { x: number; y: number } | null;
  onChangeDraftPinCoords?: (coords: { x: number; y: number }) => void;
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

export default function LeonidaMap({
  mapConfig,
  regions,
  filteredPins,
  foundPinIds,
  selectedPinSlug,
  activeBasemap,
  routeLineCoordinates = [],
  routeStops = [],
  customNotes = [],
  flyTarget,
  zoomCommand,
  onSelectPin,
  onAddPersonalNoteAt,
  onRemovePersonalNote,
  draftPinCoords = null,
  onChangeDraftPinCoords,
}: LeonidaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const mapReadyRef = useRef(false);
  const prevFoundRef = useRef<Set<number>>(new Set());
  const prevSelectedIdRef = useRef<number | null>(null);
  const onSelectPinRef = useRef(onSelectPin);
  const onAddNoteRef = useRef(onAddPersonalNoteAt);
  const onRemoveNoteRef = useRef(onRemovePersonalNote);

  useEffect(() => {
    onSelectPinRef.current = onSelectPin;
    onAddNoteRef.current = onAddPersonalNoteAt;
    onRemoveNoteRef.current = onRemovePersonalNote;
  }, [onSelectPin, onAddPersonalNoteAt, onRemovePersonalNote]);

  const assets = useAssets();
  const { language, t } = useTranslation();
  const languageRef = useRef(language);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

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

  const latestPinsRef = useRef(pinsFeatureCollection);
  const latestFoundRef = useRef(foundPinIds);

  useEffect(() => {
    latestPinsRef.current = pinsFeatureCollection;
    latestFoundRef.current = foundPinIds;
  }, [pinsFeatureCollection, foundPinIds]);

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

    const styleSpec = buildLeonidaMapStyle({
      mode: activeBasemap,
      mapConfig,
      regionLabels: { type: "FeatureCollection", features: [] },
      pins: { type: "FeatureCollection", features: [] },
    });

    const map = new MapLibreMap({
      container: containerRef.current,
      style: styleSpec,
      center: initialCenter,
      zoom: mapConfig.initialView.zoom,
      minZoom: mapConfig.initialView.minZoom,
      maxZoom: mapConfig.initialView.maxZoom,
      maxBounds: buildSafeMaxBounds(mapConfig.planarExtent),
      pixelRatio:
        typeof window !== "undefined"
          ? Math.min(window.devicePixelRatio || 1, 2)
          : 1,
      renderWorldCopies: false,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });

    let destroyed = false;

    const hoverPopup = new Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 18,
      className: "vice-map-popup",
    });

    map.on("error", (errEvent) => {
      console.error("[GTA6Maps][MapLibre]", errEvent?.error ?? errEvent);
    });

    map.on("styleimagemissing", (e) => {
      if (!e.id || map.hasImage(e.id)) return;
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

    map.on("load", async () => {
      if (destroyed) return;
      await assets.registerMapBadgeImages(map);
      if (destroyed) return;
      for (const reg of regions) {
        const imgId = `region-label-${reg.slug}`;
        if (!map.hasImage(imgId)) {
          map.addImage(imgId, rasterizeRegionLabelBadge(reg.namePt), {
            pixelRatio: 2,
          });
        }
      }

      if (destroyed) return;
      mapReadyRef.current = true;

      const regionSrc = map.getSource("regionLabels") as GeoJSONSource | undefined;
      if (regionSrc) {
        regionSrc.setData(regionLabelsCollection);
      }

      const source = map.getSource("pins") as GeoJSONSource | undefined;
      if (source) {
        source.setData(latestPinsRef.current);
      }

      for (const id of latestFoundRef.current) {
        map.setFeatureState({ source: "pins", id }, { found: true });
      }
      prevFoundRef.current = new Set(latestFoundRef.current);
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
        const container = document.createElement("div");
        container.style.cssText =
          "font-family:ui-sans-serif,system-ui,sans-serif;padding:4px;min-width:240px;";

        const headerRow = document.createElement("div");
        headerRow.style.cssText =
          "display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;";

        const header = document.createElement("div");
        header.style.cssText =
          "font-size:11px;font-weight:700;color:#f472b6;text-transform:uppercase;letter-spacing:0.04em;";
        header.textContent = `${candidates.length} locais próximos`;

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.setAttribute("aria-label", "Fechar lista");
        closeBtn.style.cssText =
          "display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);color:#d4d4d8;font-size:14px;line-height:1;cursor:pointer;flex-shrink:0;";
        closeBtn.textContent = "×";
        closeBtn.addEventListener("click", () => pickPopup.remove());

        headerRow.appendChild(header);
        headerRow.appendChild(closeBtn);
        container.appendChild(headerRow);

        const list = document.createElement("div");
        list.style.cssText = "display:flex;flex-direction:column;gap:4px;";

        for (const item of topSlice) {
          const props = item.feature.properties ?? {};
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
          titleSpan.textContent = String(localizedTitle ?? props.slug ?? "Pino");

          const catSpan = document.createElement("span");
          catSpan.style.cssText =
            "font-size:10px;color:#a1a1aa;flex-shrink:0;";
          catSpan.textContent = String(props.categoryNamePt ?? "");

          btn.appendChild(titleSpan);
          btn.appendChild(catSpan);
          btn.addEventListener("click", () => {
            pickPopup.remove();
            selectAndFocusFeature(item.feature, Math.max(map.getZoom(), 5.0));
          });
          list.appendChild(btn);
        }

        container.appendChild(list);
        if (top.feature.geometry.type === "Point") {
          pickPopup
            .setLngLat(top.feature.geometry.coordinates as [number, number])
            .setDOMContent(container)
            .addTo(map);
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

      const catSpan = document.createElement("span");
      catSpan.textContent = String(props.categoryNamePt ?? "");
      metaEl.appendChild(catSpan);

      if (isFound) {
        const foundSpan = document.createElement("span");
        foundSpan.style.cssText = "color:#34d399;font-size:11px;font-weight:600";
        foundSpan.textContent = `• ${t("ui.map.found_badge", "Encontrado")}`;
        metaEl.appendChild(foundSpan);
      }

      if (props.hasVideo === true || props.hasVideo === "true") {
        const videoSpan = document.createElement("span");
        videoSpan.style.cssText = "color:#f472b6;font-size:11px;font-weight:600";
        videoSpan.textContent = "• Guia em Vídeo";
        metaEl.appendChild(videoSpan);
      }

      wrapper.appendChild(metaEl);
      hoverPopup.setLngLat(coords).setDOMContent(wrapper).addTo(map);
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
      const clusterEl = document.createElement("div");
      clusterEl.style.cssText = "font-size:12px;font-weight:600;color:#fafafa;";
      clusterEl.textContent = `${count} locais nesta área — clique para aproximar`;
      hoverPopup
        .setLngLat(feature.geometry.coordinates as [number, number])
        .setDOMContent(clusterEl)
        .addTo(map);
    });

    map.on("mouseleave", "pins-cluster-core", () => {
      map.getCanvas().style.cursor = "";
      hoverPopup.remove();
    });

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
      titleEl.textContent = String(props.title ?? "Nota Pessoal");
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
      delBtn.textContent = "Remover Nota";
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
    source.setData(pinsFeatureCollection);

    for (const id of foundPinIdsRef.current) {
      map.setFeatureState({ source: "pins", id }, { found: true });
    }
  }, [pinsFeatureCollection]);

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

  /* 5. Ensure ocean background color stays synced */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    const p = BASEMAP_PALETTES[activeBasemap] ?? BASEMAP_PALETTES.satellite;
    map.setPaintProperty("bg-ocean", "background-color", p.ocean);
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
      el.innerHTML = `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:#38bdf8;border:3px solid #ffffff;box-shadow:0 0 0 6px rgba(56,189,248,0.32),0 6px 18px rgba(0,0,0,0.65);"><div style="width:10px;height:10px;border-radius:9999px;background:#141026;"></div></div>`;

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

  return (
    <div
      ref={containerRef}
      className="h-full w-full outline-none"
      style={{ backgroundColor: BASEMAP_PALETTES[activeBasemap].ocean }}
      aria-label="Mapa interativo de Leonida e Vice City"
    />
  );
}
