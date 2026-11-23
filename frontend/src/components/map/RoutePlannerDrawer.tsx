"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Plus,
  Route,
  Search,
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
  onReorderStop: (index: number, direction: -1 | 1) => void;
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
  onReorderStop,
  onRemoveStop,
  onAddStop,
  onOptimizeOrder,
  onClose,
}: RoutePlannerDrawerProps) {
  const { t } = useTranslation();
  const [minimized, setMinimized] = useState(false);
  const [secondScreen, setSecondScreen] = useState(false);
  const [addQuery, setAddQuery] = useState("");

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
        aria-label={t("ui.map.route_second_screen", "Modo Segunda Tela")}
        className="fixed inset-x-2 bottom-2 z-30 flex flex-col gap-3 rounded-2xl border border-amber-400/45 bg-zinc-950/95 p-4 text-zinc-100 shadow-2xl backdrop-blur-xl md:inset-x-auto md:top-3 md:right-3 md:bottom-auto md:w-[360px]"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
            <Smartphone className="size-4" />
            {t("ui.map.route_second_screen", "Modo Segunda Tela")} •{" "}
            {completedCount}/{route.stops.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSecondScreen(false)}
              className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/15"
            >
              Lista
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("ui.map.route_finish", "Finalizar rota")}
              className="cursor-pointer rounded-lg border border-white/15 bg-white/5 p-1 text-zinc-300 hover:bg-white/15 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {allDone ? (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-center">
            <div className="text-base font-extrabold text-emerald-200">
              Rota concluída!
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-3 w-full cursor-pointer rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-zinc-950"
            >
              {t("ui.map.route_finish", "Finalizar rota")}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-zinc-900/90 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-zinc-400">
              <span>PARADA #{nextPendingStop.order}</span>
              <span>{nextPendingStop.regionNamePt ?? "Leonida"}</span>
            </div>
            <button
              type="button"
              onClick={() => onFocusStop(nextPendingStop)}
              className="cursor-pointer text-left text-lg leading-tight font-extrabold text-white hover:text-amber-300"
            >
              {nextPendingStop.titlePt}
            </button>
            <div className="text-xs text-zinc-400">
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
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 via-rose-500 to-orange-500 text-sm font-extrabold text-white shadow-lg transition hover:opacity-95"
            >
              <Check className="size-5" />
              Concluir & Ir para Próxima
            </button>
          </div>
        )}
      </aside>
    );
  }

  return (
    <aside
      aria-label={t("ui.map.route_title", "Rota em Andamento")}
      className="fixed inset-x-2 bottom-2 z-30 flex max-h-[82dvh] flex-col overflow-hidden rounded-2xl border border-amber-400/35 bg-zinc-950/95 text-zinc-100 shadow-2xl backdrop-blur-xl transition-all duration-200 md:inset-x-auto md:top-3 md:right-3 md:bottom-auto md:max-h-[calc(100dvh-1.5rem)] md:w-[392px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-gradient-to-r from-amber-500/20 via-pink-500/15 to-transparent px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
            <Route className="size-3.5 shrink-0" />
            <span className="truncate">
              {t("ui.map.route_title", "Rota em Andamento")}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-300">
            <span className="truncate font-semibold text-white">{label}</span>
            <span className="shrink-0 font-mono text-[10px] text-zinc-400">
              {completedCount}/{route.stops.length} •{" "}
              {formatDriveDuration(route.estimatedDriveSeconds)}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setSecondScreen(true)}
            title={t("ui.map.route_second_screen", "Modo Segunda Tela")}
            className="cursor-pointer rounded-full border border-white/15 bg-white/5 p-1.5 text-zinc-300 transition hover:border-amber-400/50 hover:bg-amber-500/20 hover:text-amber-200"
          >
            <Smartphone className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setMinimized((prev) => !prev)}
            title={minimized ? "Expandir rota" : "Minimizar rota"}
            className="cursor-pointer rounded-full border border-white/15 bg-white/5 p-1.5 text-zinc-300 transition hover:bg-white/15 hover:text-white"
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
            className="cursor-pointer rounded-full border border-white/15 bg-white/5 p-1.5 text-zinc-300 transition hover:bg-red-500/25 hover:text-red-200"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      {!minimized && (
        <div className="vice-scroll flex flex-1 flex-col gap-3 overflow-y-auto p-3.5">
          {/* Quick Controls: Focus Route Pins Only + Optimize */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onToggleOnlyRoutePins(!onlyRoutePins)}
              className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold whitespace-nowrap transition ${
                onlyRoutePins
                  ? "border-amber-400/60 bg-amber-500/20 text-amber-100"
                  : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10"
              }`}
            >
              <Eye className="size-3.5 shrink-0" />
              <span className="truncate">
                {t("ui.map.route_only_pins", "Apenas pinos da rota")}
              </span>
            </button>

            <button
              type="button"
              disabled={isUpdating || route.stops.length < 3}
              onClick={onOptimizeOrder}
              className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-pink-400/40 bg-pink-500/15 px-2.5 text-[11px] font-semibold whitespace-nowrap text-pink-100 transition hover:bg-pink-500/25 disabled:opacity-45"
            >
              <Sparkles className="size-3.5 shrink-0" />
              <span className="truncate">
                {t("ui.map.route_optimize", "Otimizar ordem")}
              </span>
            </button>
          </div>

          {/* Add Stop Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-zinc-400" />
            <input
              type="search"
              value={addQuery}
              onChange={(e) => setAddQuery(e.target.value)}
              placeholder="Adicionar outro local à rota..."
              className="h-8 w-full rounded-xl border border-white/15 bg-zinc-900 pr-3 pl-8 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
            />
            {addCandidates.length > 0 && (
              <div className="mt-1.5 flex flex-col gap-1 rounded-xl border border-white/15 bg-zinc-900 p-1.5 shadow-xl">
                {addCandidates.map((pin) => (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => {
                      onAddStop(pin.id);
                      setAddQuery("");
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition hover:bg-white/10"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-white">
                        {pin.properties.titlePt}
                      </div>
                      <div className="truncate text-[10px] text-zinc-400">
                        {pin.properties.categoryNamePt}
                      </div>
                    </div>
                    <Plus className="size-3.5 shrink-0 text-amber-400" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Ordered Stops List */}
          <div className="flex flex-col gap-1.5">
            {route.stops.map((stop, idx) => {
              const isDone = foundSet.has(stop.id);
              return (
                <div
                  key={stop.id}
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 transition ${
                    isDone
                      ? "border-emerald-500/30 bg-emerald-500/10 opacity-75"
                      : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleFound(stop.id)}
                    aria-label="Marcar parada como concluída"
                    className={`flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full border text-[11px] font-bold transition ${
                      isDone
                        ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                        : "border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35"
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
                        isDone ? "text-zinc-400 line-through" : "text-white"
                      }`}
                    >
                      {stop.titlePt}
                    </div>
                    <div className="truncate text-[10px] text-zinc-400">
                      {stop.categoryNamePt}
                      {stop.regionNamePt ? ` • ${stop.regionNamePt}` : ""}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0 || isUpdating}
                      onClick={() => onReorderStop(idx, -1)}
                      title="Subir na ordem"
                      className="cursor-pointer rounded-md p-1 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === route.stops.length - 1 || isUpdating}
                      onClick={() => onReorderStop(idx, 1)}
                      title="Descer na ordem"
                      className="cursor-pointer rounded-md p-1 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => onRemoveStop(stop.id)}
                      title="Remover da rota"
                      className="cursor-pointer rounded-md p-1 text-zinc-500 hover:bg-red-500/20 hover:text-red-300"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Nearby Corridor Suggestions */}
          {nearbySuggestions.length > 0 && (
            <div className="mt-1 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-2.5">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                <Compass className="size-3.5" />
                {t("ui.map.route_nearby_suggestions", "No caminho desta rota")}
              </div>
              <div className="flex flex-col gap-1.5">
                {nearbySuggestions.slice(0, 5).map((sug) => (
                  <div
                    key={sug.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-zinc-950/70 px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-zinc-100">
                        {sug.titlePt}
                      </div>
                      <div className="truncate text-[10px] text-zinc-400">
                        {sug.categoryNamePt} • ~{Math.round(sug.distanceToRoute)}m
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => onAddStop(sug.id)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/20 px-2 py-1 text-[10px] font-bold text-amber-200 transition hover:bg-amber-500/35"
                    >
                      <Plus className="size-3" />
                      Adicionar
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
            className="mt-1 h-9 w-full cursor-pointer rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-zinc-200 transition hover:bg-red-500/20 hover:text-red-200"
          >
            {t("ui.map.route_finish", "Finalizar rota")}
          </button>
        </div>
      )}
    </aside>
  );
}
