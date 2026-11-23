"use client";

import { Compass, MapPinPlus, Minus, Plus, UserCircle2 } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "@/context/TranslationContext";
import { useAuthStore } from "@/store/useAuthStore";

interface MapControlsProps {
  visiblePinsCount: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onOpenAuthModal: () => void;
  onOpenNewMarkerModal?: () => void;
}

export function MapControls({
  visiblePinsCount,
  onZoomIn,
  onZoomOut,
  onResetView,
  onOpenAuthModal,
  onOpenNewMarkerModal,
}: MapControlsProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const authHydrated = useAuthStore((s) => s.hasHydrated);

  return (
    <>
      {/* Top-Right: Visible Pin Count + New Marker + Profile Access (GTA 6 Indigo HUD) */}
      <div className="fixed top-3 right-3 z-20 flex items-center gap-2">
        <div className="font-gta hidden rounded border border-white/20 bg-[#141026]/90 px-3 py-1.5 text-xs font-semibold tracking-wider text-white/75 uppercase shadow-lg backdrop-blur-xl md:block">
          <span className="font-bold text-white">{visiblePinsCount}</span>{" "}
          {t("ui.map.visible_pins", "no mapa")}
        </div>

        {onOpenNewMarkerModal && (
          <button
            type="button"
            onClick={onOpenNewMarkerModal}
            className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/25 bg-[#141026]/95 px-3 py-1.5 text-xs font-bold tracking-wider text-white uppercase shadow-lg backdrop-blur-xl transition hover:bg-white hover:text-[#141026]"
          >
            <MapPinPlus className="size-4 text-sky-300" />
            <span>+ Marcador</span>
          </button>
        )}

        {authHydrated && user ? (
          <Link
            href={`/perfil/${encodeURIComponent(user.username)}`}
            className="font-gta inline-flex items-center gap-1.5 rounded border border-white/25 bg-[#141026]/95 px-3 py-1.5 text-xs font-bold tracking-wider text-white uppercase shadow-lg backdrop-blur-xl transition hover:bg-white hover:text-[#141026]"
          >
            <UserCircle2 className="size-4 text-sky-300" />
            <span>@{user.username}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/25 bg-[#141026]/95 px-3 py-1.5 text-xs font-bold tracking-wider text-white uppercase shadow-lg backdrop-blur-xl transition hover:bg-white hover:text-[#141026]"
          >
            <UserCircle2 className="size-4 text-sky-300" />
            <span>{t("ui.profile.my_profile", "Perfil")}</span>
          </button>
        )}
      </div>

      {/* Bottom-Right Zoom & Reset Compass Controls */}
      <div className="fixed right-3 bottom-3 z-20 flex flex-col gap-1 rounded-lg border border-white/20 bg-[#141026]/90 p-1.5 shadow-xl backdrop-blur-xl">
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Aproximar zoom"
          className="flex size-9 cursor-pointer items-center justify-center rounded text-white/85 transition hover:bg-white hover:text-[#141026]"
        >
          <Plus className="size-4" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Afastar zoom"
          className="flex size-9 cursor-pointer items-center justify-center rounded text-white/85 transition hover:bg-white hover:text-[#141026]"
        >
          <Minus className="size-4" />
        </button>
        <div className="mx-1 h-px bg-white/15" />
        <button
          type="button"
          onClick={onResetView}
          title={t("ui.map.reset_view", "Centralizar mapa")}
          aria-label={t("ui.map.reset_view", "Centralizar mapa")}
          className="flex size-9 cursor-pointer items-center justify-center rounded text-sky-300 transition hover:bg-white hover:text-[#141026]"
        >
          <Compass className="size-4" />
        </button>
      </div>
    </>
  );
}
