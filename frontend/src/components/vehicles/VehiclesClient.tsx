"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  BadgeCheck,
  Camera,
  Car,
  Check,
  Film,
  Gauge,
  GitCompare,
  Heart,
  KeyRound,
  MapPin,
  NotebookPen,
  Pencil,
  Plus,
  Radio,
  RotateCcw,
  Route,
  Search,
  Sparkles,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AdminEntityEditorModal,
  type AdminEditorTarget,
} from "@/components/admin/AdminEntityEditorModal";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { PaginationBar } from "@/components/common/PaginationBar";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { BestCarForPanel } from "@/components/vehicles/BestCarForPanel";
import { FreeCarsPanel } from "@/components/vehicles/FreeCarsPanel";
import { AdSlot } from "@/components/monetization/AdSlot";
import { VehicleBuildsPanel } from "@/components/vehicles/VehicleBuildsPanel";
import { VehicleComparePanel } from "@/components/vehicles/VehicleComparePanel";
import { VehicleDetailModal } from "@/components/vehicles/VehicleDetailModal";
import { VehicleLocationsDirectoryPanel } from "@/components/vehicles/VehicleLocationsDirectoryPanel";
import { VehicleSubmitModal } from "@/components/vehicles/VehicleSubmitModal";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { vehicleApi } from "@/services/api/clients";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import {
  buildNoteScopeKey,
  getNoteScope,
  usePersonalNotesStore,
} from "@/store/usePersonalNotesStore";
import type {
  VehicleDto,
  VehicleMapLocationDto,
  VehiclesMetaDto,
} from "@/types/catalog";
import {
  canAdminEditClient,
  canAutoApproveClient,
} from "@/utils/staffPermissions";
import {
  parseBoolFilterParam,
  parseMultiFilterParam,
  parsePositiveIntParam,
  parseSingleFilterParam,
  serializeListParam,
  syncUrlSearchParams,
  toggleMultiFilterValue,
} from "@/utils/urlFilters";

export type VehicleViewMode =
  | "vehicles"
  | "builds"
  | "compare"
  | "best"
  | "free"
  | "locations";

const VIEW_MODES_SET = new Set<string>([
  "vehicles",
  "builds",
  "compare",
  "best",
  "free",
  "locations",
]);

interface VehiclesClientProps {
  initialMeta: VehiclesMetaDto;
  initialVehicles: VehicleDto[];
  initialMapLocations?: VehicleMapLocationDto[];
  initialClasses?: string[];
  initialViewMode?: VehicleViewMode;
  initialCompareIds?: string[];
  basePath?: string;
  seoHeading?: {
    title: string;
    subtitle: string;
  };
}

