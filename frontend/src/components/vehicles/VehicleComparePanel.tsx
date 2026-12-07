"use client";

import { Car, Check, KeyRound, MapPin, Plus, Radio, Trophy, X } from "lucide-react";
import Link from "next/link";
import React, { useMemo } from "react";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import type { VehicleDto, VehiclesMetaDto } from "@/types/catalog";

interface VehicleComparePanelProps {
  vehicles: VehicleDto[];
  meta: VehiclesMetaDto;
  selectedSlugs: string[];
  onChangeSlugs: (nextSlugs: string[]) => void;
  onOpenVehicle: (slug: string) => void;
}

export function VehicleComparePanel({
  vehicles,
  meta,
  selectedSlugs,
  onChangeSlugs,
  onOpenVehicle,
}: VehicleComparePanelProps) {
  const { language } = useTranslation();
  const isEn = language === "en-US";
  const vehicleBySlug = useMemo(
    () => new Map(vehicles.map((v) => [v.slug, v])),
    [vehicles]
  );

  const chosen = useMemo(
    () =>
      selectedSlugs
        .map((s) => vehicleBySlug.get(s))
        .filter((v): v is VehicleDto => Boolean(v)),
    [selectedSlugs, vehicleBySlug]
  );

  const sortedOptions = useMemo(
    () =>
      [...vehicles].sort((a, b) =>
        `${a.manufacturer} ${a.modelName}`.localeCompare(
          `${b.manufacturer} ${b.modelName}`
        )
      ),
    [vehicles]
  );

  const bestSpeed = useMemo(
    () => Math.max(0, ...chosen.map((v) => v.topSpeedMph ?? 0)),
    [chosen]
  );
  const bestAccel = useMemo(
    () => Math.max(0, ...chosen.map((v) => v.accelerationScore ?? 0)),
    [chosen]
  );
  const bestHandling = useMemo(
    () => Math.max(0, ...chosen.map((v) => v.handlingScore ?? 0)),
    [chosen]
  );
  const lowestPrice = useMemo(() => {
    const priced = chosen
      .map((v) => v.priceUsd)
      .filter((p): p is number => typeof p === "number" && p > 0);
    return priced.length > 0 ? Math.min(...priced) : 0;
  }, [chosen]);

  const classLabel = (code: string) => {
    const cls = meta.classes.find((c) => c.code === code);
    return (isEn ? cls?.labelEn : cls?.labelPt) ?? code;
  };

  const setSlotSlug = (slotIndex: number, slug: string) => {
    const next = [...selectedSlugs];
    if (!slug) {
      next.splice(slotIndex, 1);
    } else {
      next[slotIndex] = slug;
    }
    const deduped = Array.from(new Set(next.filter(Boolean))).slice(0, 3);
    telemetry.track({
      eventType: "vehicle_compared",
      metadata: { ids: deduped },
    });
    onChangeSlugs(deduped);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#141026]/85 p-4">
        <div>
          <h2 className="font-gta text-sm font-extrabold tracking-wider text-white uppercase">
            {isEn
              ? "Side-by-Side Comparison (up to 3 vehicles)"
              : "Comparador Lado a Lado (até 3 veículos)"}
          </h2>
          <p className="mt-0.5 text-xs text-white/65">
            {isEn
              ? "Select any model to compare top speed (mph), acceleration, handling, price, and free spawns."
              : "Selecione qualquer modelo para comparar velocidade (mph), aceleração, dirigibilidade, preço e spawns gratuitos."}
          </p>
        </div>

        <ShareFilterLinkButton
          label={isEn ? "Copy comparison link" : "Copiar link da comparação"}
        />
      </div>

      {/* 3 Picker Slots */}
      <div className="grid gap-3 md:grid-cols-3">
        {[0, 1, 2].map((slotIdx) => {
          const current = chosen[slotIdx];
          return (
            <div
              key={slotIdx}
              className="rounded-xl border border-white/15 bg-[#141026]/90 p-3.5"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-gta text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                  {isEn ? `Vehicle #${slotIdx + 1}` : `Veículo #${slotIdx + 1}`}
                </span>
                {current && chosen.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSlotSlug(slotIdx, "")}
                    aria-label={
                      isEn
                        ? "Remove vehicle from comparison"
                        : "Remover veículo da comparação"
                    }
                    className="cursor-pointer rounded p-1 text-white/55 hover:bg-white/10 hover:text-white"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <select
                value={current?.slug ?? ""}
                onChange={(e) => setSlotSlug(slotIdx, e.target.value)}
                aria-label={
                  isEn
                    ? `Choose vehicle ${slotIdx + 1}`
                    : `Escolher veículo ${slotIdx + 1}`
                }
                className="h-9 w-full rounded-lg border border-white/20 bg-black/50 px-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="">
                  {isEn ? "— Select vehicle —" : "— Selecionar veículo —"}
                </option>
                {sortedOptions.map((v) => (
                  <option key={v.slug} value={v.slug}>
                    {v.manufacturer} {v.modelName} ({v.topSpeedMph ?? "?"} mph)
                  </option>
                ))}
              </select>

              {current ? (
                <div className="mt-3 space-y-3">
                  <div
                    onClick={() => onOpenVehicle(current.slug)}
                    className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-lg border border-white/10 bg-[#0c0918]"
                  >
                    {current.imageUrls?.[0] || current.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={current.imageUrls?.[0] ?? current.imageUrl!}
                        alt={`${current.manufacturer} ${current.modelName}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-amber-300/60">
                        <Car className="size-9" />
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-white/60 uppercase">
                      {classLabel(current.vehicleClass)}
                    </div>
                    <h3 className="font-gta text-base font-extrabold text-white uppercase">
                      {current.manufacturer} {current.modelName}
                    </h3>
                  </div>

                  {/* Stat Bars with Winner Badge */}
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-white/70">
                          {isEn ? "Top Speed" : "Velocidade Máx."}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-white">
                          {current.topSpeedMph ?? 0} mph
                          {bestSpeed > 0 && current.topSpeedMph === bestSpeed && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">
                              <Trophy className="size-2.5" /> {isEn ? "Best" : "Melhor"}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/50">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-pink-500"
                          style={{
                            width: `${Math.min(100, Math.round(((current.topSpeedMph ?? 0) / 180) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-white/70">
                          {isEn ? "Acceleration" : "Aceleração"}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-white">
                          {current.accelerationScore ?? 0}/100
                          {bestAccel > 0 &&
                            current.accelerationScore === bestAccel && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">
                                <Trophy className="size-2.5" /> {isEn ? "Best" : "Melhor"}
                              </span>
                            )}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/50">
                        <div
                          className="h-full bg-sky-400"
                          style={{ width: `${current.accelerationScore ?? 0}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-white/70">
                          {isEn ? "Handling" : "Dirigibilidade"}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-white">
                          {current.handlingScore ?? 0}/100
                          {bestHandling > 0 &&
                            current.handlingScore === bestHandling && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">
                                <Trophy className="size-2.5" /> {isEn ? "Best" : "Melhor"}
                              </span>
                            )}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/50">
                        <div
                          className="h-full bg-emerald-400"
                          style={{ width: `${current.handlingScore ?? 0}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/10 pt-2">
                      <span className="text-white/65">
                        {isEn ? "Base Price" : "Valor Base"}
                      </span>
                      <span className="font-mono font-bold text-amber-300">
                        {current.priceUsd
                          ? `$${current.priceUsd.toLocaleString("en-US")}`
                          : "—"}
                        {lowestPrice > 0 && current.priceUsd === lowestPrice && (
                          <span className="ml-1 rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] text-emerald-300">
                            {isEn ? "Cheapest" : "Mais barato"}
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {current.wainkCompatible && (
                        <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                          <Radio className="size-3" /> WAiNK
                        </span>
                      )}
                      {current.keyClonerRequired && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                          <KeyRound className="size-3" /> Key Cloner
                        </span>
                      )}
                      {current.locations.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                          <Check className="size-3" /> Grátis no Mapa
                        </span>
                      )}
                    </div>

                    {current.locations[0] && (
                      <Link
                        href={`/?pin=${encodeURIComponent(current.locations[0].pinSlug)}`}
                        className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 py-2 text-[11px] font-bold text-sky-200 hover:bg-sky-400 hover:text-[#141026]"
                      >
                        <MapPin className="size-3.5" />
                        Ir para Spawn no Mapa
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 py-10 text-center text-xs text-white/50">
                  <Plus className="size-5 text-white/40" />
                  <span>Adicione um 3º carro para comparar</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
