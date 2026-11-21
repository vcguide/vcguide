"use client";

import {
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  HardDrive,
  LogOut,
  Search,
  Sparkles,
  UserCircle2,
  Video,
  X,
} from "lucide-react";
import { useMemo } from "react";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { BrandLogo } from "@/components/assets/BrandLogo";
import { CategoryListSkeleton } from "@/components/skeletons/CategoryListSkeleton";
import { useTranslation } from "@/context/TranslationContext";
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
  onOpenAuthModal: () => void;
  onOpenSyncDialog: () => void;
  onLogout: () => void;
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
  onOpenAuthModal,
  onOpenSyncDialog,
  onLogout,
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
  const mapHydrated = useMapStore((s) => s.hasHydrated);

  const user = useAuthStore((s) => s.user);
  const syncMode = useAuthStore((s) => s.syncMode);
  const authHydrated = useAuthStore((s) => s.hasHydrated);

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

  return (
    <aside
      aria-label="Painel de filtros e progresso do mapa"
      className={`fixed left-2 z-30 flex w-[calc(100vw-1rem)] max-w-[356px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/95 text-zinc-100 shadow-2xl backdrop-blur-xl transition-all duration-300 md:left-3 md:w-[356px] ${
        sidebarOpen
          ? "inset-y-2 md:inset-y-3"
          : "top-2 max-h-[215px] md:top-3"
      }`}
    >
      {/* Fixed Navigation Header with Minimize / Maximize Chevron Toggle */}
      <div
        className="relative flex flex-col gap-3 p-4"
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

        {/* Row 2: Title + Live Progress Counter */}
        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-white drop-shadow-sm">
            {t("ui.map.title", "Mapa Interativo do GTA 6")}
          </h1>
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

        {/* Row 4: Account / Optional Sync Strip (Shown when maximized) */}
        {sidebarOpen && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-black/25 px-3 py-2 text-xs backdrop-blur-sm">
            {authHydrated && user ? (
              <>
                <button
                  type="button"
                  onClick={onOpenSyncDialog}
                  className="flex min-w-0 cursor-pointer items-center gap-2 text-left"
                  title="Alterar modo de sincronização"
                >
                  {syncMode === "synced" ? (
                    <Cloud className="size-4 shrink-0 text-emerald-300" />
                  ) : (
                    <CloudOff className="size-4 shrink-0 text-amber-300" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-bold text-white">
                      @{user.username}
                    </div>
                    <div className="truncate text-[10px] text-white/80">
                      {syncMode === "synced"
                        ? "Nuvem ativa (Postgres + Redis)"
                        : "Clique para sincronizar nuvem"}
                    </div>
                  </div>
                </button>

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
                      Salvo no navegador (sem login)
                    </div>
                    <div className="text-[10px] text-white/80">
                      Entrar se quiser salvar na nuvem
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

      {/* Quick Filter Toolbar (Mostrar Tudo / Ocultar Tudo / Ocultar encontrado / Só vídeo) */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 bg-zinc-950 px-3 py-2.5">
        <button
          type="button"
          onClick={() => setAllCategoriesVisible(allCategorySlugs, true)}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-100 transition hover:bg-white/15"
        >
          <Eye className="size-3 text-pink-400" />
          {t("ui.map.show_all", "Mostrar Tudo")}
        </button>

        <button
          type="button"
          onClick={() => setAllCategoriesVisible(allCategorySlugs, false)}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:bg-white/15"
        >
          <EyeOff className="size-3 text-zinc-400" />
          {t("ui.map.hide_all", "Ocultar Tudo")}
        </button>

        <button
          type="button"
          onClick={() => setHideFound(!hideFound)}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
            hideFound
              ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-200"
              : "border-white/10 bg-transparent text-zinc-400 hover:bg-white/5"
          }`}
        >
          <CheckSquare className="size-3" />
          {t("ui.map.hide_found", "Ocultar encontrados")}
        </button>

        <button
          type="button"
          onClick={() => setOnlyVideos(!onlyVideos)}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
            onlyVideos
              ? "border-pink-500/50 bg-pink-500/20 text-pink-200"
              : "border-white/10 bg-transparent text-zinc-400 hover:bg-white/5"
          }`}
        >
          <Video className="size-3" />
          Só c/ vídeo
        </button>
      </div>

      {/* Grouped Categories Checklist */}
      <div className="vice-scroll flex-1 overflow-y-auto px-3 py-3">
        {isLoadingPins && allPins.length === 0 ? (
          <CategoryListSkeleton groups={3} />
        ) : (
          <div className="flex flex-col gap-5">
            {groupedCategories.map((group) => (
              <section key={group.key} aria-label={group.label}>
                <h2 className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-bold tracking-wider text-zinc-400 uppercase">
                  <Sparkles className="size-3 text-pink-400" />
                  {group.label}
                </h2>

                <div className="flex flex-col gap-1">
                  {group.items.map((cat) => {
                    const checked =
                      visibleCategories[cat.slug] ?? cat.defaultVisible;
                    const total = categoryStats.totals.get(cat.slug) ?? 0;
                    const found = mapHydrated
                      ? (categoryStats.founds.get(cat.slug) ?? 0)
                      : 0;

                    return (
                      <label
                        key={cat.slug}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 transition ${
                          checked
                            ? "bg-white/[0.04] hover:bg-white/[0.08]"
                            : "opacity-55 hover:bg-white/[0.04] hover:opacity-80"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setCategoryVisible(cat.slug, e.target.checked)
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
                            {language === "en-US" ? cat.nameEn : cat.namePt}
                          </span>
                        </div>

                        <span className="shrink-0 font-mono text-[11px] text-zinc-400">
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
                      </label>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
        </>
      )}
    </aside>
  );
}
