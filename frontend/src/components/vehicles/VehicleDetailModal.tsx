"use client";

import {
  BadgeCheck,
  Camera,
  Car,
  Check,
  Gauge,
  Heart,
  KeyRound,
  MapPin,
  Pencil,
  Radio,
  Route,
  Wrench,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { CatalogMediaCarousel } from "@/components/common/CatalogMediaCarousel";
import { PersonalNoteBox } from "@/components/common/PersonalNoteBox";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import type { VehicleDto, VehiclesMetaDto } from "@/types/catalog";

interface VehicleDetailModalProps {
  vehicle: VehicleDto | null;
  meta: VehiclesMetaDto;
  isOwned: boolean;
  isLiked: boolean;
  busyGarage?: boolean;
  canAdminEdit: boolean;
  onClose: () => void;
  onToggleGarage: (vehicle: VehicleDto) => void;
  onToggleVote: (slug: string) => void;
  onAdminEdit: (vehicle: VehicleDto) => void;
}

export function VehicleDetailModal({
  vehicle,
  meta,
  isOwned,
  isLiked,
  busyGarage = false,
  canAdminEdit,
  onClose,
  onToggleGarage,
  onToggleVote,
  onAdminEdit,
}: VehicleDetailModalProps) {
  const { language, t } = useTranslation();

  useEffect(() => {
    if (!vehicle) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [vehicle, onClose]);

  if (!vehicle) return null;

  const fullName = `${vehicle.manufacturer} ${vehicle.modelName}`;
  const cls = meta.classes.find((c) => c.code === vehicle.vehicleClass);
  const methodMeta = meta.acquisitionMethods.find(
    (m) => m.code === vehicle.acquisitionMethod
  );
  const desc =
    language === "en-US" && vehicle.descriptionEn
      ? vehicle.descriptionEn
      : vehicle.descriptionPt;
  const hasMedia = Boolean(
    vehicle.imageUrl ||
      (vehicle.imageUrls && vehicle.imageUrls.length > 0) ||
      vehicle.videoUrl
  );
  const firstLoc = vehicle.locations[0];
  const routeSlugs = [
    firstLoc?.pinSlug,
    vehicle.recommendedModShopPinSlug,
  ].filter((s): s is string => Boolean(s));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={fullName}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-400/30 bg-[#141026] text-white shadow-2xl md:grid md:grid-cols-[minmax(280px,400px)_1fr]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("ui.common.close", "Fechar")}
          className="absolute top-3 right-3 z-30 inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/70 text-white/85 backdrop-blur-md transition hover:bg-black hover:text-white"
        >
          <X className="size-4" />
        </button>

        {/* Left: Showroom Media Carousel */}
        <div className="relative bg-[#0c0918] md:border-r md:border-white/10">
          {hasMedia ? (
            <CatalogMediaCarousel
              title={fullName}
              primaryImageUrl={vehicle.imageUrl}
              imageUrls={vehicle.imageUrls}
              videoUrl={vehicle.videoUrl}
              aspectClass="aspect-[4/3] md:aspect-auto md:h-full md:min-h-[420px]"
            />
          ) : (
            <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.22),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(56,189,248,0.18),transparent_55%)] p-6 text-center md:h-full md:min-h-[420px]">
              <div className="flex size-16 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/15 text-amber-200 shadow-lg">
                <Car className="size-8" />
              </div>
              <div className="space-y-1">
                <p className="font-gta text-sm font-extrabold tracking-wider text-white uppercase">
                  {fullName}
                </p>
                <p className="max-w-[230px] text-[11px] leading-relaxed text-white/60">
                  {t(
                    "ui.vehicles.no_photo_placeholder",
                    "Veículo catalogado sem foto real do jogo ainda."
                  )}
                </p>
              </div>
              {canAdminEdit && (
                <button
                  type="button"
                  onClick={() => onAdminEdit(vehicle)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/20 px-3.5 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-500/30"
                >
                  <Camera className="size-3.5" />
                  {t("ui.admin.add_photo_btn", "Adicionar foto / vídeo (Admin)")}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Specs, Spawns, Actions & Personal Note */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5 sm:p-6">
          <div className="pr-8">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#141026] uppercase"
                style={{ backgroundColor: cls?.colorHex ?? "#F59E0B" }}
              >
                {cls
                  ? language === "en-US"
                    ? cls.labelEn
                    : cls.labelPt
                  : vehicle.vehicleClass}
              </span>
              {methodMeta && (
                <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white/80 uppercase">
                  {language === "en-US" ? methodMeta.labelEn : methodMeta.labelPt}
                </span>
              )}
              {vehicle.verified && (
                <BadgeCheck className="size-4 text-emerald-400" />
              )}
              {vehicle.priceUsd !== null && (
                <span className="rounded border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-300">
                  ${vehicle.priceUsd.toLocaleString("en-US")}
                </span>
              )}
            </div>

            <h2 className="font-gta text-2xl font-extrabold tracking-wide text-white uppercase">
              {fullName}
            </h2>

            {vehicle.authorUsername && (
              <p className="mt-0.5 text-xs text-white/55">
                {t("ui.social.author_prefix", "por")} @{vehicle.authorUsername}
              </p>
            )}

            {desc && (
              <p className="mt-2.5 text-xs leading-relaxed text-white/80">
                {desc}
              </p>
            )}
          </div>

          {/* Interactive Actions Bar */}
          <div className="flex flex-wrap items-center gap-2 border-y border-white/10 py-3">
            <button
              type="button"
              disabled={busyGarage}
              onClick={() => onToggleGarage(vehicle)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                isOwned
                  ? "border-emerald-400/55 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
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
              aria-pressed={isLiked}
              onClick={() => onToggleVote(vehicle.slug)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                isLiked
                  ? "border-pink-400/60 bg-pink-500/25 text-pink-200"
                  : "border-white/15 bg-white/5 text-pink-300 hover:bg-pink-500/15"
              }`}
            >
              <Heart className={`size-3.5 ${isLiked ? "fill-current" : ""}`} />
              <span>{vehicle.votesCount ?? 0}</span>
              <span className="hidden sm:inline">
                {isLiked ? t("ui.common.liked", "Curtido") : t("ui.common.like", "Gostei")}
              </span>
            </button>

            {routeSlugs.length >= 2 && (
              <Link
                href={`/?routeSlugs=${encodeURIComponent(
                  routeSlugs.join(",")
                )}&routeLabel=${encodeURIComponent(fullName)}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/30"
              >
                <Route className="size-3.5" />
                {t("ui.vehicles.route_to_mod_shop", "Rota Spawn → Oficina")}
              </Link>
            )}

            <ShareFilterLinkButton
              label={t("ui.common.copy_link", "Copiar link")}
              copiedLabel={t("ui.common.link_copied", "Link copiado!")}
              onBuildUrl={() => {
                if (typeof window === "undefined") return "";
                const url = new URL(window.location.href);
                url.searchParams.set("vehicle", vehicle.slug);
                return url.toString();
              }}
            />

            {canAdminEdit && (
              <button
                type="button"
                onClick={() => onAdminEdit(vehicle)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Pencil className="size-3.5" />
                {t("ui.admin.edit_or_remove", "Editar / Remover")}
              </button>
            )}
          </div>

          {/* Tech Badges & Performance Bars */}
          <div className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-3.5">
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {vehicle.topSpeedMph && (
                <span className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 py-0.5 font-semibold text-sky-200">
                  <Gauge className="size-3.5" />
                  {vehicle.topSpeedMph} mph
                </span>
              )}
              {vehicle.wainkCompatible && (
                <span className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 font-bold text-sky-200">
                  <Radio className="size-3.5" />
                  WAiNK Compatível
                </span>
              )}
              {vehicle.keyClonerRequired && (
                <span className="inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 font-bold text-amber-200">
                  <KeyRound className="size-3.5" />
                  Exige Key Cloner
                </span>
              )}
            </div>

            {(vehicle.accelerationScore !== null ||
              vehicle.handlingScore !== null) && (
              <div className="grid grid-cols-1 gap-3 text-[11px] sm:grid-cols-2">
                {vehicle.accelerationScore !== null && (
                  <div>
                    <div className="mb-1 flex justify-between text-white/70">
                      <span>{t("ui.vehicles.accel_label", "Aceleração")}</span>
                      <span className="font-mono font-bold text-amber-300">
                        {vehicle.accelerationScore}/100
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${vehicle.accelerationScore}%` }}
                      />
                    </div>
                  </div>
                )}
                {vehicle.handlingScore !== null && (
                  <div>
                    <div className="mb-1 flex justify-between text-white/70">
                      <span>{t("ui.vehicles.handling_label", "Dirigibilidade")}</span>
                      <span className="font-mono font-bold text-sky-300">
                        {vehicle.handlingScore}/100
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-sky-400"
                        style={{ width: `${vehicle.handlingScore}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Spawns & Mod Shop Locations */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-sky-300 uppercase">
              <MapPin className="size-3.5" />
              {t("ui.vehicles.spawns_and_shops", "Spawns & Oficinas no Mapa")}
            </div>

            {vehicle.locations.length === 0 && !vehicle.recommendedModShopPinSlug ? (
              <div className="rounded-lg border border-dashed border-white/15 bg-black/25 p-3 text-xs text-white/60">
                Nenhum ponto de spawn vinculado ainda.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {vehicle.locations.map((loc) => (
                  <div
                    key={loc.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/35 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-white">{loc.pinTitlePt}</div>
                      {(loc.conditionPt || loc.spawnType) && (
                        <div className="mt-0.5 text-[11px] text-white/60">
                          {loc.spawnType}
                          {loc.conditionPt ? ` • ${loc.conditionPt}` : ""}
                        </div>
                      )}
                    </div>
                    <Link
                      href={`/?pin=${encodeURIComponent(loc.pinSlug)}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/30"
                    >
                      <MapPin className="size-3" />
                      {t("ui.common.open_map", "Ver no mapa")}
                    </Link>
                  </div>
                ))}

                {vehicle.recommendedModShopPinSlug && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs">
                    <div className="flex items-center gap-2 font-bold text-amber-200">
                      <Wrench className="size-3.5" />
                      <span>
                        Oficina Recomendada: {vehicle.recommendedModShopTitlePt}
                      </span>
                    </div>
                    <Link
                      href={`/?pin=${encodeURIComponent(
                        vehicle.recommendedModShopPinSlug
                      )}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-100 transition hover:bg-amber-500/35"
                    >
                      <MapPin className="size-3" />
                      {t("ui.common.open_map", "Ir à oficina")}
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Private Personal Note */}
          <PersonalNoteBox
            targetType="vehicle"
            targetSlug={vehicle.slug}
            targetTitle={fullName}
            compact
          />
        </div>
      </div>
    </div>
  );
}
