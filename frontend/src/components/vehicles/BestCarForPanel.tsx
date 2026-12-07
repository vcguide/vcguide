"use client";

import { Award, Car, GitCompare, MapPin } from "lucide-react";
import Link from "next/link";
import React, { useMemo } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import type { VehicleDto } from "@/types/catalog";
import type { VehicleBestForMetaDto } from "@/types/config";

interface BestCarForPanelProps {
  scenarios: VehicleBestForMetaDto[];
  vehicles: VehicleDto[];
  onCompareSlugs: (slugs: string[]) => void;
  onOpenVehicle: (slug: string) => void;
}

export function BestCarForPanel({
  scenarios,
  vehicles,
  onCompareSlugs,
  onOpenVehicle,
}: BestCarForPanelProps) {
  const { language } = useTranslation();
  const isEn = language === "en-US";
  const vehicleBySlug = useMemo(
    () => new Map(vehicles.map((v) => [v.slug, v])),
    [vehicles]
  );

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/15 bg-[#141026]/85 p-4">
        <h2 className="font-gta text-sm font-extrabold tracking-wider text-white uppercase">
          {isEn
            ? "What Is the Best Vehicle for Each Mission in Leonida?"
            : "Qual é o Melhor Carro Para Cada Missão em Leonida?"}
        </h2>
        <p className="mt-0.5 text-xs text-white/65">
          {isEn
            ? "Practical rankings based on top speed (mph), handling, off-road capability, value, and free street spawn availability."
            : "Rankings práticos baseados em velocidade (mph), dirigibilidade, capacidade off-road, custo-benefício e facilidade de spawn gratuito."}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {scenarios.map((sc) => {
          const winner = vehicleBySlug.get(sc.winnerVehicleSlug);
          const runners = sc.runnerUpSlugs
            .map((s) => vehicleBySlug.get(s))
            .filter((v): v is VehicleDto => Boolean(v));
          const allCompare = [
            winner?.slug,
            ...runners.map((r) => r.slug),
          ].filter((s): s is string => Boolean(s));

          return (
            <section
              key={sc.code}
              className="flex flex-col justify-between gap-3 rounded-xl border border-white/15 bg-[#141026]/90 p-4 shadow-xl"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-gta flex items-center gap-1.5 text-base font-extrabold text-amber-300 uppercase">
                      <Award className="size-4 shrink-0" />
                      {sc.titlePt}
                    </h3>
                    <p className="mt-0.5 text-xs text-white/65">
                      {sc.descriptionPt}
                    </p>
                  </div>

                  {allCompare.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        telemetry.trackButtonClick(
                          `best_for_compare_${sc.code}`,
                          "best_car_for"
                        );
                        onCompareSlugs(allCompare.slice(0, 3));
                      }}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-400 hover:text-[#141026]"
                    >
                      <GitCompare className="size-3.5" />
                      {isEn ? "Compare Top" : "Comparar Top"}
                    </button>
                  )}
                </div>

                {winner && (
                  <div
                    onClick={() => onOpenVehicle(winner.slug)}
                    className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 transition hover:border-amber-300"
                  >
                    <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-[#0c0918]">
                      {winner.imageUrls?.[0] || winner.imageUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={winner.imageUrls?.[0] ?? winner.imageUrl!}
                          alt={`${winner.manufacturer} ${winner.modelName}`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-amber-300/60">
                          <Car className="size-6" />
                        </div>
                      )}
                      <span className="absolute top-1 left-1 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold text-[#141026]">
                        #1
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-extrabold text-white">
                        {winner.manufacturer} {winner.modelName}
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-2 font-mono text-[11px] text-amber-200">
                        <span>{winner.topSpeedMph ?? "?"} mph</span>
                        <span>•</span>
                        <span>
                          {isEn ? "Accel" : "Acel"} {winner.accelerationScore ?? "?"}
                        </span>
                        <span>•</span>
                        <span>
                          {isEn ? "Hand" : "Dir"} {winner.handlingScore ?? "?"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-white/70">
                        {sc.reasonPt}
                      </p>
                    </div>
                  </div>
                )}

                {runners.length > 0 && (
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {runners.slice(0, 2).map((r, rIdx) => (
                      <div
                        key={r.slug}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenVehicle(r.slug)}
                          className="min-w-0 flex-1 cursor-pointer text-left"
                        >
                          <div className="text-[10px] font-bold text-white/55">
                            #{rIdx + 2} • {r.topSpeedMph ?? "?"} mph
                          </div>
                          <div className="truncate text-xs font-bold text-white hover:text-amber-200">
                            {r.manufacturer} {r.modelName}
                          </div>
                        </button>
                        {r.locations[0] && (
                          <Link
                            href={`/?pin=${encodeURIComponent(r.locations[0].pinSlug)}`}
                            title={isEn ? "View spawn on map" : "Ver spawn no mapa"}
                            className="shrink-0 rounded p-1 text-sky-300 hover:bg-sky-500/20"
                          >
                            <MapPin className="size-3.5" />
                          </Link>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
