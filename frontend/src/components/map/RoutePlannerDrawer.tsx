"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  GripVertical,
  Plus,
  Route,
  Search,
  Share2,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import type {
  OptimizedRouteResponseDto,
  OptimizedRouteStopDto,
  PinFeatureDto,
} from "@/types/config";

interface RoutePlannerDrawerProps {
  label: string;
  route: OptimizedRouteResponseDto;
  foundPinIds: number[];
  allPins: PinFeatureDto[];
  onlyRoutePins: boolean;
  isUpdating: boolean;
  onToggleOnlyRoutePins: (next: boolean) => void;
  onToggleFound: (pinId: number) => void;
  onFocusStop: (stop: OptimizedRouteStopDto) => void;
  onMoveStop: (fromIndex: number, toIndex: number) => void;
  onRemoveStop: (pinId: number) => void;
  onAddStop: (pinId: number) => void;
  onOptimizeOrder: () => void;
  onClose: () => void;
}

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatDriveDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return "< 1 min";
  const mins = Math.max(1, Math.round(seconds / 60));
  return `~${mins} min`;
}

export function RoutePlannerDrawer({
  label,
  route,
  foundPinIds,
  allPins,
  onlyRoutePins,
  isUpdating,
  onToggleOnlyRoutePins,
  onToggleFound,
  onFocusStop,
  onMoveStop,
  onRemoveStop,
  onAddStop,
  onOptimizeOrder,
  onClose,
}: RoutePlannerDrawerProps) {
  const { t } = useTranslation();
  const [minimized, setMinimized] = useState(false);
  const [secondScreen, setSecondScreen] = useState(false);
  const [addQuery, setAddQuery] = useState("");
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [copiedRouteLink, setCopiedRouteLink] = useState(false);

  const handleShareRoute = async () => {
    if (typeof window === "undefined" || route.stops.length === 0) return;
    const ids = route.stops.map((s) => s.id).join(",");
    const url = `${window.location.origin}/?route=${encodeURIComponent(ids)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedRouteLink(true);
      window.setTimeout(() => setCopiedRouteLink(false), 1800);
    } catch {
      setCopiedRouteLink(false);
    }
  };

  const foundSet = useMemo(() => new Set(foundPinIds), [foundPinIds]);
  const stopIdSet = useMemo(
    () => new Set(route.stops.map((s) => s.id)),
    [route.stops]
  );

  const completedCount = useMemo(
    () => route.stops.filter((s) => foundSet.has(s.id)).length,
    [route.stops, foundSet]
  );

  const nextPendingStop = useMemo(
    () => route.stops.find((s) => !foundSet.has(s.id)) ?? route.stops[0] ?? null,
    [route.stops, foundSet]
  );

  const addCandidates = useMemo(() => {
    const q = normalizeSearch(addQuery);
    if (q.length < 2) return [];
    const results: PinFeatureDto[] = [];
    for (const pin of allPins) {
      if (stopIdSet.has(pin.id)) continue;
      const hay = normalizeSearch(
        `${pin.properties.titlePt} ${pin.properties.categoryNamePt} ${pin.properties.regionNamePt ?? ""}`
      );
      if (hay.includes(q)) {
        results.push(pin);
        if (results.length >= 6) break;
      }
    }
    return results;
  }, [addQuery, allPins, stopIdSet]);

  const nearbySuggestions = useMemo(
    () =>
      (route.nearbySuggestions ?? []).filter(
        (s) => !stopIdSet.has(s.id) && !foundSet.has(s.id)
      ),
    [route.nearbySuggestions, stopIdSet, foundSet]
  );

  /* Compact Console Second-Screen Companion Mode */
  if (secondScreen && nextPendingStop) {
    const allDone = completedCount === route.stops.length && route.stops.length > 0;
    return (
      <aside
        aria-label={t("ui.map.route_second_screen", "Segunda Tela")}
        className="fixed inset-x-2 bottom-2 z-30 flex flex-col gap-3 rounded-lg border border-white/20 bg-[#141026]/95 p-4 text-white shadow-2xl backdrop-blur-xl md:absolute md:inset-x-auto md:top-3 md:right-3 md:bottom-auto md:w-[360px]"
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
          <span className="font-gta inline-flex items-center gap-1.5 text-sm font-bold tracking-wider text-sky-300 uppercase">
            <Smartphone className="size-4" />
            {t("ui.map.route_second_screen", "Segunda Tela")} • {completedCount}/
            {route.stops.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSecondScreen(false)}
              className="cursor-pointer rounded border border-white/20 bg-white/5 px-2 py-1 text-[11px] font-semibold text-white/90 hover:bg-white hover:text-[#141026]"
            >
              {t("ui.route.list_view", "Lista")}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("ui.map.route_finish", "Finalizar rota")}
              className="cursor-pointer rounded border border-white/20 bg-white/5 p-1 text-white/80 hover:bg-white/15 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {allDone ? (
          <div className="rounded border border-emerald-400/40 bg-emerald-500/15 p-4 text-center">
            <div className="font-gta text-lg font-bold tracking-wide text-emerald-300 uppercase">
              {t("ui.route.completed", "Rota concluída")}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-3 w-full cursor-pointer rounded bg-white py-2.5 text-sm font-bold text-[#141026]"
            >
              {t("ui.common.close", "Fechar")}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded border border-white/15 bg-white/[0.04] p-3.5">
            <div className="font-gta flex items-center justify-between text-xs font-bold tracking-wider text-white/60 uppercase">
              <span>
                {t("ui.route.stop_label", `PARADA ${nextPendingStop.order}`, {
                  order: nextPendingStop.order,
                })}
              </span>
              <span>{nextPendingStop.regionNamePt ?? "Leonida"}</span>
            </div>
            <button
              type="button"
              onClick={() => onFocusStop(nextPendingStop)}
              className="font-gta cursor-pointer text-left text-xl leading-tight font-bold tracking-wide text-white uppercase hover:text-sky-300"
            >
              {nextPendingStop.titlePt}
            </button>
            <div className="text-xs text-white/65">
              {nextPendingStop.categoryNamePt}
            </div>
            <button
              type="button"
              onClick={() => {
                onToggleFound(nextPendingStop.id);
                const nextAfter = route.stops.find(
                  (s) => s.id !== nextPendingStop.id && !foundSet.has(s.id)
                );
                if (nextAfter) {
                  onFocusStop(nextAfter);
                }
              }}
              className="font-gta inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded bg-white text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200"
            >
              <Check className="size-4" />
              {t("ui.route.complete_next", "Concluir e próxima")}
            </button>
          </div>
        )}
      </aside>
    );
  }

  return (
    <aside
      aria-label={t("ui.map.route_title", "Rota ativa")}
      className="fixed inset-x-0 bottom-0 z-35 flex max-h-[72dvh] flex-col overflow-hidden rounded-t-2xl border-t border-white/20 bg-[#141026]/97 text-white shadow-2xl backdrop-blur-xl transition-all duration-200 md:absolute md:inset-x-auto md:top-3 md:right-3 md:bottom-auto md:max-h-[calc(100%-1.5rem)] md:w-[392px] md:rounded-lg md:border"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/15 bg-gradient-to-r from-[#281d4f] via-[#342466] to-[#1e1738] px-4 py-3">
        <div className="min-w-0">
          <div className="font-gta flex items-center gap-1.5 text-sm font-bold tracking-wider text-sky-300 uppercase">
            <Route className="size-3.5 shrink-0" />
            <span className="truncate">
              {t("ui.map.route_title", "Rota Ativa")}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-white/75">
            <span className="truncate font-semibold text-white">{label}</span>
            <span className="shrink-0 font-mono text-[11px] text-white/60">
              {completedCount}/{route.stops.length} •{" "}
              {formatDriveDuration(route.estimatedDriveSeconds)}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => void handleShareRoute()}
            title={t("ui.route.share_link", "Copiar link da rota")}
            aria-label={t("ui.route.share_link", "Copiar link da rota")}
            className="cursor-pointer rounded border border-white/20 bg-white/5 p-1.5 text-white/80 transition hover:bg-white hover:text-[#141026]"
          >
            {copiedRouteLink ? (
              <Check className="size-3.5 text-emerald-400" />
            ) : (
              <Share2 className="size-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSecondScreen(true)}
            title={t("ui.map.route_second_screen", "Segunda Tela")}
            aria-label={t("ui.route.open_second_screen", "Abrir modo segunda tela")}
            className="cursor-pointer rounded border border-white/20 bg-white/5 p-1.5 text-white/80 transition hover:bg-white hover:text-[#141026]"
          >
            <Smartphone className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setMinimized((prev) => !prev)}
            title={
              minimized
                ? t("ui.map.maximize", "Expandir")
                : t("ui.map.minimize", "Minimizar")
            }
            aria-label={
              minimized
                ? t("ui.map.maximize", "Expandir")
                : t("ui.map.minimize", "Minimizar")
            }
            className="cursor-pointer rounded border border-white/20 bg-white/5 p-1.5 text-white/80 transition hover:bg-white hover:text-[#141026]"
          >
            {minimized ? (
              <ChevronDown className="size-4" />
            ) : (
              <ChevronUp className="size-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            title={t("ui.map.route_finish", "Finalizar rota")}
            aria-label={t("ui.map.route_finish", "Finalizar rota")}
            className="cursor-pointer rounded border border-white/20 bg-white/5 p-1.5 text-white/80 transition hover:bg-red-500/30 hover:text-red-200"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      {!minimized && (
        <div className="vice-scroll flex flex-1 flex-col gap-3 overflow-y-auto p-3.5">
          {/* Quick Controls: Focus Route Pins Only + Optimize */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onToggleOnlyRoutePins(!onlyRoutePins)}
              className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded border px-2.5 text-[11px] font-semibold whitespace-nowrap transition ${
                onlyRoutePins
                  ? "border-white bg-white text-[#141026]"
                  : "border-white/15 bg-white/[0.04] text-white/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Eye className="size-3.5 shrink-0" />
              <span className="truncate">
                {t("ui.map.route_only_pins", "Só pinos da rota")}
              </span>
            </button>

            <button
              type="button"
              disabled={isUpdating || route.stops.length < 3}
              onClick={onOptimizeOrder}
              className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded border border-white/15 bg-white/[0.06] px-2.5 text-[11px] font-semibold whitespace-nowrap text-white transition hover:border-sky-300/60 hover:bg-sky-400/20 disabled:opacity-40"
            >
              <Sparkles className="size-3.5 shrink-0 text-sky-300" />
              <span className="truncate">
                {t("ui.map.route_optimize", "Otimizar ordem")}
              </span>
            </button>
          </div>

          {/* Add Stop Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-white/45" />
            <input
              type="search"
              value={addQuery}
              onChange={(e) => setAddQuery(e.target.value)}
              placeholder={t("ui.route.add_stop_placeholder", "Adicionar parada...")}
              className="h-8 w-full rounded border border-white/15 bg-black/35 pr-3 pl-8 text-xs text-white placeholder:text-white/40 focus:border-white/60 focus:outline-none"
            />
            {addCandidates.length > 0 && (
              <div className="mt-1.5 flex flex-col gap-0.5 rounded border border-white/15 bg-[#1b1533] p-1 shadow-xl">
                {addCandidates.map((pin) => (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => {
                      onAddStop(pin.id);
                      setAddQuery("");
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs transition hover:bg-white hover:text-[#141026]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">
                        {pin.properties.titlePt}
                      </div>
                      <div className="truncate text-[10px] opacity-70">
                        {pin.properties.categoryNamePt}
                      </div>
                    </div>
                    <Plus className="size-3.5 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Drag-and-Drop Ordered Stops List */}
          <div className="flex flex-col gap-1">
            {route.stops.map((stop, idx) => {
              const isDone = foundSet.has(stop.id);
              const isDragging = draggedIdx === idx;
              const isDropTarget =
                dragOverIdx === idx && draggedIdx !== null && draggedIdx !== idx;

              return (
                <div
                  key={stop.id}
                  draggable={!isUpdating}
                  onDragStart={(e) => {
                    setDraggedIdx(idx);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", String(idx));
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverIdx !== idx) setDragOverIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === idx) setDragOverIdx(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from = draggedIdx;
                    setDraggedIdx(null);
                    setDragOverIdx(null);
                    if (from !== null && from !== idx) {
                      onMoveStop(from, idx);
                    }
                  }}
                  onDragEnd={() => {
                    setDraggedIdx(null);
                    setDragOverIdx(null);
                  }}
                  className={`flex items-center gap-1.5 rounded border px-2 py-2 transition ${
                    isDropTarget
                      ? "border-sky-300 bg-sky-400/15"
                      : isDone
                        ? "border-emerald-400/30 bg-emerald-500/10 opacity-75"
                        : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.08]"
                  } ${isDragging ? "opacity-40" : ""}`}
                >
                  <span
                    title="Arraste para reordenar"
                    className="cursor-grab text-white/35 hover:text-white/80 active:cursor-grabbing"
                  >
                    <GripVertical className="size-3.5" />
                  </span>

                  <button
                    type="button"
                    onClick={() => onToggleFound(stop.id)}
                    aria-label="Marcar parada"
                    className={`flex size-6 shrink-0 cursor-pointer items-center justify-center rounded border text-[11px] font-bold transition ${
                      isDone
                        ? "border-emerald-400 bg-emerald-500 text-[#141026]"
                        : "border-white/30 bg-white/10 text-white hover:bg-white hover:text-[#141026]"
                    }`}
                  >
                    {isDone ? <Check className="size-3.5" /> : stop.order}
                  </button>

                  <button
                    type="button"
                    onClick={() => onFocusStop(stop)}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <div
                      className={`truncate text-xs font-semibold ${
                        isDone ? "text-white/50 line-through" : "text-white"
                      }`}
                    >
                      {stop.titlePt}
                    </div>
                    <div className="truncate text-[10px] text-white/55">
                      {stop.categoryNamePt}
                      {stop.regionNamePt ? ` • ${stop.regionNamePt}` : ""}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0 || isUpdating}
                      onClick={() => onMoveStop(idx, idx - 1)}
                      title="Subir"
                      aria-label={`Mover ${stop.titlePt} para cima`}
                      className="cursor-pointer rounded p-1 text-white/50 hover:bg-white/15 hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp className="size-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === route.stops.length - 1 || isUpdating}
                      onClick={() => onMoveStop(idx, idx + 1)}
                      title="Descer"
                      aria-label={`Mover ${stop.titlePt} para baixo`}
                      className="cursor-pointer rounded p-1 text-white/50 hover:bg-white/15 hover:text-white disabled:opacity-25"
                    >
                      <ArrowDown className="size-3" />
                    </button>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => onRemoveStop(stop.id)}
                      title="Remover"
                      aria-label={`Remover ${stop.titlePt} da rota`}
                      className="cursor-pointer rounded p-1 text-white/40 hover:bg-red-500/20 hover:text-red-300"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Nearby Corridor Suggestions */}
          {nearbySuggestions.length > 0 && (
            <div className="mt-1 rounded border border-white/15 bg-white/[0.03] p-2.5">
              <div className="font-gta mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-sky-300 uppercase">
                <Compass className="size-3.5" />
                {t("ui.map.route_nearby_suggestions", "No caminho")}
              </div>
              <div className="flex flex-col gap-1">
                {nearbySuggestions.slice(0, 5).map((sug) => (
                  <div
                    key={sug.id}
                    className="flex items-center justify-between gap-2 rounded border border-white/10 bg-black/25 px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">
                        {sug.titlePt}
                      </div>
                      <div className="truncate text-[10px] text-white/55">
                        {sug.categoryNamePt} • ~{Math.round(sug.distanceToRoute)}m
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => onAddStop(sug.id)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-white/25 bg-white/10 px-2 py-1 text-[10px] font-bold text-white transition hover:bg-white hover:text-[#141026]"
                    >
                      <Plus className="size-3" />
                      {t("ui.common.add", "Adicionar")}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Finish Route Action */}
          <button
            type="button"
            onClick={onClose}
            className="font-gta mt-1 h-9 w-full cursor-pointer rounded border border-white/20 bg-white/5 text-xs font-bold tracking-wider text-white/85 uppercase transition hover:border-red-400/50 hover:bg-red-500/20 hover:text-red-200"
          >
            {t("ui.map.route_finish", "Finalizar rota")}
          </button>
        </div>
      )}
    </aside>
  );
}
