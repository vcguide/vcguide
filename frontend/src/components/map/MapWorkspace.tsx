"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, MapPin, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AuthModal } from "@/components/auth/AuthModal";
import { GuestAccountNudge } from "@/components/auth/GuestAccountNudge";
import { SyncProgressDialog } from "@/components/auth/SyncProgressDialog";
import { WelcomeGuestModal } from "@/components/auth/WelcomeGuestModal";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { CommandPalette } from "@/components/map/CommandPalette";
import { FilterOnboardingHint } from "@/components/map/FilterOnboardingHint";
import { HomeEditorialGuide } from "@/components/map/HomeEditorialGuide";
import { MapControls } from "@/components/map/MapControls";
import { MapSidebar } from "@/components/map/MapSidebar";
import { NeighborhoodDrawer } from "@/components/map/NeighborhoodDrawer";
import { NewMarkerDrawer } from "@/components/map/NewMarkerDrawer";
import {
  buildPinCanonicalPath,
  PinDetailDrawer,
} from "@/components/map/PinDetailDrawer";
import { RoutePlannerDrawer } from "@/components/map/RoutePlannerDrawer";
import { MapShellSkeleton } from "@/components/skeletons/MapShellSkeleton";
import { useTranslation } from "@/context/TranslationContext";
import { BASEMAP_PALETTES } from "@/data/leonidaStyle";
import { unprojectPlanarIdentityToPoint } from "@/data/planarProjection";
import {
  loadBehaviorProfile,
  matchesPinSearchQuery,
  normalizeSearchText,
  recordAffinityInteraction,
  saveBehaviorProfile,
  type SearchBehaviorProfile,
} from "@/data/searchRecommender";
import { useChecklistController } from "@/hooks/useChecklistController";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useMapKeyboardShortcuts } from "@/hooks/useMapKeyboardShortcuts";
import { useRouteController } from "@/hooks/useRouteController";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { authApi, checklistApi, mapApi } from "@/services/api/clients";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";
import {
  parseBoolFilterParam,
  parseMultiFilterParam,
  parseSingleFilterParam,
  syncUrlSearchParams,
} from "@/utils/urlFilters";
import type {
  AppConfigDto,
  CategoryConfigItemDto,
  LoginResponseDto,
  MapConfigDto,
  NeighborhoodGeoJsonCollectionDto,
  PinFeatureCollectionDto,
  PinFeatureDto,
  PinRarityMapDto,
  RegionConfigItemDto,
  ThemeConfigDto,
  VideoProvidersConfigDto,
} from "@/types/config";

const LeonidaMap = dynamic(() => import("@/components/map/LeonidaMap"), {
  ssr: false,
  loading: () => <MapShellSkeleton />,
});

const EMPTY_FOUND_IDS: number[] = [];

interface MapWorkspaceProps {
  appConfig: AppConfigDto;
  themeConfig: ThemeConfigDto;
  mapConfig: MapConfigDto;
  regions: RegionConfigItemDto[];
  categories: CategoryConfigItemDto[];
  videoProviders: VideoProvidersConfigDto;
  initialPins?: PinFeatureCollectionDto;
  initialNeighborhoods?: NeighborhoodGeoJsonCollectionDto;
  initialSelectedPinFeature?: PinFeatureDto | null;
  initialTotalPinsCount?: number;
  initialSelectedPinSlug?: string | null;
  showEditorialGuide?: boolean;
}

