"use client";

import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cloud,
  CloudOff,
  Download,
  Eye,
  EyeOff,
  Gamepad2,
  HardDrive,
  LogOut,
  Route,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCircle2,
  Video,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { BrandLogo } from "@/components/assets/BrandLogo";
import { CategoryListSkeleton } from "@/components/skeletons/CategoryListSkeleton";
import { useTranslation } from "@/context/TranslationContext";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore, type MapBackupPayload } from "@/store/useMapStore";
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
  onOpenAuthModal: () => void;
  onOpenSyncDialog: () => void;
  onLogout: () => void;
  onNotify?: (kind: "success" | "info" | "error", text: string) => void;
}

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
  onOpenAuthModal,
  onOpenSyncDialog,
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
  const hideFound = useMapStore((s) => s.hideFound);
  const setHideFound = useMapStore((s) => s.setHideFound);
  const onlyVideos = useMapStore((s) => s.onlyVideos);
  const setOnlyVideos = useMapStore((s) => s.setOnlyVideos);
  const exportBackup = useMapStore((s) => s.exportBackup);
  const importBackup = useMapStore((s) => s.importBackup);
  const mapHydrated = useMapStore((s) => s.hasHydrated);

  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const syncMode = useAuthStore((s) => s.syncMode);
  const authHydrated = useAuthStore((s) => s.hasHydrated);

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(
    {}
  );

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

  const isModeratorOrAdmin = Boolean(
    role && ["moderator", "admin", "owner"].includes(role.code)
  );

  const handleExportBackup = () => {
    const data = exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gta6maps-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.("success", "Backup .json exportado com sucesso!");
  };

  const handleImportBackup = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<MapBackupPayload>;
        const total = importBackup(parsed);
        onNotify?.(
          "success",
          `Backup importado! Total de ${total} locais marcados.`
        );
      } catch {
        onNotify?.("error", "Arquivo de backup inválido.");
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  return (
    <aside
      aria-label="Painel de filtros e progresso do mapa"
      className={`fixed left-2 z-30 flex w-[calc(100vw-1rem)] max-w-[356px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/95 text-zinc-100 shadow-2xl backdrop-blur-xl transition-all duration-300 md:left-3 md:w-[356px] ${
        sidebarOpen
          ? "inset-y-2 md:inset-y-3"
          : "top-2 max-h-[225px] md:top-3"
      }`}
    >
      {/* Fixed Navigation Header with Minimize / Maximize Chevron Toggle */}
      <div
        className="relative flex flex-col gap-2.5 p-4"
        style={{ backgroundImage: themeConfig.gradients.sidebarHeader }}
      >
        {/* Row 1: Brand + Language + Minimize/Maximize Chevron */}
        <div className="flex items-center justify-between gap-2">
          <BrandLogo brandName={appConfig.brand.name} className="h-6" />

          <div className="flex items-center gap-1.5">
            <div className="flex items-center rounded-full bg-black/25 p-0.5 backdrop-blur-sm">
              {availableLanguages.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                    language === lang
                      ? "bg-white text-zinc-950 shadow-sm"
                      : "text-white/80 hover:text-white"
                  }`}
                >
                  {lang === "pt-BR" ? "PT" : "EN"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              title={
                sidebarOpen
                  ? "Minimizar painel de filtros (ESC)"
                  : "Maximizar painel de filtros"
              }
              aria-label={
                sidebarOpen
                  ? "Minimizar painel de filtros"
                  : "Maximizar painel de filtros"
              }
              aria-expanded={sidebarOpen}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/25 bg-black/30 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition hover:bg-black/50"
            >
              <span>{sidebarOpen ? "Minimizar" : "Filtros"}</span>
              {sidebarOpen ? (
                <ChevronUp className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Row 2: Title + Live 100% Progress Bar */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-extrabold tracking-tight text-white drop-shadow-sm">
              {t("ui.map.title", "Mapa Interativo do GTA 6")}
            </h1>
            <span className="rounded-full bg-black/30 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
              {completionPct}%
            </span>
          </div>
          <p className="mt-0.5 text-xs leading-snug font-medium text-white/90">
            {authHydrated && user && syncMode === "synced"
              ? t(
                  "ui.map.subtitle_synced",
                  `${allPins.length} pinos em Leonida • ${displayFoundCount} encontrados (sincronizado na nuvem)`,
                  { total: allPins.length, found: displayFoundCount }
                )
              : t(
                  "ui.map.subtitle_local",
                  `${allPins.length} pinos em Leonida • ${displayFoundCount} encontrados (salvo neste navegador)`,
                  { total: allPins.length, found: displayFoundCount }
                )}
          </p>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/30">
            <div
              className="h-full rounded-full bg-white transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        {/* Row 3: Search Bar (Always accessible even when minimized!) */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 size-4 text-zinc-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(
              "ui.map.search_placeholder",
              "Pesquise bares, lojas de armas, Ocean..."
            )}
            className="h-9 w-full rounded-full bg-white pr-8 pl-9 text-xs font-medium text-zinc-900 shadow-md placeholder:text-zinc-500 focus:ring-2 focus:ring-white/80 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Limpar busca"
              className="absolute top-2 right-2.5 cursor-pointer rounded-full p-0.5 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Row 4: Quick Nav Pills + Account Strip (Shown when maximized) */}
        {sidebarOpen && (
          <>
            <div className="flex items-center gap-1.5">
              <Link
                href="/codigos"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-black/25 px-2.5 py-1.5 text-[11px] font-bold text-white backdrop-blur-sm transition hover:bg-black/40"
              >
                <Gamepad2 className="size-3.5" />
                Códigos de Trapaça
              </Link>
              {isModeratorOrAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-black/35 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 backdrop-blur-sm transition hover:bg-black/50"
                >
                  <ShieldCheck className="size-3.5" />
                  Moderação
                </Link>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl bg-black/25 px-3 py-2 text-xs backdrop-blur-sm">
              {authHydrated && user ? (
                <>
                  <div className="flex min-w-0 items-center gap-2 text-left">
                    <button
                      type="button"
                      onClick={onOpenSyncDialog}
                      title="Sincronização"
                      className="cursor-pointer"
                    >
                      {syncMode === "synced" ? (
                        <Cloud className="size-4 shrink-0 text-emerald-300" />
                      ) : (
                        <CloudOff className="size-4 shrink-0 text-amber-300" />
                      )}
                    </button>
                    <Link
                      href={`/perfil/${encodeURIComponent(user.username)}`}
                      className="min-w-0 hover:underline"
                    >
                      <div className="truncate font-bold text-white">
                        @{user.username}
                      </div>
                      <div className="truncate text-[10px] text-white/80">
                        {t("ui.profile.my_profile", "Meu Perfil")}
                      </div>
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={onLogout}
                    title="Sair da conta"
                    className="cursor-pointer rounded-lg bg-white/15 p-1.5 text-white transition hover:bg-white/25"
                  >
                    <LogOut className="size-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2">
                    <HardDrive className="size-4 shrink-0 text-amber-200" />
                    <div>
                      <div className="text-[11px] font-bold text-white">
                        {t("ui.profile.my_profile", "Meu Perfil")}
                      </div>
                      <div className="text-[10px] text-white/80">
                        {t("ui.profile.create_account_cta", "Criar perfil")}
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-fuchsia-700 shadow">
                    <UserCircle2 className="size-3" />
                    {t("ui.auth.login_optional_cta", "Entrar")}
                  </span>
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {sidebarOpen && (
        <>
          {/* Region Quick-Jump Strip */}
          <div className="border-b border-white/10 bg-zinc-900/70 px-3 py-2">
            <div className="vice-scroll flex gap-1.5 overflow-x-auto pb-0.5">
              {regions
                .slice()
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((region) => (
                  <button
                    key={region.slug}
                    type="button"
                    onClick={() => onJumpRegion(region)}
                    className="shrink-0 cursor-pointer rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-pink-400/50 hover:bg-pink-500/20 hover:text-white"
                  >
                    {region.namePt.replace(/ \(.*\)$/, "")}
                  </button>
                ))}
            </div>
          </div>

          {/* Smart Filter Toolbar with Active States & Presets */}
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
              !allVisible || hideFound || onlyVideos || Boolean(searchQuery);

            return (
              <div className="flex flex-col gap-2 border-b border-white/10 bg-zinc-950 px-3 py-2.5">
                {/* Row 1: Segmented All / None + Collectibles Preset */}
                <div className="flex items-center gap-1.5">
                  <div className="grid flex-1 grid-cols-2 rounded-xl border border-white/10 bg-zinc-900 p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setAllCategoriesVisible(allCategorySlugs, true)
                      }
                      className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
                        allVisible
                          ? "bg-gradient-to-r from-fuchsia-600 to-orange-500 text-white shadow"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      <Eye className="size-3" />
                      {t("ui.map.show_all", "Tudo")}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setAllCategoriesVisible(allCategorySlugs, false)
                      }
                      className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
                        noneVisible
                          ? "bg-zinc-700 text-white shadow"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      <EyeOff className="size-3" />
                      {t("ui.map.hide_all", "Nenhum")}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, boolean> = {};
                      for (const slug of allCategorySlugs) {
                        next[slug] = collectibleSlugs.includes(slug);
                      }
                      setAllCategoriesVisible(allCategorySlugs, false);
                      setAllCategoriesVisible(collectibleSlugs, true);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      onlyCollectiblesActive
                        ? "border-amber-400/60 bg-amber-500/20 text-amber-200 shadow-sm"
                        : "border-white/10 bg-white/5 text-zinc-300 hover:border-amber-400/40 hover:text-white"
                    }`}
                  >
                    <Sparkles className="size-3 text-amber-400" />
                    100%
                  </button>
                </div>

                {/* Row 2: Active Toggle Chips + Reset */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHideFound(!hideFound)}
                    className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      hideFound
                        ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100 shadow-sm"
                        : "border-white/10 bg-white/[0.03] text-zinc-400 hover:bg-white/[0.07] hover:text-zinc-200"
                    }`}
                  >
                    <CheckSquare className="size-3.5" />
                    {t("ui.map.hide_found", "Ocultar concluídos")}
                  </button>

                  <button
                    type="button"
                    onClick={() => setOnlyVideos(!onlyVideos)}
                    className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      onlyVideos
                        ? "border-pink-400/60 bg-pink-500/25 text-white shadow-sm"
                        : "border-white/10 bg-white/[0.03] text-zinc-400 hover:bg-white/[0.07] hover:text-zinc-200"
                    }`}
                  >
                    <Video className="size-3.5" />
                    {t("ui.map.only_videos", "Só c/ vídeo")}
                  </button>

                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        setAllCategoriesVisible(allCategorySlugs, true);
                        setHideFound(false);
                        setOnlyVideos(false);
                        setSearchQuery("");
                      }}
                      title="Limpar filtros"
                      className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] font-semibold text-zinc-300 hover:bg-white/15 hover:text-white"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Grouped Categories Checklist with Collapsible Accordions & 1-Click Group Toggle */}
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
                      className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-2"
                    >
                      <div className="flex items-center justify-between gap-2 px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedGroups((prev) => ({
                              ...prev,
                              [group.key]: !prev[group.key],
                            }))
                          }
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left text-[11px] font-bold tracking-wider text-zinc-300 uppercase hover:text-white"
                        >
                          {isCollapsed ? (
                            <ChevronRight className="size-3.5 text-zinc-400" />
                          ) : (
                            <ChevronDown className="size-3.5 text-pink-400" />
                          )}
                          <Sparkles className="size-3 shrink-0 text-pink-400" />
                          <span className="truncate">{group.label}</span>
                          <span className="font-mono text-[10px] font-normal text-zinc-500">
                            ({groupTotal})
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setAllCategoriesVisible(groupSlugs, !allChecked)
                          }
                          title={
                            allChecked
                              ? "Ocultar todo o grupo"
                              : "Mostrar todo o grupo"
                          }
                          className="cursor-pointer rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300 transition hover:bg-white/15 hover:text-white"
                        >
                          {allChecked ? "Ocultar" : "Mostrar"}
                        </button>
                      </div>

                      {!isCollapsed && (
                        <div className="mt-1.5 flex flex-col gap-1">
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
                                className={`group flex items-center justify-between gap-1.5 rounded-xl px-2 py-1.5 transition ${
                                  checked
                                    ? "bg-white/[0.04] hover:bg-white/[0.08]"
                                    : "opacity-55 hover:bg-white/[0.04] hover:opacity-80"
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
                                    className="size-4 cursor-pointer rounded border-white/25 accent-pink-500"
                                  />
                                  <AssetIcon
                                    iconKey={cat.iconKey}
                                    alt={cat.namePt}
                                    size="sm"
                                    dimmed={!checked}
                                  />
                                  <span className="truncate text-xs font-medium text-zinc-100">
                                    {language === "en-US"
                                      ? cat.nameEn
                                      : cat.namePt}
                                  </span>
                                </label>

                                <div className="flex shrink-0 items-center gap-1.5">
                                  {onTraceRouteForCategory && total >= 2 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onTraceRouteForCategory(
                                          cat.slug,
                                          cat.namePt
                                        )
                                      }
                                      title={`Traçar rota otimizada 2-opt para ${cat.namePt}`}
                                      className="hidden cursor-pointer rounded-md border border-amber-400/30 bg-amber-500/15 p-1 text-amber-300 transition group-hover:inline-flex hover:bg-amber-500/30"
                                    >
                                      <Route className="size-3" />
                                    </button>
                                  )}
                                  <span className="font-mono text-[11px] text-zinc-400">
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

          {/* Footer: Local Backup Export/Import + Right-Click Tip */}
          <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-zinc-950 px-3 py-2 text-[10px] text-zinc-400">
            <span className="truncate">Botão direito no mapa = Nota pessoal</span>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleExportBackup}
                title="Exportar progresso (.json)"
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-1 font-semibold text-zinc-200 hover:bg-white/15"
              >
                <Download className="size-3 text-pink-400" />
                Backup
              </button>
              <label
                title="Importar backup (.json)"
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-1 font-semibold text-zinc-200 hover:bg-white/15"
              >
                <Upload className="size-3 text-emerald-400" />
                Restaurar
                <input
                  type="file"
                  accept="application/json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
