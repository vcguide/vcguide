"use client";

import {
  AlertTriangle,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  GitBranch,
  MapPin,
  Search,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { PaginationBar } from "@/components/common/PaginationBar";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { makeProgressEntryKey } from "@/store/useProgressStore";
import type {
  ProgressEntryDto,
  StoryChapterItemDto,
  StoryMissionItemDto,
} from "@/types/config";
import {
  parseMultiFilterParam,
  parsePositiveIntParam,
  serializeListParam,
  syncUrlSearchParams,
  toggleMultiFilterValue,
} from "@/utils/urlFilters";

interface StoryChaptersTabProps {
  chapters: StoryChapterItemDto[];
  entriesByKey: Record<string, ProgressEntryDto>;
  showSpoilers: boolean;
  readOnly?: boolean;
  onToggleMission: (mission: StoryMissionItemDto) => void;
}

const PROTAGONIST_OPTIONS = [
  { key: "jason", labelPt: "Jason", labelEn: "Jason" },
  { key: "lucia", labelPt: "Lucia", labelEn: "Lucia" },
  { key: "both", labelPt: "Jason & Lucia", labelEn: "Jason & Lucia" },
] as const;

const STATUS_OPTIONS = [
  { key: "pending", labelPt: "Pendentes", labelEn: "Pending" },
  { key: "completed", labelPt: "Concluídas", labelEn: "Completed" },
  { key: "missable", labelPt: "Perdíveis", labelEn: "Missable" },
  { key: "decision", labelPt: "Decisões / PONR", labelEn: "Decisions / PONR" },
] as const;

const ALLOWED_PROTAGONISTS = new Set(["jason", "lucia", "both"]);
const ALLOWED_STATUSES = new Set([
  "pending",
  "completed",
  "missable",
  "decision",
]);

function normalizeChapterHash(rawHash: string): string | null {
  const cleaned = rawHash.replace(/^#/, "").trim().toLowerCase();
  if (!cleaned) return null;
  if (cleaned === "prologue" || cleaned === "capitulo-0") return "capitulo-0";
  const enMatch = /^chapter-([1-5])$/.exec(cleaned);
  if (enMatch) return `capitulo-${enMatch[1]}`;
  const ptMatch = /^capitulo-([0-5])$/.exec(cleaned);
  if (ptMatch) return `capitulo-${ptMatch[1]}`;
  return null;
}

export function StoryChaptersTab({
  chapters,
  entriesByKey,
  showSpoilers,
  readOnly = false,
  onToggleMission,
}: StoryChaptersTabProps) {
  const { language, t } = useTranslation();
  const isEn = language.startsWith("en");

  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);
  const [selectedProtagonists, setSelectedProtagonists] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [revealedSlugs, setRevealedSlugs] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const hasUserInteractedRef = useRef(false);

  const allowedChapterSlugs = useMemo(
    () => new Set(chapters.map((c) => c.slug)),
    [chapters]
  );

  useUrlParamsHydration((params) => {
    if (params.has("capitulo") || params.has("chapter")) {
      setSelectedChapters(
        parseMultiFilterParam(
          params,
          ["capitulo", "chapter"],
          allowedChapterSlugs
        )
      );
    }
    if (params.has("protagonista") || params.has("protagonist")) {
      setSelectedProtagonists(
        parseMultiFilterParam(
          params,
          ["protagonista", "protagonist"],
          ALLOWED_PROTAGONISTS
        )
      );
    }
    if (params.has("status")) {
      setSelectedStatuses(
        parseMultiFilterParam(params, ["status"], ALLOWED_STATUSES)
      );
    }
    if (params.has("q")) setSearch(params.get("q") ?? "");
    const p = parsePositiveIntParam(params, ["pagina", "page"], 1);
    if (p > 1 || params.has("pagina") || params.has("page")) setPage(p);
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const normalizedId = normalizeChapterHash(window.location.hash);
    if (!normalizedId) return;
    const el = document.getElementById(normalizedId);
    if (el) {
      window.setTimeout(() => {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    }
  }, [chapters.length]);

  useEffect(() => {
    if (typeof window === "undefined" || !hasUserInteractedRef.current) return;
    syncUrlSearchParams({
      capitulo: serializeListParam(selectedChapters),
      chapter: null,
      protagonista: serializeListParam(selectedProtagonists),
      protagonist: null,
      status: serializeListParam(selectedStatuses),
      q: search.trim() || null,
      pagina: page > 1 ? String(page) : null,
      page: null,
    });
  }, [selectedChapters, selectedProtagonists, selectedStatuses, search, page]);

  const totalKeyMissions = useMemo(
    () => chapters.reduce((acc, ch) => acc + ch.missions.length, 0),
    [chapters]
  );

  const completedKeyMissions = useMemo(() => {
    let count = 0;
    for (const ch of chapters) {
      for (const m of ch.missions) {
        if (entriesByKey[makeProgressEntryKey("story_mission", m.slug)]?.completed) {
          count += 1;
        }
      }
    }
    return count;
  }, [chapters, entriesByKey]);

  const totalCampaignMissions = useMemo(
    () => chapters.reduce((acc, ch) => acc + ch.totalMissionsCount, 0),
    [chapters]
  );

  const flattenedMissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: Array<{ chapter: StoryChapterItemDto; mission: StoryMissionItemDto }> =
      [];

    for (const ch of chapters) {
      if (selectedChapters.length > 0 && !selectedChapters.includes(ch.slug)) {
        continue;
      }
      for (const m of ch.missions) {
        if (
          selectedProtagonists.length > 0 &&
          !selectedProtagonists.includes(m.protagonist)
        ) {
          continue;
        }
        const isDone = Boolean(
          entriesByKey[makeProgressEntryKey("story_mission", m.slug)]?.completed
        );
        if (selectedStatuses.length > 0) {
          const matchesStatus = selectedStatuses.some((st) => {
            if (st === "completed") return isDone;
            if (st === "pending") return !isDone;
            if (st === "missable") return Boolean(m.isMissable);
            if (st === "decision")
              return Boolean(m.isDecision || m.isPointOfNoReturn);
            return false;
          });
          if (!matchesStatus) continue;
        }

        if (q) {
          const hay = [
            m.titlePt,
            m.titleEn ?? "",
            m.summaryPt,
            ch.titlePt,
            ch.regionPt,
            m.rewardPt ?? "",
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) continue;
        }

        list.push({ chapter: ch, mission: m });
      }
    }
    return list;
  }, [
    chapters,
    selectedChapters,
    selectedProtagonists,
    selectedStatuses,
    search,
    entriesByKey,
  ]);

  const totalPages = Math.max(1, Math.ceil(flattenedMissions.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const paginatedMissions = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return flattenedMissions.slice(start, start + pageSize);
  }, [flattenedMissions, safePage, pageSize]);

  const groupedPageChapters = useMemo(() => {
    const groups: Array<{
      chapter: StoryChapterItemDto;
      missions: StoryMissionItemDto[];
    }> = [];
    const indexBySlug = new Map<string, number>();

    for (const item of paginatedMissions) {
      const idx = indexBySlug.get(item.chapter.slug);
      if (idx === undefined) {
        indexBySlug.set(item.chapter.slug, groups.length);
        groups.push({ chapter: item.chapter, missions: [item.mission] });
      } else {
        groups[idx].missions.push(item.mission);
      }
    }
    return groups;
  }, [paginatedMissions]);

  const hasActiveFilters =
    selectedChapters.length > 0 ||
    selectedProtagonists.length > 0 ||
    selectedStatuses.length > 0 ||
    search.trim().length > 0;

  const handleJumpChapter = (chapter: StoryChapterItemDto) => {
    telemetry.trackButtonClick("story_chapter_jump", "progress_story", {
      chapterSlug: chapter.slug,
    });
    const el = document.getElementById(chapter.anchorId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `#${chapter.anchorId}`);
      }
    } else {
      hasUserInteractedRef.current = true;
      setSelectedChapters([chapter.slug]);
      setPage(1);
    }
  };

  const handleClearFilters = () => {
    hasUserInteractedRef.current = true;
    setSelectedChapters([]);
    setSelectedProtagonists([]);
    setSelectedStatuses([]);
    setSearch("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Chapter Overview + Quick Anchor Jump Bar */}
      <section className="rounded-2xl border border-white/10 bg-[#141028]/95 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-pink-300 uppercase">
              <BookOpen className="size-3.5" />
              {t("ui.progress.story_title", "Campanha Principal — Prólogo & Capítulos 1–5")}
            </p>
            <p className="mt-1 text-xs text-white/65">
              {isEn
                ? `${totalCampaignMissions} estimated total missions • ${completedKeyMissions}/${totalKeyMissions} key milestones completed`
                : `${totalCampaignMissions} missões totais estimadas • ${completedKeyMissions}/${totalKeyMissions} marcos-chave concluídos`}
            </p>
          </div>
          <Link
            href="/progresso/finais"
            className="font-gta inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:border-amber-300/60 hover:bg-amber-500/25"
          >
            <GitBranch className="size-3.5" />
            {isEn ? "View Story Endings" : "Ver Guia de Finais"}
          </Link>
        </div>

        {/* Chapter quick-jump cards */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {chapters.map((ch) => {
            const doneCount = ch.missions.filter(
              (m) => entriesByKey[makeProgressEntryKey("story_mission", m.slug)]?.completed
            ).length;
            const selected = selectedChapters.includes(ch.slug);
            return (
              <button
                key={ch.slug}
                type="button"
                onClick={() => handleJumpChapter(ch)}
                className={`flex min-h-[76px] cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                  selected
                    ? "border-pink-400/60 bg-pink-500/20"
                    : "border-white/10 bg-black/30 hover:border-white/25 hover:bg-white/[0.06]"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-gta text-[10px] font-bold tracking-wider text-pink-300 uppercase">
                    {ch.chapterNumber === 0
                      ? isEn
                        ? "Prologue"
                        : "Prólogo"
                      : `${isEn ? "Ch." : "Cap."} ${ch.chapterNumber}`}
                  </span>
                  <span className="font-mono text-[10px] text-white/55">
                    {doneCount}/{ch.missions.length}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] font-semibold text-white">
                  {isEn && ch.titleEn
                    ? ch.titleEn.replace(/^Chapter \d+ — |^Prologue — /, "")
                    : ch.titlePt.replace(/^Capítulo \d+ — |^Prólogo — /, "")}
                </p>
                <span className="mt-1 text-[10px] text-white/45">
                  {ch.totalMissionsCount} {isEn ? "missions" : "missões"} • {ch.estimatedHoursLabel}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filters Toolbar */}
      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#141028]/95 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/40" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                hasUserInteractedRef.current = true;
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={
                isEn
                  ? "Search story mission, character, region..."
                  : "Buscar missão, personagem, região ou ponto sem retorno..."
              }
              className="w-full rounded-xl border border-white/15 bg-black/35 py-2.5 pr-3 pl-9 text-xs text-white placeholder:text-white/40 focus:border-pink-400/60 focus:outline-none"
            />
          </div>

          <ShareFilterLinkButton />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="font-gta inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[11px] font-bold text-white/75 hover:bg-white/10 hover:text-white"
            >
              <X className="size-3.5" />
              {isEn ? "Clear" : "Limpar"}
            </button>
          )}
        </div>

        {/* Multi-select Chapter, Protagonist & Status Filters */}
        <div className="flex flex-wrap gap-1.5">
          {chapters.map((ch) => {
            const active = selectedChapters.includes(ch.slug);
            return (
              <button
                key={`filter-${ch.slug}`}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  setSelectedChapters((prev) => toggleMultiFilterValue(prev, ch.slug));
                  setPage(1);
                }}
                className={`font-gta inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? "border-pink-400/60 bg-pink-500/25 text-white"
                    : "border-white/10 bg-white/[0.04] text-white/65 hover:border-white/25 hover:text-white"
                }`}
              >
                {ch.chapterNumber === 0
                  ? isEn
                    ? "Prologue"
                    : "Prólogo"
                  : `${isEn ? "Chapter" : "Cap."} ${ch.chapterNumber}`}
              </button>
            );
          })}

          <span className="mx-1 hidden h-6 w-px self-center bg-white/10 sm:inline-block" />

          {PROTAGONIST_OPTIONS.map((opt) => {
            const active = selectedProtagonists.includes(opt.key);
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  setSelectedProtagonists((prev) =>
                    toggleMultiFilterValue(prev, opt.key)
                  );
                  setPage(1);
                }}
                className={`font-gta inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? "border-sky-400/60 bg-sky-500/25 text-sky-100"
                    : "border-white/10 bg-white/[0.04] text-white/65 hover:border-white/25 hover:text-white"
                }`}
              >
                <UserCheck className="size-3" />
                {isEn ? opt.labelEn : opt.labelPt}
              </button>
            );
          })}

          <span className="mx-1 hidden h-6 w-px self-center bg-white/10 sm:inline-block" />

          {STATUS_OPTIONS.map((opt) => {
            const active = selectedStatuses.includes(opt.key);
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  setSelectedStatuses((prev) =>
                    toggleMultiFilterValue(prev, opt.key)
                  );
                  setPage(1);
                }}
                className={`font-gta inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? "border-emerald-400/60 bg-emerald-500/25 text-emerald-100"
                    : "border-white/10 bg-white/[0.04] text-white/65 hover:border-white/25 hover:text-white"
                }`}
              >
                {isEn ? opt.labelEn : opt.labelPt}
              </button>
            );
          })}
        </div>
      </section>

      {/* Chapter Sections */}
      {groupedPageChapters.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#141028]/90 p-8 text-center">
          <p className="text-sm text-white/75">
            {isEn
              ? "No story missions matched the selected filters."
              : "Nenhuma missão corresponde aos filtros selecionados."}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedPageChapters.map(({ chapter, missions }) => (
            <section
              key={chapter.slug}
              id={chapter.anchorId}
              className="scroll-mt-24 rounded-2xl border border-white/10 bg-[#141028]/95 p-4 sm:p-5"
            >
              {chapter.legacyAnchorId && (
                <span id={chapter.legacyAnchorId} className="sr-only" />
              )}

              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3.5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-gta rounded-md border border-pink-400/35 bg-pink-500/15 px-2 py-0.5 text-[10px] font-bold text-pink-200 uppercase">
                      {chapter.regionPt}
                    </span>
                    <span className="font-mono text-[11px] text-white/55">
                      {chapter.totalMissionsCount} {isEn ? "missions" : "missões"} •{" "}
                      {chapter.estimatedHoursLabel}
                    </span>
                  </div>
                  <h2 className="font-gta text-lg font-extrabold tracking-wide text-white uppercase">
                    {isEn && chapter.titleEn ? chapter.titleEn : chapter.titlePt}
                  </h2>
                  <p className="max-w-3xl text-xs leading-relaxed text-white/70">
                    {isEn && chapter.summaryEn
                      ? chapter.summaryEn
                      : chapter.summaryPt}
                  </p>
                </div>
              </div>

              {chapter.pointOfNoReturnWarningPt && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-100">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" />
                  <p>{chapter.pointOfNoReturnWarningPt}</p>
                </div>
              )}

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {missions.map((mission) => {
                  const isDone = Boolean(
                    entriesByKey[makeProgressEntryKey("story_mission", mission.slug)]
                      ?.completed
                  );
                  const isHiddenSpoiler =
                    Boolean(mission.spoilerWarning) &&
                    !showSpoilers &&
                    !revealedSlugs[mission.slug] &&
                    !isDone;

                  return (
                    <article
                      key={mission.slug}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                        isDone
                          ? "border-emerald-400/40 bg-emerald-500/10"
                          : mission.isDecision
                            ? "border-amber-400/35 bg-amber-500/[0.07]"
                            : "border-white/10 bg-black/30 hover:border-white/25"
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white/80">
                              #{String(mission.number).padStart(2, "0")}
                            </span>
                            <span className="rounded border border-sky-400/30 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 uppercase">
                              {mission.protagonist === "both"
                                ? "Jason & Lucia"
                                : mission.protagonist}
                            </span>
                            {mission.isMissable && (
                              <span className="rounded border border-rose-400/40 bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 uppercase">
                                {isEn ? "Missable" : "Perdível"}
                              </span>
                            )}
                            {mission.isPointOfNoReturn && (
                              <span className="rounded border border-amber-400/40 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 uppercase">
                                PONR
                              </span>
                            )}
                            {mission.isDecision && (
                              <span className="rounded border border-purple-400/40 bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold text-purple-200 uppercase">
                                {isEn ? "Decision" : "Decisão"}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() => {
                              telemetry.track({
                                eventType: "story_mission_toggled",
                                metadata: {
                                  slug: mission.slug,
                                  completed: !isDone,
                                },
                              });
                              onToggleMission(mission);
                            }}
                            aria-label={
                              isDone
                                ? "Desmarcar missão"
                                : "Marcar missão como concluída"
                            }
                            className={`flex size-9 shrink-0 items-center justify-center rounded-lg border transition ${
                              isDone
                                ? "border-emerald-400 bg-emerald-500 text-black"
                                : "border-white/20 bg-white/5 text-white/55 hover:border-pink-400/60 hover:text-white"
                            } ${readOnly ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                          >
                            <Check className="size-4" />
                          </button>
                        </div>

                        <div
                          className={`space-y-1.5 transition ${
                            isHiddenSpoiler ? "blur-[5px] select-none" : ""
                          }`}
                        >
                          <h3 className="text-sm font-bold text-white">
                            {isEn && mission.titleEn
                              ? mission.titleEn
                              : mission.titlePt}
                          </h3>
                          <p className="text-xs leading-relaxed text-white/70">
                            {isEn && mission.summaryEn
                              ? mission.summaryEn
                              : mission.summaryPt}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2">
                          {mission.rewardPt && !isHiddenSpoiler && (
                            <span className="inline-flex items-center gap-1 text-emerald-300">
                              <Sparkles className="size-3" />
                              {mission.rewardPt}
                            </span>
                          )}
                          {mission.spoilerWarning && !showSpoilers && !isDone && (
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedSlugs((prev) => ({
                                  ...prev,
                                  [mission.slug]: !prev[mission.slug],
                                }))
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded border border-amber-400/35 bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/25"
                            >
                              {revealedSlugs[mission.slug] ? (
                                <>
                                  <EyeOff className="size-3" />
                                  {isEn ? "Hide" : "Ocultar"}
                                </>
                              ) : (
                                <>
                                  <Eye className="size-3" />
                                  {isEn ? "Reveal spoiler" : "Revelar spoiler"}
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {(mission.pinSlug || mission.regionSlug) && (
                          <Link
                            href={
                              mission.pinSlug
                                ? `/?pin=${encodeURIComponent(mission.pinSlug)}`
                                : `/?region=${encodeURIComponent(mission.regionSlug ?? "")}`
                            }
                            className="inline-flex items-center gap-1 text-pink-300 hover:text-pink-200 hover:underline"
                          >
                            <MapPin className="size-3" />
                            {isEn ? "Open map" : "Ver no mapa"}
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <PaginationBar
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={flattenedMissions.length}
        pageSize={pageSize}
        onPageChange={(next) => {
          hasUserInteractedRef.current = true;
          setPage(next);
        }}
        onPageSizeChange={(nextSize) => {
          hasUserInteractedRef.current = true;
          setPageSize(nextSize);
          setPage(1);
        }}
        itemLabel={isEn ? "story missions" : "missões"}
      />
    </div>
  );
}