export function MapWorkspace({
  appConfig,
  themeConfig,
  mapConfig,
  regions,
  categories,
  videoProviders,
  initialPins,
  initialNeighborhoods,
  initialSelectedPinFeature = null,
  initialTotalPinsCount,
  initialSelectedPinSlug = null,
  showEditorialGuide = false,
}: MapWorkspaceProps) {
  const { setLanguage, t } = useTranslation();
  const queryClient = useQueryClient();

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
  const pinFilterMode = useMapStore((s) => s.pinFilterMode);
  const clusterPins = useMapStore((s) => s.clusterPins);
  const selectedNeighborhoodSlug = useMapStore(
    (s) => s.selectedNeighborhoodSlug
  );
  const setSelectedNeighborhoodSlug = useMapStore(
    (s) => s.setSelectedNeighborhoodSlug
  );
  const searchQuery = useMapStore((s) => s.searchQuery);
  const setSearchQuery = useMapStore((s) => s.setSearchQuery);
  const searchExcludedCategories = useMapStore(
    (s) => s.searchExcludedCategories
  );
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 150);
  const setPinFilterMode = useMapStore((s) => s.setPinFilterMode);
  const setHideFound = useMapStore((s) => s.setHideFound);
  const setOnlyVideos = useMapStore((s) => s.setOnlyVideos);
  const selectedPinSlug = useMapStore((s) => s.selectedPinSlug);
  const setSelectedPinSlug = useMapStore((s) => s.setSelectedPinSlug);
  const activeBasemap = useMapStore((s) => s.activeBasemap);
  const sidebarOpen = useMapStore((s) => s.sidebarOpen);
  const setSidebarOpen = useMapStore((s) => s.setSidebarOpen);

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const storedRole = useAuthStore((s) => s.role);
  const effectiveRole = storedRole ?? user?.role ?? null;
  const effectivePermissions = effectiveRole?.permissions ?? [];
  const isAdminDirect = Boolean(
    isAuthenticated &&
      effectiveRole &&
      (effectivePermissions.includes("*") ||
        effectivePermissions.includes("pins:publish") ||
        (effectivePermissions.length === 0 && (effectiveRole.weight ?? 0) >= 80))
  );
  const setSyncMode = useAuthStore((s) => s.setSyncMode);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"login" | "register">(
    "login"
  );
  const [welcomeModalOpen, setWelcomeModalOpen] = useState(false);
  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const [hasUserAction, setHasUserAction] = useState(false);
  const [syncDialogOpen, setSyncDialogOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cloudCountSnapshot, setCloudCountSnapshot] = useState(0);
  const [behaviorProfile, setBehaviorProfile] = useState<SearchBehaviorProfile>(
    () => loadBehaviorProfile()
  );

  const trackBehavior = useCallback(
    (input: {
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
    },
    []
  );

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

  const [previewPin, setPreviewPin] = useState<{
    x: number;
    y: number;
    title: string;
    category?: string;
  } | null>(() => {
    if (typeof window === "undefined") return null;
    const sp = new URLSearchParams(window.location.search);
    const atParam = sp.get("at");
    const previewTitle = sp.get("previewTitle")?.trim();
    if (!atParam || !previewTitle) return null;
    const parts = atParam.split("_").map(Number);
    if (parts.length !== 3 || !parts.every((n) => Number.isFinite(n))) {
      return null;
    }
    const previewCat = sp.get("previewCat")?.trim();
    return {
      x: parts[0]!,
      y: parts[1]!,
      title: previewTitle.slice(0, 120),
      ...(previewCat ? { category: previewCat.slice(0, 80) } : {}),
    };
  });

  const [flyTarget, setFlyTarget] = useState<{
    x: number;
    y: number;
    zoom: number;
    nonce: number;
  } | null>(() => {
    const pinSlugParam =
      initialSelectedPinSlug ??
      (typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("pin")
        : null);
    if (pinSlugParam) {
      const match =
        initialPins?.features.find(
          (item) => item.properties.slug === pinSlugParam
        ) ??
        (initialSelectedPinFeature?.properties.slug === pinSlugParam
          ? initialSelectedPinFeature
          : undefined);
      if (match) {
        return {
          x: match.properties.x,
          y: match.properties.y,
          zoom: 5.6,
          nonce: 1,
        };
      }
    }
    if (typeof window !== "undefined") {
      const searchParams = new URLSearchParams(window.location.search);
      const atParam = searchParams.get("at");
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
      const bairroParam =
        searchParams.get("bairro") ?? searchParams.get("neighborhood");
      if (bairroParam && initialNeighborhoods) {
        const matchNbh = initialNeighborhoods.features.find(
          (n) => n.properties.slug === bairroParam
        );
        if (matchNbh) {
          const [lon, lat] = matchNbh.properties.centerCoordinates;
          const worldPt = unprojectPlanarIdentityToPoint(
            lon,
            lat,
            mapConfig.bounds,
            mapConfig.planarExtent
          );
          return { x: worldPt.x, y: worldPt.y, zoom: 4.5, nonce: 1 };
        }
      }
    }
    return null;
  });
  const pendingDeepLinkPinSlugRef = useRef<string | null>(
    initialSelectedPinSlug
  );
  const pendingNeighborhoodSlugRef = useRef<string | null>(null);
  const [zoomCommand, setZoomCommand] = useState<{
    delta: number;
    nonce: number;
  } | null>(null);

  const focusCoords = useCallback((x: number, y: number, zoom = 5.2) => {
    setFlyTarget({ x, y, zoom, nonce: Date.now() });
  }, []);

  const clearSelectedPin = useCallback(
    () => setSelectedPinSlug(null),
    [setSelectedPinSlug]
  );

  const {
    activeRoute,
    onlyRoutePins,
    setOnlyRoutePins,
    isUpdatingRoute,
    handleTraceRouteForCategory,
    handleTraceRouteForPins,
    handleAddStopToRoute,
    handleMoveRouteStop,
    handleRemoveRouteStop,
    handleOptimizeActiveRoute,
    clearRoute,
    hydrateSharedRoute,
  } = useRouteController({
    foundPinIds,
    onClearSelectedPin: clearSelectedPin,
    onFocusCoords: focusCoords,
    onNotify: showToast,
  });

  const allCategorySlugs = useMemo(
    () => categories.map((c) => c.slug),
    [categories]
  );
  const essentialCategorySlugs = useMemo(
    () => categories.filter((c) => c.defaultVisible).map((c) => c.slug),
    [categories]
  );
  const collectibleCategorySlugs = useMemo(
    () =>
      categories
        .filter((c) => c.groupKey === "collectibles")
        .map((c) => c.slug),
    [categories]
  );
  const setAllCategoriesVisibleAction = setAllCategoriesVisible;
  void setAllCategoriesVisibleAction;
  const allCategorySlugSet = useMemo(
    () => new Set(allCategorySlugs),
    [allCategorySlugs]
  );
  const initialMapUrlSnapshotRef = useRef<string | null>(null);

  useEffect(() => {
    ensureCategoryDefaults(categories);
  }, [categories, ensureCategoryDefaults]);

  useEffect(() => {
    telemetry.track({ eventType: "page_view" });
  }, []);

  /* Coordinate TemporaryAnnouncementModal and WelcomeGuestModal */
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onAnnouncementVisibility = (ev: Event) => {
      const detail = (ev as CustomEvent<{ open?: boolean }>).detail;
      setAnnouncementOpen(Boolean(detail?.open));
    };
    window.addEventListener(
      "vcguide:announcement-visibility",
      onAnnouncementVisibility
    );
    return () =>
      window.removeEventListener(
        "vcguide:announcement-visibility",
        onAnnouncementVisibility
      );
  }, []);

  /* Prevent WelcomeGuestModal and CookieConsentBanner from overlapping */
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("gta6maps:welcome-visibility", {
        detail: { open: welcomeModalOpen && !isAuthenticated },
      })
    );
  }, [welcomeModalOpen, isAuthenticated]);

  /* Hydrate URL params (?pin=, ?c=, ?route=, ?auth=login|register) and mobile sidebar state */
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
    const url = new URL(window.location.href);
    const params = url.searchParams;
    const pinParam = initialSelectedPinSlug ?? params.get("pin");
    if (pinParam) {
      setSelectedPinSlug(pinParam);
      pendingDeepLinkPinSlugRef.current = pinParam;
    }

    let authTimer: number | undefined;
    const authParam = params.get("auth");
    if (
      (authParam === "login" || authParam === "register") &&
      !useAuthStore.getState().isAuthenticated
    ) {
      params.delete("auth");
      window.history.replaceState(
        null,
        "",
        `${url.pathname}${params.toString() ? `?${params.toString()}` : ""}`
      );
      authTimer = window.setTimeout(() => {
        setAuthModalTab(authParam);
        setAuthModalOpen(true);
      }, 0);
    }

    if (params.has("c")) {
      const requested = parseMultiFilterParam(
        params,
        ["c"],
        allCategorySlugSet,
        { allowDotSeparator: true }
      );
      if (requested.length > 0) {
        setAllCategoriesVisible(allCategorySlugs, false);
        setAllCategoriesVisible(requested, true);
      }
    }

    if (params.has("q")) {
      setSearchQuery(params.get("q") ?? "");
    }

    const modoParam = parseSingleFilterParam(
      params,
      ["modo", "mode"],
      new Set(["all", "trackable", "places"])
    );
    if (
      modoParam === "all" ||
      modoParam === "trackable" ||
      modoParam === "places"
    ) {
      setPinFilterMode(modoParam);
    }

    if (params.has("ocultar") || params.has("hide_found")) {
      setHideFound(parseBoolFilterParam(params, ["ocultar", "hide_found"]));
    }

    if (params.has("videos")) {
      setOnlyVideos(parseBoolFilterParam(params, ["videos"]));
    }

    const routeParam = params.get("route");
    const routeLabelParam = params.get("routeLabel");
    if (routeParam) {
      hydrateSharedRoute(routeParam, routeLabelParam);
    }

    const bairroParam = params.get("bairro") ?? params.get("neighborhood");
    if (bairroParam) {
      if (initialNeighborhoods) {
        const matchNbh = initialNeighborhoods.features.find(
          (n) => n.properties.slug === bairroParam
        );
        if (matchNbh) {
          setSelectedNeighborhoodSlug(matchNbh.properties.slug);
        }
      } else {
        pendingNeighborhoodSlugRef.current = bairroParam;
      }
    }

    return () => {
      if (authTimer !== undefined) {
        window.clearTimeout(authTimer);
      }
    };
  }, [
    initialSelectedPinSlug,
    initialNeighborhoods,
    allCategorySlugs,
    allCategorySlugSet,
    hydrateSharedRoute,
    setAllCategoriesVisible,
    setHideFound,
    setOnlyVideos,
    setPinFilterMode,
    setSearchQuery,
    setSelectedPinSlug,
    setSelectedNeighborhoodSlug,
    setSidebarOpen,
  ]);

  /* Sync active map filters to URL without clobbering /locais/<slug> or unrelated params */
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (
      window.location.pathname !== "/" &&
      !window.location.pathname.startsWith("/mapa/")
    ) {
      return;
    }

    const visibleList = allCategorySlugs.filter(
      (slug) => visibleCategories[slug] === true
    );
    const hasCustomCategories =
      visibleList.length > 0 && visibleList.length < allCategorySlugs.length;

    const snapshot = JSON.stringify({
      c: hasCustomCategories ? visibleList : [],
      q: debouncedSearchQuery.trim(),
      modo: pinFilterMode,
      ocultar: hideFound,
      videos: onlyVideos,
      bairro: selectedNeighborhoodSlug ?? "",
    });

    if (initialMapUrlSnapshotRef.current === null) {
      initialMapUrlSnapshotRef.current = snapshot;
      return;
    }
    if (snapshot === initialMapUrlSnapshotRef.current) return;

    syncUrlSearchParams({
      c: hasCustomCategories ? visibleList.join(",") : null,
      q: debouncedSearchQuery.trim() || null,
      modo: pinFilterMode !== "all" ? pinFilterMode : null,
      ocultar: hideFound ? "1" : null,
      videos: onlyVideos ? "1" : null,
      bairro: selectedNeighborhoodSlug || null,
    });
  }, [
    allCategorySlugs,
    visibleCategories,
    debouncedSearchQuery,
    pinFilterMode,
    hideFound,
    onlyVideos,
    selectedNeighborhoodSlug,
  ]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => clearToast(), 4200);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  const dismissWelcomeModal = useCallback(() => {
    setWelcomeModalOpen(false);
    try {
      window.localStorage.setItem("gta6maps-welcome-dismissed-v1", "1");
    } catch {
      /* Ignore storage quota/privacy errors */
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onOpenAuthEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: "login" | "register" }>).detail;
      ev.preventDefault();
      dismissWelcomeModal();
      setAuthModalTab(detail?.tab === "register" ? "register" : "login");
      setAuthModalOpen(true);
    };
    window.addEventListener("vcguide:open-auth", onOpenAuthEvent);
    return () =>
      window.removeEventListener("vcguide:open-auth", onOpenAuthEvent);
  }, [dismissWelcomeModal]);

  useMapKeyboardShortcuts({
    welcomeModalOpen,
    paletteOpen,
    hasDraftMarker: Boolean(pendingNoteCoords),
    syncDialogOpen,
    authModalOpen,
    selectedPinSlug,
    selectedNeighborhoodSlug,
    hasActiveRoute: Boolean(activeRoute),
    sidebarOpen,
    onDismissWelcome: dismissWelcomeModal,
    onTogglePalette: () => setPaletteOpen((prev) => !prev),
    onClosePalette: () => setPaletteOpen(false),
    onCancelDraftMarker: () => setPendingNoteCoords(null),
    onCloseSyncDialog: () => setSyncDialogOpen(false),
    onCloseAuthModal: () => setAuthModalOpen(false),
    onClearSelectedPin: clearSelectedPin,
    onClearSelectedNeighborhood: () => setSelectedNeighborhoodSlug(null),
    onClearActiveRoute: clearRoute,
    onCloseSidebar: () => setSidebarOpen(false),
  });

  const lastPinsHashRef = useRef<string | null>(null);

  const { data: liveCollection, isFetching } =
    useQuery<PinFeatureCollectionDto>({
      queryKey: ["public-pins"],
      queryFn: () => mapApi.getPins(),
      ...(initialPins && initialPins.features.length > 1
        ? { initialData: initialPins }
        : {}),
      staleTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    });

  const { data: neighborhoodsCollection } =
    useQuery<NeighborhoodGeoJsonCollectionDto>({
      queryKey: ["public-neighborhoods"],
      queryFn: () => mapApi.getNeighborhoods(),
      ...(initialNeighborhoods && initialNeighborhoods.features.length > 0
        ? { initialData: initialNeighborhoods }
        : {}),
      staleTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    });

  const { data: pinRarityData } = useQuery<PinRarityMapDto>({
    queryKey: ["public-pins-rarity"],
    queryFn: () => mapApi.getPinRarityMap(),
    staleTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const { data: catalogSummary } = useQuery({
    queryKey: ["catalog-summary"],
    queryFn: () => mapApi.getCatalogSummary(),
    staleTime: 15_000,
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  useEffect(() => {
    if (!catalogSummary?.pinsHash || !liveCollection) return;
    if (lastPinsHashRef.current === null) {
      lastPinsHashRef.current = catalogSummary.pinsHash;
      if (catalogSummary.totalPins !== liveCollection.totalCount) {
        void queryClient.invalidateQueries({ queryKey: ["public-pins"] });
      }
      return;
    }
    if (lastPinsHashRef.current !== catalogSummary.pinsHash) {
      lastPinsHashRef.current = catalogSummary.pinsHash;
      void queryClient.invalidateQueries({ queryKey: ["public-pins"] });
    }
  }, [catalogSummary, liveCollection, queryClient]);

  const allPins = useMemo(
    () =>
      liveCollection?.features ??
      initialPins?.features ??
      (initialSelectedPinFeature ? [initialSelectedPinFeature] : []),
    [liveCollection, initialPins, initialSelectedPinFeature]
  );

  const effectiveTotalPinsCount =
    allPins.length > 1
      ? allPins.length
      : (initialTotalPinsCount ?? allPins.length);

  useEffect(() => {
    const targetSlug = pendingNeighborhoodSlugRef.current;
    if (!targetSlug || !neighborhoodsCollection) return;
    const matchNbh = neighborhoodsCollection.features.find(
      (n) => n.properties.slug === targetSlug
    );
    pendingNeighborhoodSlugRef.current = null;
    if (!matchNbh) return;
    setSelectedNeighborhoodSlug(matchNbh.properties.slug);
    const [lon, lat] = matchNbh.properties.centerCoordinates;
    const worldPt = unprojectPlanarIdentityToPoint(
      lon,
      lat,
      mapConfig.bounds,
      mapConfig.planarExtent
    );
    focusCoords(worldPt.x, worldPt.y, 4.5);
  }, [neighborhoodsCollection, mapConfig, focusCoords, setSelectedNeighborhoodSlug]);

  useEffect(() => {
    const targetSlug = pendingDeepLinkPinSlugRef.current;
    if (!targetSlug || allPins.length === 0) return;
    const match = allPins.find((p) => p.properties.slug === targetSlug);
    if (!match) return;
    pendingDeepLinkPinSlugRef.current = null;
    focusCoords(match.properties.x, match.properties.y, 5.6);
  }, [allPins, focusCoords]);

  const handleTogglePinFound = useCallback(
    (pinId: number) => {
      const hit = allPins.find((p) => p.id === pinId);
      if (hit) {
        const wasFound = foundPinIds.includes(pinId);
        telemetry.track({
          eventType: wasFound ? "pin_unfound" : "pin_found",
          pinSlug: hit.properties.slug,
          categorySlug: hit.properties.categorySlug,
          regionSlug: hit.properties.regionSlug,
          x: hit.properties.x,
          y: hit.properties.y,
        });
      }
      void togglePin(pinId);
    },
    [allPins, foundPinIds, togglePin]
  );

  const hydratedRouteSlugsRef = useRef(false);
  useEffect(() => {
    if (hydratedRouteSlugsRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const slugsParam = params.get("routeSlugs");
    if (!slugsParam || allPins.length === 0) return;

    hydratedRouteSlugsRef.current = true;
    const idBySlug = new Map(allPins.map((p) => [p.properties.slug, p.id]));
    const resolvedIds = slugsParam
      .split(",")
      .map((s) => idBySlug.get(s.trim()))
      .filter((id): id is number => typeof id === "number" && id > 0);
    if (resolvedIds.length === 0) return;

    const routeLabel = params.get("routeLabel");
    hydrateSharedRoute(resolvedIds.join(","), routeLabel);
  }, [allPins, hydrateSharedRoute]);

  const activeFoundIdsForFilter = hideFound ? foundPinIds : EMPTY_FOUND_IDS;

  const filteredPins = useMemo(() => {
    if (activeRoute && onlyRoutePins) {
      const routeIdSet = new Set(activeRoute.data.stops.map((s) => s.id));
      return allPins.filter((feature) => routeIdSet.has(feature.id));
    }

    const foundSet = new Set(activeFoundIdsForFilter);
    const qNorm = normalizeSearchText(debouncedSearchQuery);
    const tokens = qNorm ? qNorm.split(" ").filter(Boolean) : [];
    const isSearchActive = tokens.length > 0;
    const excludedSearchSet = isSearchActive
      ? new Set(searchExcludedCategories)
      : null;
    const catExtraBySlug = new Map(
      categories.map((c) => [c.slug, `${c.nameEn} ${c.groupLabelEn ?? ""}`])
    );
    const defaultBySlug = new Map(
      categories.map((c) => [c.slug, c.defaultVisible])
    );

    return allPins.filter((feature) => {
      const p = feature.properties;
      if (selectedPinSlug && p.slug === selectedPinSlug) return true;

      if (pinFilterMode === "trackable" && p.isTrackable === false) return false;
      if (pinFilterMode === "places" && p.isTrackable !== false) return false;
      if (hideFound && foundSet.has(feature.id)) return false;
      if (onlyVideos && !p.hasVideo) return false;

      if (isSearchActive) {
        if (!matchesPinSearchQuery(feature, qNorm, tokens, catExtraBySlug.get(p.categorySlug))) {
          return false;
        }
        return !(excludedSearchSet?.has(p.categorySlug) ?? false);
      }

      const isCategoryEnabled =
        visibleCategories[p.categorySlug] ??
        defaultBySlug.get(p.categorySlug) ??
        true;

      return isCategoryEnabled;
    });
  }, [
    activeRoute,
    onlyRoutePins,
    allPins,
    categories,
    activeFoundIdsForFilter,
    pinFilterMode,
    hideFound,
    onlyVideos,
    debouncedSearchQuery,
    searchExcludedCategories,
    selectedPinSlug,
    visibleCategories,
  ]);

  const { totalTrackableCount, foundTrackableCount } = useMemo(() => {
    const foundSet = new Set(foundPinIds);
    let total = 0;
    let found = 0;
    for (const pin of allPins) {
      if (pin.properties.isTrackable !== false) {
        total += 1;
        if (foundSet.has(pin.id)) found += 1;
      }
    }
    return { totalTrackableCount: total, foundTrackableCount: found };
  }, [allPins, foundPinIds]);

  const selectedNeighborhoodFeature = useMemo(() => {
    if (!selectedNeighborhoodSlug || !neighborhoodsCollection) return null;
    return (
      neighborhoodsCollection.features.find(
        (n) => n.properties.slug === selectedNeighborhoodSlug
      ) ?? null
    );
  }, [selectedNeighborhoodSlug, neighborhoodsCollection]);

  const selectedFeature = useMemo(() => {
    if (!selectedPinSlug) return null;
    return (
      allPins.find((item) => item.properties.slug === selectedPinSlug) ?? null
    );
  }, [allPins, selectedPinSlug]);

  const lastTrackedPinSlugRef = useRef<string | null>(null);

  useEffect(() => {
    if (!selectedFeature) {
      lastTrackedPinSlugRef.current = null;
      return;
    }
    const slug = selectedFeature.properties.slug;
    if (lastTrackedPinSlugRef.current === slug) return;
    lastTrackedPinSlugRef.current = slug;
    telemetry.track({
      eventType: "pin_view",
      pinSlug: slug,
      categorySlug: selectedFeature.properties.categorySlug,
      regionSlug: selectedFeature.properties.regionSlug,
      x: selectedFeature.properties.x,
      y: selectedFeature.properties.y,
    });
  }, [selectedFeature]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (selectedFeature) {
      const nextPath = buildPinCanonicalPath(selectedFeature);
      const url = new URL(window.location.href);
      url.searchParams.delete("pin");
      const qs = url.searchParams.toString();
      const targetRelative = qs ? `${nextPath}?${qs}` : nextPath;
      const currentRelative = `${window.location.pathname}${window.location.search}`;
      if (currentRelative !== targetRelative) {
        window.history.replaceState(null, "", targetRelative);
      }
      document.title = `${selectedFeature.properties.titlePt} — Mapa Interativo GTA 6 | VC Guide`;
    } else if (!selectedPinSlug) {
      const url = new URL(window.location.href);
      const hadPinQuery = url.searchParams.has("pin");
      if (hadPinQuery) {
        url.searchParams.delete("pin");
      }
      if (window.location.pathname.startsWith("/mapa/") || hadPinQuery) {
        const qs = url.searchParams.toString();
        window.history.replaceState(null, "", qs ? `/?${qs}` : "/");
        document.title = "VC Guide — Mapa Interativo de Leonida (GTA 6)";
      }
    }
  }, [selectedFeature, selectedPinSlug]);

  const handleSavePersonalNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingNoteCoords) return;
    addCustomNote({
      title: noteTitleInput || t("ui.marker.tab_personal", "Marcador Pessoal"),
      note: noteBodyInput,
      x: pendingNoteCoords.x,
      y: pendingNoteCoords.y,
    });
    setHasUserAction(true);
    telemetry.track({
      eventType: "marker_personal_created",
      x: pendingNoteCoords.x,
      y: pendingNoteCoords.y,
    });
    setPendingNoteCoords(null);
    setNoteTitleInput("");
    setNoteBodyInput("");
    showToast("success", t("ui.map.personal_note_saved", "Marcador pessoal salvo."));
  };

  const handleSubmitPublicPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingNoteCoords) return;
    if (!isAuthenticated) {
      setPendingNoteCoords(null);
      setAuthModalOpen(true);
      telemetry.track({
        eventType: "auth_modal_open",
        metadata: { source: "new_pin" },
      });
      showToast(
        "info",
        t("ui.map.pin_auth_required", "Entre na sua conta para sugerir um novo pino.")
      );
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
        }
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
        showToast(
          "success",
          t("ui.map.pin_published", "Novo pino publicado diretamente no mapa!")
        );
      } else {
        showToast(
          "success",
          t("ui.map.pin_submitted_review", "Novo pino enviado para análise.")
        );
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
    showToast(
      "info",
      t("ui.map.welcome_toast", `Bem-vindo(a), @${loginData.user.username}!`, {
        username: loginData.user.username,
      })
    );
  };

  const handleConfirmSyncChoice = async (
    mode: "merge" | "replace_cloud" | "cloud_only" | "keep_local_only"
  ) => {
    if (!isAuthenticated) {
      setSyncDialogOpen(false);
      return;
    }

    if (mode === "keep_local_only") {
      setSyncMode("local_only", null);
      setSyncDialogOpen(false);
      showToast(
        "info",
        t("ui.map.local_kept_toast", "Progresso mantido apenas neste navegador.")
      );
      return;
    }

    try {
      const result = await checklistApi.syncChecklist(undefined, foundPinIds, mode);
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
    if (isAuthenticated) {
      try {
        await authApi.logout();
      } catch {
        /* Clear client session cleanly even if network session already expired */
      }
    }
    clearSession();
    showToast("info", t("ui.map.session_ended", "Sessão encerrada."));
  };

  const effectiveHighlightedNeighborhoodSlug =
    selectedNeighborhoodSlug ??
    selectedFeature?.properties.neighborhoodSlug ??
    null;

  return (
    <div className="h-[100dvh] w-full overflow-y-auto overscroll-y-contain bg-[#141026]">
      <GtaTopBar
        activeTab="map"
        hideMobileHeader
        mobileOpen={mobileNavOpen}
        onMobileOpenChange={setMobileNavOpen}
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      <main>
        <section
          aria-label={t("ui.map.title", "Mapa de Exploração")}
          className="relative h-[100dvh] w-full shrink-0 overflow-hidden overscroll-none select-none transition-colors duration-300 md:h-[calc(100dvh-45px)]"
          style={{
            backgroundColor:
              themeConfig.gradients.oceanWater ?? BASEMAP_PALETTES[activeBasemap].ocean,
          }}
        >
      <LeonidaMap
        mapConfig={mapConfig}
        themeConfig={themeConfig}
        regions={regions}
        categories={categories}
        neighborhoods={neighborhoodsCollection}
        filteredPins={filteredPins}
        foundPinIds={foundPinIds}
        selectedPinSlug={selectedPinSlug}
        selectedNeighborhoodSlug={effectiveHighlightedNeighborhoodSlug}
        activeBasemap={activeBasemap}
        clusterPins={clusterPins}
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
          }
        }}
        onSelectNeighborhood={(slug) => {
          setSelectedNeighborhoodSlug(slug);
          if (slug) {
            clearSelectedPin();
            telemetry.track({
              eventType: "neighborhood_opened",
              metadata: { neighborhoodSlug: slug },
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
          showToast(
            "info",
            t("ui.map.personal_note_removed", "Marcador pessoal removido.")
          );
        }}
        draftPinCoords={pendingNoteCoords}
        onChangeDraftPinCoords={setPendingNoteCoords}
        previewPin={previewPin}
      />

      {previewPin && (
        <div className="absolute top-16 left-1/2 z-30 flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 rounded-full border border-amber-400/50 bg-[#141026]/95 px-3.5 py-1.5 text-xs text-white shadow-2xl backdrop-blur-xl md:top-3">
          <MapPin className="size-3.5 shrink-0 text-amber-300" />
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-bold text-white">
              {previewPin.title}
            </span>
            {previewPin.category && (
              <span className="hidden rounded bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-200 sm:inline">
                {previewPin.category}
              </span>
            )}
            <span className="font-mono text-[10px] text-white/65">
              X:{Math.round(previewPin.x)} Y:{Math.round(previewPin.y)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPreviewPin(null)}
            aria-label={t("ui.map.close_preview", "Fechar prévia do local")}
            className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/75 hover:bg-white hover:text-[#141026]"
          >
            <X className="size-3" />
          </button>
        </div>
      )}

      <MapSidebar
        appConfig={appConfig}
        themeConfig={themeConfig}
        categories={categories}
        regions={regions}
        allPins={allPins}
        initialTotalPinsCount={effectiveTotalPinsCount}
        foundPinIds={foundPinIds}
        visiblePinsCount={filteredPins.length}
        isLoadingPins={isFetching}
        onJumpRegion={(region) => {
          trackBehavior({ regionSlug: region.slug });
          focusCoords(region.centerX, region.centerY, region.defaultZoom);
        }}
        onTraceRouteForCategory={(slug, label) => {
          setHasUserAction(true);
          trackBehavior({ categorySlug: slug });
          void handleTraceRouteForCategory(slug, label);
        }}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onOpenAuthModal={(tab) => {
          setAuthModalTab(tab ?? "login");
          setAuthModalOpen(true);
        }}
        onOpenMobileMenu={() => setMobileNavOpen(true)}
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
        onNotify={showToast}
      />

      <FilterOnboardingHint
        visiblePinsCount={filteredPins.length}
        totalPinsCount={effectiveTotalPinsCount}
        onSelectEssentials={() => {
          setAllCategoriesVisible(allCategorySlugs, false);
          setAllCategoriesVisible(essentialCategorySlugs, true);
        }}
        onSelectCollectibles={() => {
          setAllCategoriesVisible(allCategorySlugs, false);
          setAllCategoriesVisible(collectibleCategorySlugs, true);
        }}
        onSelectAll={() => setAllCategoriesVisible(allCategorySlugs, true)}
        onOpenFilters={() => setSidebarOpen(true)}
      />

      <MapControls
        visiblePinsCount={filteredPins.length}
        foundTrackableCount={foundTrackableCount}
        totalTrackableCount={totalTrackableCount || effectiveTotalPinsCount}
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
          focusCoords(
            mapConfig.initialView.centerX,
            mapConfig.initialView.centerY,
            mapConfig.initialView.zoom
          )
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

      {showEditorialGuide && (
        <button
          type="button"
          onClick={() => {
            document
              .getElementById("guia-leonida")
              ?.scrollIntoView({ behavior: "smooth" });
          }}
          className="font-gta absolute bottom-3 left-1/2 z-20 hidden -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-[#141026]/90 px-3.5 py-1.5 text-[11px] font-extrabold tracking-wider text-white/90 uppercase shadow-xl backdrop-blur-xl transition hover:border-sky-300 hover:bg-white hover:text-[#141026] md:inline-flex"
        >
          <BookOpen className="size-3.5 text-sky-300" />
          <span>
            {t("ui.home.editorial_jump", "Guia de Leonida & Sobre ↓")}
          </span>
        </button>
      )}

      {activeRoute && !selectedFeature && (
        <RoutePlannerDrawer
          label={activeRoute.label}
          route={activeRoute.data}
          foundPinIds={foundPinIds}
          allPins={allPins}
          onlyRoutePins={onlyRoutePins}
          isUpdating={isUpdatingRoute}
          onToggleOnlyRoutePins={setOnlyRoutePins}
          onToggleFound={handleTogglePinFound}
          onFocusStop={(stop) => focusCoords(stop.x, stop.y, 5.2)}
          onMoveStop={(fromIdx, toIdx) => void handleMoveRouteStop(fromIdx, toIdx)}
          onRemoveStop={(pinId) => void handleRemoveRouteStop(pinId)}
          onAddStop={(pinId) => void handleAddStopToRoute(pinId)}
          onOptimizeOrder={() => void handleOptimizeActiveRoute()}
          onClose={clearRoute}
        />
      )}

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
          focusCoords(pin.properties.x, pin.properties.y, 5.2);
        }}
        onAddPinToRoute={(pinId) => void handleAddStopToRoute(pinId)}
        onJumpRegion={(region, query) => {
          trackBehavior({ query, regionSlug: region.slug });
          focusCoords(region.centerX, region.centerY, region.defaultZoom);
        }}
        onFocusCategory={(catSlug, query) => {
          trackBehavior({ query, categorySlug: catSlug });
          setAllCategoriesVisible(allCategorySlugs, false);
          setAllCategoriesVisible([catSlug], true);
        }}
      />

      {pendingNoteCoords && (
        <NewMarkerDrawer
          coords={pendingNoteCoords}
          tab={markerModalTab}
          titleInput={noteTitleInput}
          bodyInput={noteBodyInput}
          categorySlug={newPinCategory}
          regionSlug={newPinRegion}
          categories={categories}
          regions={regions}
          isAdminDirect={isAdminDirect}
          isSubmitting={isSubmittingPin}
          onChangeCoords={setPendingNoteCoords}
          onChangeTab={setMarkerModalTab}
          onChangeTitle={setNoteTitleInput}
          onChangeBody={setNoteBodyInput}
          onChangeCategory={setNewPinCategory}
          onChangeRegion={setNewPinRegion}
          onSavePersonal={handleSavePersonalNote}
          onSubmitPublic={(e) => void handleSubmitPublicPin(e)}
          onClose={() => setPendingNoteCoords(null)}
        />
      )}

      {selectedNeighborhoodFeature && !selectedFeature && !activeRoute && (
        <NeighborhoodDrawer
          key={selectedNeighborhoodFeature.properties.slug}
          neighborhood={selectedNeighborhoodFeature}
          allNeighborhoods={neighborhoodsCollection?.features ?? []}
          categories={categories}
          pins={allPins}
          foundPinIds={foundPinIds}
          onClose={() => setSelectedNeighborhoodSlug(null)}
          onSelectNeighborhood={(slug) => setSelectedNeighborhoodSlug(slug)}
          onSelectPin={(pin) => {
            setSelectedPinSlug(pin.properties.slug);
            focusCoords(pin.properties.x, pin.properties.y, 5.4);
          }}
          onToggleFound={handleTogglePinFound}
          onTraceNeighborhoodRoute={(pinIds, label) => {
            telemetry.track({
              eventType: "neighborhood_route_started",
              metadata: {
                neighborhoodSlug: selectedNeighborhoodFeature.properties.slug,
                stopsCount: pinIds.length,
              },
            });
            void handleTraceRouteForPins(pinIds, label, true);
          }}
        />
      )}

      <PinDetailDrawer
        key={selectedFeature?.properties.slug ?? "none"}
        selectedFeature={selectedFeature}
        allPins={allPins}
        categories={categories}
        foundPinIds={foundPinIds}
        providersConfig={videoProviders}
        pinRarityPercent={
          selectedFeature && pinRarityData
            ? (pinRarityData.rarityByPinId[selectedFeature.id] ?? 0)
            : null
        }
        totalRarityPlayers={pinRarityData?.totalPlayers ?? 0}
        onClose={clearSelectedPin}
        onFocusPin={() => {
          if (selectedFeature) {
            focusCoords(selectedFeature.properties.x, selectedFeature.properties.y, 5.8);
          }
        }}
        onToggleFound={handleTogglePinFound}
        onSelectPin={(pin) => {
          setSelectedPinSlug(pin.properties.slug);
          focusCoords(pin.properties.x, pin.properties.y, 5.2);
        }}
        onSelectNeighborhood={(nbhSlug) => {
          clearSelectedPin();
          setSelectedNeighborhoodSlug(nbhSlug);
        }}
        onAddToRoute={(pinId) => void handleAddStopToRoute(pinId)}
        onTracePinsRoute={(pinIds, label) =>
          void handleTraceRouteForPins(pinIds, label, true)
        }
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onNotify={showToast}
      />

      <WelcomeGuestModal
        open={welcomeModalOpen && !isAuthenticated && !announcementOpen}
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

      <GuestAccountNudge
        foundCount={foundPinIds.length}
        hasUserAction={hasUserAction}
        suppressed={Boolean(
          isAuthenticated ||
            announcementOpen ||
            welcomeModalOpen ||
            authModalOpen ||
            selectedPinSlug ||
            pendingNoteCoords ||
            paletteOpen
        )}
        onCreateAccount={() => {
          setAuthModalTab("register");
          setAuthModalOpen(true);
        }}
      />

      <AuthModal
        key={authModalTab}
        open={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <SyncProgressDialog
        open={syncDialogOpen}
        username={user?.username ?? "jogador"}
        localCount={foundPinIds.length}
        cloudCount={cloudCountSnapshot}
        onConfirmChoice={handleConfirmSyncChoice}
        onNotify={showToast}
      />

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
        </section>

        {showEditorialGuide && (
          <HomeEditorialGuide
            regions={regions}
            categories={categories}
            totalPinsCount={effectiveTotalPinsCount}
          />
        )}
      </main>

      {showEditorialGuide && <GtaFooter />}
    </div>
  );
}
