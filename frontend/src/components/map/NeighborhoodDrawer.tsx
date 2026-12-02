"use client";

import {
  Check,
  Compass,
  MapPin,
  Route,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/context/TranslationContext";
import type {
  NeighborhoodGeoJsonFeatureDto,
  PinFeatureDto,
} from "@/types/config";

interface NeighborhoodDrawerProps {
  neighborhood: NeighborhoodGeoJsonFeatureDto | null;
  pins: PinFeatureDto[];
  foundPinIds: number[];
  onClose: () => void;
  onSelectPin: (pin: PinFeatureDto) => void;
  onToggleFound: (pinId: number) => void;
  onTraceNeighborhoodRoute: (pinIds: number[], label: string) => void;
}

export function NeighborhoodDrawer({
  neighborhood,
  pins,
  foundPinIds,
  onClose,
  onSelectPin,
  onToggleFound,
  onTraceNeighborhoodRoute,
}: NeighborhoodDrawerProps) {
  const { language, t } = useTranslation();
  const [tab, setTab] = useState<"remaining" | "all">("remaining");
  const [localSearch, setLocalSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const foundSet = useMemo(() => new Set(foundPinIds), [foundPinIds]);

  const neighborhoodPins = useMemo(() => {
    if (!neighborhood) return [];
    const slug = neighborhood.properties.slug;
    return pins.filter((p) => p.properties.neighborhoodSlug === slug);
  }, [neighborhood, pins]);

  const trackablePins = useMemo(
    () => neighborhoodPins.filter((p) => p.properties.isTrackable !== false),
    [neighborhoodPins]
  );

  const foundInNeighborhood = useMemo(
    () =>
      neighborhoodPins.filter(
        (p) => p.properties.isTrackable !== false && foundSet.has(p.id)
      ).length,
    [neighborhoodPins, foundSet]
  );

  const categoryOptions = useMemo(() => {
    const map = new Map<string, { slug: string; label: string; count: number }>();
    for (const p of neighborhoodPins) {
      const existing = map.get(p.properties.categorySlug);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(p.properties.categorySlug, {
          slug: p.properties.categorySlug,
          label: p.properties.categoryNamePt,
          count: 1,
        });
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [neighborhoodPins]);

  const filteredList = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return neighborhoodPins.filter((p) => {
      if (tab === "remaining") {
        if (p.properties.isTrackable === false) return false;
        if (foundSet.has(p.id)) return false;
      }
      if (
        selectedCategory !== "all" &&
        p.properties.categorySlug !== selectedCategory
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.properties.titlePt} ${p.properties.titleEn ?? ""} ${p.properties.categoryNamePt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [neighborhoodPins, tab, foundSet, selectedCategory, localSearch]);

  if (!neighborhood) return null;

  const props = neighborhood.properties;
  const displayName =
    language === "en-US" && props.nameEn ? props.nameEn : props.namePt;
  const totalTrackable = trackablePins.length;
  const progressPct =
    totalTrackable > 0
      ? Math.min(100, Math.round((foundInNeighborhood / totalTrackable) * 100))
      : 0;

  const remainingTrackableIds = trackablePins
    .filter((p) => !foundSet.has(p.id))
    .slice(0, 25)
    .map((p) => p.id);

  return (
    <aside
      aria-label={displayName}
      className="fixed inset-x-0 bottom-0 z-35 flex max-h-[72dvh] flex-col overflow-hidden rounded-t-2xl border-t border-white/20 bg-[#141026]/97 text-white shadow-2xl backdrop-blur-xl md:inset-x-auto md:top-3 md:right-3 md:bottom-auto md:max-h-[calc(100dvh-1.5rem)] md:w-[392px] md:rounded-lg md:border"
    >
      <div className="flex justify-center pt-2 md:hidden">
        <div className="h-1 w-10 rounded-full bg-white/25" />
      </div>
      <div className="border-b border-white/15 bg-gradient-to-r from-[#241a47] to-[#141026] px-4 py-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-sky-300 uppercase">
              <Compass className="size-3" />
              <span>{props.countyNamePt}</span>
            </div>
            <h2 className="font-gta mt-0.5 truncate text-lg font-extrabold tracking-wider text-white uppercase">
              {displayName}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <ShareFilterLinkButton
              label={t("ui.common.copy_link", "Copiar link")}
              copiedLabel={t("ui.common.link_copied", "Link copiado!")}
              onBuildUrl={() => {
                if (typeof window === "undefined") return "";
                const url = new URL(window.location.href);
                url.pathname = "/";
                url.searchParams.delete("pin");
                url.searchParams.set("bairro", props.slug);
                return url.toString();
              }}
            />
            <button
              type="button"
              onClick={onClose}
              title="ESC"
              aria-label={t("ui.map.close_neighborhood", "Fechar bairro")}
              className="cursor-pointer rounded-full border border-white/15 bg-white/5 p-1.5 text-zinc-300 transition hover:bg-white/15 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs text-white/80">
          <span>
            {foundInNeighborhood} / {totalTrackable}{" "}
            {t("ui.neighborhood.found_label", "colecionáveis encontrados")} •{" "}
            {neighborhoodPins.length} {t("ui.neighborhood.total_pins", "locais")}
          </span>
          <span className="font-gta font-bold text-pink-300">{progressPct}%</span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/40">
          <div
            className="h-full bg-gradient-to-r from-pink-500 to-sky-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {remainingTrackableIds.length > 0 && (
          <Button
            type="button"
            size="sm"
            onClick={() =>
              onTraceNeighborhoodRoute(
                remainingTrackableIds,
                `${t("ui.neighborhood.route_prefix", "Exploração")}: ${displayName}`
              )
            }
            className="font-gta mt-3 w-full cursor-pointer bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-sky-100"
          >
            <Route className="mr-1.5 size-3.5" />
            {t("ui.neighborhood.trace_route", "Traçar rota do bairro")} (
            {remainingTrackableIds.length})
          </Button>
        )}
      </div>

      {/* Tabs + Search + Category chips */}
      <div className="flex flex-col gap-2 border-b border-white/10 bg-[#181330]/90 px-4 py-2.5">
        <div className="grid grid-cols-2 rounded border border-white/15 bg-black/35 p-0.5">
          <button
            type="button"
            onClick={() => setTab("remaining")}
            className={`font-gta cursor-pointer rounded-sm py-1.5 text-xs font-bold tracking-wider uppercase transition ${
              tab === "remaining"
                ? "bg-white text-[#141026]"
                : "text-white/70 hover:text-white"
            }`}
          >
            {t("ui.neighborhood.tab_remaining", "Para encontrar")}
          </button>
          <button
            type="button"
            onClick={() => setTab("all")}
            className={`font-gta cursor-pointer rounded-sm py-1.5 text-xs font-bold tracking-wider uppercase transition ${
              tab === "all"
                ? "bg-white text-[#141026]"
                : "text-white/70 hover:text-white"
            }`}
          >
            {t("ui.neighborhood.tab_all", "Todos")} ({neighborhoodPins.length})
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-white/45" />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder={t(
              "ui.neighborhood.search_placeholder",
              "Filtrar neste bairro..."
            )}
            className="h-8 w-full rounded border border-white/15 bg-black/35 pr-3 pl-8 text-xs text-white placeholder:text-white/45 focus:border-white/50 focus:outline-none"
          />
        </div>

        {categoryOptions.length > 1 && (
          <div className="vice-scroll flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`shrink-0 cursor-pointer rounded border px-2 py-0.5 text-[10px] font-bold uppercase transition ${
                selectedCategory === "all"
                  ? "border-white bg-white text-[#141026]"
                  : "border-white/15 bg-white/[0.04] text-white/75 hover:text-white"
              }`}
            >
              {t("ui.neighborhood.all_categories", "Todas")}
            </button>
            {categoryOptions.slice(0, 14).map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`shrink-0 cursor-pointer rounded border px-2 py-0.5 text-[10px] font-bold uppercase transition ${
                  selectedCategory === cat.slug
                    ? "border-white bg-white text-[#141026]"
                    : "border-white/15 bg-white/[0.04] text-white/75 hover:text-white"
                }`}
              >
                {cat.label} ({cat.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable pin list */}
      <div className="vice-scroll flex-1 overflow-y-auto p-3">
        {filteredList.length === 0 ? (
          <div className="rounded-lg border border-white/10 bg-white/[0.03] px-4 py-8 text-center">
            <Sparkles className="mx-auto size-6 text-emerald-400" />
            <p className="mt-2 text-xs font-semibold text-white">
              {tab === "remaining"
                ? t(
                    "ui.neighborhood.empty_remaining",
                    "Todos os itens rastreáveis deste bairro já foram concluídos!"
                  )
                : t(
                    "ui.neighborhood.empty_filter",
                    "Nenhum marcador corresponde a este filtro."
                  )}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {filteredList.map((pin) => {
              const found = foundSet.has(pin.id);
              const pinTitle =
                language === "en-US" && pin.properties.titleEn
                  ? pin.properties.titleEn
                  : pin.properties.titlePt;
              return (
                <div
                  key={pin.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 transition hover:border-white/25 hover:bg-white/[0.07]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPin(pin)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                  >
                    <AssetIcon iconKey={pin.properties.iconKey} size="sm" />
                    <div className="min-w-0">
                      <div
                        className={`truncate text-xs font-bold ${
                          found ? "text-emerald-300 line-through" : "text-white"
                        }`}
                      >
                        {pinTitle}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-white/60">
                        <MapPin className="size-2.5 shrink-0 text-sky-300" />
                        <span className="truncate">
                          {pin.properties.categoryNamePt}
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFound(pin.id)}
                    aria-label={
                      found
                        ? t("ui.map.unmark_found", "Desmarcar")
                        : t("ui.map.mark_found", "Marcar como encontrado")
                    }
                    className={`flex size-7 shrink-0 cursor-pointer items-center justify-center rounded border transition ${
                      found
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                        : "border-white/20 bg-black/30 text-white/60 hover:border-white/50 hover:text-white"
                    }`}
                  >
                    <Check className="size-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
