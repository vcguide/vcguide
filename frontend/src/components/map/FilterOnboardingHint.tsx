"use client";

import { Compass, Filter, Sparkles, X } from "lucide-react";
import React, { useEffect, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { useAuthStore } from "@/store/useAuthStore";

const FILTER_GUIDE_DISMISSED_KEY = "gta6maps-filter-guide-dismissed-v1";

interface FilterOnboardingHintProps {
  visiblePinsCount: number;
  totalPinsCount: number;
  onSelectEssentials: () => void;
  onSelectCollectibles: () => void;
  onSelectAll: () => void;
  onOpenFilters: () => void;
}

export function FilterOnboardingHint({
  visiblePinsCount,
  totalPinsCount,
  onSelectEssentials,
  onSelectCollectibles,
  onSelectAll,
  onOpenFilters,
}: FilterOnboardingHintProps) {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || isAuthenticated) return;
    const timer = window.setTimeout(() => {
      try {
        const dismissed =
          window.localStorage.getItem(FILTER_GUIDE_DISMISSED_KEY) === "1";
        if (!dismissed) {
          setOpen(true);
        }
      } catch {
        setOpen(true);
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [isAuthenticated]);

  const dismiss = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(FILTER_GUIDE_DISMISSED_KEY, "1");
    } catch {
      /* Ignore storage quota errors */
    }
  };

  if (!open || isAuthenticated) return null;

  return (
    <aside
      aria-label={t(
        "ui.map.filters_onboarding_aria",
        "Guia rápido de filtros do mapa"
      )}
      className="absolute top-16 right-2 left-2 z-25 mx-auto max-w-sm rounded-xl border border-sky-400/35 bg-[#141026]/95 p-3.5 text-white shadow-2xl backdrop-blur-xl md:top-16 md:right-auto md:left-[374px]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-sky-300 uppercase">
          <Compass className="size-4 shrink-0" />
          <span>
            {t("ui.map.filters_onboarding_title", "Modo Limpo Ativado")}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick(
              "filter_onboarding_dismiss",
              "map_onboarding"
            );
            dismiss();
          }}
          aria-label={t(
            "ui.map.filters_onboarding_dismiss",
            "Fechar dica de filtros"
          )}
          className="cursor-pointer rounded p-1 text-white/60 hover:bg-white/10 hover:text-white"
        >
          <X className="size-3.5" />
        </button>
      </div>

      <p className="mt-1.5 text-[11px] leading-relaxed text-white/75">
        {t(
          "ui.map.filters_onboarding_desc",
          `Exibindo ${visiblePinsCount} pontos essenciais (Casas Seguras, Missões, Oficinas e Garagens) para manter o mapa limpo. Ative os Filtros quando quiser explorar todos os ${totalPinsCount} locais.`,
          { visible: visiblePinsCount, total: totalPinsCount }
        )}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick(
              "preset_essentials_onboarding",
              "map_onboarding"
            );
            onSelectEssentials();
            dismiss();
          }}
          className="font-gta cursor-pointer rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-extrabold tracking-wider text-[#141026] uppercase transition hover:bg-sky-200"
        >
          {t("ui.map.preset_essentials", "Essenciais")} ({visiblePinsCount})
        </button>

        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick(
              "preset_collectibles_onboarding",
              "map_onboarding"
            );
            onSelectCollectibles();
            dismiss();
          }}
          className="font-gta inline-flex cursor-pointer items-center gap-1 rounded-lg border border-pink-400/40 bg-pink-500/20 px-2.5 py-1.5 text-[11px] font-bold tracking-wider text-pink-200 uppercase transition hover:bg-pink-500 hover:text-white"
        >
          <Sparkles className="size-3" />
          {t("ui.map.collectibles_only", "Colecionáveis")}
        </button>

        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick(
              "preset_all_onboarding",
              "map_onboarding"
            );
            onSelectAll();
            dismiss();
          }}
          className="font-gta cursor-pointer rounded-lg border border-white/20 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold tracking-wider text-white/85 uppercase transition hover:bg-white/15"
        >
          {t("ui.map.show_all", "Tudo")} ({totalPinsCount})
        </button>

        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick(
              "open_filters_onboarding",
              "map_onboarding"
            );
            onOpenFilters();
            dismiss();
          }}
          className="font-gta inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold tracking-wider text-sky-200 uppercase transition hover:bg-sky-500/30"
        >
          <Filter className="size-3" />
          {t("ui.map.filters", "Filtros")}
        </button>
      </div>
    </aside>
  );
}
