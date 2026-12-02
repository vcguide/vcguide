"use client";

import { Check, Gift, MapPin, Minus, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { PaginationBar } from "@/components/common/PaginationBar";
import { useTranslation } from "@/context/TranslationContext";
import { makeProgressEntryKey } from "@/store/useProgressStore";
import type { CollectibleSetItemDto, ProgressEntryDto } from "@/types/config";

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
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const enrichedSets = useMemo(() => {
    return sets.map((set) => {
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
  }, [sets, pinIdsByCategory, foundSet, entriesByKey]);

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
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setPageSize(next);
          setPage(1);
        }}
        itemLabel="conjuntos colecionáveis"
      />
    </div>
  );
}
