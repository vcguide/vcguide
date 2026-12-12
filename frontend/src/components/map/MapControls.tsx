"use client";

import {
  Cloud,
  CloudOff,
  Compass,
  LogOut,
  MapPinPlus,
  Minus,
  Plus,
  UserCircle2,
} from "lucide-react";
import Link from "next/link";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { useAuthStore } from "@/store/useAuthStore";

interface MapControlsProps {
  visiblePinsCount: number;
  foundTrackableCount?: number;
  totalTrackableCount?: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onOpenAuthModal: () => void;
  onOpenNewMarkerModal?: () => void;
  onLogout?: () => void;
}

export function MapControls({
  visiblePinsCount,
  foundTrackableCount = 0,
  totalTrackableCount = 0,
  onZoomIn,
  onZoomOut,
  onResetView,
  onOpenAuthModal,
  onOpenNewMarkerModal,
  onLogout,
}: MapControlsProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const syncMode = useAuthStore((s) => s.syncMode);
  const authHydrated = useAuthStore((s) => s.hasHydrated);

  return (
    <>
      {/* Desktop Top-Right HUD (hidden on mobile; mobile has its dedicated slim top bar + bottom dock) */}
      <div className="absolute top-3 right-3 z-20 hidden items-center gap-2 md:flex">
        {totalTrackableCount > 0 && (
          <Link
            href="/progresso"
            onClick={() =>
              telemetry.trackButtonClick("hud_progress_pill", "map_controls")
            }
            className="font-gta inline-flex items-center gap-1.5 rounded border border-emerald-400/35 bg-[#141026]/90 px-3 py-1.5 text-xs font-bold tracking-wider text-emerald-300 uppercase shadow-lg backdrop-blur-xl transition hover:border-emerald-300 hover:bg-emerald-500/20"
            title={t("ui.progress.open_hub", "Abrir Hub de Progresso 100%")}
          >
            <span className="size-1.5 rounded-full bg-emerald-400" />
            <span>
              {foundTrackableCount.toLocaleString("pt-BR")} /{" "}
              {totalTrackableCount.toLocaleString("pt-BR")}
            </span>
            <span className="text-white/70">
              {t("ui.map.found_short", "encontrados")}
            </span>
          </Link>
        )}

        <div className="font-gta hidden rounded border border-white/15 bg-[#141026]/85 px-3 py-1.5 text-xs font-semibold tracking-wider text-white/75 uppercase shadow-lg backdrop-blur-xl lg:block">
          <span className="font-bold text-white">{visiblePinsCount}</span>{" "}
          {t("ui.map.visible_pins", "no mapa")}
        </div>

        {onOpenNewMarkerModal && (
          <button
            type="button"
            onClick={() => {
              telemetry.trackButtonClick("hud_add_marker", "map_controls");
              onOpenNewMarkerModal();
            }}
            className="font-gta inline-flex h-9 cursor-pointer items-center gap-1.5 rounded border border-white/20 bg-[#141026]/90 px-3 text-xs font-bold tracking-wider text-white uppercase shadow-lg backdrop-blur-xl transition hover:bg-white hover:text-[#141026]"
          >
            <MapPinPlus className="size-4 text-sky-300" />
            <span>{t("ui.map.add_marker", "+ Marcador")}</span>
          </button>
        )}

        {authHydrated && user ? (
          <div className="flex h-9 items-center overflow-hidden rounded border border-white/20 bg-[#141026]/92 shadow-lg backdrop-blur-xl">
            <span
              title={
                syncMode === "synced"
                  ? t("ui.map.cloud_synced_title", "Progresso sincronizado na nuvem")
                  : t("ui.map.local_saved_title", "Progresso salvo neste navegador")
              }
              className="flex h-full items-center justify-center border-r border-white/10 px-2.5"
            >
              {syncMode === "synced" ? (
                <Cloud className="size-3.5 text-emerald-400" />
              ) : (
                <CloudOff className="size-3.5 text-white/55" />
              )}
            </span>

            <Link
              href={`/perfil/${encodeURIComponent(user.username)}`}
              className="flex h-full items-center gap-2 px-2.5 text-xs font-bold text-white transition hover:bg-white hover:text-[#141026]"
            >
              <span className="font-gta flex size-5 items-center justify-center rounded bg-gradient-to-br from-[#6d4dd6] to-[#38bdf8] text-[10px] font-extrabold text-white">
                {user.username.slice(0, 2).toUpperCase()}
              </span>
              <span className="font-gta max-w-[100px] truncate tracking-wider uppercase">
                {user.displayName || user.username}
              </span>
            </Link>

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title={t("ui.map.logout", "Sair da conta")}
                aria-label={t("ui.map.logout", "Sair da conta")}
                className="flex h-full cursor-pointer items-center justify-center border-l border-white/10 px-2 text-white/65 transition hover:bg-red-500/25 hover:text-red-200"
              >
                <LogOut className="size-3.5" />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              telemetry.trackButtonClick("hud_login", "map_controls");
              onOpenAuthModal();
            }}
            className="font-gta inline-flex h-9 cursor-pointer items-center gap-1.5 rounded bg-white px-3.5 text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow-lg transition hover:bg-sky-200"
          >
            <UserCircle2 className="size-4" />
            <span>{t("ui.auth.login_optional_cta", "Entrar")}</span>
          </button>
        )}
      </div>

      {/* Bottom-Right Zoom & Reset Compass Controls */}
      <div className="absolute right-3 bottom-3 z-20 flex flex-col gap-1 rounded-xl border border-white/20 bg-[#141026]/90 p-1.5 shadow-xl backdrop-blur-xl">
        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick("map_zoom_in", "map_controls");
            onZoomIn();
          }}
          aria-label={t("ui.map.zoom_in", "Aproximar zoom")}
          className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-white/85 transition hover:bg-white hover:text-[#141026]"
        >
          <Plus className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick("map_zoom_out", "map_controls");
            onZoomOut();
          }}
          aria-label={t("ui.map.zoom_out", "Afastar zoom")}
          className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-white/85 transition hover:bg-white hover:text-[#141026]"
        >
          <Minus className="size-4" />
        </button>
        <div className="mx-1 h-px bg-white/15" />
        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick("map_reset_view", "map_controls");
            onResetView();
          }}
          title={t("ui.map.reset_view", "Centralizar mapa")}
          aria-label={t("ui.map.reset_view", "Centralizar mapa")}
          className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-sky-300 transition hover:bg-white hover:text-[#141026]"
        >
          <Compass className="size-4" />
        </button>
      </div>
    </>
  );
}
