"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { AuthModal } from "@/components/auth/AuthModal";
import { SyncProgressDialog } from "@/components/auth/SyncProgressDialog";
import { WelcomeGuestModal } from "@/components/auth/WelcomeGuestModal";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { CommandPalette } from "@/components/map/CommandPalette";
import { MapControls } from "@/components/map/MapControls";
import { MapSidebar } from "@/components/map/MapSidebar";
import {
  buildPinCanonicalPath,
  PinDetailDrawer,
} from "@/components/map/PinDetailDrawer";
import { RoutePlannerDrawer } from "@/components/map/RoutePlannerDrawer";
import { MapShellSkeleton } from "@/components/skeletons/MapShellSkeleton";
import { useTranslation } from "@/context/TranslationContext";
import { BASEMAP_PALETTES } from "@/data/leonidaStyle";
import {
  loadBehaviorProfile,
  recordAffinityInteraction,
  saveBehaviorProfile,
  type SearchBehaviorProfile,
} from "@/data/searchRecommender";
import { useChecklistController } from "@/hooks/useChecklistController";
import { telemetry } from "@/services/analytics/TelemetryClient";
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
  const { setLanguage, t } = useTranslation();
  const queryClient = useQueryClient();
  const mapApi = useMemo(() => new MapApiService(), []);
  const checklistApi = useMemo(() => new ChecklistApiService(), []);
  const authApi = useMemo(() => new AuthApiService(), []);

  const { togglePin, toast, showToast, clearToast } = useChecklistController();

  const foundPinIds = useMapStore((s) => s.foundPinIds);
  const setFoundPinIds = useMapStore((s) => s.setFoundPinIds);
  const visibleCategories = useMapStore((s) => s.visibleCategories);
  const setAllCategoriesVisible = useMapStore((s) => s.setAllCategoriesVisible);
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
  const storedRole = useAuthStore((s) => s.role);
  const effectiveRole = storedRole ?? user?.role ?? null;
  const isAdminDirect = Boolean(
    token &&
      effectiveRole &&
      (effectiveRole.code === "admin" || effectiveRole.code === "owner")
  );
  const setSyncMode = useAuthStore((s) => s.setSyncMode);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"login" | "register">(
    "login"
  );
  const [welcomeModalOpen, setWelcomeModalOpen] = useState(false);
  const [syncDialogOpen, setSyncDialogOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [cloudCountSnapshot, setCloudCountSnapshot] = useState(0);
  const [behaviorProfile, setBehaviorProfile] = useState<SearchBehaviorProfile>(
    () => loadBehaviorProfile()
  );

  const trackBehavior = (input: {
    query?: string;
    categorySlug?: string | null;
    regionSlug?: string | null;
    pinSlug?: string | null;
  }) => {
    setBehaviorProfile((prev) => {
      const next = recordAffinityInteraction(prev, input);
      saveBehaviorProfile(next);
      return next;
    });
  };

  const [activeRoute, setActiveRoute] = useState<{
    id: string;
    label: string;
    data: OptimizedRouteResponseDto;
  } | null>(null);
  const [onlyRoutePins, setOnlyRoutePins] = useState(false);
  const [isUpdatingRoute, setIsUpdatingRoute] = useState(false);

  const [pendingNoteCoords, setPendingNoteCoords] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [markerModalTab, setMarkerModalTab] = useState<"personal" | "public">(
    "personal"
  );
  const [noteTitleInput, setNoteTitleInput] = useState("");
  const [noteBodyInput, setNoteBodyInput] = useState("");
  const [newPinCategory, setNewPinCategory] = useState(
    categories[0]?.slug ?? "bars"
  );
  const [newPinRegion, setNewPinRegion] = useState(
    regions[0]?.slug ?? "vice-city"
  );
  const [isSubmittingPin, setIsSubmittingPin] = useState(false);

  const [flyTarget, setFlyTarget] = useState<{
    x: number;
    y: number;
    zoom: number;
    nonce: number;
  } | null>(() => {
    if (initialSelectedPinSlug) {
      const match = initialPins.features.find(
        (item) => item.properties.slug === initialSelectedPinSlug
      );
      if (match) {
        return { x: match.properties.x, y: match.properties.y, zoom: 5.0, nonce: 1 };
      }
    }
    if (typeof window !== "undefined") {
      const atParam = new URLSearchParams(window.location.search).get("at");
      if (atParam) {
        const parts = atParam.split("_").map(Number);
        if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
          return {
            x: parts[0]!,
            y: parts[1]!,
            zoom: Math.min(Math.max(parts[2]!, 2), 8.5),
            nonce: 1,
          };
        }
      }
    }
    return null;
  });
  const [zoomCommand, setZoomCommand] = useState<{
    delta: number;
    nonce: number;
  } | null>(null);

  const allCategorySlugs = useMemo(
    () => categories.map((c) => c.slug),
    [categories]
  );

  /* Ensure category filter visibility defaults from config/categories.config.json */
  useEffect(() => {
    ensureCategoryDefaults(categories);
  }, [categories, ensureCategoryDefaults]);

  /* Sync telemetry auth token & record initial page_view */
  useEffect(() => {
    telemetry.setBearerToken(token);
  }, [token]);

  useEffect(() => {
    telemetry.track({ eventType: "page_view" });
  }, []);

  /* Collapse sidebar automatically on narrow viewports & hydrate URL params (?pin=, ?c=, ?at=) */
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
    const params = new URLSearchParams(window.location.search);
    const pinParam = initialSelectedPinSlug ?? params.get("pin");
    if (pinParam) {
      setSelectedPinSlug(pinParam);
    }

    const catsParam = params.get("c");
    if (catsParam) {
      const requested = catsParam
        .split(".")
        .map((s) => s.trim())
        .filter((s) => allCategorySlugs.includes(s));
      if (requested.length > 0) {
        setAllCategoriesVisible(allCategorySlugs, false);
        setAllCategoriesVisible(requested, true);
      }
    }

    const routeParam = params.get("route");
    if (routeParam) {
      const routeIds = routeParam
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0)
        .slice(0, 60);
      if (routeIds.length > 0) {
        void mapApi
          .planStreetRoute({
            pinIds: routeIds,
            optimizeOrder: false,
          })
          .then((result) => {
            if (result.stops.length > 0) {
              setActiveRoute({
                id: `shared-${Date.now()}`,
                label: "Rota Compartilhada",
                data: result,
              });
            }
          })
          .catch(() => {
            /* Ignore invalid shared route IDs */
          });
      }
    }
  }, [
    initialSelectedPinSlug,
    allCategorySlugs,
    mapApi,
    setAllCategoriesVisible,
    setSelectedPinSlug,
    setSidebarOpen,
  ]);

  /* Auto-dismiss notification toast */
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => clearToast(), 4200);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  /* Show first-visit welcome modal asking whether to create an account or browse anonymously */
  useEffect(() => {
    if (typeof window === "undefined" || token) return;
    const timer = window.setTimeout(() => {
      try {
        const dismissed = window.localStorage.getItem(
          "gta6maps-welcome-dismissed-v1"
        );
        if (!dismissed && !useAuthStore.getState().token) {
          setWelcomeModalOpen(true);
        }
      } catch {
        /* Storage blocked (e.g. strict privacy mode) — show once per page load */
        if (!useAuthStore.getState().token) {
          setWelcomeModalOpen(true);
        }
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [token]);

  const dismissWelcomeModal = () => {
    setWelcomeModalOpen(false);
    try {
      window.localStorage.setItem("gta6maps-welcome-dismissed-v1", "1");
    } catch {
      /* Ignore storage quota/privacy errors */
    }
  };

  /* Global keyboard shortcuts: Cmd/Ctrl+K (Quick Search) and ESC (Close modals/drawers) */
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (event.key !== "Escape") return;
      if (welcomeModalOpen) {
        dismissWelcomeModal();
        return;
      }
      if (paletteOpen) {
        setPaletteOpen(false);
        return;
      }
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
        setOnlyRoutePins(false);
        return;
      }
      if (sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    welcomeModalOpen,
    paletteOpen,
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
      initialDataUpdatedAt: 0,
      staleTime: 10_000,
      refetchInterval: 15_000,
      refetchIntervalInBackground: false,
      refetchOnWindowFocus: true,
      retry: 1,
    });

  const allPins = liveCollection.features;

  const filteredPins = useMemo(() => {
    if (activeRoute && onlyRoutePins) {
      const routeIdSet = new Set(activeRoute.data.stops.map((s) => s.id));
      return allPins.filter((feature) => routeIdSet.has(feature.id));
    }

    const foundSet = new Set(foundPinIds);
    const qNorm = normalizeSearch(searchQuery);
    const defaultBySlug = new Map(
      categories.map((c) => [c.slug, c.defaultVisible])
    );

    return allPins.filter((feature) => {
      const p = feature.properties;
      if (selectedPinSlug && p.slug === selectedPinSlug) return true;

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
    activeRoute,
    onlyRoutePins,
    allPins,
    categories,
    foundPinIds,
    hideFound,
    onlyVideos,
    searchQuery,
    selectedPinSlug,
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
    } else if (!selectedPinSlug && window.location.pathname.startsWith("/mapa/")) {
      window.history.replaceState(null, "", "/");
    }
  }, [selectedFeature, selectedPinSlug]);

  const replanRouteByPinIds = async (
    nextPinIds: number[],
    label: string,
    optimizeOrder: boolean
  ) => {
    if (nextPinIds.length === 0) {
      setActiveRoute(null);
      setOnlyRoutePins(false);
      return;
    }
    setIsUpdatingRoute(true);
    try {
      const result = await mapApi.planStreetRoute({
        pinIds: nextPinIds,
        excludePinIds: foundPinIds,
        optimizeOrder,
      });
      const routeId = activeRoute?.id ?? `rt-${Date.now()}`;
      setActiveRoute({ id: routeId, label, data: result });
    } catch {
      showToast("error", "Não foi possível atualizar a rota pelas ruas.");
    } finally {
      setIsUpdatingRoute(false);
    }
  };

  const handleTraceRouteForCategory = async (
    categorySlug: string,
    categoryNamePt: string
  ) => {
    setIsUpdatingRoute(true);
    try {
      const result = await mapApi.planStreetRoute({
        categorySlug,
        excludePinIds: foundPinIds,
        maxStops: 25,
        optimizeOrder: true,
      });
      if (result.stopsCount === 0) {
        showToast(
          "info",
          `Todos os pontos de ${categoryNamePt} já foram concluídos!`
        );
        return;
      }
      const routeId = `rt-${Date.now()}`;
      setSelectedPinSlug(null);
      setActiveRoute({ id: routeId, label: categoryNamePt, data: result });
      telemetry.track({
        eventType: "route_started",
        categorySlug,
        routeId,
        metadata: { stopsCount: result.stopsCount },
      });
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
        `Rota pelas ruas traçada: ${result.stopsCount} paradas em ${categoryNamePt}.`
      );
    } catch {
      showToast("error", "Não foi possível calcular a rota agora.");
    } finally {
      setIsUpdatingRoute(false);
    }
  };

  const handleAddStopToRoute = async (pinId: number) => {
    const currentIds = activeRoute?.data.stops.map((s) => s.id) ?? [];
    if (currentIds.includes(pinId)) {
      showToast("info", "Este local já está na rota ativa.");
      return;
    }
    const nextIds = [...currentIds, pinId];
    const nextLabel = activeRoute?.label ?? "Rota Personalizada";
    setSelectedPinSlug(null);
    telemetry.track({
      eventType: "route_stop_added",
      routeId: activeRoute?.id ?? null,
      metadata: { pinId },
    });
    await replanRouteByPinIds(nextIds, nextLabel, false);
    showToast("success", "Parada adicionada à rota.");
  };

  const handleMoveRouteStop = async (fromIndex: number, toIndex: number) => {
    if (!activeRoute) return;
    const ids = activeRoute.data.stops.map((s) => s.id);
    if (
      fromIndex < 0 ||
      fromIndex >= ids.length ||
      toIndex < 0 ||
      toIndex >= ids.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const copy = [...ids];
    const [moved] = copy.splice(fromIndex, 1);
    if (moved === undefined) return;
    copy.splice(toIndex, 0, moved);
    telemetry.track({
      eventType: "route_reordered",
      routeId: activeRoute.id,
      metadata: { fromIndex, toIndex },
    });
    await replanRouteByPinIds(copy, activeRoute.label, false);
  };

  const handleRemoveRouteStop = async (pinId: number) => {
    if (!activeRoute) return;
    const remaining = activeRoute.data.stops
      .map((s) => s.id)
      .filter((id) => id !== pinId);
    await replanRouteByPinIds(remaining, activeRoute.label, false);
  };

  const handleOptimizeActiveRoute = async () => {
    if (!activeRoute) return;
    const ids = activeRoute.data.stops.map((s) => s.id);
    await replanRouteByPinIds(ids, activeRoute.label, true);
    showToast("success", "Ordem otimizada pelo menor trajeto nas ruas!");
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
    telemetry.track({
      eventType: "marker_personal_created",
      x: pendingNoteCoords.x,
      y: pendingNoteCoords.y,
    });
    setPendingNoteCoords(null);
    setNoteTitleInput("");
    setNoteBodyInput("");
    showToast("success", "Marcador pessoal salvo.");
  };

  const handleSubmitPublicPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingNoteCoords) return;
    if (!token) {
      setPendingNoteCoords(null);
      setAuthModalOpen(true);
      telemetry.track({ eventType: "auth_modal_open", metadata: { source: "new_pin" } });
      showToast("info", "Entre na sua conta para sugerir um novo pino.");
      return;
    }
    setIsSubmittingPin(true);
    try {
      const res = await mapApi.submitNewPin(
        {
          titlePt: noteTitleInput.trim(),
          categorySlug: newPinCategory,
          regionSlug: newPinRegion,
          descriptionPt: noteBodyInput.trim() || null,
          x: pendingNoteCoords.x,
          y: pendingNoteCoords.y,
        },
        token
      );
      telemetry.track({
        eventType: "marker_public_submitted",
        categorySlug: newPinCategory,
        regionSlug: newPinRegion,
        x: pendingNoteCoords.x,
        y: pendingNoteCoords.y,
      });
      setPendingNoteCoords(null);
      setNoteTitleInput("");
      setNoteBodyInput("");
      if (res.status === "published") {
        await queryClient.invalidateQueries({ queryKey: ["public-pins"] });
        showToast("success", "Novo pino publicado diretamente no mapa!");
      } else {
        showToast("success", "Novo pino enviado para análise.");
      }
    } catch (err) {
      const normalized = ErrorMapper.normalize(err, t);
      showToast("error", normalized.message);
    } finally {
      setIsSubmittingPin(false);
    }
  };

  const handleAuthenticated = (
    loginData: LoginResponseDto,
    cloudIds: number[]
  ) => {
    setAuthModalOpen(false);
    if (
      loginData.user.preferredLanguage === "pt-BR" ||
      loginData.user.preferredLanguage === "en-US"
    ) {
      setLanguage(loginData.user.preferredLanguage);
    }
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
    showToast("info", "Sessão encerrada.");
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
        routeLineCoordinates={activeRoute?.data.lineCoordinates ?? []}
        routeStops={activeRoute?.data.stops ?? []}
        customNotes={customNotes}
        flyTarget={flyTarget}
        zoomCommand={zoomCommand}
        onSelectPin={(slug) => {
          setSelectedPinSlug(slug);
          const hit = allPins.find((p) => p.properties.slug === slug);
          if (hit) {
            trackBehavior({
              pinSlug: slug,
              categorySlug: hit.properties.categorySlug,
              regionSlug: hit.properties.regionSlug,
            });
            telemetry.track({
              eventType: "pin_view",
              pinSlug: slug,
              categorySlug: hit.properties.categorySlug,
              regionSlug: hit.properties.regionSlug,
              x: hit.properties.x,
              y: hit.properties.y,
            });
          }
        }}
        onAddPersonalNoteAt={(coords) => {
          setPendingNoteCoords(coords);
          setNoteTitleInput("");
          setNoteBodyInput("");
        }}
        onRemovePersonalNote={(id) => {
          removeCustomNote(id);
          showToast("info", "Marcador pessoal removido.");
        }}
        draftPinCoords={pendingNoteCoords}
        onChangeDraftPinCoords={setPendingNoteCoords}
      />

      {/* Left Floating Navigation & Filters Sidebar */}
      <MapSidebar
        appConfig={appConfig}
        themeConfig={themeConfig}
        categories={categories}
        regions={regions}
        allPins={allPins}
        foundPinIds={foundPinIds}
        isLoadingPins={isFetching}
        onJumpRegion={(region) => {
          trackBehavior({ regionSlug: region.slug });
          setFlyTarget({
            x: region.centerX,
            y: region.centerY,
            zoom: region.defaultZoom,
            nonce: Date.now(),
          });
        }}
        onTraceRouteForCategory={(slug, label) => {
          trackBehavior({ categorySlug: slug });
          void handleTraceRouteForCategory(slug, label);
        }}
        onOpenCommandPalette={() => setPaletteOpen(true)}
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
        onLogout={() => void handleLogout()}
        onOpenNewMarkerModal={() => {
          setPendingNoteCoords({
            x: Math.round(mapConfig.initialView.centerX),
            y: Math.round(mapConfig.initialView.centerY),
          });
          setMarkerModalTab("public");
          setNoteTitleInput("");
          setNoteBodyInput("");
        }}
      />

      {/* GTA 6 Auto-Hide Top Bar (Hover top edge on desktop, clean pill on mobile) */}
      <GtaTopBar
        activeTab="map"
        autoHide
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      {/* Right-Side Dedicated Active Street Route Drawer (Hidden while inspecting a pin) */}
      {activeRoute && !selectedFeature && (
        <RoutePlannerDrawer
          label={activeRoute.label}
          route={activeRoute.data}
          foundPinIds={foundPinIds}
          allPins={allPins}
          onlyRoutePins={onlyRoutePins}
          isUpdating={isUpdatingRoute}
          onToggleOnlyRoutePins={setOnlyRoutePins}
          onToggleFound={(pinId) => void togglePin(pinId)}
          onFocusStop={(stop) => {
            setFlyTarget({
              x: stop.x,
              y: stop.y,
              zoom: 5.2,
              nonce: Date.now(),
            });
          }}
          onMoveStop={(fromIdx, toIdx) => void handleMoveRouteStop(fromIdx, toIdx)}
          onRemoveStop={(pinId) => void handleRemoveRouteStop(pinId)}
          onAddStop={(pinId) => void handleAddStopToRoute(pinId)}
          onOptimizeOrder={() => void handleOptimizeActiveRoute()}
          onClose={() => {
            const doneCount = activeRoute.data.stops.filter((s) =>
              foundPinIds.includes(s.id)
            ).length;
            telemetry.track({
              eventType:
                doneCount >= activeRoute.data.stops.length &&
                activeRoute.data.stops.length > 0
                  ? "route_completed"
                  : "route_abandoned",
              routeId: activeRoute.id,
              metadata: {
                doneCount,
                totalStops: activeRoute.data.stops.length,
              },
            });
            setActiveRoute(null);
            setOnlyRoutePins(false);
          }}
        />
      )}

      {/* Global Quick Search Palette (Cmd/Ctrl+K) */}
      <CommandPalette
        open={paletteOpen}
        allPins={allPins}
        foundPinIds={foundPinIds}
        categories={categories}
        regions={regions}
        behaviorProfile={behaviorProfile}
        onClose={() => setPaletteOpen(false)}
        onSelectPin={(pin, query) => {
          trackBehavior({
            query,
            pinSlug: pin.properties.slug,
            categorySlug: pin.properties.categorySlug,
            regionSlug: pin.properties.regionSlug,
          });
          setSelectedPinSlug(pin.properties.slug);
          setFlyTarget({
            x: pin.properties.x,
            y: pin.properties.y,
            zoom: 5.2,
            nonce: Date.now(),
          });
        }}
        onAddPinToRoute={(pinId) => void handleAddStopToRoute(pinId)}
        onJumpRegion={(region, query) => {
          trackBehavior({ query, regionSlug: region.slug });
          setFlyTarget({
            x: region.centerX,
            y: region.centerY,
            zoom: region.defaultZoom,
            nonce: Date.now(),
          });
        }}
        onFocusCategory={(catSlug, query) => {
          trackBehavior({ query, categorySlug: catSlug });
          setAllCategoriesVisible(allCategorySlugs, false);
          setAllCategoriesVisible([catSlug], true);
        }}
      />

      {/* Floating Non-Blocking New Marker Panel (Map stays 100% interactive to drag/click pin) */}
      {pendingNoteCoords && (
        <aside
          role="dialog"
          aria-label="Novo Marcador"
          className="fixed right-3 bottom-3 z-40 max-h-[85dvh] w-[calc(100vw-1.5rem)] max-w-[368px] overflow-y-auto rounded-lg border border-sky-400/40 bg-[#141026]/96 text-white shadow-2xl backdrop-blur-xl md:top-16 md:bottom-auto"
        >
          <div className="w-full overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/15 bg-gradient-to-br from-[#1b1533] via-[#31235c] to-[#4d358c] px-4 py-3">
              <div>
                <h2 className="font-gta text-lg font-extrabold tracking-wider text-white uppercase">
                  Novo Marcador
                </h2>
                <p className="font-mono text-[11px] text-sky-300">
                  X: {Math.round(pendingNoteCoords.x)} • Y:{" "}
                  {Math.round(pendingNoteCoords.y)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingNoteCoords(null)}
                aria-label="Fechar"
                className="cursor-pointer rounded border border-white/20 bg-black/25 p-1.5 text-white/85 transition hover:bg-white hover:text-[#141026]"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="p-4">
              <div className="mb-3 rounded border border-sky-400/30 bg-sky-400/10 px-3 py-2 text-[11px] text-sky-200">
                Arraste o <strong>pino azul</strong> no mapa ou clique no local exato para posicionar.
              </div>

              <div className="mb-3 grid grid-cols-2 rounded border border-white/15 bg-black/30 p-0.5">
                <button
                  type="button"
                  onClick={() => setMarkerModalTab("personal")}
                  className={`font-gta cursor-pointer rounded-sm py-2 text-xs font-bold tracking-wider uppercase transition ${markerModalTab === "personal"
                    ? "bg-white text-[#141026]"
                    : "text-white/65 hover:text-white"
                    }`}
                >
                  Marcador Pessoal
                </button>
                <button
                  type="button"
                  onClick={() => setMarkerModalTab("public")}
                  className={`font-gta cursor-pointer rounded-sm py-2 text-xs font-bold tracking-wider uppercase transition ${markerModalTab === "public"
                    ? "bg-white text-[#141026]"
                    : "text-white/65 hover:text-white"
                    }`}
                >
                  {isAdminDirect ? "Publicar Pino" : "Sugerir Novo Pino"}
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  if (markerModalTab === "personal") {
                    handleSavePersonalNote(e);
                  } else {
                    void handleSubmitPublicPin(e);
                  }
                }}
                className="flex flex-col gap-3"
              >
                <div>
                  <label className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase">
                    Nome do local
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    autoFocus
                    value={noteTitleInput}
                    onChange={(e) => setNoteTitleInput(e.target.value)}
                    placeholder={
                      markerModalTab === "personal"
                        ? "Ex.: Carro raro / Voltar depois"
                        : "Ex.: Bar Ocean View"
                    }
                    className="h-9 w-full rounded border border-white/20 bg-black/35 px-3 text-xs text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                  />
                </div>

                {markerModalTab === "public" && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase">
                        Categoria
                      </label>
                      <select
                        value={newPinCategory}
                        onChange={(e) => setNewPinCategory(e.target.value)}
                        className="h-9 w-full rounded border border-white/20 bg-[#1b1533] px-2.5 text-xs text-white focus:border-white focus:outline-none"
                      >
                        {categories.map((cat) => (
                          <option key={cat.slug} value={cat.slug}>
                            {cat.namePt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase">
                        Região
                      </label>
                      <select
                        value={newPinRegion}
                        onChange={(e) => setNewPinRegion(e.target.value)}
                        className="h-9 w-full rounded border border-white/20 bg-[#1b1533] px-2.5 text-xs text-white focus:border-white focus:outline-none"
                      >
                        {regions.map((reg) => (
                          <option key={reg.slug} value={reg.slug}>
                            {reg.namePt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase">
                      Coordenada X
                    </label>
                    <input
                      type="number"
                      value={Math.round(pendingNoteCoords.x)}
                      onChange={(e) =>
                        setPendingNoteCoords({
                          ...pendingNoteCoords,
                          x: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 w-full rounded border border-white/20 bg-black/35 px-2.5 font-mono text-xs text-white focus:border-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase">
                      Coordenada Y
                    </label>
                    <input
                      type="number"
                      value={Math.round(pendingNoteCoords.y)}
                      onChange={(e) =>
                        setPendingNoteCoords({
                          ...pendingNoteCoords,
                          y: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 w-full rounded border border-white/20 bg-black/35 px-2.5 font-mono text-xs text-white focus:border-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase">
                    Descrição (opcional)
                  </label>
                  <textarea
                    rows={3}
                    value={noteBodyInput}
                    onChange={(e) => setNoteBodyInput(e.target.value)}
                    placeholder={
                      markerModalTab === "personal"
                        ? "Anotação visível só para você..."
                        : "Como achar, detalhes do local..."
                    }
                    className="w-full rounded border border-white/20 bg-black/35 p-2.5 text-xs text-white placeholder:text-white/35 focus:border-white focus:outline-none"
                  />
                </div>

                <p className="text-[11px] text-white/55">
                  {markerModalTab === "personal"
                    ? "Salvo apenas no seu navegador."
                    : isAdminDirect
                      ? "Modo Administrador: entra direto no mapa agora, sem moderação e sem @usuário."
                      : "O pino será enviado para a fila de moderação antes de aparecer para todos."}
                </p>

                <button
                  type="submit"
                  disabled={isSubmittingPin}
                  className="font-gta h-10 cursor-pointer rounded bg-white text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200 disabled:opacity-60"
                >
                  {isSubmittingPin
                    ? "Publicando..."
                    : markerModalTab === "personal"
                      ? "Salvar Marcador Pessoal"
                      : isAdminDirect
                        ? "Publicar no Mapa"
                        : "Enviar para Análise"}
                </button>
              </form>
            </div>
          </div>
        </aside>
      )}

      {/* Pin Detail & Lazy Video Drawer / Mobile Bottom Sheet */}
      <PinDetailDrawer
        selectedFeature={selectedFeature}
        allPins={allPins}
        foundPinIds={foundPinIds}
        providersConfig={videoProviders}
        onClose={() => setSelectedPinSlug(null)}
        onToggleFound={(pinId) => void togglePin(pinId)}
        onSelectPin={(pin) => {
          setSelectedPinSlug(pin.properties.slug);
          setFlyTarget({
            x: pin.properties.x,
            y: pin.properties.y,
            zoom: 5.2,
            nonce: Date.now(),
          });
        }}
        onAddToRoute={(pinId) => void handleAddStopToRoute(pinId)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onNotify={showToast}
      />

      {/* First-Visit Welcome Modal (Create Account vs Anonymous) */}
      <WelcomeGuestModal
        open={welcomeModalOpen && !token}
        onCreateAccount={() => {
          dismissWelcomeModal();
          setAuthModalTab("register");
          setAuthModalOpen(true);
        }}
        onLogin={() => {
          dismissWelcomeModal();
          setAuthModalTab("login");
          setAuthModalOpen(true);
        }}
        onContinueAnonymous={dismissWelcomeModal}
      />

      {/* Optional Login / Register Modal */}
      <AuthModal
        key={authModalTab}
        open={authModalOpen}
        initialTab={authModalTab}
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
          className={`fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border px-4 py-2 text-xs font-semibold shadow-2xl backdrop-blur-xl ${toast.kind === "error"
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