export function VehiclesClient({
  initialMeta,
  initialVehicles,
  initialMapLocations = [],
  initialClasses = [],
  initialViewMode = "vehicles",
  initialCompareIds,
  basePath = "/veiculos",
  seoHeading,
}: VehiclesClientProps) {
  const { language, t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const role = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const effectiveRole = role ?? user?.role ?? null;
  const effectivePermissions = effectiveRole?.permissions;
  const isStaffAutoApprove = canAutoApproveClient(
    effectivePermissions,
    "vehicles:moderate",
    effectiveRole
  );
  const canAdminEdit =
    isAuthenticated &&
    canAdminEditClient(effectivePermissions, "vehicles:moderate", effectiveRole);
  const notesByKey = usePersonalNotesStore((s) => s.notesByKey);
  const noteScope = getNoteScope(user?.id);

  const [viewMode, setViewMode] = useState<VehicleViewMode>(initialViewMode);
  const [query, setQuery] = useState("");
  const [selectedClasses, setSelectedClasses] =
    useState<string[]>(initialClasses);
  const [compareSlugs, setCompareSlugs] = useState<string[]>(() => {
    if (initialCompareIds && initialCompareIds.length > 0) {
      return initialCompareIds.slice(0, 3);
    }
    return initialVehicles.slice(0, 3).map((v) => v.slug);
  });
  const [onlyWaink, setOnlyWaink] = useState(false);
  const [onlyKeyCloner, setOnlyKeyCloner] = useState(false);
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [onlyWithNotes, setOnlyWithNotes] = useState(false);
  const [sort, setSort] = useState<"popular" | "speed" | "az">("popular");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const hasUserInteractedRef = useRef(false);
  const hasSelectionInteractedRef = useRef(false);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const handleSelectVehicle = (slug: string | null) => {
    hasSelectionInteractedRef.current = true;
    setSelectedSlug(slug);
  };
  const [busyId, setBusyId] = useState<number | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [adminEditTarget, setAdminEditTarget] =
    useState<AdminEditorTarget | null>(null);
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{
    kind: "success" | "info" | "error";
    text: string;
  } | null>(null);

  const allowedClassSet = useMemo(
    () => new Set(initialMeta.classes.map((c) => c.code)),
    [initialMeta.classes]
  );

  useUrlParamsHydration((params) => {
    const vehicleParam = params.get("vehicle")?.trim();
    if (vehicleParam) setSelectedSlug(vehicleParam);

    const tabParam = parseSingleFilterParam(
      params,
      ["aba", "tab"],
      VIEW_MODES_SET
    );
    if (tabParam && VIEW_MODES_SET.has(tabParam)) {
      setViewMode(tabParam as VehicleViewMode);
    }

    if (params.has("ids")) {
      const idsFromUrl = parseMultiFilterParam(params, ["ids"]);
      if (idsFromUrl.length > 0) {
        setCompareSlugs(idsFromUrl.slice(0, 3));
        if (!tabParam) {
          setViewMode("compare");
        }
      }
    }

    if (params.has("classe") || params.has("class")) {
      setSelectedClasses(
        parseMultiFilterParam(params, ["classe", "class"], allowedClassSet)
      );
    }
    if (params.has("q")) setQuery(params.get("q") ?? "");
    if (params.has("waink")) setOnlyWaink(parseBoolFilterParam(params, ["waink"]));
    if (params.has("cloner")) {
      setOnlyKeyCloner(parseBoolFilterParam(params, ["cloner"]));
    }
    if (params.has("garagem") || params.has("garage")) {
      setOnlyOwned(parseBoolFilterParam(params, ["garagem", "garage"]));
    }
    if (params.has("notas") || params.has("notes")) {
      setOnlyWithNotes(parseBoolFilterParam(params, ["notas", "notes"]));
    }

    const sortParam = parseSingleFilterParam(
      params,
      ["ordem", "sort"],
      new Set(["popular", "speed", "az"])
    );
    if (sortParam === "popular" || sortParam === "speed" || sortParam === "az") {
      setSort(sortParam);
    }

    const pageParam = parsePositiveIntParam(params, ["pagina", "page"], 1);
    if (pageParam > 1 || params.has("pagina") || params.has("page")) {
      setPage(pageParam);
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!hasUserInteractedRef.current) return;

    syncUrlSearchParams(
      {
        classe: serializeListParam(selectedClasses),
        class: null,
        q: query.trim() || null,
        waink: onlyWaink ? "1" : null,
        cloner: onlyKeyCloner ? "1" : null,
        garagem: onlyOwned ? "1" : null,
        notas: onlyWithNotes ? "1" : null,
        ordem: sort !== "popular" ? sort : null,
        sort: null,
        aba: viewMode !== "vehicles" ? viewMode : null,
        tab: null,
        ids:
          viewMode === "compare" && compareSlugs.length > 0
            ? compareSlugs.join(",")
            : null,
        pagina: page > 1 ? String(page) : null,
        page: null,
      },
      { basePathname: basePath }
    );

    const parts: string[] = [];
    if (viewMode === "builds") parts.push("Builds & Tuning");
    else if (viewMode === "compare") parts.push("Comparar");
    else if (viewMode === "best") parts.push("Melhor Carro Para");
    else if (viewMode === "free") parts.push("Carros Grátis");
    else if (viewMode === "locations") parts.push("Spawns & Oficinas");

    if (selectedClasses.length > 0) {
      parts.push(selectedClasses.map((c) => c.toUpperCase()).join(", "));
    }
    if (onlyWaink) parts.push("WAiNK");
    if (onlyKeyCloner) parts.push("Key Cloner");
    if (query.trim()) parts.push(`"${query.trim()}"`);

    document.title =
      parts.length > 0
        ? `Veículos ${parts.join(" • ")} — GTA 6 | VC Guide`
        : "Veículos, Spawns & Garagem em Leonida — GTA 6 | VC Guide";
  }, [
    selectedClasses,
    compareSlugs,
    query,
    onlyWaink,
    onlyKeyCloner,
    onlyOwned,
    onlyWithNotes,
    sort,
    viewMode,
    page,
    basePath,
  ]);

  const { data: vehiclesData } = useQuery({
    queryKey: ["vehicles-catalog"],
    queryFn: async () => {
      try {
        return await vehicleApi.listVehicles({ limit: 200 });
      } catch {
        return {
          vehicles: initialVehicles,
          totalCount: initialVehicles.length,
          pagination: {
            page: 1,
            limit: 200,
            total: initialVehicles.length,
            totalPages: 1,
            hasNext: false,
            hasPrev: false,
          },
        };
      }
    },
    initialData: {
      vehicles: initialVehicles,
      totalCount: initialVehicles.length,
      pagination: {
        page: 1,
        limit: 200,
        total: initialVehicles.length,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    },
  });

  const { data: garage } = useQuery({
    queryKey: ["my-garage", user?.id],
    queryFn: () => vehicleApi.listGarage(),
    enabled: isAuthenticated,
    retry: false,
  });

  const ownedSet = useMemo(
    () => new Set(garage?.vehicleIds ?? []),
    [garage]
  );

  const likedVehicleSet = useMemo(
    () => new Set(garage?.likedVehicleIds ?? []),
    [garage]
  );

  const vehicles = vehiclesData?.vehicles ?? initialVehicles;

  const selectedVehicle = useMemo(
    () =>
      selectedSlug
        ? (vehicles.find((v) => v.slug === selectedSlug) ??
          initialVehicles.find((v) => v.slug === selectedSlug) ??
          null)
        : null,
    [selectedSlug, vehicles, initialVehicles]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (hasSelectionInteractedRef.current) {
      syncUrlSearchParams({
        vehicle: selectedSlug || null,
      });
    }
    if (selectedVehicle) {
      document.title = `${selectedVehicle.manufacturer} ${selectedVehicle.modelName} — Veículos GTA 6 | VC Guide`;
    } else if (hasSelectionInteractedRef.current && !hasUserInteractedRef.current) {
      document.title =
        "Garagem, Builds, Comparador & Carros Grátis — GTA 6 | VC Guide";
    }
  }, [selectedSlug, selectedVehicle]);

  const filteredVehicles = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = vehicles.filter((v) => {
      if (
        selectedClasses.length > 0 &&
        !selectedClasses.includes(v.vehicleClass)
      ) {
        return false;
      }
      if (onlyWaink && !v.wainkCompatible) return false;
      if (onlyKeyCloner && !v.keyClonerRequired) return false;
      if (onlyOwned && !ownedSet.has(v.id)) return false;
      if (
        onlyWithNotes &&
        !notesByKey[buildNoteScopeKey(noteScope, "vehicle", v.slug)]
      ) {
        return false;
      }
      if (q) {
        const hay = `${v.manufacturer} ${v.modelName} ${v.descriptionPt} ${v.vehicleClass} ${v.authorUsername ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "speed") {
        return (b.topSpeedMph ?? 0) - (a.topSpeedMph ?? 0) || a.id - b.id;
      }
      if (sort === "az") {
        return `${a.manufacturer} ${a.modelName}`.localeCompare(
          `${b.manufacturer} ${b.modelName}`
        );
      }
      return (
        (b.votesCount ?? 0) - (a.votesCount ?? 0) ||
        Number(b.verified) - Number(a.verified) ||
        a.id - b.id
      );
    });
  }, [
    vehicles,
    selectedClasses,
    onlyWaink,
    onlyKeyCloner,
    onlyOwned,
    onlyWithNotes,
    notesByKey,
    noteScope,
    ownedSet,
    query,
    sort,
  ]);

  const totalVehiclePages = Math.max(
    1,
    Math.ceil(filteredVehicles.length / pageSize)
  );
  const safeVehiclePage = Math.min(page, totalVehiclePages);
  const pagedVehicles = useMemo(
    () =>
      filteredVehicles.slice(
        (safeVehiclePage - 1) * pageSize,
        safeVehiclePage * pageSize
      ),
    [filteredVehicles, safeVehiclePage, pageSize]
  );

  const hasActiveFilters =
    Boolean(query.trim()) ||
    selectedClasses.length > 0 ||
    onlyWaink ||
    onlyKeyCloner ||
    onlyOwned ||
    onlyWithNotes ||
    sort !== "popular";

  const handleClearFilters = () => {
    hasUserInteractedRef.current = true;
    setQuery("");
    setSelectedClasses([]);
    setOnlyWaink(false);
    setOnlyKeyCloner(false);
    setOnlyOwned(false);
    setOnlyWithNotes(false);
    setSort("popular");
    setPage(1);
  };

  const classMeta = (code: string) =>
    initialMeta.classes.find((c) => c.code === code);

  const methodMeta = (code: string) =>
    initialMeta.acquisitionMethods.find((m) => m.code === code);

  const handleToggleVote = async (slug: string) => {
    if (!isAuthenticated) {
      router.push("/?auth=login");
      return;
    }
    setFeedback(null);
    try {
      await vehicleApi.toggleVote(slug);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["vehicles-catalog"] }),
        queryClient.invalidateQueries({ queryKey: ["my-garage"] }),
        queryClient.invalidateQueries({ queryKey: ["profile-my-garage"] }),
      ]);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: ErrorMapper.normalize(err, t).message,
      });
    }
  };

  const handleToggleGarage = async (vehicle: VehicleDto) => {
    if (!isAuthenticated) {
      router.push("/?auth=login");
      return;
    }
    setFeedback(null);
    const owned = ownedSet.has(vehicle.id);
    setBusyId(vehicle.id);
    try {
      if (owned) {
        await vehicleApi.removeFromGarage(vehicle.id);
      } else {
        await vehicleApi.addToGarage(vehicle.id);
      }
      telemetry.track({
        eventType: "vehicle_garage_toggled",
        metadata: { vehicleId: vehicle.id, owned: !owned },
      });
      await queryClient.invalidateQueries({ queryKey: ["my-garage"] });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: ErrorMapper.normalize(err, t).message,
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      ref={scrollContainerRef}
      className="flex h-[100dvh] flex-col overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      <GtaTopBar activeTab="vehicles" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h1 className="font-gta flex items-center gap-2.5 text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
              <Car className="size-7 text-amber-400" />
              {seoHeading?.title ??
                t("ui.vehicles.catalog_title", "Veículos & Garagem de Leonida")}
            </h1>
            <p className="mt-1 text-sm text-white/70">
              {seoHeading?.subtitle ??
                t(
                  "ui.vehicles.page_subtitle",
                  "Showroom visual com especificações, spawns no mapa, compatibilidade WAiNK / Key Cloner e sua garagem sincronizada."
                )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAuthenticated && (
              <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200">
                {t("ui.vehicles.garage_badge", "Garagem")}:{" "}
                <span className="font-mono">{ownedSet.size}</span>/
                <span className="font-mono">{vehicles.length}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                telemetry.trackButtonClick("vehicle_submit_open", "vehicles");
                if (!isAuthenticated) {
                  router.push("/?auth=login");
                  return;
                }
                setSubmitOpen(true);
              }}
              className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow-lg transition hover:bg-amber-400"
            >
              <Plus className="size-4" />
              {t("ui.vehicles.submit_btn", "Enviar Veículo")}
            </button>
          </div>
        </div>

        <AdSlot slotKey="catalog_top" className="mb-6" />

        {/* 6 Garage Sub-Navigation Modes */}
        <div className="vice-scroll mb-5 flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              {
                key: "vehicles",
                label: `${t("ui.vehicles.tab_catalog", "Veículos")} (${vehicles.length})`,
                icon: Car,
              },
              {
                key: "builds",
                label: `${t("ui.vehicles.tab_builds", "Builds")} (${(initialMeta.builds ?? []).length})`,
                icon: Wrench,
              },
              {
                key: "compare",
                label: `${t("ui.vehicles.tab_compare", "Comparar")} (${compareSlugs.length})`,
                icon: GitCompare,
              },
              {
                key: "best",
                label: t("ui.vehicles.tab_best", "Melhor Carro Para..."),
                icon: Award,
              },
              {
                key: "free",
                label: t("ui.vehicles.tab_free", "Carros Grátis"),
                icon: Sparkles,
              },
              {
                key: "locations",
                label: `${t("ui.vehicles.tab_locations", "Spawns & Oficinas")} (${initialMapLocations.length})`,
                icon: MapPin,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  telemetry.trackButtonClick(
                    `vehicles_tab_${tab.key}`,
                    "vehicles"
                  );
                  hasUserInteractedRef.current = true;
                  setViewMode(tab.key);
                }}
                className={`font-gta inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-extrabold tracking-wider uppercase transition ${
                  active
                    ? "border-amber-300 bg-amber-400 text-[#141026] shadow-lg"
                    : "border-white/15 bg-[#141026]/80 text-white/75 hover:border-white/35 hover:text-white"
                }`}
              >
                <Icon className="size-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            className={`mb-4 rounded-lg border px-4 py-2.5 text-xs font-semibold ${
              feedback.kind === "error"
                ? "border-red-400/40 bg-red-500/15 text-red-200"
                : feedback.kind === "info"
                  ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                  : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {viewMode === "locations" ? (
          <VehicleLocationsDirectoryPanel
            mapLocations={initialMapLocations}
            vehicles={vehicles}
            onOpenVehicle={(slug) => {
              hasUserInteractedRef.current = true;
              setViewMode("vehicles");
              handleSelectVehicle(slug);
            }}
          />
        ) : viewMode === "builds" ? (
          <VehicleBuildsPanel
            builds={initialMeta.builds ?? []}
            vehicles={vehicles}
            onOpenVehicle={(slug) => handleSelectVehicle(slug)}
          />
        ) : viewMode === "compare" ? (
          <VehicleComparePanel
            vehicles={vehicles}
            meta={initialMeta}
            selectedSlugs={compareSlugs}
            onChangeSlugs={(nextSlugs) => {
              hasUserInteractedRef.current = true;
              setCompareSlugs(nextSlugs);
            }}
            onOpenVehicle={(slug) => handleSelectVehicle(slug)}
          />
        ) : viewMode === "best" ? (
          <BestCarForPanel
            scenarios={initialMeta.bestCarFor ?? []}
            vehicles={vehicles}
            onCompareSlugs={(slugs) => {
              hasUserInteractedRef.current = true;
              setCompareSlugs(slugs.slice(0, 3));
              setViewMode("compare");
            }}
            onOpenVehicle={(slug) => handleSelectVehicle(slug)}
          />
        ) : viewMode === "free" ? (
          <FreeCarsPanel
            vehicles={vehicles}
            meta={initialMeta}
            onOpenVehicle={(slug) => handleSelectVehicle(slug)}
          />
        ) : (
          <>
            {/* Filter Bar */}
            <div className="mb-6 flex flex-col gap-3 rounded-xl border border-white/15 bg-[#141026]/80 p-4 backdrop-blur-md">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/45" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                      hasUserInteractedRef.current = true;
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder={t(
                      "ui.vehicles.search_placeholder",
                      "Buscar fabricante, modelo ou classe..."
                    )}
                    className="h-9 w-full rounded border border-white/15 bg-black/40 pr-3 pl-9 text-xs text-white placeholder:text-white/45 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <select
                  value={sort}
                  onChange={(e) => {
                    hasUserInteractedRef.current = true;
                    setSort(e.target.value as "popular" | "speed" | "az");
                    setPage(1);
                  }}
                  aria-label={t("ui.vehicles.sort_label", "Ordenar veículos")}
                  className="h-9 rounded border border-white/15 bg-black/50 px-3 text-xs text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value="popular">
                    {t("ui.vehicles.sort_popular", "Mais curtidos")}
                  </option>
                  <option value="speed">
                    {t("ui.vehicles.sort_speed", "Maior velocidade")}
                  </option>
                  <option value="az">
                    {t("ui.vehicles.sort_az", "Ordem A–Z")}
                  </option>
                </select>

                <button
                  type="button"
                  aria-pressed={onlyWaink}
                  onClick={() => {
                    hasUserInteractedRef.current = true;
                    setOnlyWaink((v) => !v);
                    setPage(1);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold transition ${
                    onlyWaink
                      ? "border-sky-400 bg-sky-500/25 text-sky-200"
                      : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                  }`}
                >
                  <Radio className="size-3.5" />
                  {t("ui.vehicles.waink_compatible", "WAiNK")}
                </button>

                <button
                  type="button"
                  aria-pressed={onlyKeyCloner}
                  onClick={() => {
                    hasUserInteractedRef.current = true;
                    setOnlyKeyCloner((v) => !v);
                    setPage(1);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold transition ${
                    onlyKeyCloner
                      ? "border-amber-400 bg-amber-500/25 text-amber-200"
                      : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                  }`}
                >
                  <KeyRound className="size-3.5" />
                  {t("ui.vehicles.key_cloner_required", "Key Cloner")}
                </button>

                {isAuthenticated && (
                  <button
                    type="button"
                    aria-pressed={onlyOwned}
                    onClick={() => {
                      hasUserInteractedRef.current = true;
                      setOnlyOwned((v) => !v);
                      setPage(1);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold transition ${
                      onlyOwned
                        ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                        : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                    }`}
                  >
                    <Check className="size-3.5" />
                    {t("ui.vehicles.in_my_garage", "Na Minha Garagem")}
                  </button>
                )}

                <button
                  type="button"
                  aria-pressed={onlyWithNotes}
                  onClick={() => {
                    hasUserInteractedRef.current = true;
                    setOnlyWithNotes((v) => !v);
                    setPage(1);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold transition ${
                    onlyWithNotes
                      ? "border-amber-400 bg-amber-500/20 text-amber-200"
                      : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                  }`}
                >
                  <NotebookPen className="size-3.5" />
                  {t("ui.notes.filter_only_notes", "Com Anotação")}
                </button>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/15"
                  >
                    <RotateCcw className="size-3.5" />
                    {t("ui.common.clear_filters", "Limpar filtros")}
                  </button>
                )}

                <ShareFilterLinkButton className="ml-auto" />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-pressed={selectedClasses.length === 0}
                  onClick={() => {
                    hasUserInteractedRef.current = true;
                    setSelectedClasses([]);
                    setPage(1);
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${
                    selectedClasses.length === 0
                      ? "bg-amber-400 text-[#141026]"
                      : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                  }`}
                >
                  {t("ui.fashion.all_characters", "Todos")}
                </button>
                {initialMeta.classes.map((cls) => {
                  const active = selectedClasses.includes(cls.code);
                  return (
                    <button
                      key={cls.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        hasUserInteractedRef.current = true;
                        setSelectedClasses((prev) =>
                          toggleMultiFilterValue(prev, cls.code)
                        );
                        setPage(1);
                      }}
                      className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${
                        active
                          ? "bg-white text-[#141026] ring-1 ring-amber-300/60"
                          : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                      }`}
                    >
                      {language === "en-US" ? cls.labelEn : cls.labelPt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4-Column Vehicle Showroom Grid */}
            {filteredVehicles.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#141026]/65 p-8 text-center">
                <p className="text-sm text-white/70">
                  {t(
                    "ui.vehicles.empty_filtered",
                    "Nenhum veículo encontrado com os filtros atuais."
                  )}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <RotateCcw className="size-3.5" />
                    {t("ui.common.clear_filters", "Limpar filtros")}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {pagedVehicles.map((vehicle) => {
                  const fullName = `${vehicle.manufacturer} ${vehicle.modelName}`;
                  const cls = classMeta(vehicle.vehicleClass);
                  const method = methodMeta(vehicle.acquisitionMethod);
                  const coverImage =
                    vehicle.imageUrls?.[0] ?? vehicle.imageUrl ?? null;
                  const hasPhoto = Boolean(
                    coverImage && !failedCovers[coverImage]
                  );
                  const isOwned = ownedSet.has(vehicle.id);
                  const isLiked = likedVehicleSet.has(vehicle.id);
                  const hasNote = Boolean(
                    notesByKey[buildNoteScopeKey(noteScope, "vehicle", vehicle.slug)]
                  );
                  const firstLoc = vehicle.locations[0];
                  const routeSlugs = [
                    firstLoc?.pinSlug,
                    vehicle.recommendedModShopPinSlug,
                  ].filter((s): s is string => Boolean(s));

                  return (
                    <article
                      key={vehicle.slug}
                      onClick={() => handleSelectVehicle(vehicle.slug)}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-white/15 bg-[#141026]/90 shadow-xl backdrop-blur-md transition hover:-translate-y-0.5 hover:border-amber-400/55"
                    >
                      {/* 4:3 Showroom Cover */}
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0c0918]">
                        {hasPhoto && coverImage ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={coverImage}
                            alt={fullName}
                            loading="lazy"
                            onError={() =>
                              setFailedCovers((prev) => ({
                                ...prev,
                                [coverImage]: true,
                              }))
                            }
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.22),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(56,189,248,0.16),transparent_55%)] p-4 text-center">
                            <div className="flex size-12 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-amber-300 shadow-inner">
                              <Car className="size-6" />
                            </div>
                            <span className="text-[11px] font-medium text-white/55">
                              {t(
                                "ui.vehicles.no_photo_short",
                                "Sem foto do jogo ainda"
                              )}
                            </span>
                            {canAdminEdit && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setAdminEditTarget({
                                    kind: "vehicle",
                                    data: vehicle,
                                  });
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/20 px-3 py-1 text-[10px] font-bold text-amber-100 hover:bg-amber-500/35"
                              >
                                <Camera className="size-3" />
                                {t("ui.admin.add_photo_short", "Adicionar foto")}
                              </button>
                            )}
                          </div>
                        )}

                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#141026] via-[#141026]/55 to-transparent" />

                        {/* Top-Left: Class + Verified */}
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-[#141026] uppercase shadow"
                            style={{ backgroundColor: cls?.colorHex ?? "#F59E0B" }}
                          >
                            {cls
                              ? language === "en-US"
                                ? cls.labelEn
                                : cls.labelPt
                              : vehicle.vehicleClass}
                          </span>
                          {vehicle.verified && (
                            <span
                              title="Verificado"
                              className="inline-flex size-5 items-center justify-center rounded-full bg-black/70 text-emerald-400 backdrop-blur-sm"
                            >
                              <BadgeCheck className="size-3.5" />
                            </span>
                          )}
                        </div>

                        {/* Top-Right: Video + Spawns Count + Quick Admin Edit */}
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                          {vehicle.videoUrl && (
                            <span className="inline-flex items-center rounded-full border border-fuchsia-400/40 bg-black/75 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200 backdrop-blur-md">
                              <Film className="size-2.5" />
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/75 px-2 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-md">
                            <MapPin className="size-2.5 text-sky-300" />
                            {vehicle.locations.length}
                          </span>
                          {canAdminEdit && (
                            <button
                              type="button"
                              title={t(
                                "ui.admin.edit_or_remove",
                                "Editar / Remover"
                              )}
                              onClick={(e) => {
                                e.stopPropagation();
                                setAdminEditTarget({
                                  kind: "vehicle",
                                  data: vehicle,
                                });
                              }}
                              className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/85 text-[#141026] shadow transition hover:bg-amber-400"
                            >
                              <Pencil className="size-3" />
                            </button>
                          )}
                        </div>

                        {/* Bottom Overlay: Price / Acquisition + Top Speed */}
                        <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2">
                          {vehicle.priceUsd !== null ? (
                            <span className="rounded border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-extrabold text-emerald-200 backdrop-blur-md">
                              ${vehicle.priceUsd.toLocaleString("en-US")}
                            </span>
                          ) : (
                            <span className="rounded border border-white/20 bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white/85 uppercase backdrop-blur-md">
                              {method
                                ? language === "en-US"
                                  ? method.labelEn
                                  : method.labelPt
                                : vehicle.acquisitionMethod}
                            </span>
                          )}

                          {vehicle.topSpeedMph && (
                            <span className="inline-flex items-center gap-1 rounded border border-white/20 bg-black/70 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-200 backdrop-blur-md">
                              <Gauge className="size-2.5" />
                              {vehicle.topSpeedMph} mph
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="flex flex-col gap-2 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="font-gta line-clamp-1 text-base font-extrabold tracking-wide text-white uppercase">
                            {fullName}
                          </h2>
                          <button
                            type="button"
                            aria-pressed={isLiked}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleVote(vehicle.slug);
                            }}
                            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold transition ${
                              isLiked
                                ? "border-pink-400/60 bg-pink-500/25 text-pink-200"
                                : "border-white/15 bg-white/5 text-white/75 hover:text-pink-300"
                            }`}
                          >
                            <Heart
                              className={`size-3 ${
                                isLiked ? "fill-current text-pink-400" : ""
                              }`}
                            />
                            {vehicle.votesCount ?? 0}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                          <div className="flex flex-wrap items-center gap-1">
                            {vehicle.wainkCompatible && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-sky-400/35 bg-sky-500/15 px-1.5 py-0.5 font-bold text-sky-200">
                                <Radio className="size-2.5" />
                                WAiNK
                              </span>
                            )}
                            {vehicle.keyClonerRequired && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 font-bold text-amber-200">
                                <KeyRound className="size-2.5" />
                                Key Cloner
                              </span>
                            )}
                            {hasNote && (
                              <span
                                title="Você tem uma anotação pessoal"
                                className="inline-flex items-center rounded border border-amber-400/35 bg-amber-500/15 p-0.5 text-amber-200"
                              >
                                <NotebookPen className="size-2.5" />
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={busyId === vehicle.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleGarage(vehicle);
                            }}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold transition ${
                              isOwned
                                ? "border-emerald-400/55 bg-emerald-500/20 text-emerald-200"
                                : "border-white/15 bg-white/5 text-white/75 hover:bg-white/15"
                            }`}
                          >
                            <Check className="size-2.5" />
                            {isOwned
                              ? t("ui.vehicles.in_garage_short", "Garagem")
                              : t("ui.vehicles.add_garage_short", "+ Garagem")}
                          </button>
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 border-t border-white/10 pt-2.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectVehicle(vehicle.slug);
                            }}
                            className="flex-1 cursor-pointer rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-white/85 transition hover:bg-white/15"
                          >
                            {t("ui.vehicles.view_specs_spawns", "Ficha & Locais")}
                          </button>

                          <button
                            type="button"
                            aria-pressed={compareSlugs.includes(vehicle.slug)}
                            title="Adicionar ou remover da comparação (máx. 3)"
                            onClick={(e) => {
                              e.stopPropagation();
                              hasUserInteractedRef.current = true;
                              setCompareSlugs((prev) => {
                                if (prev.includes(vehicle.slug)) {
                                  return prev.filter((s) => s !== vehicle.slug);
                                }
                                return [...prev.slice(-2), vehicle.slug];
                              });
                            }}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-bold transition ${
                              compareSlugs.includes(vehicle.slug)
                                ? "border-amber-300 bg-amber-400 text-[#141026]"
                                : "border-white/15 bg-white/5 text-white/75 hover:border-amber-300/60"
                            }`}
                          >
                            <GitCompare className="size-3.5" />
                          </button>

                          {routeSlugs.length >= 2 ? (
                            <Link
                              href={`/?routeSlugs=${encodeURIComponent(
                                routeSlugs.join(",")
                              )}&routeLabel=${encodeURIComponent(fullName)}`}
                              onClick={(e) => e.stopPropagation()}
                              title={t(
                                "ui.vehicles.route_to_mod_shop",
                                "Rota Spawn → Oficina"
                              )}
                              className="inline-flex items-center gap-1 rounded-md border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/30"
                            >
                              <Route className="size-3.5" />
                              <span>Rota</span>
                            </Link>
                          ) : firstLoc ? (
                            <Link
                              href={`/?pin=${encodeURIComponent(firstLoc.pinSlug)}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 rounded-md border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/30"
                            >
                              <MapPin className="size-3.5" />
                              <span>Mapa</span>
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {filteredVehicles.length > pageSize && (
              <div className="mt-6">
                <PaginationBar
                  currentPage={safeVehiclePage}
                  totalPages={totalVehiclePages}
                  totalItems={filteredVehicles.length}
                  pageSize={pageSize}
                  pageSizeOptions={[12, 24, 48]}
                  onPageChange={(nextPage) => {
                    hasUserInteractedRef.current = true;
                    setPage(nextPage);
                    scrollContainerRef.current?.scrollTo({
                      top: 0,
                      behavior: "smooth",
                    });
                  }}
                  onPageSizeChange={(nextSize) => {
                    hasUserInteractedRef.current = true;
                    setPageSize(nextSize);
                    setPage(1);
                  }}
                  itemLabel="veículos"
                />
              </div>
            )}

            <nav
              aria-label="Explorar veículos por classe"
              className="mt-8 rounded-xl border border-white/10 bg-[#141026]/65 p-4"
            >
              <p className="font-gta mb-2.5 text-[11px] font-bold tracking-wider text-white/60 uppercase">
                Explorar garagem &amp; veículos por classe
              </p>
              <div className="flex flex-wrap gap-1.5">
                {initialMeta.classes.map((cls) => (
                  <Link
                    key={cls.code}
                    href={`/veiculos/classe/${encodeURIComponent(cls.code)}`}
                    className="rounded border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold uppercase text-white/75 transition hover:border-amber-300/60 hover:text-amber-200"
                  >
                    {language === "en-US" ? cls.labelEn : cls.labelPt}
                  </Link>
                ))}
                <Link
                  href="/veiculos/builds"
                  className="rounded border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold uppercase text-amber-200 hover:bg-amber-500/20"
                >
                  Builds &amp; Tuning
                </Link>
                <Link
                  href="/veiculos/comparar"
                  className="rounded border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold uppercase text-sky-200 hover:bg-sky-500/20"
                >
                  Comparar Carros
                </Link>
                <Link
                  href="/veiculos/melhor-carro-para"
                  className="rounded border border-pink-400/30 bg-pink-500/10 px-2.5 py-1 text-[11px] font-semibold uppercase text-pink-200 hover:bg-pink-500/20"
                >
                  Melhor Carro Para
                </Link>
                <Link
                  href="/veiculos/carros-gratis"
                  className="rounded border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold uppercase text-emerald-200 hover:bg-emerald-500/20"
                >
                  Carros Grátis
                </Link>
              </div>
            </nav>
          </>
        )}
      </main>

      <VehicleDetailModal
        vehicle={selectedVehicle}
        meta={initialMeta}
        isOwned={Boolean(selectedVehicle && ownedSet.has(selectedVehicle.id))}
        isLiked={Boolean(
          selectedVehicle && likedVehicleSet.has(selectedVehicle.id)
        )}
        busyGarage={Boolean(selectedVehicle && busyId === selectedVehicle.id)}
        canAdminEdit={canAdminEdit}
        onClose={() => handleSelectVehicle(null)}
        onToggleGarage={(v) => void handleToggleGarage(v)}
        onToggleVote={(slug) => void handleToggleVote(slug)}
        onAdminEdit={(v) => setAdminEditTarget({ kind: "vehicle", data: v })}
      />

      {isAuthenticated && (
        <VehicleSubmitModal
          open={submitOpen}
          meta={initialMeta}
          isStaffAutoApprove={isStaffAutoApprove}
          onClose={() => setSubmitOpen(false)}
          onCreated={() => {
            void queryClient.invalidateQueries({ queryKey: ["vehicles-catalog"] });
          }}
          onNotify={(kind, text) => setFeedback({ kind, text })}
        />
      )}

      <AdminEntityEditorModal
        target={adminEditTarget}
        isAuthenticated={isAuthenticated}
        onClose={() => setAdminEditTarget(null)}
        onSaved={async () => {
          await queryClient.invalidateQueries({
            queryKey: ["vehicles-catalog"],
          });
        }}
        onNotify={(kind, text) =>
          setFeedback({ kind: kind === "err" ? "error" : "success", text })
        }
      />

      <div className="mx-auto w-full max-w-7xl px-4">
        <AdSlot slotKey="catalog_bottom" className="my-6" />
      </div>
      <GtaFooter />
    </div>
  );
}
