"use client";

import {
  AlertTriangle,
  Award,
  Check,
  Eye,
  EyeOff,
  MapPin,
  Search,
} from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { makeProgressEntryKey } from "@/store/useProgressStore";
import type { ProgressEntryDto, TrophyItemDto } from "@/types/config";

interface TrophiesTabProps {
  trophies: TrophyItemDto[];
  entriesByKey: Record<string, ProgressEntryDto>;
  showSpoilers: boolean;
  readOnly?: boolean;
  onToggleTrophy: (item: TrophyItemDto) => void;
  onRevealSpoilers: () => void;
}

const TIER_STYLES: Record<
  TrophyItemDto["tier"],
  { label: string; badgeClass: string }
> = {
  platinum: {
    label: "Platina",
    badgeClass: "border-sky-300/45 bg-sky-500/20 text-sky-200",
  },
  gold: {
    label: "Ouro",
    badgeClass: "border-amber-300/45 bg-amber-500/20 text-amber-200",
  },
  silver: {
    label: "Prata",
    badgeClass: "border-zinc-300/45 bg-zinc-400/20 text-zinc-200",
  },
  bronze: {
    label: "Bronze",
    badgeClass: "border-orange-400/45 bg-orange-500/20 text-orange-200",
  },
};

export function TrophiesTab({
  trophies,
  entriesByKey,
  showSpoilers,
  readOnly = false,
  onToggleTrophy,
  onRevealSpoilers,
}: TrophiesTabProps) {
  const { language, t } = useTranslation();
  const [filter, setFilter] = useState<
    "all" | "missable" | "hidden" | "pending"
  >("all");
  const [search, setSearch] = useState("");

  const tierStats = useMemo(() => {
    const counts = { platinum: 0, gold: 0, silver: 0, bronze: 0 };
    for (const tr of trophies) {
      counts[tr.tier] += 1;
    }
    return counts;
  }, [trophies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trophies.filter((tr) => {
      const done = Boolean(
        entriesByKey[makeProgressEntryKey("trophy", tr.slug)]?.completed
      );
      if (filter === "missable" && !tr.isMissable) return false;
      if (filter === "hidden" && !tr.isHidden) return false;
      if (filter === "pending" && done) return false;
      if (q) {
        const hay = `${tr.titlePt} ${tr.titleEn ?? ""} ${tr.descriptionPt} ${tr.guidePt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trophies, filter, search, entriesByKey]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(["platinum", "gold", "silver", "bronze"] as const).map((tier) => (
          <div
            key={tier}
            className="flex items-center justify-between rounded-xl border border-white/15 bg-[#141026]/85 px-3.5 py-2.5"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white/80">
              <Award className="size-4 text-amber-300" />
              {TIER_STYLES[tier].label}
            </span>
            <span className="font-gta text-sm font-extrabold text-white">
              {tierStats[tier]}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-white/15 bg-[#141026]/85 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "all", label: `Todos (${trophies.length})` },
              { key: "missable", label: "Perdíveis" },
              { key: "hidden", label: "Ocultos" },
              { key: "pending", label: "Pendentes" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setFilter(opt.key)}
              className={`font-gta cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase transition ${
                filter === opt.key
                  ? "border-white bg-white text-[#141026]"
                  : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/40 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}

          {!showSpoilers && (
            <button
              type="button"
              onClick={onRevealSpoilers}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-400 hover:text-[#141026]"
            >
              <Eye className="size-3.5" />
              Mostrar ocultos
            </button>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-white/45" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("ui.progress.search_trophy", "Buscar troféu...")}
            className="h-9 w-full rounded-lg border border-white/15 bg-black/40 pr-3 pl-8 text-xs text-white placeholder:text-white/45 focus:border-white/50 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((tr) => {
          const done = Boolean(
            entriesByKey[makeProgressEntryKey("trophy", tr.slug)]?.completed
          );
          const blurred = tr.isHidden && !showSpoilers;
          const tierStyle = TIER_STYLES[tr.tier];
          const title =
            language === "en-US" && tr.titleEn ? tr.titleEn : tr.titlePt;

          return (
            <article
              key={tr.slug}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition ${
                done
                  ? "border-emerald-400/40 bg-emerald-500/[0.08]"
                  : "border-white/15 bg-[#141026]/85 hover:border-white/30"
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => onToggleTrophy(tr)}
                  className={`mt-0.5 flex size-5 shrink-0 cursor-pointer items-center justify-center rounded border transition disabled:cursor-default ${
                    done
                      ? "border-emerald-400 bg-emerald-500 text-[#141026]"
                      : "border-white/25 bg-black/40 text-transparent hover:border-white/50"
                  }`}
                >
                  <Check className="size-3.5" />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${tierStyle.badgeClass}`}
                    >
                      {tierStyle.label}
                    </span>
                    {tr.isMissable && (
                      <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300 uppercase">
                        <AlertTriangle className="size-2.5" />
                        Perdível
                      </span>
                    )}
                    {tr.isHidden && (
                      <span className="inline-flex items-center gap-1 rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold text-purple-200 uppercase">
                        {blurred ? <EyeOff className="size-2.5" /> : <Eye className="size-2.5" />}
                        Oculto
                      </span>
                    )}
                    {tr.chapterTag && (
                      <span className="text-[10px] text-white/60">
                        {tr.chapterTag}
                      </span>
                    )}
                  </div>

                  <h3
                    className={`mt-1.5 text-sm font-bold ${
                      blurred ? "blur-[4px] select-none" : ""
                    } ${done ? "text-emerald-200 line-through" : "text-white"}`}
                  >
                    {title}
                  </h3>
                  <p
                    className={`mt-1 text-xs text-white/75 ${
                      blurred ? "blur-[4px] select-none" : ""
                    }`}
                  >
                    {tr.descriptionPt}
                  </p>
                  <p
                    className={`mt-1.5 rounded border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px] text-sky-200/90 ${
                      blurred ? "blur-[4px] select-none" : ""
                    }`}
                  >
                    {tr.guidePt}
                  </p>
                </div>
              </div>

              {(tr.linkedPinSlug || tr.linkedCategorySlug) && (
                <div className="flex justify-end border-t border-white/10 pt-2">
                  <Link
                    href={
                      tr.linkedPinSlug
                        ? `/?pin=${encodeURIComponent(tr.linkedPinSlug)}`
                        : `/?c=${encodeURIComponent(tr.linkedCategorySlug!)}`
                    }
                    className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-sky-300 hover:border-sky-300"
                  >
                    <MapPin className="size-3" />
                    Ver no Mapa
                  </Link>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
