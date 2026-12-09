"use client";

import {
  Car,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import type { VehicleDto, VehicleMapLocationDto } from "@/types/catalog";

interface VehicleLocationsDirectoryPanelProps {
  mapLocations: VehicleMapLocationDto[];
  vehicles: VehicleDto[];
  onOpenVehicle?: (slug: string) => void;
}

type LocationCategoryFilter =
  | "all"
  | "unique-vehicles"
  | "supercars"
  | "mod-shops"
  | "pay-n-spray"
  | "garages"
  | "car-washes"
  | "vehicle-rentals";

const LOCATION_CATEGORIES: Record<
  Exclude<LocationCategoryFilter, "all">,
  { pt: string; en: string; cls: string }
> = {
  "unique-vehicles": {
    pt: "Spawns Únicos",
    en: "Unique Spawns",
    cls: "border-amber-400/35 bg-amber-500/15 text-amber-200",
  },
  supercars: {
    pt: "Super Carros",
    en: "Supercars",
    cls: "border-red-400/35 bg-red-500/15 text-red-200",
  },
  "mod-shops": {
    pt: "Oficinas de Tuning",
    en: "Mod Shops",
    cls: "border-sky-400/35 bg-sky-500/15 text-sky-200",
  },
  "pay-n-spray": {
    pt: "Pay 'n' Spray",
    en: "Pay 'n' Spray",
    cls: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
  },
  garages: {
    pt: "Garagens",
    en: "Garages",
    cls: "border-purple-400/35 bg-purple-500/15 text-purple-200",
  },
  "car-washes": {
    pt: "Lava-Rápidos",
    en: "Car Washes",
    cls: "border-cyan-400/35 bg-cyan-500/15 text-cyan-200",
  },
  "vehicle-rentals": {
    pt: "Aluguéis",
    en: "Rentals",
    cls: "border-pink-400/35 bg-pink-500/15 text-pink-200",
  },
};

export function VehicleLocationsDirectoryPanel({
  mapLocations,
  vehicles,
  onOpenVehicle,
}: VehicleLocationsDirectoryPanelProps) {
  const { language, t } = useTranslation();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<LocationCategoryFilter>("all");
  const [regionFilter, setRegionFilter] = useState<string>("all");

  const vehicleByPinSlug = useMemo(() => {
    const map = new Map<string, VehicleDto[]>();
    for (const v of vehicles) {
      for (const loc of v.locations) {
        const list = map.get(loc.pinSlug) ?? [];
        list.push(v);
        map.set(loc.pinSlug, list);
      }
      if (v.recommendedModShopPinSlug) {
        const list = map.get(v.recommendedModShopPinSlug) ?? [];
        if (!list.some((x) => x.slug === v.slug)) {
          list.push(v);
          map.set(v.recommendedModShopPinSlug, list);
        }
      }
    }
    return map;
  }, [vehicles]);

  const availableRegions = useMemo(() => {
    const map = new Map<string, string>();
    for (const loc of mapLocations) {
      if (loc.regionSlug) {
        map.set(loc.regionSlug, loc.regionNamePt ?? loc.regionSlug);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [mapLocations]);

  const countsByCategory = useMemo(() => {
    const counts: Record<LocationCategoryFilter, number> = {
      all: mapLocations.length,
      "unique-vehicles": 0,
      supercars: 0,
      "mod-shops": 0,
      "pay-n-spray": 0,
      garages: 0,
      "car-washes": 0,
      "vehicle-rentals": 0,
    };
    for (const loc of mapLocations) {
      counts[loc.categorySlug] = (counts[loc.categorySlug] ?? 0) + 1;
    }
    return counts;
  }, [mapLocations]);

  const filteredLocations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mapLocations.filter((loc) => {
      if (category !== "all" && loc.categorySlug !== category) return false;
      if (regionFilter !== "all" && loc.regionSlug !== regionFilter) return false;
      if (q) {
        const linkedNames = (vehicleByPinSlug.get(loc.slug) ?? [])
          .map((v) => `${v.manufacturer} ${v.modelName}`)
          .join(" ");
        const hay = `${loc.titlePt} ${loc.titleEn ?? ""} ${loc.regionNamePt ?? ""} ${loc.descriptionPt ?? ""} ${linkedNames}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mapLocations, category, regionFilter, query, vehicleByPinSlug]);

  const hasFilters = Boolean(query.trim()) || category !== "all" || regionFilter !== "all";

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-xl border border-white/15 bg-[#141026]/80 p-4 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/45" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                "ui.vehicles.search_locations_placeholder",
                "Buscar oficina, spawn de veículo único, Pay 'n' Spray ou região..."
              )}
              className="h-9 w-full rounded border border-white/15 bg-black/40 pr-3 pl-9 text-xs text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            aria-label={t("ui.fashion.filter_region", "Filtrar por região")}
            className="h-9 rounded border border-white/15 bg-black/50 px-3 text-xs text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="all">
              {t("ui.fashion.all_regions", "Todas as regiões")}
            </option>
            {availableRegions.map(([slug, name]) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("all");
                setRegionFilter("all");
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white/80 hover:bg-white/15"
            >
              <RotateCcw className="size-3.5" />
              {t("ui.common.clear_filters", "Limpar")}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              "all",
              "unique-vehicles",
              "supercars",
              "mod-shops",
              "pay-n-spray",
              "garages",
              "car-washes",
              "vehicle-rentals",
            ] as const
          ).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${
                category === cat
                  ? "bg-amber-400 text-[#141026]"
                  : "border border-white/15 bg-white/5 text-white/75 hover:text-white"
              }`}
            >
              {cat === "all"
                ? t("ui.vehicles.all_locations", "Todos")
                : language === "en-US"
                  ? LOCATION_CATEGORIES[cat].en
                  : LOCATION_CATEGORIES[cat].pt}{" "}
              ({countsByCategory[cat]})
            </button>
          ))}
        </div>
      </div>

      {filteredLocations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/65">
          {language === "en-US"
            ? "No vehicle locations matched your current filters."
            : "Nenhum ponto de veículo encontrado com os filtros atuais."}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredLocations.map((loc) => {
            const catMeta = LOCATION_CATEGORIES[loc.categorySlug];
            const linkedVehicles = vehicleByPinSlug.get(loc.slug) ?? [];
            const isShop =
              loc.categorySlug === "mod-shops" || loc.categorySlug === "pay-n-spray";

            return (
              <article
                key={loc.slug}
                className="flex flex-col gap-3 rounded-xl border border-white/15 bg-[#141026]/85 p-4 shadow-lg backdrop-blur-md transition hover:border-amber-400/45"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${catMeta.cls}`}
                      >
                        {language === "en-US" ? catMeta.en : catMeta.pt}
                      </span>
                      {loc.regionNamePt && (
                        <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-white/75">
                          {loc.regionNamePt}
                        </span>
                      )}
                    </div>
                    <h3 className="font-gta flex items-center gap-1.5 text-base font-extrabold tracking-wide text-white uppercase">
                      {isShop ? (
                        <Wrench className="size-4 shrink-0 text-amber-300" />
                      ) : (
                        <Car className="size-4 shrink-0 text-amber-300" />
                      )}
                      <span className="truncate">{loc.titlePt}</span>
                    </h3>
                  </div>

                  <span className="shrink-0 rounded border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[10px] text-white/55">
                    {Math.round(loc.x)}, {Math.round(loc.y)}
                  </span>
                </div>

                {loc.descriptionPt && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-white/70">
                    {loc.descriptionPt}
                  </p>
                )}

                {linkedVehicles.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {linkedVehicles.slice(0, 3).map((v) => (
                      <button
                        key={v.slug}
                        type="button"
                        onClick={() => onOpenVehicle?.(v.slug)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
                      >
                        <Sparkles className="size-2.5" />
                        {v.manufacturer} {v.modelName}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-end border-t border-white/10 pt-2.5">
                  <Link
                    href={`/?pin=${encodeURIComponent(loc.slug)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/35"
                  >
                    <MapPin className="size-3.5 text-sky-300" />
                    {t("ui.vehicles.go_to_location_map", "Ir para o local no mapa")}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
