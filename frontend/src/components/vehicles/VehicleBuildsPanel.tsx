"use client";

import { Car, CheckCircle2, MapPin, Wrench } from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import type { VehicleDto } from "@/types/catalog";
import type { VehicleBuildMetaDto } from "@/types/config";
import { toggleMultiFilterValue } from "@/utils/urlFilters";

interface VehicleBuildsPanelProps {
  builds: VehicleBuildMetaDto[];
  vehicles: VehicleDto[];
  onOpenVehicle: (slug: string) => void;
}

const PURPOSE_LABELS: Record<
  string,
  { labelPt: string; labelEn: string; badgeClass: string }
> = {
  track: {
    labelPt: "Pista & Apex",
    labelEn: "Track & Apex",
    badgeClass: "border-sky-400/40 bg-sky-500/20 text-sky-200",
  },
  drift: {
    labelPt: "Drift",
    labelEn: "Drift",
    badgeClass: "border-pink-400/40 bg-pink-500/20 text-pink-200",
  },
  street: {
    labelPt: "Rua & Show",
    labelEn: "Street & Show",
    badgeClass: "border-purple-400/40 bg-purple-500/20 text-purple-200",
  },
  getaway: {
    labelPt: "Fuga & Golpes",
    labelEn: "Getaway & Heists",
    badgeClass: "border-rose-400/40 bg-rose-500/20 text-rose-200",
  },
  offroad: {
    labelPt: "Off-Road & Pântano",
    labelEn: "Off-Road & Swamp",
    badgeClass: "border-emerald-400/40 bg-emerald-500/20 text-emerald-200",
  },
};

export function VehicleBuildsPanel({
  builds,
  vehicles,
  onOpenVehicle,
}: VehicleBuildsPanelProps) {
  const { language } = useTranslation();
  const isEn = language === "en-US";
  const [selectedPurposes, setSelectedPurposes] = useState<string[]>([]);

  const vehicleBySlug = useMemo(
    () => new Map(vehicles.map((v) => [v.slug, v])),
    [vehicles]
  );

  const purposes = useMemo(
    () => Array.from(new Set(builds.map((b) => b.purposeTag))),
    [builds]
  );

  const filtered = useMemo(() => {
    if (selectedPurposes.length === 0) return builds;
    return builds.filter((b) => selectedPurposes.includes(b.purposeTag));
  }, [builds, selectedPurposes]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#141026]/85 p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={selectedPurposes.length === 0}
            onClick={() => setSelectedPurposes([])}
            className={`font-gta cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase transition ${
              selectedPurposes.length === 0
                ? "border-white bg-white text-[#141026]"
                : "border-white/15 bg-white/[0.04] text-white/75 hover:text-white"
            }`}
          >
            {isEn ? "All Builds" : "Todas as Builds"} ({builds.length})
          </button>
          {purposes.map((tag) => {
            const active = selectedPurposes.includes(tag);
            const meta = PURPOSE_LABELS[tag] ?? {
              labelPt: tag,
              labelEn: tag,
              badgeClass: "border-white/20 bg-white/10 text-white",
            };
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  telemetry.trackButtonClick(
                    `build_filter_${tag}`,
                    "vehicle_builds"
                  );
                  setSelectedPurposes((prev) => toggleMultiFilterValue(prev, tag));
                }}
                className={`font-gta cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase transition ${
                  active
                    ? "border-amber-300 bg-amber-400 text-[#141026]"
                    : "border-white/15 bg-white/[0.04] text-white/75 hover:text-white"
                }`}
              >
                {isEn ? meta.labelEn : meta.labelPt}
              </button>
            );
          })}
        </div>

        <ShareFilterLinkButton />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((build) => {
          const baseVehicle = vehicleBySlug.get(build.vehicleSlug);
          const cover =
            baseVehicle?.imageUrls?.[0] ?? baseVehicle?.imageUrl ?? null;
          const pMeta = PURPOSE_LABELS[build.purposeTag] ?? {
            labelPt: build.purposeTag,
            labelEn: build.purposeTag,
            badgeClass: "border-white/20 bg-white/10 text-white",
          };

          return (
            <article
              key={build.slug}
              className="flex flex-col overflow-hidden rounded-xl border border-white/15 bg-[#141026]/90 shadow-xl"
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0c0918]">
                {cover ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={cover}
                    alt={build.titlePt}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-amber-300/60">
                    <Car className="size-10" />
                  </div>
                )}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#141026] to-transparent" />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${pMeta.badgeClass}`}
                  >
                    {isEn ? pMeta.labelEn : pMeta.labelPt}
                  </span>
                </div>
                <span className="absolute top-2.5 right-2.5 rounded-full bg-black/75 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300 backdrop-blur-sm">
                  +${build.totalUpgradeUsd.toLocaleString("en-US")}{" "}
                  {isEn ? "parts" : "peças"}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div>
                  <div className="text-[11px] font-semibold text-amber-300">
                    {baseVehicle
                      ? `${baseVehicle.manufacturer} ${baseVehicle.modelName}`
                      : build.vehicleSlug}{" "}
                    • {isEn ? "by" : "por"} {build.authorName}
                  </div>
                  <h3 className="font-gta mt-0.5 text-base font-extrabold text-white uppercase">
                    {build.titlePt}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-white/70">
                    {build.notesPt}
                  </p>

                  <ul className="mt-3 space-y-1">
                    {build.partsPt.map((part) => (
                      <li
                        key={part}
                        className="flex items-start gap-1.5 text-[11px] text-white/85"
                      >
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-400" />
                        <span>{part}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  {baseVehicle && (
                    <button
                      type="button"
                      onClick={() => {
                        telemetry.track({
                          eventType: "vehicle_build_viewed",
                          metadata: { buildSlug: build.slug },
                        });
                        onOpenVehicle(baseVehicle.slug);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-white/15"
                    >
                      <Wrench className="size-3.5 text-amber-300" />
                      {isEn ? "View Specs" : "Ver Ficha"}
                    </button>
                  )}
                  <Link
                    href={`/?pin=${encodeURIComponent(build.modShopPinSlug)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-400 hover:text-[#141026]"
                  >
                    <MapPin className="size-3.5" />
                    {isEn ? "Mod Shop on Map" : "Oficina no Mapa"}
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
