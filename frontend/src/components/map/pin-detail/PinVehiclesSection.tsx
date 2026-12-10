"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Car, Check, Gauge, KeyRound, Radio, Route, Wrench } from "lucide-react";
import Link from "next/link";
import React, { useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { vehicleApi } from "@/services/api/clients";
import { ApiProblemError } from "@/services/api/HttpClient";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import type { VehicleDto } from "@/types/catalog";
import type { PinFeatureDto } from "@/types/config";

const VEHICLE_PIN_CATEGORIES = new Set([
  "unique-vehicles",
  "supercars",
  "mod-shops",
  "garages",
  "vehicle-rentals",
]);

interface PinVehiclesSectionProps {
  pinId: number;
  pinSlug: string;
  categorySlug: string;
  allPins: PinFeatureDto[];
  isAuthenticated: boolean;
  onSelectPin?: (pin: PinFeatureDto) => void;
  onTracePinsRoute?: (pinIds: number[], label: string) => void;
  onOpenAuthModal?: () => void;
  onNotify?: (kind: "success" | "info" | "error", text: string) => void;
}

export function PinVehiclesSection({
  pinId,
  pinSlug,
  categorySlug,
  allPins,
  isAuthenticated,
  onSelectPin,
  onTracePinsRoute,
  onOpenAuthModal,
  onNotify,
}: PinVehiclesSectionProps) {
  const { language, t } = useTranslation();
  const queryClient = useQueryClient();
  const isVehiclePin = VEHICLE_PIN_CATEGORIES.has(categorySlug);
  const [busyVehicleId, setBusyVehicleId] = useState<number | null>(null);

  const { data: vehicles = [], isLoading } = useQuery<VehicleDto[]>({
    queryKey: ["pin-vehicles", pinSlug],
    queryFn: async () => {
      try {
        return await vehicleApi.listVehiclesByPin(pinSlug);
      } catch (err) {
        if (err instanceof ApiProblemError && err.problem.status === 404) {
          return [];
        }
        throw err;
      }
    },
    enabled: isVehiclePin && Boolean(pinSlug),
    retry: 0,
  });

  const { data: garage } = useQuery({
    queryKey: ["my-garage", isAuthenticated],
    queryFn: () => vehicleApi.listGarage(),
    enabled: isVehiclePin && isAuthenticated,
    staleTime: 60 * 1000,
  });

  if (!isVehiclePin) return null;
  if (!isLoading && vehicles.length === 0) return null;

  const ownedVehicleIds = new Set(garage?.vehicleIds ?? []);

  const handleToggleGarage = async (vehicle: VehicleDto) => {
    if (!isAuthenticated) {
      onOpenAuthModal?.();
      return;
    }
    const currentlyOwned = ownedVehicleIds.has(vehicle.id);
    setBusyVehicleId(vehicle.id);
    try {
      if (currentlyOwned) {
        await vehicleApi.removeFromGarage(vehicle.id);
      } else {
        await vehicleApi.addToGarage(vehicle.id);
      }
      telemetry.track({
        eventType: "vehicle_garage_toggled",
        pinSlug,
        categorySlug,
        metadata: { vehicleId: vehicle.id, owned: !currentlyOwned },
      });
      await queryClient.invalidateQueries({ queryKey: ["my-garage"] });
      onNotify?.(
        "success",
        currentlyOwned
          ? t("vehicle.garage.removed", "Veículo removido da sua garagem.")
          : t("vehicle.garage.added", "Veículo adicionado à sua garagem!")
      );
    } catch (err) {
      if (err instanceof ApiProblemError && err.problem.status === 401) {
        onOpenAuthModal?.();
      }
      const normalized = ErrorMapper.normalize(err, t);
      onNotify?.("error", normalized.message);
    } finally {
      setBusyVehicleId(null);
    }
  };

  return (
    <div className="rounded border border-amber-400/25 bg-amber-500/[0.04] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-300 uppercase">
          <Car className="size-3.5" />
          {categorySlug === "mod-shops"
            ? t("ui.vehicles.mod_shop_compatible", "Veículos Recomendados")
            : t("ui.vehicles.pin_specs_title", "Ficha do Veículo & Garagem")}
        </div>
        <Link
          href="/veiculos"
          className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-amber-200 transition hover:bg-white/15"
        >
          {t("nav.vehicles", "Veículos")}
        </Link>
      </div>

      {isLoading ? (
        <div className="py-2 text-center text-[11px] text-white/55">
          {t("ui.common.loading", "Carregando...")}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {vehicles.map((vehicle) => {
            const isOwned = ownedVehicleIds.has(vehicle.id);
            const currentLocation = vehicle.locations.find(
              (loc) => loc.pinSlug === pinSlug
            );
            const modShopPin =
              vehicle.recommendedModShopPinSlug &&
              vehicle.recommendedModShopPinSlug !== pinSlug
                ? allPins.find(
                    (p) => p.properties.slug === vehicle.recommendedModShopPinSlug
                  )
                : undefined;

            return (
              <div
                key={vehicle.id}
                className="flex flex-col gap-2 rounded border border-white/10 bg-black/30 p-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">
                      {vehicle.manufacturer} {vehicle.modelName}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-white/65">
                      <span className="uppercase">{vehicle.vehicleClass}</span>
                      {vehicle.topSpeedMph && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-0.5 text-sky-300">
                            <Gauge className="size-2.5" />
                            {vehicle.topSpeedMph} mph
                          </span>
                        </>
                      )}
                      {vehicle.priceUsd !== null && (
                        <>
                          <span>•</span>
                          <span className="font-mono text-emerald-300">
                            ${vehicle.priceUsd.toLocaleString("en-US")}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Special Mechanics Badges (WAiNK & Key Cloner) */}
                {(vehicle.wainkCompatible || vehicle.keyClonerRequired) && (
                  <div className="flex flex-wrap gap-1.5">
                    {vehicle.wainkCompatible && (
                      <span className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                        <Radio className="size-3" />
                        {t("ui.vehicles.waink_compatible", "Compatível WAiNK")}
                      </span>
                    )}
                    {vehicle.keyClonerRequired && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                        <KeyRound className="size-3" />
                        {t("ui.vehicles.key_cloner_required", "Exige Key Cloner")}
                      </span>
                    )}
                  </div>
                )}

                {currentLocation && (
                  <p className="text-[11px] leading-relaxed text-white/80">
                    {language === "en-US" && currentLocation.conditionEn
                      ? currentLocation.conditionEn
                      : currentLocation.conditionPt}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    disabled={busyVehicleId === vehicle.id}
                    onClick={() => void handleToggleGarage(vehicle)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 text-[11px] font-bold transition ${
                      isOwned
                        ? "border border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                        : "border border-white/20 bg-white/10 text-white hover:bg-white hover:text-[#141026]"
                    }`}
                  >
                    <Check className="size-3" />
                    {isOwned
                      ? t("ui.vehicles.in_my_garage", "Na Minha Garagem")
                      : t("ui.vehicles.add_to_garage", "Adicionar à Garagem")}
                  </button>

                  {modShopPin && onSelectPin && (
                    <button
                      type="button"
                      onClick={() => onSelectPin(modShopPin)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-white/15"
                    >
                      <Wrench className="size-3" />
                      {modShopPin.properties.titlePt}
                    </button>
                  )}

                  {modShopPin && onTracePinsRoute && (
                    <button
                      type="button"
                      onClick={() =>
                        onTracePinsRoute(
                          [pinId, modShopPin.id],
                          `${vehicle.manufacturer} ${vehicle.modelName}`
                        )
                      }
                      title={t(
                        "ui.vehicles.route_to_mod_shop",
                        "Traçar rota até oficina recomendada"
                      )}
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-sky-400/30 bg-sky-500/15 px-2 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/30"
                    >
                      <Route className="size-3" />
                      Mod Shop
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
