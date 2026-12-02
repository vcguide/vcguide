"use client";

import {
  AlertTriangle,
  Award,
  Check,
  Eye,
  EyeOff,
  GitBranch,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { makeProgressEntryKey } from "@/store/useProgressStore";
import type {
  ProgressEntryDto,
  StoryEndingFactorItemDto,
  StoryEndingItemDto,
  StoryEndingsConfigDto,
} from "@/types/config";
import {
  parseMultiFilterParam,
  serializeListParam,
  syncUrlSearchParams,
  toggleMultiFilterValue,
} from "@/utils/urlFilters";

interface EndingsTabProps {
  storyEndings?: StoryEndingsConfigDto;
  entriesByKey: Record<string, ProgressEntryDto>;
  showSpoilers: boolean;
  readOnly?: boolean;
  onToggleEndingEntry: (slug: string) => void;
}

const FILTER_OPTIONS = [
  { key: "bridge", labelPt: "A Ponte (Atirar)", labelEn: "The Bridge (Shoot)" },
  {
    key: "penthouse",
    labelPt: "A Cobertura (Acordo)",
    labelEn: "The Penthouse (Deal)",
  },
  { key: "recommended", labelPt: "Recomendado", labelEn: "Recommended" },
  { key: "pending", labelPt: "Pendentes", labelEn: "Pending" },
  { key: "completed", labelPt: "Desbloqueados", labelEn: "Unlocked" },
] as const;

const ALLOWED_FILTERS = new Set([
  "bridge",
  "penthouse",
  "recommended",
  "pending",
  "completed",
]);

export function EndingsTab({
  storyEndings,
  entriesByKey,
  showSpoilers,
  readOnly = false,
  onToggleEndingEntry,
}: EndingsTabProps) {
  const { language, t } = useTranslation();
  const isEn = language.startsWith("en");

  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);
  const [revealedSlugs, setRevealedSlugs] = useState<Record<string, boolean>>({});
  const hasUserInteractedRef = useRef(false);

  useUrlParamsHydration((params) => {
    if (params.has("rota") || params.has("path")) {
      setSelectedFilters(
        parseMultiFilterParam(params, ["rota", "path"], ALLOWED_FILTERS)
      );
    }
  });

  useEffect(() => {
    if (typeof window === "undefined" || !hasUserInteractedRef.current) return;
    syncUrlSearchParams({
      rota: serializeListParam(selectedFilters),
      path: null,
    });
  }, [selectedFilters]);

  const factors = useMemo(() => storyEndings?.factors ?? [], [storyEndings]);
  const endings = useMemo(() => storyEndings?.endings ?? [], [storyEndings]);

  const filteredEndings = useMemo(() => {
    if (selectedFilters.length === 0) return endings;
    return endings.filter((ending) => {
      const isDone = Boolean(
        entriesByKey[makeProgressEntryKey("ending", ending.slug)]?.completed
      );
      return selectedFilters.some((f) => {
        if (f === "bridge") return ending.pathKey === "bridge";
        if (f === "penthouse") return ending.pathKey === "penthouse";
        if (f === "recommended") return Boolean(ending.isRecommended);
        if (f === "completed") return isDone;
        if (f === "pending") return !isDone;
        return false;
      });
    });
  }, [endings, selectedFilters, entriesByKey]);

  const completedFactorsCount = useMemo(
    () =>
      factors.filter(
        (f) => entriesByKey[makeProgressEntryKey("ending", f.slug)]?.completed
      ).length,
    [factors, entriesByKey]
  );

  const completedEndingsCount = useMemo(
    () =>
      endings.filter(
        (e) => entriesByKey[makeProgressEntryKey("ending", e.slug)]?.completed
      ).length,
    [endings, entriesByKey]
  );

  if (!storyEndings) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#141028]/90 p-8 text-center text-sm text-white/70">
        {isEn
          ? "Story endings guide unavailable."
          : "Guia de finais ainda não carregado."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overview + Decision Banner */}
      <section className="rounded-2xl border border-amber-400/30 bg-[#141028]/95 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <span className="font-gta inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-300 uppercase">
              <GitBranch className="size-3.5" />
              {t("ui.progress.endings_title", "Guia de Finais & Requisitos")}
            </span>
            <p className="max-w-3xl text-xs leading-relaxed text-white/75 sm:text-sm">
              {storyEndings.overviewPt}
            </p>
            <p className="text-xs font-semibold text-pink-200">
              {storyEndings.decisionMissionPt}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-right">
            <span className="text-[10px] font-bold tracking-wider text-white/50 uppercase">
              {isEn ? "Unlocked Endings" : "Finais Concluídos"}
            </span>
            <span className="font-mono text-lg font-extrabold text-amber-300">
              {completedEndingsCount}/{endings.length}
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-sky-400/30 bg-sky-500/10 p-3 text-xs text-sky-100">
          <RotateCcw className="mt-0.5 size-4 shrink-0 text-sky-300" />
          <p>{storyEndings.rewindNotePt}</p>
        </div>
      </section>

      {/* 4 Governing Factors Checklist */}
      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#141028]/95 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-gta flex items-center gap-1.5 text-sm font-bold tracking-wider text-white uppercase">
              <ShieldAlert className="size-4 text-pink-400" />
              {isEn
                ? "4 Governing Factors (Pre-Finale Checklist)"
                : "Os 4 Fatores Determinantes (Checklist Pré-Final)"}
            </h2>
            <p className="mt-0.5 text-xs text-white/60">
              {completedFactorsCount}/{factors.length}{" "}
              {isEn ? "requirements prepared" : "requisitos preparados"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {factors.map((factor: StoryEndingFactorItemDto) => {
            const isDone = Boolean(
              entriesByKey[makeProgressEntryKey("ending", factor.slug)]?.completed
            );
            const isHidden =
              Boolean(factor.spoilerWarning) &&
              !showSpoilers &&
              !revealedSlugs[factor.slug] &&
              !isDone;

            return (
              <div
                key={factor.slug}
                className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                  isDone
                    ? "border-emerald-400/45 bg-emerald-500/10"
                    : "border-white/10 bg-black/30"
                }`}
              >
                <div
                  className={`space-y-1 transition ${
                    isHidden ? "blur-[5px] select-none" : ""
                  }`}
                >
                  <p className="text-xs font-bold text-white sm:text-sm">
                    {isEn && factor.titleEn ? factor.titleEn : factor.titlePt}
                  </p>
                  <p className="text-xs font-medium text-pink-200">
                    {isEn && factor.requirementEn
                      ? factor.requirementEn
                      : factor.requirementPt}
                  </p>
                  <p className="text-[11px] leading-relaxed text-white/65">
                    {factor.tipPt}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => {
                      telemetry.trackButtonClick(
                        "ending_factor_toggle",
                        "progress_endings",
                        { slug: factor.slug }
                      );
                      onToggleEndingEntry(factor.slug);
                    }}
                    className={`flex size-9 items-center justify-center rounded-lg border transition ${
                      isDone
                        ? "border-emerald-400 bg-emerald-500 text-black"
                        : "border-white/20 bg-white/5 text-white/60 hover:border-pink-400/60 hover:text-white"
                    } ${readOnly ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                  >
                    <Check className="size-4" />
                  </button>

                  {factor.spoilerWarning && !showSpoilers && !isDone && (
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedSlugs((prev) => ({
                          ...prev,
                          [factor.slug]: !prev[factor.slug],
                        }))
                      }
                      className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-amber-300 hover:underline"
                    >
                      {revealedSlugs[factor.slug] ? (
                        <EyeOff className="size-3" />
                      ) : (
                        <Eye className="size-3" />
                      )}
                      {revealedSlugs[factor.slug] ? "Ocultar" : "Ver"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Filter Bar + Branching Ending Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#141028]/95 p-3.5">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_OPTIONS.map((opt) => {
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
                  }}
                  className={`font-gta inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    active
                      ? "border-amber-400/60 bg-amber-500/20 text-amber-100"
                      : "border-white/10 bg-white/[0.04] text-white/65 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {isEn ? opt.labelEn : opt.labelPt}
                </button>
              );
            })}
            {selectedFilters.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  setSelectedFilters([]);
                }}
                className="font-gta inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-white/70 hover:text-white"
              >
                <X className="size-3.5" />
                {isEn ? "Clear" : "Limpar"}
              </button>
            )}
          </div>

          <ShareFilterLinkButton />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredEndings.map((ending: StoryEndingItemDto) => {
            const isDone = Boolean(
              entriesByKey[makeProgressEntryKey("ending", ending.slug)]?.completed
            );
            const isHidden =
              Boolean(ending.spoilerWarning) &&
              !showSpoilers &&
              !revealedSlugs[ending.slug] &&
              !isDone;

            return (
              <article
                key={ending.slug}
                className={`flex flex-col justify-between rounded-2xl border p-4 sm:p-5 transition ${
                  isDone
                    ? "border-emerald-400/45 bg-emerald-500/10"
                    : ending.isRecommended
                      ? "border-amber-400/45 bg-gradient-to-br from-[#1b1433] to-amber-500/[0.08]"
                      : "border-white/10 bg-[#141028]/95"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          ending.pathKey === "bridge"
                            ? "border-pink-400/40 bg-pink-500/15 text-pink-200"
                            : "border-purple-400/40 bg-purple-500/15 text-purple-200"
                        }`}
                      >
                        {ending.pathLabelPt}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          ending.isRecommended
                            ? "border-amber-400/45 bg-amber-500/20 text-amber-200"
                            : "border-white/15 bg-white/10 text-white/75"
                        }`}
                      >
                        {ending.badgePt}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        telemetry.trackButtonClick(
                          "ending_card_toggle",
                          "progress_endings",
                          { slug: ending.slug }
                        );
                        onToggleEndingEntry(ending.slug);
                      }}
                      className={`flex size-9 shrink-0 items-center justify-center rounded-lg border transition ${
                        isDone
                          ? "border-emerald-400 bg-emerald-500 text-black"
                          : "border-white/20 bg-white/5 text-white/60 hover:border-amber-400/60 hover:text-white"
                      } ${readOnly ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                    >
                      <Check className="size-4" />
                    </button>
                  </div>

                  <div
                    className={`space-y-2.5 transition ${
                      isHidden ? "blur-[6px] select-none" : ""
                    }`}
                  >
                    <h3 className="font-gta flex items-center gap-1.5 text-base font-extrabold text-white uppercase">
                      {ending.isRecommended && (
                        <Sparkles className="size-4 shrink-0 text-amber-300" />
                      )}
                      {isEn && ending.titleEn ? ending.titleEn : ending.titlePt}
                    </h3>

                    <p className="text-xs leading-relaxed text-white/75">
                      {ending.summaryPt}
                    </p>

                    <div className="space-y-1 rounded-xl border border-white/10 bg-black/35 p-3">
                      <p className="text-[10px] font-bold tracking-wider text-white/50 uppercase">
                        {isEn ? "Unlock Conditions" : "Condições Necessárias"}
                      </p>
                      <ul className="space-y-1 text-xs text-white/80">
                        {ending.conditionsPt.map((cond) => (
                          <li key={cond} className="flex items-start gap-1.5">
                            <span className="mt-1 size-1.5 shrink-0 rounded-full bg-pink-400" />
                            <span>{cond}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px]">
                  {ending.trophyImpactPt && !isHidden ? (
                    <span className="inline-flex items-center gap-1 text-amber-200">
                      <Award className="size-3.5 shrink-0" />
                      {ending.trophyImpactPt}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-200/80">
                      <AlertTriangle className="size-3.5 shrink-0" />
                      {isEn ? "Contains finale spoilers" : "Contém spoilers do final"}
                    </span>
                  )}

                  {ending.spoilerWarning && !showSpoilers && !isDone && (
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedSlugs((prev) => ({
                          ...prev,
                          [ending.slug]: !prev[ending.slug],
                        }))
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
                    >
                      {revealedSlugs[ending.slug] ? (
                        <>
                          <EyeOff className="size-3.5" />
                          {isEn ? "Hide" : "Ocultar"}
                        </>
                      ) : (
                        <>
                          <Eye className="size-3.5" />
                          {isEn ? "Reveal Spoiler" : "Revelar Spoiler"}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
