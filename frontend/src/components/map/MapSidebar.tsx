"use client";

import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
  Filter,
  Globe,
  HardDrive,
  LogOut,
  MapPinPlus,
  Menu,
  RotateCcw,
  Route,
  Search,
  Sparkles,
  Trophy,
  UserCircle2,
  Video,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { BrandLogo } from "@/components/assets/BrandLogo";
import { AdSlot } from "@/components/monetization/AdSlot";
import { CategoryListSkeleton } from "@/components/skeletons/CategoryListSkeleton";
import { useTranslation } from "@/context/TranslationContext";
import {
  matchesPinSearchQuery,
  normalizeSearchText,
} from "@/data/searchRecommender";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { authApi } from "@/services/api/clients";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";
import type {
  AppConfigDto,
  CategoryConfigItemDto,
  PinFeatureDto,
  RegionConfigItemDto,
  ThemeConfigDto,
} from "@/types/config";

interface MapSidebarProps {
  appConfig: AppConfigDto;
  themeConfig: ThemeConfigDto;
  categories: CategoryConfigItemDto[];
  regions: RegionConfigItemDto[];
  allPins: PinFeatureDto[];
  initialTotalPinsCount?: number;
  foundPinIds: number[];
  visiblePinsCount: number;
  isLoadingPins: boolean;
  onJumpRegion: (region: RegionConfigItemDto) => void;
  onTraceRouteForCategory?: (
    categorySlug: string,
    categoryNamePt: string
  ) => void;
  onOpenCommandPalette?: () => void;
  onOpenAuthModal: (tab?: "login" | "register") => void;
  onOpenMobileMenu?: () => void;
  onOpenNewMarkerModal?: () => void;
  onLogout?: () => void;
  onNotify?: (kind: "success" | "info" | "error", text: string) => void;
}

const LANGUAGE_LABELS: Record<string, { short: string; full: string }> = {
  "pt-BR": { short: "PT-BR", full: "Português (Brasil)" },
  "en-US": { short: "EN-US", full: "English (US)" },
};

