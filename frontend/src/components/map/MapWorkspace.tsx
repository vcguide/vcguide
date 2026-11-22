"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Route, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { AuthModal } from "@/components/auth/AuthModal";
import { SyncProgressDialog } from "@/components/auth/SyncProgressDialog";
import { MapControls } from "@/components/map/MapControls";
import { MapSidebar } from "@/components/map/MapSidebar";
import {
  buildPinCanonicalPath,
  PinDetailDrawer,
} from "@/components/map/PinDetailDrawer";
import { MapShellSkeleton } from "@/components/skeletons/MapShellSkeleton";
import { useTranslation } from "@/context/TranslationContext";
import { BASEMAP_PALETTES } from "@/data/leonidaStyle";
import { useChecklistController } from "@/hooks/useChecklistController";
import { AuthApiService } from "@/services/api/AuthApiService";
import { ChecklistApiService } from "@/services/api/ChecklistApiService";
import { MapApiService } from "@/services/api/MapApiService";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";
import type {
  AppConfigDto,
  CategoryConfigItemDto,
  LoginResponseDto,
  MapConfigDto,
  OptimizedRouteResponseDto,
  PinFeatureCollectionDto,
  RegionConfigItemDto,
  ThemeConfigDto,
  VideoProvidersConfigDto,
} from "@/types/config";

const LeonidaMap = dynamic(() => import("@/components/map/LeonidaMap"), {
  ssr: false,
  loading: () => <MapShellSkeleton />,
});

