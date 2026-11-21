"use client";

import {
  Compass,
  Layers,
  Menu,
  Minus,
  Plus,
  Search,
  UserCircle2,
} from "lucide-react";
import { useTranslation } from "@/context/TranslationContext";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore, type BasemapMode } from "@/store/useMapStore";

interface MapControlsProps {
  visiblePinsCount: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onOpenAuthModal: () => void;
}

const LAYER_OPTIONS: Array<{ id: BasemapMode; label: string }> = [
  { id: "satellite", label: "Satélite" },
  { id: "atlas", label: "Dupzor v51" },
  { id: "roads", label: "Yanis v18" },
];

export function MapControls({
  visiblePinsCount,
  onZoomIn,
  onZoomOut,
  onResetView,
  onOpenAuthModal,
}: MapControlsProps) {
  const { t } = useTranslation();
  const sidebarOpen = useMapStore((s) => s.sidebarOpen);
  const setSidebarOpen = useMapStore((s) => s.setSidebarOpen);
  const activeBasemap = useMapStore((s) => s.activeBasemap);
  const setActiveBasemap = useMapStore((s) => s.setActiveBasemap);
  const searchQuery = useMapStore((s) => s.searchQuery);
  const setSearchQuery = useMapStore((s) => s.setSearchQuery);
  const user = useAuthStore((s) => s.user);
  const authHydrated = useAuthStore((s) => s.hasHydrated);

  return (
    <>
      {/* Top-Left / Mobile Floating Bar when sidebar is collapsed */}
      {!sidebarOpen && (
        <div className="fixed top-3 right-3 left-3 z-20 flex items-center gap-2 md:right-auto md:w-[340px]">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir painel de categorias"
            className="flex h-11 cursor-pointer items-center gap-2 rounded-2xl border border-white/15 bg-gradient-to-r from-fuchsia-600 via-rose-500 to-orange-500 px-3.5 text-xs font-bold text-white shadow-xl"
          >
            <Menu className="size-4" />
            <span>Filtros</span>
          </button>

          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-3.5 left-3 size-4 text-zinc-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar em Leonida..."
              className="h-11 w-full rounded-2xl border border-white/15 bg-zinc-950/90 pr-3 pl-9 text-xs text-white shadow-xl backdrop-blur-xl placeholder:text-zinc-400 focus:border-pink-400 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={onOpenAuthModal}
            aria-label="Conta e Sincronização"
            className="flex h-11 cursor-pointer items-center justify-center rounded-2xl border border-white/15 bg-zinc-950/90 px-3 text-white shadow-xl backdrop-blur-xl"
          >
            <UserCircle2 className="size-5 text-pink-400" />
          </button>
        </div>
      )}

      {/* Top-Right Basemap Switcher & Visible Pin Count */}
      <div className="fixed top-3 right-3 z-20 hidden items-center gap-2 md:flex">
        <div className="rounded-xl border border-white/15 bg-zinc-950/85 px-3 py-2 text-xs font-medium text-zinc-300 shadow-lg backdrop-blur-xl">
          <span className="font-bold text-white">{visiblePinsCount}</span> pinos
          visíveis
          {authHydrated && user ? ` • @${user.username}` : ""}
        </div>

        <div
          className="flex items-center gap-1 rounded-xl border border-white/15 bg-zinc-950/85 p-1 shadow-lg backdrop-blur-xl"
          role="group"
          aria-label="Estilo do mapa"
        >
          <Layers className="mx-1.5 size-3.5 text-pink-400" />
          {LAYER_OPTIONS.map((layer) => (
            <button
              key={layer.id}
              type="button"
              onClick={() => setActiveBasemap(layer.id)}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                activeBasemap === layer.id
                  ? "bg-gradient-to-r from-fuchsia-600 to-orange-500 text-white shadow"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {layer.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom-Right Zoom & Reset Compass Controls */}
      <div className="fixed right-3 bottom-11 z-20 flex flex-col gap-1.5 rounded-2xl border border-white/15 bg-zinc-950/85 p-1.5 shadow-xl backdrop-blur-xl">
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

      {/* CC BY 4.0 Attribution Pill for GTADB.org */}
      <div className="fixed right-3 bottom-2.5 z-20 rounded-full border border-white/10 bg-zinc-950/80 px-3 py-1 text-[10px] text-zinc-400 shadow backdrop-blur-md">
        Mapa & Dados:{" "}
        <a
          href="https://map.gtadb.org"
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-zinc-200 underline-offset-2 hover:text-pink-300 hover:underline"
        >
          GTADB.org
        </a>{" "}
        •{" "}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noreferrer"
          className="hover:text-zinc-200 hover:underline"
        >
          CC BY 4.0
        </a>
      </div>
    </>
  );
}
