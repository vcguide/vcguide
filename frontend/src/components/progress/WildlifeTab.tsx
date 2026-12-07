"use client";

import { Check, Fish, MapPin, PawPrint, Search } from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { PaginationBar } from "@/components/common/PaginationBar";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { makeProgressEntryKey } from "@/store/useProgressStore";
import type { ProgressEntryDto, WildlifeSpeciesItemDto } from "@/types/config";
import {
  parseMultiFilterParam,
  parsePositiveIntParam,
  serializeListParam,
  syncUrlSearchParams,
  toggleMultiFilterValue,
} from "@/utils/urlFilters";

interface WildlifeTabProps {
  species: WildlifeSpeciesItemDto[];
  entriesByKey: Record<string, ProgressEntryDto>;
  readOnly?: boolean;
  onToggleSpecies: (item: WildlifeSpeciesItemDto) => void;
}

type WildlifeModeFilter = "sightings" | "hunt" | "fish" | "compendium100";

const ALLOWED_MODES = new Set<string>([
  "sightings",
  "hunt",
  "fish",
  "compendium100",
]);

const TAXON_LABELS: Record<string, { pt: string; en: string }> = {
  mammal: { pt: "Mamíferos", en: "Mammals" },
  bird: { pt: "Aves", en: "Birds" },
  reptile: { pt: "Répteis", en: "Reptiles" },
  fish: { pt: "Peixes", en: "Fish" },
  marine: { pt: "Vida Marinha", en: "Marine Life" },
  amphibian: { pt: "Anfíbios", en: "Amphibians" },
  domestic: { pt: "Domésticos", en: "Domestic" },
};

const ALLOWED_TAXONS = new Set<string>(Object.keys(TAXON_LABELS));

export function WildlifeTab({
  species,
  entriesByKey,
  readOnly = false,
  onToggleSpecies,
}: WildlifeTabProps) {
  const { language, t } = useTranslation();
  const [selectedModes, setSelectedModes] = useState<WildlifeModeFilter[]>([]);
  const [selectedTaxons, setSelectedTaxons] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);
  const hasUserInteractedRef = useRef(false);

  useUrlParamsHydration((params) => {
    if (params.has("modo") || params.has("mode")) {
      setSelectedModes(
        parseMultiFilterParam(
          params,
          ["modo", "mode"],
          ALLOWED_MODES
        ) as WildlifeModeFilter[]
      );
    }
    if (params.has("grupo") || params.has("taxon")) {
      setSelectedTaxons(
        parseMultiFilterParam(params, ["grupo", "taxon"], ALLOWED_TAXONS)
      );
    }
    if (params.has("q")) setSearch(params.get("q") ?? "");
    const p = parsePositiveIntParam(params, ["pagina", "page"], 1);
    if (p > 1 || params.has("pagina") || params.has("page")) setPage(p);
  });

  useEffect(() => {
    if (typeof window === "undefined" || !hasUserInteractedRef.current) return;
    syncUrlSearchParams({
      modo: serializeListParam(selectedModes),
      mode: null,
      grupo: serializeListParam(selectedTaxons),
      taxon: null,
      q: search.trim() || null,
      pagina: page > 1 ? String(page) : null,
      page: null,
    });
  }, [selectedModes, selectedTaxons, search, page]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return species.filter((item) => {
      if (selectedModes.length > 0) {
        const matchesMode = selectedModes.some((m) => {
          if (m === "hunt") return item.huntable;
          if (m === "fish") return item.fishable;
          if (m === "compendium100") return item.requiredFor100;
          if (m === "sightings") return true;
          return false;
        });
        if (!matchesMode) return false;
      }
      if (
        selectedTaxons.length > 0 &&
        !selectedTaxons.includes(item.taxonGroup)
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.namePt} ${item.nameEn ?? ""} ${item.habitatPt} ${item.regionSlugs.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [species, selectedModes, selectedTaxons, search]);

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
            <button
              type="button"
              aria-pressed={selectedModes.length === 0}
              onClick={() => {
                hasUserInteractedRef.current = true;
                setSelectedModes([]);
                setPage(1);
              }}
              className={`font-gta cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase transition ${
                selectedModes.length === 0
                  ? "border-white bg-white text-[#141026]"
                  : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/40 hover:text-white"
              }`}
            >
              {`${language === "en-US" ? "All" : "Todas"} (${species.length})`}
            </button>
            {(
              [
                {
                  key: "sightings",
                  label: language === "en-US" ? "Sightings" : "Avistamentos",
                },
                {
                  key: "hunt",
                  label: language === "en-US" ? "Hunting" : "Caça",
                },
                {
                  key: "fish",
                  label: `${language === "en-US" ? "Fishing" : "Pesca"} (${fishCount})`,
                },
                {
                  key: "compendium100",
                  label:
                    language === "en-US"
                      ? "100% Compendium"
                      : "Compêndio 100%",
                },
              ] as const
            ).map((opt) => {
              const active = selectedModes.includes(opt.key);
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    hasUserInteractedRef.current = true;
                    setSelectedModes((prev) =>
                      toggleMultiFilterValue(prev, opt.key)
                    );
                    setPage(1);
                  }}
                  className={`font-gta cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase transition ${
                    active
                      ? "border-white bg-white text-[#141026]"
                      : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/40 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ShareFilterLinkButton />
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-white/45" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  hasUserInteractedRef.current = true;
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t("ui.progress.search_species", "Buscar espécie...")}
                className="h-9 w-full rounded-lg border border-white/15 bg-black/40 pr-3 pl-8 text-xs text-white placeholder:text-white/45 focus:border-white/50 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2.5">
          <button
            type="button"
            aria-pressed={selectedTaxons.length === 0}
            onClick={() => {
              hasUserInteractedRef.current = true;
              setSelectedTaxons([]);
              setPage(1);
            }}
            className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
              selectedTaxons.length === 0
                ? "bg-emerald-400 text-[#141026]"
                : "border border-white/15 bg-white/[0.04] text-white/70 hover:text-white"
            }`}
          >
            {language === "en-US" ? "All groups" : "Todos os grupos"}
          </button>
          {Object.entries(TAXON_LABELS).map(([k, labels]) => {
            const label = language === "en-US" ? labels.en : labels.pt;
            const active = selectedTaxons.includes(k);
            return (
              <button
                key={k}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  setSelectedTaxons((prev) => toggleMultiFilterValue(prev, k));
                  setPage(1);
                }}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  active
                    ? "bg-emerald-400 text-[#141026]"
                    : "border border-white/15 bg-white/[0.04] text-white/70 hover:text-white"
                }`}
              >
                {label}
              </button>
            );
          })}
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
                      {TAXON_LABELS[item.taxonGroup]
                        ? language === "en-US"
                          ? TAXON_LABELS[item.taxonGroup]!.en
                          : TAXON_LABELS[item.taxonGroup]!.pt
                        : item.taxonGroup}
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
        onPageChange={(next) => {
          hasUserInteractedRef.current = true;
          setPage(next);
        }}
        onPageSizeChange={(next) => {
          hasUserInteractedRef.current = true;
          setPageSize(next);
          setPage(1);
        }}
        itemLabel="espécies"
      />
    </div>
  );
}
