"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { AuthModal } from "@/components/auth/AuthModal";
import { SyncProgressDialog } from "@/components/auth/SyncProgressDialog";
import { MapControls } from "@/components/map/MapControls";
import { MapSidebar } from "@/components/map/MapSidebar";
import { PinDetailDrawer } from "@/components/map/PinDetailDrawer";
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
}: MapWorkspaceProps) {
  const { t } = useTranslation();
  const mapApi = useMemo(() => new MapApiService(), []);
  const checklistApi = useMemo(() => new ChecklistApiService(), []);
  const authApi = useMemo(() => new AuthApiService(), []);

  const {
    togglePin,
    toast,
    showToast,
    clearToast,
  } = useChecklistController();

  const foundPinIds = useMapStore((s) => s.foundPinIds);
  const setFoundPinIds = useMapStore((s) => s.setFoundPinIds);
  const visibleCategories = useMapStore((s) => s.visibleCategories);
  const ensureCategoryDefaults = useMapStore((s) => s.ensureCategoryDefaults);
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
  const [flyTarget, setFlyTarget] = useState<{
    x: number;
    y: number;
    zoom: number;
    nonce: number;
  } | null>(null);
  const [zoomCommand, setZoomCommand] = useState<{
    delta: number;
    nonce: number;
  } | null>(null);

  /* Ensure category filter visibility defaults from config/categories.config.json */
  useEffect(() => {
    ensureCategoryDefaults(categories);
  }, [categories, ensureCategoryDefaults]);

  /* Collapse sidebar automatically on narrow viewports so mobile opens full map */
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
    const params = new URLSearchParams(window.location.search);
    const pinParam = params.get("pin");
    if (pinParam) {
      setSelectedPinSlug(pinParam);
    }
  }, [setSelectedPinSlug, setSidebarOpen]);

  /* Auto-dismiss notification toast */
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => clearToast(), 4200);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  /* Global ESC key handler to close open modals, pin drawer, or minimize sidebar */
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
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
      if (sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    syncDialogOpen,
    authModalOpen,
    selectedPinSlug,
    sidebarOpen,
    setSelectedPinSlug,
    setSidebarOpen,
  ]);

  const { data: liveCollection, isFetching } = useQuery<PinFeatureCollectionDto>(
    {
      queryKey: ["public-pins"],
      queryFn: () => mapApi.getPins(),
      initialData: initialPins,
      retry: 1,
    }
  );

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
        flyTarget={flyTarget}
        zoomCommand={zoomCommand}
        onSelectPin={(slug) => setSelectedPinSlug(slug)}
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
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onOpenSyncDialog={() => void handleOpenSyncManual()}
        onLogout={() => void handleLogout()}
      />

      {/* Map Toolbar & Camera Controls */}
      <MapControls
        visiblePinsCount={filteredPins.length}
        onZoomIn={() =>
          setZoomCommand((prev) => ({ delta: 1, nonce: (prev?.nonce ?? 0) + 1 }))
        }
        onZoomOut={() =>
          setZoomCommand((prev) => ({ delta: -1, nonce: (prev?.nonce ?? 0) + 1 }))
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

      {/* Pin Detail & Lazy Video Drawer / Mobile Bottom Sheet */}
      <PinDetailDrawer
        selectedFeature={selectedFeature}
        foundPinIds={foundPinIds}
        providersConfig={videoProviders}
        onClose={() => setSelectedPinSlug(null)}
        onToggleFound={(pinId) => void togglePin(pinId)}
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
