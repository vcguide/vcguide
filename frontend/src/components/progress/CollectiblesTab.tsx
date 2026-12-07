"use client";

import { Check, Gift, MapPin, Minus, Plus, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { PaginationBar } from "@/components/common/PaginationBar";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { makeProgressEntryKey } from "@/store/useProgressStore";
import type { CollectibleSetItemDto, ProgressEntryDto } from "@/types/config";
import {
  parseMultiFilterParam,
  parsePositiveIntParam,
  serializeListParam,
  syncUrlSearchParams,
  toggleMultiFilterValue,
} from "@/utils/urlFilters";

interface CollectiblesTabProps {
  sets: CollectibleSetItemDto[];
  pinIdsByCategory: Record<string, number[]>;
  foundPinIds: number[];
  entriesByKey: Record<string, ProgressEntryDto>;
  readOnly?: boolean;
  onUpdateCount: (
    item: CollectibleSetItemDto,
    nextCount: number
  ) => void;
}

type CollectibleFilterKey = "required100" | "missable" | "pending";
const ALLOWED_COLLECTIBLE_FILTERS = new Set<string>([
  "required100",
  "missable",
  "pending",
]);

export function CollectiblesTab({
  sets,
  pinIdsByCategory,
  foundPinIds,
  entriesByKey,
  readOnly = false,
  onUpdateCount,
}: CollectiblesTabProps) {
  const { language, t } = useTranslation();
  const foundSet = useMemo(() => new Set(foundPinIds), [foundPinIds]);
  const [selectedFilters, setSelectedFilters] = useState<
    CollectibleFilterKey[]
  >([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const hasUserInteractedRef = useRef(false);

  useUrlParamsHydration((params) => {
    if (params.has("filtro") || params.has("filter")) {
      setSelectedFilters(
        parseMultiFilterParam(
          params,
          ["filtro", "filter"],
          ALLOWED_COLLECTIBLE_FILTERS
        ) as CollectibleFilterKey[]
      );
    }
    if (params.has("q")) setSearch(params.get("q") ?? "");
    const p = parsePositiveIntParam(params, ["pagina", "page"], 1);
    if (p > 1 || params.has("pagina") || params.has("page")) setPage(p);
  });

  useEffect(() => {
    if (typeof window === "undefined" || !hasUserInteractedRef.current) return;
    syncUrlSearchParams({
      filtro: serializeListParam(selectedFilters),
      filter: null,
      q: search.trim() || null,
      pagina: page > 1 ? String(page) : null,
      page: null,
    });
  }, [selectedFilters, search, page]);

  const enrichedSets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const mapped = sets.map((set) => {
      const categoryPins = pinIdsByCategory[set.categorySlug] ?? [];
      const foundOnMap = categoryPins.filter((id) => foundSet.has(id)).length;
      const entry =
        entriesByKey[makeProgressEntryKey("collectible_set", set.slug)];
      const currentCount = Math.min(
        set.totalItems,
        Math.max(foundOnMap, entry?.completedCount ?? 0)
      );
      const completed =
        Boolean(entry?.completed) || currentCount >= set.totalItems;
      return {
        set,
        foundOnMap,
        currentCount,
        completed,
      };
    });

    return mapped.filter(({ set, completed }) => {
      if (selectedFilters.includes("required100") && set.requiredFor100 <= 0) {
        return false;
      }
      if (selectedFilters.includes("missable") && !set.isMissable) {
        return false;
      }
      if (selectedFilters.includes("pending") && completed) {
        return false;
      }
      if (q) {
        const hay = `${set.titlePt} ${set.titleEn ?? ""} ${set.rewardPt} ${set.categorySlug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sets, pinIdsByCategory, foundSet, entriesByKey, selectedFilters, search]);

  const totalPages = Math.max(1, Math.ceil(enrichedSets.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedSets = useMemo(
    () => enrichedSets.slice((safePage - 1) * pageSize, safePage * pageSize),
    [enrichedSets, safePage, pageSize]
  );

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/15 bg-[#141026]/85 p-4 text-xs text-white/75">
        {t(
          "ui.progress.collectibles_sync_info",
          "Sincronização em tempo real: ao marcar qualquer colecionável como encontrado no Mapa Interativo, o conjunto correspondente abaixo atualiza automaticamente."
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-white/15 bg-[#141026]/85 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={selectedFilters.length === 0}
            onClick={() => {
              hasUserInteractedRef.current = true;
              setSelectedFilters([]);
              setPage(1);
            }}
            className={`font-gta cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase transition ${
              selectedFilters.length === 0
                ? "border-white bg-white text-[#141026]"
                : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/40 hover:text-white"
            }`}
          >
            {t("ui.progress.filter_all", "Todos")} ({sets.length})
          </button>
          {(
            [
              {
                key: "required100",
                label: t("ui.progress.filter_main100", "Obrigatórios 100%"),
              },
              {
                key: "missable",
                label: t("ui.progress.filter_missable", "Perdíveis"),
              },
              {
                key: "pending",
                label: t("ui.progress.filter_pending", "Pendentes"),
              },
            ] as const
          ).map((opt) => {
            const active = selectedFilters.includes(opt.key);
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  setSelectedFilters((prev) =>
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

          <ShareFilterLinkButton />
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-white/45" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              hasUserInteractedRef.current = true;
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar conjunto colecionável..."
            className="h-9 w-full rounded-lg border border-white/15 bg-black/40 pr-3 pl-8 text-xs text-white placeholder:text-white/45 focus:border-white/50 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {pagedSets.map(({ set, foundOnMap, currentCount, completed }) => {
          const title =
            language === "en-US" && set.titleEn ? set.titleEn : set.titlePt;
          const pct =
            set.totalItems > 0
              ? Math.min(100, Math.round((currentCount / set.totalItems) * 100))
              : 0;

          return (
            <article
              key={set.slug}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition ${
                completed
                  ? "border-emerald-400/40 bg-emerald-500/[0.08]"
                  : "border-white/15 bg-[#141026]/85 hover:border-white/30"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded bg-purple-500/20 px-2 py-0.5 text-[10px] font-bold text-purple-300 uppercase">
                        <Sparkles className="size-3" />
                        {set.requiredFor100 > 0
                          ? `100%: ${set.requiredFor100}/${set.totalItems}`
                          : "Opcional"}
                      </span>
                      {set.isMissable && (
                        <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300 uppercase">
                          {t("ui.progress.badge_missable", "Perdível")}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-white">
                      {title}
                    </h3>
                  </div>

                  <span className="font-gta rounded border border-white/15 bg-black/35 px-2 py-0.5 text-xs font-extrabold text-sky-300">
                    {currentCount} / {set.totalItems}
                  </span>
                </div>

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/45">
                  <div
                    className={`h-full transition-all duration-300 ${
                      completed
                        ? "bg-emerald-400"
                        : "bg-gradient-to-r from-pink-500 to-sky-400"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-white/65">
                  <span className="inline-flex items-center gap-1">
                    <Gift className="size-3 text-amber-300" />
                    {set.rewardPt}
                  </span>
                  {foundOnMap > 0 && (
                    <span className="text-emerald-300">
                      {foundOnMap} no mapa
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={readOnly || currentCount <= 0}
                    onClick={() => onUpdateCount(set, currentCount - 1)}
                    aria-label="Diminuir"
                    className="flex size-7 cursor-pointer items-center justify-center rounded border border-white/15 bg-black/35 text-white/80 hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={readOnly || currentCount >= set.totalItems}
                    onClick={() => onUpdateCount(set, currentCount + 1)}
                    aria-label="Aumentar"
                    className="flex size-7 cursor-pointer items-center justify-center rounded border border-white/15 bg-black/35 text-white/80 hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() =>
                      onUpdateCount(
                        set,
                        completed ? 0 : set.totalItems
                      )
                    }
                    className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded border px-2 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      completed
                        ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                        : "border-white/15 bg-white/[0.05] text-white/80 hover:border-white/40"
                    }`}
                  >
                    <Check className="size-3" />
                    {completed ? "Concluído" : "Completar"}
                  </button>
                </div>

                <Link
                  href={`/?c=${encodeURIComponent(set.categorySlug)}`}
                  className="inline-flex h-7 items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-400 hover:text-[#141026]"
                >
                  <MapPin className="size-3" />
                  {t("ui.progress.open_map", "Abrir no Mapa")}
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      <PaginationBar
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={enrichedSets.length}
        pageSize={pageSize}
        pageSizeOptions={[10, 20]}
        onPageChange={(next) => {
          hasUserInteractedRef.current = true;
          setPage(next);
        }}
        onPageSizeChange={(next) => {
          hasUserInteractedRef.current = true;
          setPageSize(next);
          setPage(1);
        }}
        itemLabel="conjuntos colecionáveis"
      />
    </div>
  );
}