interface MapWorkspaceProps {
  appConfig: AppConfigDto;
  themeConfig: ThemeConfigDto;
  mapConfig: MapConfigDto;
  regions: RegionConfigItemDto[];
  categories: CategoryConfigItemDto[];
  videoProviders: VideoProvidersConfigDto;
  initialPins: PinFeatureCollectionDto;
  initialSelectedPinSlug?: string | null;
}

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function MapWorkspace({
  appConfig,
  themeConfig,
  mapConfig,
  regions,
  categories,
  videoProviders,
  initialPins,
  initialSelectedPinSlug = null,
}: MapWorkspaceProps) {
  const { t } = useTranslation();
  const mapApi = useMemo(() => new MapApiService(), []);
  const checklistApi = useMemo(() => new ChecklistApiService(), []);
  const authApi = useMemo(() => new AuthApiService(), []);

  const { togglePin, toast, showToast, clearToast } = useChecklistController();

  const foundPinIds = useMapStore((s) => s.foundPinIds);
  const setFoundPinIds = useMapStore((s) => s.setFoundPinIds);
  const visibleCategories = useMapStore((s) => s.visibleCategories);
  const ensureCategoryDefaults = useMapStore((s) => s.ensureCategoryDefaults);
  const customNotes = useMapStore((s) => s.customNotes);
  const addCustomNote = useMapStore((s) => s.addCustomNote);
  const removeCustomNote = useMapStore((s) => s.removeCustomNote);
  const hideFound = useMapStore((s) => s.hideFound);
  const onlyVideos = useMapStore((s) => s.onlyVideos);
  const searchQuery = useMapStore((s) => s.searchQuery);
  const selectedPinSlug = useMapStore((s) => s.selectedPinSlug);
  const setSelectedPinSlug = useMapStore((s) => s.setSelectedPinSlug);
  const activeBasemap = useMapStore((s) => s.activeBasemap);
  const sidebarOpen = useMapStore((s) => s.sidebarOpen);
  const setSidebarOpen = useMapStore((s) => s.setSidebarOpen);

  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const setSyncMode = useAuthStore((s) => s.setSyncMode);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [syncDialogOpen, setSyncDialogOpen] = useState(false);
  const [cloudCountSnapshot, setCloudCountSnapshot] = useState(0);
  const [activeRoute, setActiveRoute] = useState<{
    label: string;
    data: OptimizedRouteResponseDto;
    stepIndex: number;
  } | null>(null);
  const [pendingNoteCoords, setPendingNoteCoords] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [noteTitleInput, setNoteTitleInput] = useState("");
  const [noteBodyInput, setNoteBodyInput] = useState("");

  const [flyTarget, setFlyTarget] = useState<{
    x: number;
    y: number;
    zoom: number;
    nonce: number;
  } | null>(() => {
    if (!initialSelectedPinSlug) return null;
    const match = initialPins.features.find(
      (item) => item.properties.slug === initialSelectedPinSlug
    );
    return match
      ? { x: match.properties.x, y: match.properties.y, zoom: 5.0, nonce: 1 }
      : null;
  });
  const [zoomCommand, setZoomCommand] = useState<{
    delta: number;
    nonce: number;
  } | null>(null);

  /* Ensure category filter visibility defaults from config/categories.config.json */
  useEffect(() => {
    ensureCategoryDefaults(categories);
  }, [categories, ensureCategoryDefaults]);

  /* Collapse sidebar automatically on narrow viewports & hydrate initial pin from URL */
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
    const params = new URLSearchParams(window.location.search);
    const pinParam = initialSelectedPinSlug ?? params.get("pin");
    if (pinParam) {
      setSelectedPinSlug(pinParam);
    }
  }, [initialSelectedPinSlug, setSelectedPinSlug, setSidebarOpen]);

  /* Auto-dismiss notification toast */
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => clearToast(), 4200);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  /* Global ESC key handler to close modals, pin drawer, active route, or minimize sidebar */
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (pendingNoteCoords) {
        setPendingNoteCoords(null);
        return;
      }
      if (syncDialogOpen) {
        setSyncDialogOpen(false);
        return;
      }
      if (authModalOpen) {
        setAuthModalOpen(false);
        return;
      }
      if (selectedPinSlug) {
        setSelectedPinSlug(null);
        return;
      }
      if (activeRoute) {
        setActiveRoute(null);
        return;
      }
      if (sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    pendingNoteCoords,
    syncDialogOpen,
    authModalOpen,
    selectedPinSlug,
    activeRoute,
    sidebarOpen,
    setSelectedPinSlug,
    setSidebarOpen,
  ]);

  const { data: liveCollection, isFetching } =
    useQuery<PinFeatureCollectionDto>({
      queryKey: ["public-pins"],
      queryFn: () => mapApi.getPins(),
      initialData: initialPins,
      retry: 1,
    });

  const allPins = liveCollection.features;

  const filteredPins = useMemo(() => {
    const foundSet = new Set(foundPinIds);
    const qNorm = normalizeSearch(searchQuery);
    const defaultBySlug = new Map(
      categories.map((c) => [c.slug, c.defaultVisible])
    );

    return allPins.filter((feature) => {
      const p = feature.properties;
      const isCategoryEnabled =
        visibleCategories[p.categorySlug] ??
        defaultBySlug.get(p.categorySlug) ??
        true;

      if (!isCategoryEnabled) return false;
      if (hideFound && foundSet.has(feature.id)) return false;
      if (onlyVideos && !p.hasVideo) return false;

      if (qNorm) {
        const text = normalizeSearch(
          `${p.titlePt} ${p.titleEn ?? ""} ${p.categoryNamePt} ${p.regionNamePt ?? ""} ${p.descriptionPt ?? ""}`
        );
        if (!text.includes(qNorm)) return false;
      }

      return true;
    });
  }, [
    allPins,
    categories,
    foundPinIds,
    hideFound,
    onlyVideos,
    searchQuery,
    visibleCategories,
  ]);

  const selectedFeature = useMemo(() => {
    if (!selectedPinSlug) return null;
    return (
      allPins.find((item) => item.properties.slug === selectedPinSlug) ?? null
    );
  }, [allPins, selectedPinSlug]);

  /* Sync unique canonical URL (/mapa/<region>/<category>/<slug>) when opening/closing a pin */
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (selectedFeature) {
      const nextUrl = buildPinCanonicalPath(selectedFeature);
      if (window.location.pathname !== nextUrl) {
        window.history.replaceState(null, "", nextUrl);
      }
    } else if (window.location.pathname.startsWith("/mapa/")) {
      window.history.replaceState(null, "", "/");
    }
  }, [selectedFeature]);

  const handleTraceRouteForCategory = async (
    categorySlug: string,
    categoryNamePt: string
  ) => {
    try {
      const result = await mapApi.optimizeRoute({
        categorySlug,
        excludePinIds: foundPinIds,
        maxStops: 30,
      });
      if (result.stopsCount === 0) {
        showToast(
          "info",
          `Todos os pontos de ${categoryNamePt} já foram encontrados!`
        );
        return;
      }
      setActiveRoute({ label: categoryNamePt, data: result, stepIndex: 0 });
      const firstStop = result.stops[0];
      if (firstStop) {
        setFlyTarget({
          x: firstStop.x,
          y: firstStop.y,
          zoom: 4.5,
          nonce: Date.now(),
        });
      }
      showToast(
        "success",
        `Rota 2-opt traçada: ${result.stopsCount} paradas em ${categoryNamePt}!`
      );
    } catch {
      showToast("error", "Não foi possível calcular a rota otimizada agora.");
    }
  };

  const handleSavePersonalNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingNoteCoords) return;
    addCustomNote({
      title: noteTitleInput || "Marcador Pessoal",
      note: noteBodyInput,
      x: pendingNoteCoords.x,
      y: pendingNoteCoords.y,
    });
    setPendingNoteCoords(null);
    setNoteTitleInput("");
    setNoteBodyInput("");
    showToast("success", "Marcador pessoal salvo no mapa!");
  };

  const handleAuthenticated = (
    loginData: LoginResponseDto,
    cloudIds: number[]
  ) => {
    setAuthModalOpen(false);
    setCloudCountSnapshot(cloudIds.length);
    setSyncDialogOpen(true);
    showToast("info", `Bem-vindo(a), @${loginData.user.username}!`);
  };

  const handleOpenSyncManual = async () => {
    if (!token) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await checklistApi.getChecklist(token);
      setCloudCountSnapshot(res.pinIds.length);
    } catch {
      setCloudCountSnapshot(0);
    }
    setSyncDialogOpen(true);
  };

  const handleConfirmSyncChoice = async (
    mode: "merge" | "cloud_only" | "keep_local_only"
  ) => {
    if (!token) {
      setSyncDialogOpen(false);
      return;
    }

    if (mode === "keep_local_only") {
      setSyncMode("local_only", null);
      setSyncDialogOpen(false);
      showToast("info", "Progresso mantido apenas neste navegador.");
      return;
    }

    try {
      const result = await checklistApi.syncChecklist(token, foundPinIds, mode);
      setFoundPinIds(result.pinIds);
      setSyncMode("synced", result.syncedAt);
      setSyncDialogOpen(false);
      showToast(
        "success",
        t(
          "checklist.synced",
          `Checklist sincronizado na nuvem (${result.totalCount} locais).`,
          { totalCount: result.totalCount }
        )
      );
    } catch (err) {
      const normalized = ErrorMapper.normalize(err, t);
      showToast("error", `${normalized.title}: ${normalized.message}`);
    }
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await authApi.logout(token);
      } catch {
        /* Clear client session cleanly even if network token already expired */
      }
    }
    clearSession();
    showToast("info", "Sessão encerrada. Progresso continua salvo localmente.");
  };

  const currentRouteStop = activeRoute?.data.stops[activeRoute.stepIndex];

  return (
    <main
      className="relative h-[100dvh] w-screen overflow-hidden overscroll-none select-none transition-colors duration-300"
      style={{ backgroundColor: BASEMAP_PALETTES[activeBasemap].ocean }}
    >
      {/* Full-viewport Interactive MapLibre Leonida Engine */}
      <LeonidaMap
        mapConfig={mapConfig}
        regions={regions}
        filteredPins={filteredPins}
        foundPinIds={foundPinIds}
        selectedPinSlug={selectedPinSlug}
        activeBasemap={activeBasemap}
        routeLineCoordinates={activeRoute?.data.lineCoordinates ?? []}
        customNotes={customNotes}
        flyTarget={flyTarget}
        zoomCommand={zoomCommand}
        onSelectPin={(slug) => setSelectedPinSlug(slug)}
        onAddPersonalNoteAt={(coords) => {
          setPendingNoteCoords(coords);
          setNoteTitleInput("");
          setNoteBodyInput("");
        }}
        onRemovePersonalNote={(id) => {
          removeCustomNote(id);
          showToast("info", "Marcador pessoal removido.");
        }}
      />

      {/* Vice City Left Floating Sidebar */}
      <MapSidebar
        appConfig={appConfig}
        themeConfig={themeConfig}
        categories={categories}
        regions={regions}
        allPins={allPins}
        foundPinIds={foundPinIds}
        isLoadingPins={isFetching}
        onJumpRegion={(region) => {
          setFlyTarget({
            x: region.centerX,
            y: region.centerY,
            zoom: region.defaultZoom,
            nonce: Date.now(),
          });
        }}
        onTraceRouteForCategory={(slug, label) =>
          void handleTraceRouteForCategory(slug, label)
        }
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onOpenSyncDialog={() => void handleOpenSyncManual()}
        onLogout={() => void handleLogout()}
        onNotify={showToast}
      />

      {/* Map Toolbar & Camera Controls */}
      <MapControls
        visiblePinsCount={filteredPins.length}
        onZoomIn={() =>
          setZoomCommand((prev) => ({
            delta: 1,
            nonce: (prev?.nonce ?? 0) + 1,
          }))
        }
        onZoomOut={() =>
          setZoomCommand((prev) => ({
            delta: -1,
            nonce: (prev?.nonce ?? 0) + 1,
          }))
        }
        onResetView={() =>
          setFlyTarget({
            x: mapConfig.initialView.centerX,
            y: mapConfig.initialView.centerY,
            zoom: mapConfig.initialView.zoom,
            nonce: Date.now(),
          })
        }
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      {/* Active 2-opt Route HUD */}
      {activeRoute && currentRouteStop && (
        <div className="fixed right-16 bottom-3 left-3 z-20 mx-auto flex max-w-lg items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-zinc-950/95 px-4 py-2.5 text-xs text-zinc-100 shadow-2xl backdrop-blur-xl md:left-[380px]">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-amber-400 uppercase">
              <Route className="size-3.5" />
              Rota 100% • {activeRoute.label} ({activeRoute.stepIndex + 1}/
              {activeRoute.data.stopsCount})
            </div>
            <div className="truncate text-sm font-bold text-white">
              {currentRouteStop.titlePt}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                void togglePin(currentRouteStop.id);
                const nextIdx = activeRoute.stepIndex + 1;
                if (nextIdx < activeRoute.data.stops.length) {
                  const nextStop = activeRoute.data.stops[nextIdx]!;
                  setActiveRoute({ ...activeRoute, stepIndex: nextIdx });
                  setFlyTarget({
                    x: nextStop.x,
                    y: nextStop.y,
                    zoom: 5.0,
                    nonce: Date.now(),
                  });
                } else {
                  setActiveRoute(null);
                  showToast("success", "Rota concluída!");
                }
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-3 py-1.5 font-bold text-white shadow hover:opacity-95"
            >
              <Check className="size-3.5" />
              Marcar & Próximo
            </button>

            <button
              type="button"
              onClick={() => {
                const nextIdx =
                  (activeRoute.stepIndex + 1) % activeRoute.data.stops.length;
                const nextStop = activeRoute.data.stops[nextIdx]!;
                setActiveRoute({ ...activeRoute, stepIndex: nextIdx });
                setFlyTarget({
                  x: nextStop.x,
                  y: nextStop.y,
                  zoom: 5.0,
                  nonce: Date.now(),
                });
              }}
              title="Pular para próxima parada"
              className="cursor-pointer rounded-xl border border-white/15 bg-white/5 p-1.5 text-zinc-200 hover:bg-white/15"
            >
              <ChevronRight className="size-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveRoute(null)}
              title="Limpar rota (ESC)"
              className="cursor-pointer rounded-xl border border-white/15 bg-white/5 p-1.5 text-zinc-400 hover:bg-white/15 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Right-Click Personal Note Modal */}
      {pendingNoteCoords && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSavePersonalNote}
            className="w-full max-w-sm rounded-2xl border border-amber-400/35 bg-zinc-950 p-4 text-zinc-100 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-amber-300">
                Novo Marcador Pessoal (X:{Math.round(pendingNoteCoords.x)}, Y:
                {Math.round(pendingNoteCoords.y)})
              </h2>
              <button
                type="button"
                onClick={() => setPendingNoteCoords(null)}
                className="cursor-pointer text-zinc-400 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="flex flex-col gap-2.5">
              <input
                type="text"
                required
                autoFocus
                value={noteTitleInput}
                onChange={(e) => setNoteTitleInput(e.target.value)}
                placeholder="Ex.: Spawn de carro raro / Voltar depois"
                className="h-9 rounded-lg border border-white/15 bg-zinc-900 px-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
              <textarea
                rows={3}
                value={noteBodyInput}
                onChange={(e) => setNoteBodyInput(e.target.value)}
                placeholder="Observação opcional..."
                className="rounded-lg border border-white/15 bg-zinc-900 p-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                className="h-9 cursor-pointer rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-xs font-bold text-zinc-950 shadow hover:opacity-95"
              >
                Salvar Marcador no Mapa
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pin Detail & Lazy Video Drawer / Mobile Bottom Sheet */}
      <PinDetailDrawer
        selectedFeature={selectedFeature}
        foundPinIds={foundPinIds}
        providersConfig={videoProviders}
        onClose={() => setSelectedPinSlug(null)}
        onToggleFound={(pinId) => void togglePin(pinId)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onNotify={showToast}
      />

      {/* Optional Login / Register Modal */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      {/* Explicit Cloud Sync Confirmation Modal */}
      <SyncProgressDialog
        open={syncDialogOpen}
        username={user?.username ?? "jogador"}
        localCount={foundPinIds.length}
        cloudCount={cloudCountSnapshot}
        onConfirmChoice={handleConfirmSyncChoice}
      />

      {/* Floating Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border px-4 py-2 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
            toast.kind === "error"
              ? "border-red-500/40 bg-red-950/90 text-red-100"
              : toast.kind === "success"
                ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-100"
                : "border-white/20 bg-zinc-900/95 text-white"
          }`}
        >
          {toast.text}
        </div>
      )}
    </main>
  );
}
