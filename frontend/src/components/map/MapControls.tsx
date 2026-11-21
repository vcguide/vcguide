"use client";

import { Compass, Minus, Plus } from "lucide-react";
import { useTranslation } from "@/context/TranslationContext";
import { useAuthStore } from "@/store/useAuthStore";

interface MapControlsProps {
  visiblePinsCount: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onOpenAuthModal: () => void;
}

export function MapControls({
  visiblePinsCount,
  onZoomIn,
  onZoomOut,
  onResetView,
}: MapControlsProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const authHydrated = useAuthStore((s) => s.hasHydrated);

  return (
    <>
      {/* Top-Right Visible Pin Count Pill */}
      <div className="fixed top-3 right-3 z-20 hidden items-center gap-2 md:flex">
        <div className="rounded-xl border border-white/15 bg-zinc-950/85 px-3.5 py-2 text-xs font-medium text-zinc-300 shadow-lg backdrop-blur-xl">
          <span className="font-bold text-white">{visiblePinsCount}</span> pinos
          visíveis
          {authHydrated && user ? ` • @${user.username}` : ""}
        </div>
      </div>

      {/* Bottom-Right Zoom & Reset Compass Controls */}
      <div className="fixed right-3 bottom-3 z-20 flex flex-col gap-1.5 rounded-2xl border border-white/15 bg-zinc-950/85 p-1.5 shadow-xl backdrop-blur-xl">
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Aproximar zoom"
          className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-zinc-200 transition hover:bg-white/10 hover:text-white"
        >
          <Plus className="size-4" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Afastar zoom"
          className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-zinc-200 transition hover:bg-white/10 hover:text-white"
        >
          <Minus className="size-4" />
        </button>
        <div className="mx-1.5 h-px bg-white/10" />
        <button
          type="button"
          onClick={onResetView}
          title={t("ui.map.reset_view", "Centralizar Leonida")}
          aria-label={t("ui.map.reset_view", "Centralizar Leonida")}
          className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-pink-400 transition hover:bg-pink-500/20"
        >
          <Compass className="size-4" />
        </button>
      </div>
    </>
  );
}
