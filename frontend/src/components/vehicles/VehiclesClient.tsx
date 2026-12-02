"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  Car,
  Check,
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
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useMemo, useState } from "react";
import {
  AdminEntityEditorModal,
  type AdminEditorTarget,
} from "@/components/admin/AdminEntityEditorModal";
import { CatalogMediaCarousel } from "@/components/common/CatalogMediaCarousel";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { PersonalNoteBox } from "@/components/common/PersonalNoteBox";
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
import type { VehicleDto, VehiclesMetaDto } from "@/types/catalog";
import {
  canAdminEditClient,
  canAutoApproveClient,
} from "@/utils/staffPermissions";

interface VehiclesClientProps {
  initialMeta: VehiclesMetaDto;
  initialVehicles: VehicleDto[];
}

export function VehiclesClient({
  initialMeta,
  initialVehicles,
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

  const [query, setQuery] = useState("");
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [onlyWaink, setOnlyWaink] = useState(false);
  const [onlyKeyCloner, setOnlyKeyCloner] = useState(false);
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [onlyWithNotes, setOnlyWithNotes] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [adminEditTarget, setAdminEditTarget] =
    useState<AdminEditorTarget | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "info" | "error";
    text: string;
  } | null>(null);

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

  const vehicles = vehiclesData?.vehicles ?? initialVehicles;

  const filteredVehicles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vehicles.filter((v) => {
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
        const hay = `${v.manufacturer} ${v.modelName} ${v.descriptionPt} ${v.vehicleClass}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vehicles, selectedClass, onlyWaink, onlyKeyCloner, onlyOwned, onlyWithNotes, notesByKey, noteScope, ownedSet, query]);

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
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h1 className="font-gta flex items-center gap-2.5 text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
              <Car className="size-7 text-amber-400" />
              {t("ui.vehicles.catalog_title", "Veículos & Garagem de Leonida")}
            </h1>
            <p className="mt-1 text-sm text-white/70">
              {t(
                "ui.vehicles.page_subtitle",
                "Localize veículos raros, confira compatibilidade com WAiNK e Key Cloner, e organize sua garagem sincronizada."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {token && (
              <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200">
                {t("ui.vehicles.in_my_garage", "Na Minha Garagem")}:{" "}
                <span className="font-mono">{ownedSet.size}</span> /{" "}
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
              className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded bg-amber-500 px-4 py-2 text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow-lg transition hover:bg-amber-400"
            >
              <Plus className="size-4" />
              {t("ui.vehicles.submit_btn", "Enviar Veículo")}
            </button>
          </div>
        </div>

            {feedback && (
              <div
                className={`mb-4 rounded border px-4 py-2.5 text-xs font-semibold ${feedback.kind === "error"
                    ? "border-red-400/40 bg-red-500/15 text-red-200"
                    : feedback.kind === "info"
                      ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                      : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                  }`}
              >
                {feedback.text}
              </div>
            )}

            {/* Filter Bar */}
            <div className="mb-6 flex flex-col gap-3 rounded-lg border border-white/15 bg-[#141026]/80 p-4 backdrop-blur-md">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/45" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t(
                      "ui.vehicles.search_placeholder",
                      "Buscar fabricante ou modelo..."
                    )}
                    className="h-9 w-full rounded border border-white/15 bg-black/40 pr-3 pl-9 text-xs text-white placeholder:text-white/45 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  aria-pressed={onlyWaink}
                  onClick={() => setOnlyWaink((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold transition ${onlyWaink
                      ? "border-sky-400 bg-sky-500/25 text-sky-200"
                      : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                    }`}
                >
                  <Radio className="size-3.5" />
                  {t("ui.vehicles.waink_compatible", "Compatível WAiNK")}
                </button>

                <button
                  type="button"
                  aria-pressed={onlyKeyCloner}
                  onClick={() => setOnlyKeyCloner((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold transition ${onlyKeyCloner
                      ? "border-amber-400 bg-amber-500/25 text-amber-200"
                      : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                    }`}
                >
                  <KeyRound className="size-3.5" />
                  {t("ui.vehicles.key_cloner_required", "Exige Key Cloner")}
                </button>

                {token && (
                  <button
                    type="button"
                    aria-pressed={onlyOwned}
                    onClick={() => setOnlyOwned((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold transition ${onlyOwned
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
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${selectedClass === "all"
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
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${selectedClass === cls.code
                        ? "bg-white text-[#141026]"
                        : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                      }`}
                  >
                    {language === "en-US" ? cls.labelEn : cls.labelPt}
                  </button>
                ))}
              </div>
            </div>

            {/* Vehicles Grid */}
            {filteredVehicles.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#141026]/65 p-8 text-center">
                <p className="text-sm text-white/70">
                  {t("ui.vehicles.empty_filtered", "Nenhum veículo encontrado com os filtros atuais.")}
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
            <div className="grid items-start gap-4 md:grid-cols-2">
              {filteredVehicles.map((vehicle) => {
                const cls = classMeta(vehicle.vehicleClass);
                const isOwned = ownedSet.has(vehicle.id);
                const desc =
                  language === "en-US" && vehicle.descriptionEn
                    ? vehicle.descriptionEn
                    : vehicle.descriptionPt;
                const firstLoc = vehicle.locations[0];
                const routeSlugs = [
                  firstLoc?.pinSlug,
                  vehicle.recommendedModShopPinSlug,
                ].filter((s): s is string => Boolean(s));

                return (
                  <article
                    key={vehicle.slug}
                    className="flex flex-col justify-between rounded-xl border border-white/15 bg-[#141026]/85 p-5 shadow-xl backdrop-blur-md transition hover:border-amber-400/40"
                  >
                    <div>
                      {(vehicle.imageUrl ||
                        (vehicle.imageUrls && vehicle.imageUrls.length > 0) ||
                        vehicle.videoUrl) && (
                        <div className="mb-3 overflow-hidden rounded-lg border border-white/10">
                          <CatalogMediaCarousel
                            title={`${vehicle.manufacturer} ${vehicle.modelName}`}
                            primaryImageUrl={vehicle.imageUrl}
                            imageUrls={vehicle.imageUrls}
                            videoUrl={vehicle.videoUrl}
                            aspectClass="h-44"
                          />
                        </div>
                      )}
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-[#141026] uppercase"
                            style={{ backgroundColor: cls?.colorHex ?? "#F59E0B" }}
                          >
                            {cls
                              ? language === "en-US"
                                ? cls.labelEn
                                : cls.labelPt
                              : vehicle.vehicleClass}
                          </span>
                          {vehicle.verified && (
                            <BadgeCheck className="size-4 text-emerald-400" />
                          )}
                        </div>
                        {vehicle.priceUsd !== null && (
                          <span className="rounded border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-300">
                            ${vehicle.priceUsd.toLocaleString("en-US")}
                          </span>
                        )}
                      </div>

                      <h2 className="font-gta text-lg font-extrabold tracking-wide text-white uppercase">
                        {vehicle.manufacturer} {vehicle.modelName}
                      </h2>

                      {vehicle.authorUsername && (
                        <div className="mt-0.5 text-[11px] text-white/55">
                          {t("ui.social.author_prefix", "por")} @{vehicle.authorUsername}
                        </div>
                      )}

                      <p className="mt-1 text-xs leading-relaxed text-white/75">
                        {desc}
                      </p>

                      {/* WAiNK + Key Cloner + Top Speed Badges */}
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
                        {vehicle.topSpeedMph && (
                          <span className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-0.5 font-semibold text-sky-200">
                            <Gauge className="size-3" />
                            {vehicle.topSpeedMph} mph
                          </span>
                        )}
                        {vehicle.wainkCompatible && (
                          <span className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 font-bold text-sky-200">
                            <Radio className="size-3" />
                            WAiNK
                          </span>
                        )}
                        {vehicle.keyClonerRequired && (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-bold text-amber-200">
                            <KeyRound className="size-3" />
                            Key Cloner
                          </span>
                        )}
                      </div>

                      {/* Performance Bars */}
                      {(vehicle.accelerationScore !== null ||
                        vehicle.handlingScore !== null) && (
                          <div className="mt-3 grid grid-cols-2 gap-3 text-[10px]">
                            {vehicle.accelerationScore !== null && (
                              <div>
                                <div className="mb-1 flex justify-between text-white/65">
                                  <span>{t("ui.vehicles.accel_label", "Aceleração")}</span>
                                  <span className="font-mono text-amber-300">
                                    {vehicle.accelerationScore}
                                  </span>
                                </div>
                                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                                  <div
                                    className="h-full bg-amber-400"
                                    style={{ width: `${vehicle.accelerationScore}%` }}
                                  />
                                </div>
                              </div>
                            )}
                            {vehicle.handlingScore !== null && (
                              <div>
                                <div className="mb-1 flex justify-between text-white/65">
                                  <span>{t("ui.vehicles.handling_label", "Dirigibilidade")}</span>
                                  <span className="font-mono text-sky-300">
                                    {vehicle.handlingScore}
                                  </span>
                                </div>
                                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                                  <div
                                    className="h-full bg-sky-400"
                                    style={{ width: `${vehicle.handlingScore}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                      {/* Spawns & Mod Shop */}
                      {vehicle.locations.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                          {vehicle.locations.map((loc) => (
                            <Link
                              key={loc.id}
                              href={`/?pin=${encodeURIComponent(loc.pinSlug)}`}
                              className="inline-flex items-center gap-1 rounded border border-white/15 bg-black/30 px-2.5 py-1 text-sky-200 hover:border-sky-300/50 hover:bg-sky-500/15"
                            >
                              <MapPin className="size-3" />
                              {loc.pinTitlePt}
                            </Link>
                          ))}
                          {vehicle.recommendedModShopPinSlug && (
                            <Link
                              href={`/?pin=${encodeURIComponent(
                                vehicle.recommendedModShopPinSlug
                              )}`}
                              className="inline-flex items-center gap-1 rounded border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 text-amber-200 hover:bg-amber-500/20"
                            >
                              <Wrench className="size-3" />
                              {vehicle.recommendedModShopTitlePt}
                            </Link>
                          )}
                        </div>
                      )}
                      {/* Private Personal Note */}
                      <div className="mt-3">
                        <PersonalNoteBox
                          targetType="vehicle"
                          targetSlug={vehicle.slug}
                          targetTitle={`${vehicle.manufacturer} ${vehicle.modelName}`}
                          compact
                        />
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === vehicle.id}
                          onClick={() => void handleToggleGarage(vehicle)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold transition ${isOwned
                              ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                              : "border-white/20 bg-white/10 text-white hover:bg-white hover:text-[#141026]"
                            }`}
                        >
                          <Check className="size-3.5" />
                          {isOwned
                            ? t("ui.vehicles.in_my_garage", "Na Minha Garagem")
                            : t("ui.vehicles.add_to_garage", "Adicionar à Garagem")}
                        </button>

                        <button
                          type="button"
                          aria-pressed={likedVehicleSet.has(vehicle.id)}
                          onClick={() => void handleToggleVote(vehicle.slug)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1.5 text-xs font-bold transition ${
                            likedVehicleSet.has(vehicle.id)
                              ? "border-pink-400/60 bg-pink-500/20 text-pink-200"
                              : "border-white/15 bg-white/5 text-pink-300 hover:bg-pink-500/15"
                          }`}
                        >
                          <Heart
                            className={`size-3.5 ${
                              likedVehicleSet.has(vehicle.id) ? "fill-current" : ""
                            }`}
                          />
                          {vehicle.votesCount ?? 0}
                        </button>

                        {canAdminEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              setAdminEditTarget({
                                kind: "vehicle",
                                data: vehicle,
                              })
                            }
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                          >
                            <Pencil className="size-3" />
                            {t("ui.common.edit", "Editar")}
                          </button>
                        )}
                      </div>

                      {routeSlugs.length >= 2 && (
                        <Link
                          href={`/?routeSlugs=${encodeURIComponent(
                            routeSlugs.join(",")
                          )}&routeLabel=${encodeURIComponent(
                            `${vehicle.manufacturer} ${vehicle.modelName}`
                          )}`}
                          className="inline-flex items-center gap-1.5 rounded border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/30"
                        >
                          <Route className="size-3.5" />
                          {t("ui.vehicles.route_to_mod_shop", "Rota Spawn → Oficina")}
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            )}
          </main>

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
