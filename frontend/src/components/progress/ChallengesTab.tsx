"use client";

import { Check, Gift, MapPin, Minus, Plus, Search, Target } from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { PaginationBar } from "@/components/common/PaginationBar";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { makeProgressEntryKey } from "@/store/useProgressStore";
import type { ChallengeItemDto, ProgressEntryDto } from "@/types/config";
import {
  parseMultiFilterParam,
  parsePositiveIntParam,
  serializeListParam,
  syncUrlSearchParams,
  toggleMultiFilterValue,
} from "@/utils/urlFilters";

interface ChallengesTabProps {
  challenges: ChallengeItemDto[];
  entriesByKey: Record<string, ProgressEntryDto>;
  readOnly?: boolean;
  onUpdateCount: (item: ChallengeItemDto, nextCount: number) => void;
}

export function ChallengesTab({
  challenges,
  entriesByKey,
  readOnly = false,
  onUpdateCount,
}: ChallengesTabProps) {
  const { language, t } = useTranslation();
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const hasUserInteractedRef = useRef(false);

  const categories = useMemo(() => {
    const map = new Map<string, { code: string; name: string; count: number }>();
    for (const ch of challenges) {
      const existing = map.get(ch.categoryCode);
      if (existing) existing.count += 1;
      else
        map.set(ch.categoryCode, {
          code: ch.categoryCode,
          name: ch.categoryNamePt,
          count: 1,
        });
    }
    return [...map.values()];
  }, [challenges]);

  const allowedCategorySet = useMemo(
    () => new Set(categories.map((c) => c.code)),
    [categories]
  );

  useUrlParamsHydration((params) => {
    if (params.has("categoria") || params.has("category")) {
      setSelectedCategories(
        parseMultiFilterParam(
          params,
          ["categoria", "category"],
          allowedCategorySet
        )
      );
    }
    if (params.has("q")) setSearch(params.get("q") ?? "");
    const p = parsePositiveIntParam(params, ["pagina", "page"], 1);
    if (p > 1 || params.has("pagina") || params.has("page")) setPage(p);
  });

  useEffect(() => {
    if (typeof window === "undefined" || !hasUserInteractedRef.current) return;
    syncUrlSearchParams({
      categoria: serializeListParam(selectedCategories),
      category: null,
      q: search.trim() || null,
      pagina: page > 1 ? String(page) : null,
      page: null,
    });
  }, [selectedCategories, search, page]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return challenges.filter((ch) => {
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(ch.categoryCode)
      ) {
        return false;
      }
      if (q) {
        const hay = `${ch.titlePt} ${ch.titleEn ?? ""} ${ch.descriptionPt} ${ch.categoryNamePt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [challenges, selectedCategories, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-white/15 bg-[#141026]/85 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={selectedCategories.length === 0}
            onClick={() => {
              hasUserInteractedRef.current = true;
              setSelectedCategories([]);
              setPage(1);
            }}
            className={`font-gta cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase transition ${
              selectedCategories.length === 0
                ? "border-white bg-white text-[#141026]"
                : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/40 hover:text-white"
            }`}
          >
            {t("ui.progress.filter_all", "Todos")} ({challenges.length})
          </button>
          {categories.map((cat) => {
            const active = selectedCategories.includes(cat.code);
            return (
              <button
                key={cat.code}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  setSelectedCategories((prev) =>
                    toggleMultiFilterValue(prev, cat.code)
                  );
                  setPage(1);
                }}
                className={`font-gta cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase transition ${
                  active
                    ? "border-white bg-white text-[#141026]"
                    : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/40 hover:text-white"
                }`}
              >
                {cat.name} ({cat.count})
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
            placeholder={t("ui.progress.search_challenge", "Buscar desafio...")}
            className="h-9 w-full rounded-lg border border-white/15 bg-black/40 pr-3 pl-8 text-xs text-white placeholder:text-white/45 focus:border-white/50 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {paged.map((ch) => {
          const entry =
            entriesByKey[makeProgressEntryKey("challenge", ch.slug)];
          const count = entry?.completedCount ?? 0;
          const completed = Boolean(entry?.completed) || count >= ch.targetCount;
          const title =
            language === "en-US" && ch.titleEn ? ch.titleEn : ch.titlePt;
          const pct = Math.min(
            100,
            Math.round((count / Math.max(1, ch.targetCount)) * 100)
          );

          return (
            <article
              key={ch.slug}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition ${
                completed
                  ? "border-emerald-400/40 bg-emerald-500/[0.08]"
                  : "border-white/15 bg-[#141026]/85 hover:border-white/30"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded bg-pink-500/20 px-2 py-0.5 text-[10px] font-bold text-pink-300 uppercase">
                    <Target className="size-3" />
                    {ch.categoryNamePt}
                  </span>
                  <span className="font-gta text-xs font-extrabold text-sky-300">
                    {count}/{ch.targetCount}
                  </span>
                </div>

                <h3 className="mt-2 text-sm font-bold text-white">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-white/70">
                  {ch.descriptionPt}
                </p>

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/45">
                  <div
                    className={`h-full transition-all duration-300 ${
                      completed
                        ? "bg-emerald-400"
                        : "bg-gradient-to-r from-pink-500 to-purple-400"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="mt-2 flex items-center gap-1 text-[11px] text-amber-200/85">
                  <Gift className="size-3 shrink-0" />
                  <span className="truncate">{ch.rewardPt}</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={readOnly || count <= 0}
                    onClick={() => onUpdateCount(ch, count - 1)}
                    aria-label="Diminuir"
                    className="flex size-7 cursor-pointer items-center justify-center rounded border border-white/15 bg-black/35 text-white/80 hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={readOnly || count >= ch.targetCount}
                    onClick={() => onUpdateCount(ch, count + 1)}
                    aria-label="Aumentar"
                    className="flex size-7 cursor-pointer items-center justify-center rounded border border-white/15 bg-black/35 text-white/80 hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() =>
                      onUpdateCount(ch, completed ? 0 : ch.targetCount)
                    }
                    className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded border px-2 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      completed
                        ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                        : "border-white/15 bg-white/[0.05] text-white/80 hover:border-white/40"
                    }`}
                  >
                    <Check className="size-3" />
                  </button>
                </div>

                {(ch.linkedPinSlug || ch.linkedCategorySlug) && (
                  <Link
                    href={
                      ch.linkedPinSlug
                        ? `/?pin=${encodeURIComponent(ch.linkedPinSlug)}`
                        : `/?c=${encodeURIComponent(ch.linkedCategorySlug!)}`
                    }
                    className="inline-flex h-7 items-center gap-1 rounded border border-white/15 bg-white/[0.05] px-2 text-[11px] font-bold text-sky-300 transition hover:border-sky-300"
                  >
                    <MapPin className="size-3" />
                    Mapa
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <PaginationBar
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={pageSize}
        pageSizeOptions={[12, 24, 48]}
        onPageChange={(next) => {
          hasUserInteractedRef.current = true;
          setPage(next);
        }}
        onPageSizeChange={(next) => {
          hasUserInteractedRef.current = true;
          setPageSize(next);
          setPage(1);
        }}
        itemLabel="desafios"
      />
    </div>
  );
}
