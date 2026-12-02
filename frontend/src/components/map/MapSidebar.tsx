"use client";

import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Globe,
  HardDrive,
  RotateCcw,
  Route,
  Search,
  Sparkles,
  UserCircle2,
  Video,
  X,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { BrandLogo } from "@/components/assets/BrandLogo";
import { CategoryListSkeleton } from "@/components/skeletons/CategoryListSkeleton";
import { useTranslation } from "@/context/TranslationContext";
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
  foundPinIds: number[];
  isLoadingPins: boolean;
  onJumpRegion: (region: RegionConfigItemDto) => void;
  onTraceRouteForCategory?: (categorySlug: string, categoryNamePt: string) => void;
  onOpenCommandPalette?: () => void;
  onOpenAuthModal: () => void;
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
  foundPinIds,
  isLoadingPins,
  onJumpRegion,
  onTraceRouteForCategory,
  onOpenCommandPalette,
  onOpenAuthModal,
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
  const hideFound = useMapStore((s) => s.hideFound);
  const setHideFound = useMapStore((s) => s.setHideFound);
  const onlyVideos = useMapStore((s) => s.onlyVideos);
  const setOnlyVideos = useMapStore((s) => s.setOnlyVideos);
  const pinFilterMode = useMapStore((s) => s.pinFilterMode);
  const setPinFilterMode = useMapStore((s) => s.setPinFilterMode);
  const clusterPins = useMapStore((s) => s.clusterPins);
  const setClusterPins = useMapStore((s) => s.setClusterPins);
  const mapHydrated = useMapStore((s) => s.hasHydrated);

  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const authHydrated = useAuthStore((s) => s.hasHydrated);

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(
    {}
  );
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
    setLanguage(nextLang);
    setLangMenuOpen(false);
    if (token && (nextLang === "pt-BR" || nextLang === "en-US")) {
      try {
        await authApi.updatePreferences(token, {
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

  const foundSet = useMemo(() => new Set(foundPinIds), [foundPinIds]);

  const categoryStats = useMemo(() => {
    const totals = new Map<string, number>();
    const founds = new Map<string, number>();
    for (const pin of allPins) {
      const slug = pin.properties.categorySlug;
      totals.set(slug, (totals.get(slug) ?? 0) + 1);
      if (foundSet.has(pin.id)) {
        founds.set(slug, (founds.get(slug) ?? 0) + 1);
      }
    }
    return { totals, founds };
  }, [allPins, foundSet]);

  const groupedCategories = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; label: string; items: CategoryConfigItemDto[] }
    >();

    const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
    for (const cat of sorted) {
      const existing = groups.get(cat.groupKey);
      if (existing) {
        existing.items.push(cat);
      } else {
        groups.set(cat.groupKey, {
          key: cat.groupKey,
          label: cat.groupLabelPt,
          items: [cat],
        });
      }
    }
    return [...groups.values()];
  }, [categories]);

  const allCategorySlugs = useMemo(
    () => categories.map((c) => c.slug),
    [categories]
  );

  const displayFoundCount = mapHydrated ? foundPinIds.length : 0;
  const completionPct =
    allPins.length > 0
      ? Math.min(100, Math.round((displayFoundCount / allPins.length) * 1000) / 10)
      : 0;

  const activeLangMeta = LANGUAGE_LABELS[language] ?? {
    short: language,
    full: language,
  };

  return (
    <aside
      aria-label={t("ui.map.filters_aria", "Filtros do mapa")}
      className={`fixed left-2 z-30 flex w-[calc(100vw-1rem)] max-w-[356px] flex-col overflow-hidden rounded-lg border border-white/20 bg-[#141026]/95 text-white shadow-2xl backdrop-blur-xl transition-all duration-300 md:left-3 md:w-[356px] ${
        sidebarOpen
          ? "inset-y-2 md:inset-y-3"
          : "top-2 max-h-[218px] md:top-3"
      }`}
    >
      {/* GTA 6 Violet-Indigo Pause Menu Header */}
      <div
        className="relative flex flex-col gap-2.5 border-b border-white/15 p-4"
        style={{ backgroundImage: themeConfig.gradients.sidebarHeader }}
      >
        {/* Row 1: Brand + Language Dropdown + Minimize/Maximize */}
        <div className="flex items-center justify-between gap-2">
          <BrandLogo brandName={appConfig.brand.name} className="h-6" />

          <div className="flex items-center gap-1.5">
            {/* Language Dropdown */}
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
              onClick={() => setSidebarOpen(!sidebarOpen)}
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
              `${allPins.length} locais • ${displayFoundCount} encontrados`,
              { total: allPins.length, found: displayFoundCount }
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
                onClick={onOpenCommandPalette}
                title={t("ui.map.quick_search_hint", "Busca rápida (⌘K)")}
                className="absolute top-1.5 right-2 cursor-pointer rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white/85 transition hover:bg-white hover:text-[#141026]"
              >
                ⌘K
              </button>
            )
          )}
        </div>

        {/* Row 4: Show cloud sync login prompt only for guests; logged-in users access profile from top-right HUD */}
        {sidebarOpen && (!authHydrated || !user) && (
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded border border-white/15 bg-black/25 px-3 py-2 text-left text-xs transition hover:border-white/40 hover:bg-black/35"
          >
            <div className="flex items-center gap-2">
              <HardDrive className="size-4 shrink-0 text-sky-300" />
              <div>
                <div className="text-[11px] font-bold text-white">
                  {t("ui.map.cloud_prompt_title", "Salvar progresso na nuvem")}
                </div>
                <div className="text-[10px] text-white/60">
                  {t("ui.map.cloud_prompt_desc", "Sincronize locais entre PC e celular")}
                </div>
              </div>
            </div>
            <span className="font-gta inline-flex shrink-0 items-center gap-1 rounded bg-white px-2.5 py-1 text-[11px] font-extrabold tracking-wider text-[#141026] uppercase">
              <UserCircle2 className="size-3" />
              {t("ui.auth.login_optional_cta", "Entrar")}
            </span>
          </button>
        )}
      </div>

      {sidebarOpen && (
        <>
          {/* Region Quick-Jump Tabs (GTA 6 Pause Menu Tab Style) */}
          <div className="border-b border-white/15 bg-[#1b1533]/85 px-3 py-2">
            <div className="vice-scroll flex gap-1.5 overflow-x-auto pb-0.5">
              {regions
                .slice()
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((region) => (
                  <button
                    key={region.slug}
                    type="button"
                    onClick={() => onJumpRegion(region)}
                    className="font-gta shrink-0 cursor-pointer rounded border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-bold tracking-wider text-white/85 uppercase transition hover:border-white hover:bg-white hover:text-[#141026]"
                  >
                    {(language === "en-US" ? region.nameEn : region.namePt).replace(
                      / \(.*\)$/,
                      ""
                    )}
                  </button>
                ))}
            </div>
          </div>

          {/* Zero-CLS Fixed-Grid Filter Toolbar (GTA 6 White Active State) */}
          {(() => {
            const visibleCount = allCategorySlugs.filter(
              (slug) => visibleCategories[slug] ?? true
            ).length;
            const allVisible = visibleCount === allCategorySlugs.length;
            const noneVisible = visibleCount === 0;
            const collectibleSlugs = categories
              .filter((c) => c.groupKey === "collectibles")
              .map((c) => c.slug);
            const onlyCollectiblesActive =
              collectibleSlugs.length > 0 &&
              visibleCount === collectibleSlugs.length &&
              collectibleSlugs.every((s) => visibleCategories[s] ?? false);
            const hasActiveFilter =
              !allVisible ||
              hideFound ||
              onlyVideos ||
              pinFilterMode !== "all" ||
              Boolean(searchQuery);

            return (
              <div className="flex flex-col gap-2 border-b border-white/15 bg-[#141026] px-3 py-2.5">
                {/* Row 0: 3-Way Mode Pills (Tudo / Para encontrar / Locais) */}
                <div className="grid h-8 grid-cols-3 rounded border border-white/15 bg-black/30 p-0.5">
                  {(
                    [
                      { key: "all", label: t("ui.map.mode_all", "Tudo") },
                      {
                        key: "trackable",
                        label: t("ui.map.mode_trackable", "Para encontrar"),
                      },
                      { key: "places", label: t("ui.map.mode_places", "Locais") },
                    ] as const
                  ).map((modeOpt) => {
                    const active = pinFilterMode === modeOpt.key;
                    return (
                      <button
                        key={modeOpt.key}
                        type="button"
                        onClick={() => setPinFilterMode(modeOpt.key)}
                        className={`font-gta cursor-pointer truncate rounded-sm px-1.5 text-[10px] font-bold tracking-wider uppercase transition ${
                          active
                            ? "bg-white text-[#141026]"
                            : "text-white/65 hover:text-white"
                        }`}
                      >
                        {modeOpt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Row 1: Segmented All / None + Collectibles Preset */}
                <div className="grid grid-cols-[1fr_auto] items-center gap-1.5">
                  <div className="grid h-8 grid-cols-2 rounded border border-white/15 bg-black/30 p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setAllCategoriesVisible(allCategorySlugs, true)
                      }
                      className={`font-gta inline-flex cursor-pointer items-center justify-center gap-1 rounded-sm text-xs font-bold tracking-wider uppercase whitespace-nowrap transition ${
                        allVisible
                          ? "bg-white text-[#141026]"
                          : "text-white/65 hover:text-white"
                      }`}
                    >
                      <Eye className="size-3 shrink-0" />
                      {t("ui.map.show_all", "Tudo")}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setAllCategoriesVisible(allCategorySlugs, false)
                      }
                      className={`font-gta inline-flex cursor-pointer items-center justify-center gap-1 rounded-sm text-xs font-bold tracking-wider uppercase whitespace-nowrap transition ${
                        noneVisible
                          ? "bg-white text-[#141026]"
                          : "text-white/65 hover:text-white"
                      }`}
                    >
                      <EyeOff className="size-3 shrink-0" />
                      {t("ui.map.hide_all", "Nenhum")}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAllCategoriesVisible(allCategorySlugs, false);
                      setAllCategoriesVisible(collectibleSlugs, true);
                    }}
                    className={`font-gta inline-flex h-8 cursor-pointer items-center gap-1 rounded border px-2.5 text-xs font-bold tracking-wider uppercase whitespace-nowrap transition ${
                      onlyCollectiblesActive
                        ? "border-white bg-white text-[#141026]"
                        : "border-white/15 bg-white/[0.04] text-white/85 hover:border-white/50 hover:text-white"
                    }`}
                  >
                    <Sparkles className="size-3 shrink-0" />
                    <span>{t("ui.map.collectibles_only", "Colecionáveis")}</span>
                  </button>
                </div>

                {/* Row 2: Fixed 3-Column Toggle Chips */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHideFound(!hideFound)}
                    className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded border px-1.5 text-[10px] font-semibold whitespace-nowrap transition ${
                      hideFound
                        ? "border-white bg-white text-[#141026]"
                        : "border-white/15 bg-white/[0.03] text-white/75 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <CheckSquare className="size-3 shrink-0" />
                    <span className="truncate">
                      {t("ui.map.hide_found", "Ocultar")}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOnlyVideos(!onlyVideos)}
                    className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded border px-1.5 text-[10px] font-semibold whitespace-nowrap transition ${
                      onlyVideos
                        ? "border-white bg-white text-[#141026]"
                        : "border-white/15 bg-white/[0.03] text-white/75 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Video className="size-3 shrink-0" />
                    <span className="truncate">
                      {t("ui.map.only_videos", "Com vídeo")}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setClusterPins(!clusterPins)}
                    className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded border px-1.5 text-[10px] font-semibold whitespace-nowrap transition ${
                      clusterPins
                        ? "border-white bg-white text-[#141026]"
                        : "border-white/15 bg-white/[0.03] text-white/75 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Sparkles className="size-3 shrink-0" />
                    <span className="truncate">
                      {t("ui.map.group_pins", "Agrupar")}
                    </span>
                  </button>
                </div>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setAllCategoriesVisible(allCategorySlugs, true);
                      setHideFound(false);
                      setOnlyVideos(false);
                      setPinFilterMode("all");
                      setSearchQuery("");
                    }}
                    className="inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-white/15 bg-white/[0.05] text-[11px] font-semibold text-white/80 transition hover:bg-white hover:text-[#141026]"
                  >
                    <RotateCcw className="size-3" />
                    {t("ui.map.clear_filters", "Limpar filtros")}
                  </button>
                )}
              </div>
            );
          })()}

          {/* Grouped Categories List (GTA 6 Hairline Table Style) */}
          <div className="vice-scroll flex-1 overflow-y-auto px-3 py-3">
            {isLoadingPins && allPins.length === 0 ? (
              <CategoryListSkeleton groups={3} />
            ) : (
              <div className="flex flex-col gap-3">
                {groupedCategories.map((group) => {
                  const isCollapsed = Boolean(collapsedGroups[group.key]);
                  const groupSlugs = group.items.map((c) => c.slug);
                  const allChecked = group.items.every(
                    (c) => visibleCategories[c.slug] ?? c.defaultVisible
                  );
                  const groupTotal = group.items.reduce(
                    (acc, c) => acc + (categoryStats.totals.get(c.slug) ?? 0),
                    0
                  );

                  return (
                    <section
                      key={group.key}
                      aria-label={group.label}
                      className="rounded border border-white/10 bg-white/[0.02] p-2"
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
                            setAllCategoriesVisible(groupSlugs, !allChecked)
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
                            const checked =
                              visibleCategories[cat.slug] ?? cat.defaultVisible;
                            const total =
                              categoryStats.totals.get(cat.slug) ?? 0;
                            const found = mapHydrated
                              ? (categoryStats.founds.get(cat.slug) ?? 0)
                              : 0;

                            return (
                              <div
                                key={cat.slug}
                                className={`group flex h-9 items-center justify-between gap-1.5 rounded px-2 transition ${
                                  checked
                                    ? "bg-white/[0.03] hover:bg-white/[0.1]"
                                    : "opacity-50 hover:bg-white/[0.05] hover:opacity-80"
                                }`}
                              >
                                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) =>
                                      setCategoryVisible(
                                        cat.slug,
                                        e.target.checked
                                      )
                                    }
                                    className="size-4 shrink-0 cursor-pointer rounded-sm border-white/30 accent-violet-400"
                                  />
                                  <AssetIcon
                                    iconKey={cat.iconKey}
                                    alt={cat.namePt}
                                    size="sm"
                                    dimmed={!checked}
                                  />
                                  <span className="truncate text-xs font-medium text-white/95">
                                    {language === "en-US"
                                      ? cat.nameEn
                                      : cat.namePt}
                                  </span>
                                </label>

                                <div className="flex shrink-0 items-center gap-1.5">
                                  {onTraceRouteForCategory && total >= 2 ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onTraceRouteForCategory(
                                          cat.slug,
                                          language === "en-US"
                                            ? cat.nameEn
                                            : cat.namePt
                                        )
                                      }
                                      title={t(
                                        "ui.map.trace_route_for",
                                        `Traçar rota para ${language === "en-US" ? cat.nameEn : cat.namePt}`,
                                        {
                                          name:
                                            language === "en-US"
                                              ? cat.nameEn
                                              : cat.namePt,
                                        }
                                      )}
                                      aria-label={t(
                                        "ui.map.trace_route_for",
                                        `Traçar rota para ${language === "en-US" ? cat.nameEn : cat.namePt}`,
                                        {
                                          name:
                                            language === "en-US"
                                              ? cat.nameEn
                                              : cat.namePt,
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
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-black/25 px-3 py-2">
            <button
              type="button"
              onClick={() => {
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
        </>
      )}
    </aside>
  );
}