export function MapSidebar({
  appConfig,
  themeConfig,
  categories,
  regions,
  allPins,
  initialTotalPinsCount,
  foundPinIds,
  visiblePinsCount,
  isLoadingPins,
  onJumpRegion,
  onTraceRouteForCategory,
  onOpenCommandPalette,
  onOpenAuthModal,
  onOpenMobileMenu,
  onOpenNewMarkerModal,
  onLogout,
  onNotify,
}: MapSidebarProps) {
  const { language, availableLanguages, setLanguage, t } = useTranslation();

  const sidebarOpen = useMapStore((s) => s.sidebarOpen);
  const setSidebarOpen = useMapStore((s) => s.setSidebarOpen);
  const searchQuery = useMapStore((s) => s.searchQuery);
  const setSearchQuery = useMapStore((s) => s.setSearchQuery);
  const visibleCategories = useMapStore((s) => s.visibleCategories);
  const setCategoryVisible = useMapStore((s) => s.setCategoryVisible);
  const setAllCategoriesVisible = useMapStore((s) => s.setAllCategoriesVisible);
  const searchExcludedCategories = useMapStore(
    (s) => s.searchExcludedCategories
  );
  const toggleSearchCategoryExcluded = useMapStore(
    (s) => s.toggleSearchCategoryExcluded
  );
  const setAllSearchCategoriesEnabled = useMapStore(
    (s) => s.setAllSearchCategoriesEnabled
  );
  const hideFound = useMapStore((s) => s.hideFound);
  const setHideFound = useMapStore((s) => s.setHideFound);
  const onlyVideos = useMapStore((s) => s.onlyVideos);
  const setOnlyVideos = useMapStore((s) => s.setOnlyVideos);
  const pinFilterMode = useMapStore((s) => s.pinFilterMode);
  const setPinFilterMode = useMapStore((s) => s.setPinFilterMode);
  const clusterPins = useMapStore((s) => s.clusterPins);
  const setClusterPins = useMapStore((s) => s.setClusterPins);
  const mapHydrated = useMapStore((s) => s.hasHydrated);

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const authHydrated = useAuthStore((s) => s.hasHydrated);

  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({});
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        langMenuRef.current &&
        !langMenuRef.current.contains(event.target as Node)
      ) {
        setLangMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handleOutside);
    return () => window.removeEventListener("mousedown", handleOutside);
  }, [langMenuOpen]);

  const handleSelectLanguage = async (nextLang: string) => {
    telemetry.trackButtonClick(`lang_${nextLang}`, "map_sidebar");
    setLanguage(nextLang);
    setLangMenuOpen(false);
    if (isAuthenticated && (nextLang === "pt-BR" || nextLang === "en-US")) {
      try {
        await authApi.updatePreferences(undefined, {
          preferredLanguage: nextLang,
        });
      } catch {
        onNotify?.(
          "info",
          t("ui.map.language_applied", "Idioma aplicado nesta sessão.")
        );
      }
    }
  };

  const isEn = language === "en-US";
  const foundSet = useMemo(() => new Set(foundPinIds), [foundPinIds]);

  const catExtraBySlug = useMemo(
    () =>
      new Map(
        categories.map((c) => [c.slug, `${c.nameEn} ${c.groupLabelEn ?? ""}`])
      ),
    [categories]
  );

  const normalizedSearch = useMemo(
    () => normalizeSearchText(searchQuery),
    [searchQuery]
  );
  const searchTokens = useMemo(
    () => (normalizedSearch ? normalizedSearch.split(" ").filter(Boolean) : []),
    [normalizedSearch]
  );
  const isSearching = searchTokens.length > 0;
  const searchExcludedSet = useMemo(
    () => new Set(searchExcludedCategories),
    [searchExcludedCategories]
  );

  const categoryStats = useMemo(() => {
    const totals = new Map<string, number>();
    const founds = new Map<string, number>();
    const matchingTotals = new Map<string, number>();
    const matchingFounds = new Map<string, number>();

    for (const pin of allPins) {
      const p = pin.properties;
      const slug = p.categorySlug;
      const isFound = foundSet.has(pin.id);

      totals.set(slug, (totals.get(slug) ?? 0) + 1);
      if (isFound) {
        founds.set(slug, (founds.get(slug) ?? 0) + 1);
      }

      if (isSearching) {
        if (pinFilterMode === "trackable" && p.isTrackable === false) continue;
        if (pinFilterMode === "places" && p.isTrackable !== false) continue;
        if (hideFound && isFound) continue;
        if (onlyVideos && !p.hasVideo) continue;
        if (
          !matchesPinSearchQuery(
            pin,
            normalizedSearch,
            searchTokens,
            catExtraBySlug.get(slug)
          )
        ) {
          continue;
        }
        matchingTotals.set(slug, (matchingTotals.get(slug) ?? 0) + 1);
        if (isFound) {
          matchingFounds.set(slug, (matchingFounds.get(slug) ?? 0) + 1);
        }
      }
    }
    return {
      totals: isSearching ? matchingTotals : totals,
      founds: isSearching ? matchingFounds : founds,
    };
  }, [
    allPins,
    foundSet,
    isSearching,
    pinFilterMode,
    hideFound,
    onlyVideos,
    normalizedSearch,
    searchTokens,
    catExtraBySlug,
  ]);

  const groupedCategories = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; label: string; items: CategoryConfigItemDto[] }
    >();

    const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
    for (const cat of sorted) {
      if (isSearching && (categoryStats.totals.get(cat.slug) ?? 0) === 0) {
        continue;
      }
      const existing = groups.get(cat.groupKey);
      const groupLabel = isEn
        ? (cat.groupLabelEn ?? cat.groupLabelPt)
        : cat.groupLabelPt;
      if (existing) {
        existing.items.push(cat);
      } else {
        groups.set(cat.groupKey, {
          key: cat.groupKey,
          label: groupLabel,
          items: [cat],
        });
      }
    }
    return [...groups.values()];
  }, [categories, isEn, isSearching, categoryStats.totals]);

  const displayedCategorySlugs = useMemo(
    () => groupedCategories.flatMap((g) => g.items.map((c) => c.slug)),
    [groupedCategories]
  );

  const allCategorySlugs = useMemo(
    () => categories.map((c) => c.slug),
    [categories]
  );

  const essentialCategorySlugs = useMemo(
    () => categories.filter((c) => c.defaultVisible).map((c) => c.slug),
    [categories]
  );

  const collectibleSlugs = useMemo(
    () =>
      categories
        .filter((c) => c.groupKey === "collectibles")
        .map((c) => c.slug),
    [categories]
  );

  const effectiveTotalPinsCount =
    allPins.length > 1
      ? allPins.length
      : (initialTotalPinsCount ?? allPins.length);
  const displayFoundCount = mapHydrated ? foundPinIds.length : 0;
  const completionPct =
    effectiveTotalPinsCount > 0
      ? Math.min(
          100,
          Math.round((displayFoundCount / effectiveTotalPinsCount) * 1000) / 10
        )
      : 0;

  const activeLangMeta = LANGUAGE_LABELS[language] ?? {
    short: language,
    full: language,
  };

  const applyEssentialsPreset = () => {
    telemetry.trackButtonClick("preset_essentials", "map_sidebar");
    telemetry.track({
      eventType: "filter_preset_selected",
      metadata: { preset: "essentials" },
    });
    setAllCategoriesVisible(allCategorySlugs, false);
    setAllCategoriesVisible(essentialCategorySlugs, true);
    setHideFound(false);
    setOnlyVideos(false);
    setPinFilterMode("all");
    setSearchQuery("");
  };

  const applyCollectiblesPreset = () => {
    telemetry.trackButtonClick("preset_collectibles", "map_sidebar");
    telemetry.track({
      eventType: "filter_preset_selected",
      metadata: { preset: "collectibles" },
    });
    setAllCategoriesVisible(allCategorySlugs, false);
    setAllCategoriesVisible(collectibleSlugs, true);
  };

  const renderFilterSections = (isMobileSheet = false) => {
    const activeSlugs = isSearching ? displayedCategorySlugs : allCategorySlugs;
    const isCatChecked = (slug: string, fallback = true) =>
      isSearching
        ? !searchExcludedSet.has(slug)
        : (visibleCategories[slug] ?? fallback);

    const visibleCatCount = activeSlugs.filter((slug) =>
      isCatChecked(slug, true)
    ).length;
    const allVisible =
      activeSlugs.length > 0 && visibleCatCount === activeSlugs.length;
    const noneVisible = visibleCatCount === 0;
    const onlyCollectiblesActive =
      !isSearching &&
      collectibleSlugs.length > 0 &&
      visibleCatCount === collectibleSlugs.length &&
      collectibleSlugs.every((s) => visibleCategories[s] ?? false);
    const onlyEssentialsActive =
      !isSearching &&
      essentialCategorySlugs.length > 0 &&
      visibleCatCount === essentialCategorySlugs.length &&
      essentialCategorySlugs.every((s) => visibleCategories[s] ?? false);
    const hasCustomFilter =
      !onlyEssentialsActive ||
      hideFound ||
      onlyVideos ||
      pinFilterMode !== "all" ||
      Boolean(searchQuery);

    const matchingTotalPins = isSearching
      ? displayedCategorySlugs.reduce(
          (sum, slug) => sum + (categoryStats.totals.get(slug) ?? 0),
          0
        )
      : 0;

    const regionAndToolbar = (
      <>
        {isMobileSheet && (
          <div className="shrink-0 border-b border-white/10 bg-[#141026] px-3 pt-2.5 pb-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/50" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(
                  "ui.map.search_placeholder",
                  "Buscar locais, bares, lojas..."
                )}
                className="h-9 w-full rounded-lg border border-white/20 bg-black/40 pr-8 pl-9 text-xs font-medium text-white placeholder:text-white/45 focus:border-sky-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label={t("ui.map.clear_search", "Limpar busca")}
                  className="absolute top-2 right-2 cursor-pointer rounded p-0.5 text-white/60 hover:bg-white/15 hover:text-white"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Region Quick-Jump Tabs */}
        <div className="shrink-0 border-b border-white/15 bg-[#1b1533]/85 px-3 py-2">
          <div className="vice-scroll flex gap-1.5 overflow-x-auto pb-0.5">
            {regions
              .slice()
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((region) => (
                <button
                  key={region.slug}
                  type="button"
                  onClick={() => {
                    telemetry.trackButtonClick(
                      `jump_region_${region.slug}`,
                      "map_sidebar"
                    );
                    onJumpRegion(region);
                  }}
                  className="font-gta shrink-0 cursor-pointer rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold tracking-wider text-white/85 uppercase transition hover:border-white hover:bg-white hover:text-[#141026]"
                >
                  {(isEn ? region.nameEn : region.namePt).replace(
                    / \(.*\)$/,
                    ""
                  )}
                </button>
              ))}
          </div>
        </div>

        {/* Clean Presets & Filters Toolbar */}
        <div className="flex shrink-0 flex-col gap-2 border-b border-white/15 bg-[#141026] px-3 py-2.5">
          {/* Scope Selector: Geral | Checklist 100% | Pontos Fixos */}
          <div
            role="group"
            aria-label={t("ui.map.scope_label", "Tipo de marcador")}
            className="grid h-8 grid-cols-3 gap-0.5 rounded-lg border border-white/15 bg-black/35 p-0.5"
          >
            {(
              [
                {
                  key: "all",
                  label: t("ui.map.scope_all", isEn ? "All Types" : "Geral"),
                },
                {
                  key: "trackable",
                  label: t(
                    "ui.map.scope_checklist",
                    isEn ? "Checklist 100%" : "Checklist 100%"
                  ),
                },
                {
                  key: "places",
                  label: t(
                    "ui.map.scope_landmarks",
                    isEn ? "Landmarks" : "Pontos Fixos"
                  ),
                },
              ] as const
            ).map((modeOpt) => {
              const active = pinFilterMode === modeOpt.key;
              return (
                <button
                  key={modeOpt.key}
                  type="button"
                  onClick={() => {
                    telemetry.trackButtonClick(
                      `mode_${modeOpt.key}`,
                      "map_sidebar"
                    );
                    setPinFilterMode(modeOpt.key);
                  }}
                  className={`font-gta cursor-pointer truncate rounded-md px-1.5 text-[10px] font-bold tracking-wider uppercase transition ${
                    active
                      ? "bg-gradient-to-r from-[#6d4dd6] to-[#ec4899] text-white shadow-sm"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  {modeOpt.label}
                </button>
              );
            })}
          </div>

          {/* Unified Quick Presets & Bulk Visibility */}
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={applyEssentialsPreset}
              className={`font-gta inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-md border px-1.5 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap transition ${
                onlyEssentialsActive
                  ? "border-sky-300 bg-sky-400 text-[#141026] shadow-sm"
                  : "border-sky-400/30 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20"
              }`}
            >
              <Compass className="size-3 shrink-0" />
              <span className="truncate">
                {t("ui.map.preset_essentials", "Essenciais")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                applyCollectiblesPreset();
              }}
              className={`font-gta inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-md border px-1.5 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap transition ${
                onlyCollectiblesActive
                  ? "border-white bg-white text-[#141026] shadow-sm"
                  : "border-white/15 bg-white/[0.04] text-white/80 hover:border-white/40 hover:text-white"
              }`}
            >
              <Sparkles className="size-3 shrink-0" />
              <span className="truncate">
                {t("ui.map.collectibles_short", isEn ? "Collect." : "Colecion.")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                telemetry.trackButtonClick("preset_all", "map_sidebar");
                if (isSearching) {
                  setAllSearchCategoriesEnabled(displayedCategorySlugs, true);
                } else {
                  telemetry.track({
                    eventType: "filter_preset_selected",
                    metadata: { preset: "all" },
                  });
                  setAllCategoriesVisible(allCategorySlugs, true);
                }
              }}
              className={`font-gta inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-md border px-1.5 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap transition ${
                allVisible
                  ? "border-white bg-white text-[#141026] shadow-sm"
                  : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/40 hover:text-white"
              }`}
            >
              <Eye className="size-3 shrink-0" />
              <span className="truncate">
                {t("ui.map.show_all_clean", isEn ? "Show All" : "Mostrar")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                telemetry.trackButtonClick("preset_none", "map_sidebar");
                if (isSearching) {
                  setAllSearchCategoriesEnabled(displayedCategorySlugs, false);
                } else {
                  setAllCategoriesVisible(allCategorySlugs, false);
                }
              }}
              className={`font-gta inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-md border px-1.5 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap transition ${
                noneVisible
                  ? "border-rose-300/70 bg-rose-500/20 text-rose-100"
                  : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/40 hover:text-white"
              }`}
            >
              <EyeOff className="size-3 shrink-0" />
              <span className="truncate">
                {t("ui.map.hide_all_clean", isEn ? "None" : "Ocultar")}
              </span>
            </button>
          </div>

          {/* Toggle Options Row: Clear labels without ellipsis truncation */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                telemetry.trackButtonClick("toggle_hide_found", "map_sidebar");
                setHideFound(!hideFound);
              }}
              className={`inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md border px-1.5 text-[10px] font-semibold whitespace-nowrap transition ${
                hideFound
                  ? "border-emerald-300/60 bg-emerald-400/20 text-emerald-100"
                  : "border-white/12 bg-white/[0.03] text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              <CheckSquare className="size-3 shrink-0" />
              <span>
                {t(
                  "ui.map.hide_found_short",
                  isEn ? "Hide found" : "Sem achados"
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                telemetry.trackButtonClick("toggle_only_videos", "map_sidebar");
                setOnlyVideos(!onlyVideos);
              }}
              className={`inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md border px-1.5 text-[10px] font-semibold whitespace-nowrap transition ${
                onlyVideos
                  ? "border-sky-300/60 bg-sky-400/20 text-sky-100"
                  : "border-white/12 bg-white/[0.03] text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Video className="size-3 shrink-0" />
              <span>{t("ui.map.only_videos", "Com vídeo")}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                telemetry.trackButtonClick("toggle_cluster", "map_sidebar");
                setClusterPins(!clusterPins);
              }}
              className={`inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md border px-1.5 text-[10px] font-semibold whitespace-nowrap transition ${
                clusterPins
                  ? "border-violet-300/60 bg-violet-400/20 text-violet-100"
                  : "border-white/12 bg-white/[0.03] text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Sparkles className="size-3 shrink-0" />
              <span>{t("ui.map.group_pins", "Agrupar")}</span>
            </button>
          </div>

          {hasCustomFilter && (
            <button
              type="button"
              onClick={applyEssentialsPreset}
              className="inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/[0.05] text-[11px] font-semibold text-white/80 transition hover:bg-white hover:text-[#141026]"
            >
              <RotateCcw className="size-3" />
              {t("ui.map.reset_essentials", "Voltar aos Essenciais")}
            </button>
          )}
        </div>
      </>
    );

    const categoriesList =
      isLoadingPins && allPins.length === 0 ? (
        <CategoryListSkeleton groups={3} />
      ) : (
        <div className="flex flex-col gap-3">
          {isSearching && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-2 text-xs text-sky-100">
              <span className="truncate font-medium">
                {t(
                  "ui.map.search_summary",
                  isEn
                    ? `${matchingTotalPins} matches in ${displayedCategorySlugs.length} categories`
                    : `${matchingTotalPins} locais em ${displayedCategorySlugs.length} categorias`,
                  {
                    pins: matchingTotalPins,
                    categories: displayedCategorySlugs.length,
                  }
                )}
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="shrink-0 cursor-pointer rounded border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white uppercase hover:bg-white hover:text-[#141026]"
              >
                {t("ui.common.clear", isEn ? "Clear" : "Limpar")}
              </button>
            </div>
          )}

          {groupedCategories.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-4 py-6 text-center">
              <Search className="size-5 text-white/35" />
              <p className="text-xs font-medium text-white/75">
                {t(
                  "ui.map.search_no_categories",
                  isEn
                    ? "No matching categories or pins found."
                    : "Nenhum local ou categoria correspondente encontrado."
                )}
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="cursor-pointer rounded border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold text-white hover:bg-white hover:text-[#141026]"
              >
                {t("ui.map.clear_search", "Limpar busca")}
              </button>
            </div>
          ) : (
            groupedCategories.map((group) => {
              const isCollapsed = !isSearching && Boolean(collapsedGroups[group.key]);
              const groupSlugs = group.items.map((c) => c.slug);
              const allChecked = group.items.every((c) =>
                isCatChecked(c.slug, c.defaultVisible)
              );
              const groupTotal = group.items.reduce(
                (acc, c) => acc + (categoryStats.totals.get(c.slug) ?? 0),
                0
              );

              return (
                <section
                  key={group.key}
                  aria-label={group.label}
                  className="rounded-lg border border-white/10 bg-white/[0.02] p-2"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 px-1 pb-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedGroups((prev) => ({
                          ...prev,
                          [group.key]: !prev[group.key],
                        }))
                      }
                      className="font-gta flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left text-xs font-bold tracking-wider text-white/90 uppercase hover:text-white"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="size-3.5 text-white/50" />
                      ) : (
                        <ChevronDown className="size-3.5 text-sky-300" />
                      )}
                      <span className="truncate">{group.label}</span>
                      <span className="font-mono text-[10px] font-normal text-white/45">
                        {groupTotal}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        isSearching
                          ? setAllSearchCategoriesEnabled(groupSlugs, !allChecked)
                          : setAllCategoriesVisible(groupSlugs, !allChecked)
                      }
                      className="cursor-pointer rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold text-white/75 transition hover:bg-white hover:text-[#141026]"
                    >
                      {allChecked
                        ? t("ui.common.hide", "Ocultar")
                        : t("ui.common.show", "Mostrar")}
                    </button>
                  </div>

                  {!isCollapsed && (
                    <div className="mt-1.5 flex flex-col gap-0.5">
                      {group.items.map((cat) => {
                        const checked = isCatChecked(cat.slug, cat.defaultVisible);
                        const total = categoryStats.totals.get(cat.slug) ?? 0;
                        const found = mapHydrated
                          ? (categoryStats.founds.get(cat.slug) ?? 0)
                          : 0;

                        return (
                          <div
                            key={cat.slug}
                            className={`group flex h-9 items-center justify-between gap-1.5 rounded-md px-2 transition ${
                              checked
                                ? "bg-white/[0.04] hover:bg-white/[0.1]"
                                : "opacity-50 hover:bg-white/[0.05] hover:opacity-80"
                            }`}
                          >
                            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  isSearching
                                    ? toggleSearchCategoryExcluded(cat.slug)
                                    : setCategoryVisible(
                                        cat.slug,
                                        e.target.checked
                                      )
                                }
                                className="size-4 shrink-0 cursor-pointer rounded-sm border-white/30 accent-violet-400"
                              />
                              <AssetIcon
                                iconKey={cat.iconKey}
                                alt={isEn ? cat.nameEn : cat.namePt}
                                size="sm"
                                dimmed={!checked}
                              />
                              <span className="truncate text-xs font-medium text-white/95">
                                {isEn ? cat.nameEn : cat.namePt}
                              </span>
                            </label>

                            <div className="flex shrink-0 items-center gap-1.5">
                              {onTraceRouteForCategory && total >= 2 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    telemetry.trackButtonClick(
                                      `route_category_${cat.slug}`,
                                      "map_sidebar"
                                    );
                                    onTraceRouteForCategory(
                                      cat.slug,
                                      isEn ? cat.nameEn : cat.namePt
                                    );
                                  }}
                                  title={t(
                                    "ui.map.trace_route_for",
                                    `Traçar rota para ${isEn ? cat.nameEn : cat.namePt}`,
                                    {
                                      name: isEn ? cat.nameEn : cat.namePt,
                                    }
                                  )}
                                  aria-label={t(
                                    "ui.map.trace_route_for",
                                    `Traçar rota para ${isEn ? cat.nameEn : cat.namePt}`,
                                    {
                                      name: isEn ? cat.nameEn : cat.namePt,
                                    }
                                  )}
                                  className="inline-flex size-6 cursor-pointer items-center justify-center rounded border border-sky-300/40 bg-sky-400/15 text-sky-300 opacity-100 transition hover:bg-white hover:text-[#141026] focus-visible:pointer-events-auto focus-visible:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 md:pointer-events-none md:opacity-0"
                                >
                                  <Route className="size-3" />
                                </button>
                              ) : (
                                <span className="size-6 shrink-0" />
                              )}
                              <span className="min-w-[2.2rem] text-right font-mono text-[11px] text-white/55">
                                {found > 0 ? (
                                  <span>
                                    <span className="font-semibold text-emerald-400">
                                      {found}
                                    </span>
                                    /{total}
                                  </span>
                                ) : (
                                  total
                                )}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>
      );

    const backupFooter = (
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-black/25 px-3 py-2">
          <button
            type="button"
            onClick={() => {
              telemetry.trackButtonClick("export_backup_json", "map_sidebar");
              const payload = useMapStore.getState().exportBackup();
              const blob = new Blob([JSON.stringify(payload, null, 2)], {
                type: "application/json",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `vcguide-backup-${new Date().toISOString().slice(0, 10)}.json`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(url);
              onNotify?.(
                "success",
                t("ui.map.backup_exported", "Backup JSON exportado.")
              );
            }}
            className="cursor-pointer rounded border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-white/75 transition hover:bg-white/10 hover:text-white"
          >
            {t("ui.map.export_json", "Exportar JSON")}
          </button>
          <label className="cursor-pointer rounded border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-white/75 transition hover:bg-white/10 hover:text-white">
            {t("ui.map.import_json", "Importar JSON")}
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file
                  .text()
                  .then((raw) => {
                    const total = useMapStore
                      .getState()
                      .importBackup(JSON.parse(raw) as Record<string, unknown>);
                    onNotify?.(
                      "success",
                      t(
                        "ui.map.backup_imported",
                        `Backup importado (${total} locais marcados).`,
                        { count: total }
                      )
                    );
                  })
                  .catch(() => {
                    onNotify?.(
                      "error",
                      t(
                        "ui.map.backup_invalid",
                        "Arquivo de backup JSON inválido."
                      )
                    );
                  })
                  .finally(() => {
                    e.target.value = "";
                  });
              }}
            />
          </label>
        </div>
    );

    if (isMobileSheet) {
      return (
        <div className="vice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {regionAndToolbar}
          <div className="px-3 py-3">{categoriesList}</div>
          <AdSlot slotKey="map_sidebar_footer" className="px-3 pb-3" />
          {backupFooter}
        </div>
      );
    }

    return (
      <>
        {regionAndToolbar}
        <div className="vice-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {categoriesList}
          <AdSlot slotKey="map_sidebar_footer" className="mt-3" />
        </div>
        {backupFooter}
      </>
    );
  };

  return (
    <>
      {/* ===================================================================
          MOBILE (< 768px): Slim Top Bar + Bottom Action Dock + Bottom Sheet
          Replaces legacy bulky left card so ~90% of screen remains pure map
          and Login / Search / Menu / Filters never clip or overlap.
         =================================================================== */}
      <div className="absolute inset-x-2 top-2 z-30 flex h-12 items-center gap-1.5 rounded-xl border border-white/20 bg-[#141026]/94 px-2 text-white shadow-2xl backdrop-blur-xl md:hidden">
        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick("mobile_menu_open", "mobile_top_bar");
            onOpenMobileMenu?.();
          }}
          aria-label={t("ui.nav.open_menu", "Abrir menu de navegação")}
          className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white hover:bg-white/15"
        >
          <Menu className="size-4.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick("mobile_search_open", "mobile_top_bar");
            onOpenCommandPalette?.();
          }}
          className="flex h-9 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-black/40 px-2.5 text-left text-xs text-white/65 hover:border-white/35"
        >
          <Search className="size-3.5 shrink-0 text-white/55" />
          <span className="truncate">
            {searchQuery
              ? searchQuery
              : t("ui.map.search_short", "Buscar em Leonida...")}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            void handleSelectLanguage(
              language === "pt-BR" ? "en-US" : "pt-BR"
            )
          }
          aria-label={t("ui.home.language_label", "Alternar idioma")}
          className="font-gta flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 text-[10px] font-extrabold text-white/85 uppercase"
        >
          <Globe className="size-3 text-sky-300" />
          <span>{language === "pt-BR" ? "PT" : "EN"}</span>
        </button>

        {authHydrated && user ? (
          <div className="flex h-9 shrink-0 items-center overflow-hidden rounded-lg border border-white/20 bg-white/5">
            <Link
              href={`/perfil/${encodeURIComponent(user.username)}`}
              onClick={() =>
                telemetry.trackButtonClick("mobile_profile", "mobile_top_bar")
              }
              className="flex h-full items-center gap-1.5 px-2 text-[11px] font-bold text-white"
            >
              <span className="font-gta flex size-5 items-center justify-center rounded bg-gradient-to-br from-[#6d4dd6] to-[#38bdf8] text-[9px] font-extrabold text-white">
                {user.username.slice(0, 2).toUpperCase()}
              </span>
              <span className="max-w-[64px] truncate text-[11px]">
                @{user.username}
              </span>
            </Link>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                aria-label={t("ui.map.logout", "Sair da conta")}
                className="flex h-full cursor-pointer items-center border-l border-white/10 px-1.5 text-white/65 hover:text-red-300"
              >
                <LogOut className="size-3.5" />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              telemetry.trackButtonClick("mobile_login_cta", "mobile_top_bar");
              onOpenAuthModal();
            }}
            className="font-gta inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 text-[11px] font-extrabold tracking-wider text-[#141026] uppercase shadow"
          >
            <UserCircle2 className="size-3.5" />
            <span>{t("ui.auth.login_optional_cta", "Entrar")}</span>
          </button>
        )}
      </div>

      {/* Mobile Bottom Action Dock (Left of Zoom Controls) */}
      {!sidebarOpen && (
        <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={() => {
              telemetry.trackButtonClick(
                "mobile_filters_open",
                "mobile_bottom_dock"
              );
              setSidebarOpen(true);
            }}
            className="font-gta inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/25 bg-gradient-to-r from-[#6d4dd6] to-[#ec4899] px-3.5 text-xs font-extrabold tracking-wider text-white uppercase shadow-xl"
          >
            <Filter className="size-4" />
            <span>{t("ui.map.filters", "Filtros")}</span>
            <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px]">
              {visiblePinsCount}
            </span>
          </button>

          {onOpenNewMarkerModal && (
            <button
              type="button"
              onClick={() => {
                telemetry.trackButtonClick(
                  "mobile_add_marker",
                  "mobile_bottom_dock"
                );
                onOpenNewMarkerModal();
              }}
              aria-label={t("ui.map.add_marker", "+ Marcador")}
              className="flex size-11 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-[#141026]/94 text-sky-300 shadow-xl backdrop-blur-xl"
            >
              <MapPinPlus className="size-5" />
            </button>
          )}

          <Link
            href="/progresso"
            onClick={() =>
              telemetry.trackButtonClick(
                "mobile_progress_shortcut",
                "mobile_bottom_dock"
              )
            }
            className="font-gta inline-flex h-11 items-center gap-1 rounded-xl border border-emerald-400/35 bg-[#141026]/94 px-3 text-xs font-extrabold text-emerald-300 shadow-xl backdrop-blur-xl"
          >
            <Trophy className="size-4" />
            <span>{completionPct}%</span>
          </Link>
        </div>
      )}

      {/* Mobile Filter Bottom Sheet */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Fechar filtros"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />
          <aside
            aria-label={t("ui.map.filters_aria", "Filtros do mapa")}
            className="fixed inset-x-0 bottom-0 flex h-[88dvh] max-h-[88dvh] flex-col overflow-hidden rounded-t-2xl border-t border-white/20 bg-[#141026]/98 text-white shadow-2xl"
          >
            <div className="flex shrink-0 justify-center pt-2">
              <div className="h-1 w-10 rounded-full bg-white/25" />
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/15 px-4 py-2.5">
              <div>
                <h2 className="font-gta text-sm font-extrabold tracking-wider text-white uppercase">
                  {t("ui.map.filters", "Filtros do Mapa")}
                </h2>
                <p className="text-[11px] text-white/65">
                  {visiblePinsCount.toLocaleString("pt-BR")}{" "}
                  {t("ui.map.visible_pins", "visíveis")} • {displayFoundCount}/
                  {effectiveTotalPinsCount} ({completionPct}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Fechar"
                className="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/75"
              >
                <X className="size-4" />
              </button>
            </div>

            {renderFilterSections(true)}

            <div className="shrink-0 border-t border-white/15 bg-[#0f0c1d] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  telemetry.trackButtonClick(
                    "mobile_apply_filters_close",
                    "mobile_filter_sheet"
                  );
                  setSidebarOpen(false);
                }}
                className="font-gta h-11 w-full cursor-pointer rounded-xl bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow-lg"
              >
                {t("ui.map.view_map", "Ver Mapa")} ({visiblePinsCount})
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ===================================================================
          DESKTOP (>= 768px): Original Floating Left Pause-Menu Sidebar
         =================================================================== */}
      <aside
        aria-label={t("ui.map.filters_aria", "Filtros do mapa")}
        className={`absolute left-3 z-30 hidden w-[356px] flex-col overflow-hidden rounded-lg border border-white/20 bg-[#141026]/95 text-white shadow-2xl backdrop-blur-xl transition-all duration-300 md:flex ${
          sidebarOpen ? "inset-y-3" : "top-3 max-h-[218px]"
        }`}
      >
        <div
          className="relative flex flex-col gap-2.5 border-b border-white/15 p-4"
          style={{ backgroundImage: themeConfig.gradients.sidebarHeader }}
        >
          {/* Row 1: Brand + Language Dropdown + Minimize/Maximize */}
          <div className="flex items-center justify-between gap-2">
            <BrandLogo brandName={appConfig.brand.name} className="h-6" />

            <div className="flex items-center gap-1.5">
              <div ref={langMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setLangMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={langMenuOpen}
                  aria-label={t("ui.home.language_label", "Idioma")}
                  className="font-gta inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-white/25 bg-black/30 px-2 text-[11px] font-bold tracking-wider text-white uppercase transition hover:bg-white hover:text-[#141026]"
                >
                  <Globe className="size-3" />
                  <span>{activeLangMeta.short}</span>
                  <ChevronDown className="size-3 opacity-80" />
                </button>

                {langMenuOpen && (
                  <div
                    role="listbox"
                    className="absolute top-8 right-0 z-50 w-44 rounded border border-white/20 bg-[#141026]/98 p-1 shadow-2xl backdrop-blur-xl"
                  >
                    {availableLanguages.map((lang) => {
                      const meta = LANGUAGE_LABELS[lang] ?? {
                        short: lang,
                        full: lang,
                      };
                      const active = language === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => void handleSelectLanguage(lang)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                            active
                              ? "bg-white text-[#141026]"
                              : "text-white/80 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <span className="truncate">{meta.full}</span>
                          {active && <Check className="size-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  telemetry.trackButtonClick(
                    sidebarOpen ? "sidebar_minimize" : "sidebar_expand",
                    "desktop_sidebar"
                  );
                  setSidebarOpen(!sidebarOpen);
                }}
                title={
                  sidebarOpen
                    ? `${t("ui.map.minimize", "Minimizar")} (ESC)`
                    : t("ui.map.filters", "Filtros")
                }
                aria-label={
                  sidebarOpen
                    ? t("ui.map.minimize", "Minimizar")
                    : t("ui.map.filters", "Filtros")
                }
                aria-expanded={sidebarOpen}
                className="font-gta inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-white/25 bg-black/30 px-2.5 text-[11px] font-bold tracking-wider text-white uppercase transition hover:bg-white hover:text-[#141026]"
              >
                <span>
                  {sidebarOpen
                    ? t("ui.map.minimize", "Minimizar")
                    : t("ui.map.filters", "Filtros")}
                </span>
                {sidebarOpen ? (
                  <ChevronUp className="size-3.5" />
                ) : (
                  <ChevronDown className="size-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Row 2: Condensed GTA 6 Title + Progress Bar */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h1 className="font-gta text-xl font-extrabold tracking-wider text-white uppercase">
                {t("ui.map.title", "Mapa de Exploração")}
              </h1>
              <span className="font-gta rounded border border-white/20 bg-black/30 px-2 py-0.5 text-xs font-bold text-sky-300">
                {completionPct}%
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-white/75">
              {t(
                "ui.map.subtitle_local",
                `${effectiveTotalPinsCount} locais • ${displayFoundCount} encontrados`,
                { total: effectiveTotalPinsCount, found: displayFoundCount }
              )}
            </p>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-black/35">
              <div
                className="h-full bg-white transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          {/* Row 3: Search Input + Quick Search Trigger */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/50" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                "ui.map.search_placeholder",
                "Buscar locais, bares, lojas..."
              )}
              className="h-9 w-full rounded border border-white/20 bg-black/35 pr-12 pl-9 text-xs font-medium text-white placeholder:text-white/45 focus:border-white focus:bg-black/50 focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label={t("ui.map.clear_search", "Limpar busca")}
                className="absolute top-2 right-2 cursor-pointer rounded p-0.5 text-white/60 hover:bg-white/15 hover:text-white"
              >
                <X className="size-3.5" />
              </button>
            ) : (
              onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={() => {
                    telemetry.trackButtonClick(
                      "command_palette_btn",
                      "desktop_sidebar"
                    );
                    onOpenCommandPalette();
                  }}
                  title={t("ui.map.quick_search_hint", "Busca rápida (⌘K)")}
                  className="absolute top-1.5 right-2 cursor-pointer rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white/85 transition hover:bg-white hover:text-[#141026]"
                >
                  ⌘K
                </button>
              )
            )}
          </div>

          {/* Row 4: Guest account incentive CTA */}
          {sidebarOpen && (!authHydrated || !user) && (
            <button
              type="button"
              onClick={() => {
                telemetry.trackButtonClick(
                  "sidebar_login_cta",
                  "desktop_sidebar"
                );
                onOpenAuthModal("register");
              }}
              className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-pink-400/35 bg-gradient-to-r from-[#5b3da8]/45 via-[#1b1336]/95 to-[#ec4899]/25 px-3 py-2.5 text-left text-xs shadow-lg transition hover:border-pink-300/65 hover:brightness-110"
            >
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-md border border-pink-400/35 bg-pink-500/20 text-pink-200">
                  <HardDrive className="size-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-white">
                    <Sparkles className="size-3 shrink-0 text-amber-300" />
                    <span className="truncate">
                      {t("ui.map.cloud_prompt_title", "Salvar progresso na nuvem")}
                    </span>
                  </div>
                  <div className="truncate text-[10px] text-white/75">
                    {foundPinIds.length > 0
                      ? t(
                          "ui.map.cloud_prompt_saved_count",
                          `${foundPinIds.length} marcados só neste navegador`,
                          { count: foundPinIds.length }
                        )
                      : t(
                          "ui.map.cloud_prompt_desc",
                          "Sincronize locais entre PC e celular"
                        )}
                  </div>
                </div>
              </div>
              <span className="font-gta inline-flex shrink-0 items-center gap-1 rounded-md bg-gradient-to-r from-[#ec4899] to-[#8b5cf6] px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-white uppercase shadow">
                <UserCircle2 className="size-3" />
                {t("ui.map.cloud_prompt_cta", "Criar Conta")}
              </span>
            </button>
          )}
        </div>

        {sidebarOpen && renderFilterSections(false)}
      </aside>
    </>
  );
}
