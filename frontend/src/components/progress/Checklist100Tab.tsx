"use client";

import {
  AlertTriangle,
  Check,
  Clock,
  Eye,
  EyeOff,
  Flame,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { PaginationBar } from "@/components/common/PaginationBar";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { makeProgressEntryKey } from "@/store/useProgressStore";
import type { ProgressEntryDto, ProgressTrackItemDto } from "@/types/config";
import {
  parseMultiFilterParam,
  parsePositiveIntParam,
  serializeListParam,
  syncUrlSearchParams,
  toggleMultiFilterValue,
} from "@/utils/urlFilters";

interface Checklist100TabProps {
  tracks: ProgressTrackItemDto[];
  entriesByKey: Record<string, ProgressEntryDto>;
  showSpoilers: boolean;
  readOnly?: boolean;
  onToggleTrack: (item: ProgressTrackItemDto) => void;
  onRevealSpoilers: () => void;
}

type ChecklistFilter = "main_100" | "missable" | "extra" | "pending";
const ALLOWED_CHECKLIST_FILTERS = new Set<string>([
  "main_100",
  "missable",
  "extra",
  "pending",
]);

export function Checklist100Tab({
  tracks,
  entriesByKey,
  showSpoilers,
  readOnly = false,
  onToggleTrack,
  onRevealSpoilers,
}: Checklist100TabProps) {
  const { language, t } = useTranslation();
  const [selectedFilters, setSelectedFilters] = useState<ChecklistFilter[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const hasUserInteractedRef = useRef(false);

  useUrlParamsHydration((params) => {
    if (params.has("filtro") || params.has("filter")) {
      setSelectedFilters(
        parseMultiFilterParam(
          params,
          ["filtro", "filter"],
          ALLOWED_CHECKLIST_FILTERS
        ) as ChecklistFilter[]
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

  const isCompleted = (item: ProgressTrackItemDto): boolean =>
    Boolean(entriesByKey[makeProgressEntryKey("track", item.slug)]?.completed);

  const missableTracksByChapter = useMemo(() => {
    const missables = tracks.filter(
      (item) => item.section === "missable" || item.isMissable
    );
    const chapters = new Map<number, ProgressTrackItemDto[]>();
    for (const item of missables) {
      const ch = item.chapterNumber ?? 0;
      const list = chapters.get(ch);
      if (list) list.push(item);
      else chapters.set(ch, [item]);
    }
    return [...chapters.entries()].sort((a, b) => a[0] - b[0]);
  }, [tracks]);

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sectionFilters = selectedFilters.filter((f) => f !== "pending");
    const requirePending = selectedFilters.includes("pending");

    return tracks.filter((item) => {
      if (sectionFilters.length > 0) {
        const matchesSection = sectionFilters.some((f) => {
          if (f === "main_100") return item.section === "main_100";
          if (f === "extra") return item.section === "extra";
          if (f === "missable") {
            return item.section === "missable" || item.isMissable;
          }
          return false;
        });
        if (!matchesSection) return false;
      }
      if (requirePending && isCompleted(item)) return false;

      if (q) {
        const hay = `${item.titlePt} ${item.titleEn ?? ""} ${item.descriptionPt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracks, selectedFilters, search, entriesByKey]);

  const counts = useMemo(() => {
    const main = tracks.filter((i) => i.section === "main_100");
    const extra = tracks.filter((i) => i.section === "extra");
    const miss = tracks.filter((i) => i.section === "missable" || i.isMissable);
    return {
      mainDone: main.filter(isCompleted).length,
      mainTotal: main.length,
      extraDone: extra.filter(isCompleted).length,
      extraTotal: extra.length,
      missDone: miss.filter(isCompleted).length,
      missTotal: miss.length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracks, entriesByKey]);

  const totalPages = Math.max(1, Math.ceil(filteredTracks.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedTracks = useMemo(
    () => filteredTracks.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredTracks, safePage, pageSize]
  );

  return (
    <div className="space-y-6">
      {/* Chapter-by-Chapter Missable Guide ("Fazer Próximo / Perdíveis") */}
      {missableTracksByChapter.length > 0 && (
        <section className="rounded-xl border border-amber-400/30 bg-gradient-to-br from-amber-500/10 via-[#1b1533]/90 to-[#141026] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-amber-300 uppercase">
                <AlertTriangle className="size-4" />
                <span>
                  {t(
                    "ui.progress.missables_heading",
                    "Fazer Próximo • Missões & Encontros Perdíveis por Capítulo"
                  )}
                </span>
              </div>
              <p className="mt-1 text-xs text-white/70">
                {t(
                  "ui.progress.missables_desc",
                  "Complete estes objetivos antes de avançar para o próximo capítulo da história para não travar conquistas nem troféus."
                )}
              </p>
            </div>

            {!showSpoilers && (
              <button
                type="button"
                onClick={onRevealSpoilers}
                className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold tracking-wider text-amber-200 uppercase transition hover:bg-amber-400 hover:text-[#141026]"
              >
                <Eye className="size-3.5" />
                {t("ui.progress.reveal_spoilers", "Revelar Spoilers")}
              </button>
            )}
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {missableTracksByChapter.map(([chapter, items]) => (
              <div
                key={chapter}
                className="rounded-lg border border-white/10 bg-black/30 p-3"
              >
                <div className="font-gta mb-2 flex items-center justify-between text-xs font-extrabold tracking-wider text-sky-300 uppercase">
                  <span>
                    {chapter > 0
                      ? `${t("ui.progress.chapter", "Capítulo")} ${chapter}`
                      : t("ui.progress.chapter_free", "Modo Livre / Qualquer Ato")}
                  </span>
                  <span className="text-white/60">
                    {items.filter(isCompleted).length}/{items.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map((item) => {
                    const done = isCompleted(item);
                    const blurred = item.spoilerWarning && !showSpoilers;
                    const title =
                      language === "en-US" && item.titleEn
                        ? item.titleEn
                        : item.titlePt;
                    return (
                      <div
                        key={item.slug}
                        className="flex items-start justify-between gap-2 rounded border border-white/10 bg-white/[0.03] px-2.5 py-2"
                      >
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={() => onToggleTrack(item)}
                          className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 text-left disabled:cursor-default"
                        >
                          <span
                            className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border ${
                              done
                                ? "border-emerald-400 bg-emerald-500/25 text-emerald-300"
                                : "border-white/25 bg-black/40 text-transparent"
                            }`}
                          >
                            <Check className="size-3" />
                          </span>
                          <div className={`min-w-0 ${blurred ? "blur-[4px] select-none" : ""}`}>
                            <div
                              className={`text-xs font-bold leading-snug ${
                                done ? "text-emerald-300 line-through" : "text-white"
                              }`}
                            >
                              {title}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {item.isMissable && (
                                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold text-rose-300 uppercase">
                                  {t("ui.progress.badge_missable", "Perdível")}
                                </span>
                              )}
                              {item.isTimed && (
                                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 uppercase">
                                  {t("ui.progress.badge_timed", "Temporizado")}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filters + Search Bar */}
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
            {`${t("ui.progress.filter_all", "Tudo")} (${tracks.length})`}
          </button>
          {(
            [
              {
                key: "main_100",
                label: `${t("ui.progress.filter_main100", "Obrigatórios 100%")} (${counts.mainDone}/${counts.mainTotal})`,
              },
              {
                key: "missable",
                label: `${t("ui.progress.filter_missable", "Perdíveis")} (${counts.missDone}/${counts.missTotal})`,
              },
              {
                key: "extra",
                label: `${t("ui.progress.filter_extra", "Extras")} (${counts.extraDone}/${counts.extraTotal})`,
              },
              {
                key: "pending",
                label: t("ui.progress.filter_pending", "Pendentes"),
              },
            ] as const
          ).map((chip) => {
            const active = selectedFilters.includes(chip.key);
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  setSelectedFilters((prev) =>
                    toggleMultiFilterValue(prev, chip.key)
                  );
                  setPage(1);
                }}
                className={`font-gta cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase transition ${
                  active
                    ? "border-white bg-white text-[#141026]"
                    : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/40 hover:text-white"
                }`}
              >
                {chip.label}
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
            placeholder={t("ui.progress.search_track", "Buscar requisito...")}
            className="h-9 w-full rounded-lg border border-white/15 bg-black/40 pr-3 pl-8 text-xs text-white placeholder:text-white/45 focus:border-white/50 focus:outline-none"
          />
        </div>
      </div>

      {/* Track Checklist Cards */}
      <div className="grid gap-3 md:grid-cols-2">
        {pagedTracks.map((item) => {
          const done = isCompleted(item);
          const blurred = item.spoilerWarning && !showSpoilers;
          const title =
            language === "en-US" && item.titleEn ? item.titleEn : item.titlePt;
          const mapHref = item.linkedPinSlug
            ? `/?pin=${encodeURIComponent(item.linkedPinSlug)}`
            : item.linkedCategorySlug
              ? `/?c=${encodeURIComponent(item.linkedCategorySlug)}`
              : "/";

          return (
            <article
              key={item.slug}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition ${
                done
                  ? "border-emerald-400/35 bg-emerald-500/[0.07]"
                  : "border-white/15 bg-[#141026]/85 hover:border-white/30"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => onToggleTrack(item)}
                  className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-left disabled:cursor-default"
                >
                  <span
                    className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border transition ${
                      done
                        ? "border-emerald-400 bg-emerald-500 text-[#141026]"
                        : "border-white/25 bg-black/40 text-transparent hover:border-white/50"
                    }`}
                  >
                    <Check className="size-3.5" />
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.section === "main_100" ? (
                        <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300 uppercase">
                          <Flame className="size-2.5" />
                          100%
                        </span>
                      ) : item.section === "missable" ? (
                        <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300 uppercase">
                          {t("ui.progress.badge_missable", "Perdível")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold text-purple-300 uppercase">
                          <Sparkles className="size-2.5" />
                          Extra
                        </span>
                      )}
                      {item.chapterNumber ? (
                        <span className="rounded border border-white/15 bg-black/30 px-1.5 py-0.5 text-[10px] font-semibold text-white/70">
                          Cap. {item.chapterNumber}
                        </span>
                      ) : null}
                      {blurred && (
                        <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-white/75">
                          <EyeOff className="size-2.5" />
                          Spoiler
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
                      className={`mt-1 text-xs leading-relaxed text-white/70 ${
                        blurred ? "blur-[4px] select-none" : ""
                      }`}
                    >
                      {item.descriptionPt}
                    </p>
                  </div>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] text-white/65">
                <div className="flex items-center gap-3">
                  {typeof item.estimatedHours === "number" && item.estimatedHours > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3 text-sky-300" />
                      ~{item.estimatedHours}h
                    </span>
                  )}
                  {item.targetCount > 1 && (
                    <span>Meta: {item.targetCount}</span>
                  )}
                </div>

                {(item.linkedPinSlug || item.linkedCategorySlug) && (
                  <Link
                    href={mapHref}
                    className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/[0.05] px-2 py-1 text-[11px] font-bold text-sky-300 transition hover:border-sky-300 hover:bg-sky-400/15"
                  >
                    <MapPin className="size-3" />
                    {t("ui.progress.view_on_map", "Ver no Mapa")}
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
        totalItems={filteredTracks.length}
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
        itemLabel="requisitos"
      />
    </div>
  );
}
