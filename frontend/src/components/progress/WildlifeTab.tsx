"use client";

import { Check, Fish, MapPin, PawPrint, Search } from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { PaginationBar } from "@/components/common/PaginationBar";
import { useTranslation } from "@/context/TranslationContext";
import { makeProgressEntryKey } from "@/store/useProgressStore";
import type { ProgressEntryDto, WildlifeSpeciesItemDto } from "@/types/config";

interface WildlifeTabProps {
  species: WildlifeSpeciesItemDto[];
  entriesByKey: Record<string, ProgressEntryDto>;
  readOnly?: boolean;
  onToggleSpecies: (item: WildlifeSpeciesItemDto) => void;
}

type WildlifeModeFilter = "all" | "sightings" | "hunt" | "fish" | "compendium100";

const TAXON_LABELS: Record<string, string> = {
  all: "Todos os grupos",
  mammal: "Mamíferos",
  bird: "Aves",
  reptile: "Répteis",
  fish: "Peixes",
  marine: "Vida Marinha",
  amphibian: "Anfíbios",
  domestic: "Domésticos",
};

export function WildlifeTab({
  species,
  entriesByKey,
  readOnly = false,
  onToggleSpecies,
}: WildlifeTabProps) {
  const { language, t } = useTranslation();
  const [mode, setMode] = useState<WildlifeModeFilter>("all");
  const [taxon, setTaxon] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return species.filter((item) => {
      if (mode === "hunt" && !item.huntable) return false;
      if (mode === "fish" && !item.fishable) return false;
      if (mode === "compendium100" && !item.requiredFor100) return false;
      if (mode === "sightings" && (item.huntable || item.fishable)) {
        // sightable encompasses everything, keep rare sightings distinct when desired
      }
      if (taxon !== "all" && item.taxonGroup !== taxon) return false;
      if (q) {
        const hay = `${item.namePt} ${item.nameEn ?? ""} ${item.habitatPt} ${item.regionSlugs.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [species, mode, taxon, search]);

  const fishCount = useMemo(
    () => species.filter((s) => s.fishable).length,
    [species]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-white/15 bg-[#141026]/85 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "all", label: `Todas (${species.length})` },
                { key: "sightings", label: "Avistamentos" },
                { key: "hunt", label: "Caça" },
                { key: "fish", label: `Pesca (${fishCount})` },
                { key: "compendium100", label: "Compêndio 100%" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setMode(opt.key);
                  setPage(1);
                }}
                className={`font-gta cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase transition ${
                  mode === opt.key
                    ? "border-white bg-white text-[#141026]"
                    : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/40 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={taxon}
              onChange={(e) => {
                setTaxon(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrar grupo taxonômico"
              className="h-9 rounded-lg border border-white/15 bg-black/45 px-2.5 text-xs font-semibold text-white focus:border-white/50 focus:outline-none"
            >
              {Object.entries(TAXON_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-white/45" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t("ui.progress.search_species", "Buscar espécie...")}
                className="h-9 w-full rounded-lg border border-white/15 bg-black/40 pr-3 pl-8 text-xs text-white placeholder:text-white/45 focus:border-white/50 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {paged.map((item) => {
          const done = Boolean(
            entriesByKey[makeProgressEntryKey("wildlife", item.slug)]?.completed
          );
          const name =
            language === "en-US" && item.nameEn ? item.nameEn : item.namePt;

          return (
            <div
              key={item.slug}
              className={`flex items-start justify-between gap-2.5 rounded-xl border p-3 transition ${
                done
                  ? "border-emerald-400/40 bg-emerald-500/[0.08]"
                  : "border-white/12 bg-[#141026]/85 hover:border-white/30"
              }`}
            >
              <button
                type="button"
                disabled={readOnly}
                onClick={() => onToggleSpecies(item)}
                className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-left disabled:cursor-default"
              >
                <span
                  className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border transition ${
                    done
                      ? "border-emerald-400 bg-emerald-500 text-[#141026]"
                      : "border-white/25 bg-black/40 text-transparent"
                  }`}
                >
                  <Check className="size-3.5" />
                </span>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-white/80 uppercase">
                      {item.fishable ? (
                        <Fish className="size-2.5 text-sky-300" />
                      ) : (
                        <PawPrint className="size-2.5 text-pink-300" />
                      )}
                      {TAXON_LABELS[item.taxonGroup] ?? item.taxonGroup}
                    </span>
                    {item.requiredFor100 && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                        100%
                      </span>
                    )}
                  </div>
                  <div
                    className={`mt-1 truncate text-xs font-bold ${
                      done ? "text-emerald-200 line-through" : "text-white"
                    }`}
                  >
                    {name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-white/60">
                    {item.habitatPt} • {item.activeTime}
                  </div>
                </div>
              </button>

              {item.linkedCategorySlug && (
                <Link
                  href={`/?c=${encodeURIComponent(item.linkedCategorySlug)}`}
                  title={t("ui.progress.view_on_map", "Ver no Mapa")}
                  className="shrink-0 rounded border border-white/15 bg-white/[0.05] p-1.5 text-sky-300 hover:border-sky-300"
                >
                  <MapPin className="size-3.5" />
                </Link>
              )}
            </div>
          );
        })}
      </div>

      <PaginationBar
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={pageSize}
        pageSizeOptions={[24, 48, 96]}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setPageSize(next);
          setPage(1);
        }}
        itemLabel="espécies"
      />
    </div>
  );
}
