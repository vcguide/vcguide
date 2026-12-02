"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  Camera,
  Car,
  Check,
  Film,
  Gauge,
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
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import {
  AdminEntityEditorModal,
  type AdminEditorTarget,
} from "@/components/admin/AdminEntityEditorModal";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { VehicleDetailModal } from "@/components/vehicles/VehicleDetailModal";
import { VehicleLocationsDirectoryPanel } from "@/components/vehicles/VehicleLocationsDirectoryPanel";
import { VehicleSubmitModal } from "@/components/vehicles/VehicleSubmitModal";
import { useTranslation } from "@/context/TranslationContext";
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

interface VehiclesClientProps {
  initialMeta: VehiclesMetaDto;
  initialVehicles: VehicleDto[];
  initialMapLocations?: VehicleMapLocationDto[];
}

export function VehiclesClient({
  initialMeta,
  initialVehicles,
  initialMapLocations = [],
}: VehiclesClientProps) {
  const { language, t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = useAuthStore((s) => s.token);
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
    Boolean(token) &&
    canAdminEditClient(effectivePermissions, "vehicles:moderate", effectiveRole);
  const notesByKey = usePersonalNotesStore((s) => s.notesByKey);
  const noteScope = getNoteScope(user?.id);

  const [viewMode, setViewMode] = useState<"vehicles" | "locations">("vehicles");
  const [query, setQuery] = useState("");
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [onlyWaink, setOnlyWaink] = useState(false);
  const [onlyKeyCloner, setOnlyKeyCloner] = useState(false);
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [onlyWithNotes, setOnlyWithNotes] = useState(false);
  const [sort, setSort] = useState<"popular" | "speed" | "az">("popular");
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [adminEditTarget, setAdminEditTarget] =
    useState<AdminEditorTarget | null>(null);
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{
    kind: "success" | "info" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const vehicleParam = params.get("vehicle")?.trim();
    const tabParam = params.get("tab")?.trim();
    if (!vehicleParam && tabParam !== "locations") return;
    const timer = window.setTimeout(() => {
      if (vehicleParam) setSelectedSlug(vehicleParam);
      if (tabParam === "locations") setViewMode("locations");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const { data: vehiclesData } = useQuery({
    queryKey: ["vehicles-catalog"],
    queryFn: async () => {
      try {
        return await vehicleApi.listVehicles({ limit: 100 });
      } catch {
        return {
          vehicles: initialVehicles,
          totalCount: initialVehicles.length,
          pagination: {
            page: 1,
            limit: 100,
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
        limit: 100,
        total: initialVehicles.length,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    },
  });

  const { data: garage } = useQuery({
    queryKey: ["my-garage", token],
    queryFn: () => vehicleApi.listGarage(token!),
    enabled: Boolean(token),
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
        ? (vehicles.find((v) => v.slug === selectedSlug) ?? null)
        : null,
    [selectedSlug, vehicles]
  );

  const filteredVehicles = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = vehicles.filter((v) => {
      if (selectedClass !== "all" && v.vehicleClass !== selectedClass) {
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
    selectedClass,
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

  const hasActiveFilters =
    Boolean(query.trim()) ||
    selectedClass !== "all" ||
    onlyWaink ||
    onlyKeyCloner ||
    onlyOwned ||
    onlyWithNotes;

  const handleClearFilters = () => {
    setQuery("");
    setSelectedClass("all");
    setOnlyWaink(false);
    setOnlyKeyCloner(false);
    setOnlyOwned(false);
    setOnlyWithNotes(false);
  };

  const classMeta = (code: string) =>
    initialMeta.classes.find((c) => c.code === code);

  const methodMeta = (code: string) =>
    initialMeta.acquisitionMethods.find((m) => m.code === code);

  const handleToggleVote = async (slug: string) => {
    if (!token) {
      router.push("/?auth=login");
      return;
    }
    setFeedback(null);
    try {
      await vehicleApi.toggleVote(slug, token);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["vehicles-catalog"] }),
        queryClient.invalidateQueries({ queryKey: ["my-garage", token] }),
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
    if (!token) {
      router.push("/?auth=login");
      return;
    }
    setFeedback(null);
    const owned = ownedSet.has(vehicle.id);
    setBusyId(vehicle.id);
    try {
      if (owned) {
        await vehicleApi.removeFromGarage(vehicle.id, token);
      } else {
        await vehicleApi.addToGarage(vehicle.id, token);
      }
      telemetry.track({
        eventType: "vehicle_garage_toggled",
        metadata: { vehicleId: vehicle.id, owned: !owned },
      });
      await queryClient.invalidateQueries({ queryKey: ["my-garage", token] });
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
              {t("ui.vehicles.catalog_title", "Veículos & Garagem de Leonida")}
            </h1>
            <p className="mt-1 text-sm text-white/70">
              {t(
                "ui.vehicles.page_subtitle",
                "Showroom visual com especificações, spawns no mapa, compatibilidade WAiNK / Key Cloner e sua garagem sincronizada."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-white/15 bg-black/40 p-1">
              <button
                type="button"
                onClick={() => setViewMode("vehicles")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-extrabold uppercase transition ${
                  viewMode === "vehicles"
                    ? "bg-white text-[#141026]"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <Car className="size-3.5" />
                {t("ui.vehicles.tab_catalog", "Veículos")} ({vehicles.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode("locations")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-extrabold uppercase transition ${
                  viewMode === "locations"
                    ? "bg-amber-400 text-[#141026]"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <MapPin className="size-3.5" />
                {t("ui.vehicles.tab_locations", "Spawns & Oficinas")} (
                {initialMapLocations.length})
              </button>
            </div>

            {token && (
              <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200">
                {t("ui.vehicles.garage_badge", "Garagem")}:{" "}
                <span className="font-mono">{ownedSet.size}</span>/
                <span className="font-mono">{vehicles.length}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (!token) {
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
              setViewMode("vehicles");
              setSelectedSlug(slug);
            }}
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
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t(
                      "ui.vehicles.search_placeholder",
                      "Buscar fabricante, modelo ou classe..."
                    )}
                    className="h-9 w-full rounded border border-white/15 bg-black/40 pr-3 pl-9 text-xs text-white placeholder:text-white/45 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <select
                  value={sort}
                  onChange={(e) =>
                    setSort(e.target.value as "popular" | "speed" | "az")
                  }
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
                  onClick={() => setOnlyWaink((v) => !v)}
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
                  onClick={() => setOnlyKeyCloner((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold transition ${
                    onlyKeyCloner
                      ? "border-amber-400 bg-amber-500/25 text-amber-200"
                      : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                  }`}
                >
                  <KeyRound className="size-3.5" />
                  {t("ui.vehicles.key_cloner_required", "Key Cloner")}
                </button>

                {token && (
                  <button
                    type="button"
                    aria-pressed={onlyOwned}
                    onClick={() => setOnlyOwned((v) => !v)}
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
                  onClick={() => setOnlyWithNotes((v) => !v)}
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
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedClass("all")}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${
                    selectedClass === "all"
                      ? "bg-amber-400 text-[#141026]"
                      : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                  }`}
                >
                  {t("ui.fashion.all_characters", "Todos")}
                </button>
                {initialMeta.classes.map((cls) => (
                  <button
                    key={cls.code}
                    type="button"
                    onClick={() => setSelectedClass(cls.code)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${
                      selectedClass === cls.code
                        ? "bg-white text-[#141026]"
                        : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                    }`}
                  >
                    {language === "en-US" ? cls.labelEn : cls.labelPt}
                  </button>
                ))}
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
                {filteredVehicles.map((vehicle) => {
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
                      onClick={() => setSelectedSlug(vehicle.slug)}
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
                              setSelectedSlug(vehicle.slug);
                            }}
                            className="flex-1 cursor-pointer rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-white/85 transition hover:bg-white/15"
                          >
                            {t("ui.vehicles.view_specs_spawns", "Ficha & Locais")}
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
        onClose={() => setSelectedSlug(null)}
        onToggleGarage={(v) => void handleToggleGarage(v)}
        onToggleVote={(slug) => void handleToggleVote(slug)}
        onAdminEdit={(v) => setAdminEditTarget({ kind: "vehicle", data: v })}
      />

      {token && (
        <VehicleSubmitModal
          open={submitOpen}
          meta={initialMeta}
          token={token}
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
        token={token}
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

      <GtaFooter />
    </div>
  );
}
