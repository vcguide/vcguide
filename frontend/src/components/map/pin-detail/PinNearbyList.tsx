"use client";

import { Compass, Plus } from "lucide-react";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { useTranslation } from "@/context/TranslationContext";
import type { PinFeatureDto } from "@/types/config";

interface PinNearbyListProps {
  nearbyPins: Array<{ pin: PinFeatureDto; dist: number }>;
  onSelectPin?: (pin: PinFeatureDto) => void;
  onAddToRoute?: (pinId: number) => void;
}

export function PinNearbyList({
  nearbyPins,
  onSelectPin,
  onAddToRoute,
}: PinNearbyListProps) {
  const { language, t } = useTranslation();

  if (nearbyPins.length === 0) return null;

  return (
    <div className="rounded border border-white/10 bg-white/[0.02] p-3">
      <div className="font-gta mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-white/90 uppercase">
        <Compass className="size-3.5 text-sky-300" />
        {t("ui.map.nearby_pins_title", "Perto deste local")}
      </div>
      <div className="flex flex-col gap-1.5">
        {nearbyPins.map(({ pin, dist }) => (
          <div
            key={pin.id}
            className="flex items-center justify-between gap-2 rounded border border-white/[0.08] bg-[#141026]/80 px-2.5 py-1.5"
          >
            <button
              type="button"
              onClick={() => onSelectPin?.(pin)}
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
            >
              <AssetIcon iconKey={pin.properties.iconKey} size="sm" />
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white hover:text-sky-300">
                  {language === "en-US" && pin.properties.titleEn
                    ? pin.properties.titleEn
                    : pin.properties.titlePt}
                </div>
                <div className="truncate text-[10px] text-white/55">
                  {pin.properties.categoryNamePt} • ~{Math.round(dist)}m
                </div>
              </div>
            </button>
            {onAddToRoute && (
              <button
                type="button"
                onClick={() => onAddToRoute(pin.id)}
                title={t("ui.map.add_to_route", "Adicionar à rota")}
                aria-label={`${t("ui.map.add_to_route", "Adicionar à rota")}: ${pin.properties.titlePt}`}
                className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded border border-sky-300/35 bg-sky-400/15 text-sky-300 transition hover:bg-white hover:text-[#141026]"
              >
                <Plus className="size-3" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
