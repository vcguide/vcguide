"use client";

import {
  Clock,
  Compass,
  Gamepad2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { useTranslation } from "@/context/TranslationContext";
import {
  rankCategoriesForPlayer,
  rankPinsForPlayer,
  rankRegionsForPlayer,
  type SearchBehaviorProfile,
} from "@/data/searchRecommender";
import type {
  CategoryConfigItemDto,
  PinFeatureDto,
  RegionConfigItemDto,
} from "@/types/config";

interface CommandPaletteProps {
  open: boolean;
  allPins: PinFeatureDto[];
  foundPinIds: number[];
  categories: CategoryConfigItemDto[];
  regions: RegionConfigItemDto[];
  behaviorProfile: SearchBehaviorProfile;
  onClose: () => void;
  onSelectPin: (pin: PinFeatureDto, query?: string) => void;
  onAddPinToRoute: (pinId: number) => void;
  onJumpRegion: (region: RegionConfigItemDto, query?: string) => void;
  onFocusCategory: (categorySlug: string, query?: string) => void;
}

export function CommandPalette(props: CommandPaletteProps) {
  if (!props.open) return null;
  return <CommandPaletteContent {...props} />;
}

function CommandPaletteContent({
  allPins,
  foundPinIds,
  categories,
  regions,
  behaviorProfile,
  onClose,
  onSelectPin,
  onAddPinToRoute,
  onJumpRegion,
  onFocusCategory,
}: CommandPaletteProps) {
  const { language, t } = useTranslation();
  const [query, setQuery] = useState("");

  const rankedRegions = useMemo(
    () => rankRegionsForPlayer(regions, behaviorProfile, query),
    [regions, behaviorProfile, query]
  );

  const rankedCategories = useMemo(
    () => rankCategoriesForPlayer(categories, behaviorProfile, query),
    [categories, behaviorProfile, query]
  );

  const rankedPins = useMemo(
    () => rankPinsForPlayer(allPins, foundPinIds, behaviorProfile, query),
    [allPins, foundPinIds, behaviorProfile, query]
  );

  const isPersonalizedEmpty = query.trim().length < 2;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("ui.palette.aria_label", "Busca rápida")}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[10vh] backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[76dvh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-white/20 bg-[#141026]/98 text-white shadow-2xl backdrop-blur-xl">
        {/* Search Input */}
        <div className="flex items-center gap-2.5 border-b border-white/15 px-4 py-3">
          <Search className="size-4 shrink-0 text-sky-300" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              "ui.map.search_placeholder",
              "Pesquise locais, bairros, categorias..."
            )}
            className="h-7 flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="hidden rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Grouped & Personalized Results */}
        <div className="vice-scroll flex flex-1 flex-col gap-4 overflow-y-auto p-3.5">
          {/* Recent Searches Chips */}
          {isPersonalizedEmpty && behaviorProfile.recentQueries.length > 0 && (
            <section>
              <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                <Clock className="size-3 text-sky-400" />
                {t("ui.palette.recent_searches", "Buscas recentes")}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {behaviorProfile.recentQueries.map((recent) => (
                  <button
                    key={recent}
                    type="button"
                    onClick={() => setQuery(recent)}
                    className="cursor-pointer rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-sky-400/50 hover:bg-sky-500/15 hover:text-white"
                  >
                    {recent}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Pins (Matched or Personalized Recommendations) */}
          {rankedPins.length > 0 && (
            <section>
              <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                {isPersonalizedEmpty ? (
                  <>
                    <TrendingUp className="size-3 text-amber-400" />
                    {t(
                      "ui.palette.recommended_for_you",
                      `Recomendado para você (${rankedPins.length})`,
                      { count: rankedPins.length }
                    )}
                  </>
                ) : (
                  <>
                    <MapPin className="size-3 text-sky-300" />
                    {t(
                      "ui.palette.places_count",
                      `Locais (${rankedPins.length})`,
                      { count: rankedPins.length }
                    )}
                  </>
                )}
              </div>
              <div className="flex flex-col gap-1">
                {rankedPins.map((pin) => (
                  <div
                    key={pin.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2 transition hover:bg-white/[0.08]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPin(pin, query);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                    >
                      <AssetIcon iconKey={pin.properties.iconKey} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">
                          {language === "en-US" && pin.properties.titleEn
                            ? pin.properties.titleEn
                            : pin.properties.titlePt}
                        </div>
                        <div className="truncate text-[10px] text-zinc-400">
                          {pin.properties.categoryNamePt}
                          {pin.properties.regionNamePt
                            ? ` • ${pin.properties.regionNamePt}`
                            : ""}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onAddPinToRoute(pin.id);
                        onClose();
                      }}
                      title={t("ui.map.add_to_route", "Adicionar à rota")}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30"
                    >
                      <Plus className="size-3" />
                      {t("ui.common.route", "Rota")}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Regions (Sorted by player's personal affinity!) */}
          {rankedRegions.length > 0 && (
            <section>
              <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                <Compass className="size-3 text-amber-400" />
                {isPersonalizedEmpty
                  ? t("ui.palette.suggested_regions", "Regiões sugeridas")
                  : t("ui.palette.regions", "Regiões")}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {rankedRegions.map(({ region, affinityScore }, idx) => (
                  <button
                    key={region.slug}
                    type="button"
                    onClick={() => {
                      onJumpRegion(region, query);
                      onClose();
                    }}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded border border-white/10 bg-white/[0.03] px-3 py-2 text-left text-xs font-semibold text-white/85 transition hover:border-sky-300/50 hover:bg-white/10 hover:text-white"
                  >
                    <span className="truncate">
                      {language === "en-US" ? region.nameEn : region.namePt}
                    </span>
                    {idx === 0 && affinityScore > 0.5 && (
                      <span className="shrink-0 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                        {t("ui.palette.frequent_badge", "Frequente")}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Categories (Sorted by player's personal affinity!) */}
          {rankedCategories.length > 0 && (
            <section>
              <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                <Sparkles className="size-3 text-sky-300" />
                {isPersonalizedEmpty
                  ? t("ui.palette.categories_for_you", "Categorias para você")
                  : t("ui.palette.categories", "Categorias")}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {rankedCategories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => {
                      onFocusCategory(cat.slug, query);
                      onClose();
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-white/85 transition hover:border-sky-300/60 hover:bg-white/15 hover:text-white"
                  >
                    <AssetIcon iconKey={cat.iconKey} size="sm" />
                    {language === "en-US" ? cat.nameEn : cat.namePt}
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="border-t border-white/10 pt-2">
            <Link
              href="/codigos"
              onClick={onClose}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
            >
              <span className="inline-flex items-center gap-2">
                <Gamepad2 className="size-4 text-amber-400" />
                {t(
                  "ui.palette.cheats_link",
                  "Códigos de Trapaça (PS5 & Xbox Series X|S)"
                )}
              </span>
              <span className="text-[10px] text-zinc-400">/codigos</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
