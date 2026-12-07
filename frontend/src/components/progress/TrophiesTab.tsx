"use client";

import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  MapPin,
  Search,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { PaginationBar } from "@/components/common/PaginationBar";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { makeProgressEntryKey } from "@/store/useProgressStore";
import type { ProgressEntryDto, TrophyItemDto } from "@/types/config";
import {
  parseMultiFilterParam,
  parsePositiveIntParam,
  serializeListParam,
  syncUrlSearchParams,
  toggleMultiFilterValue,
} from "@/utils/urlFilters";

interface TrophiesTabProps {
  trophies: TrophyItemDto[];
  roadmap?: Array<{
    titlePt: string;
    titleEn?: string;
    hoursLabel: string;
    descriptionPt: string;
  }>;
  entriesByKey: Record<string, ProgressEntryDto>;
  showSpoilers: boolean;
  readOnly?: boolean;
  onToggleTrophy: (item: TrophyItemDto) => void;
  onRevealSpoilers: () => void;
}

const TIER_FRAME: Record<
  TrophyItemDto["tier"],
  {
    labelPt: string;
    labelEn: string;
    pts: number;
    outerMetallic: string;
    innerRing: string;
    glowClass: string;
    badgeClass: string;
    chaliceFill: string;
  }
> = {
  platinum: {
    labelPt: "Platina",
    labelEn: "Platinum",
    pts: 300,
    outerMetallic:
      "bg-gradient-to-br from-sky-200 via-indigo-300 to-fuchsia-400 p-[2px]",
    innerRing: "border-sky-300/60 shadow-[inset_0_0_24px_rgba(56,189,248,0.22)]",
    glowClass: "shadow-[0_0_28px_rgba(125,211,252,0.28)]",
    badgeClass: "border-sky-300/50 bg-sky-400/20 text-sky-100",
    chaliceFill: "#bae6fd",
  },
  gold: {
    labelPt: "Ouro",
    labelEn: "Gold",
    pts: 90,
    outerMetallic:
      "bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-700 p-[2px]",
    innerRing: "border-amber-300/55 shadow-[inset_0_0_22px_rgba(251,191,36,0.18)]",
    glowClass: "shadow-[0_0_22px_rgba(251,191,36,0.2)]",
    badgeClass: "border-amber-300/50 bg-amber-500/20 text-amber-200",
    chaliceFill: "#fbbf24",
  },
  silver: {
    labelPt: "Prata",
    labelEn: "Silver",
    pts: 30,
    outerMetallic:
      "bg-gradient-to-br from-slate-100 via-zinc-300 to-slate-500 p-[1.5px]",
    innerRing: "border-zinc-300/45 shadow-[inset_0_0_18px_rgba(228,228,231,0.14)]",
    glowClass: "shadow-[0_0_16px_rgba(212,212,216,0.15)]",
    badgeClass: "border-zinc-300/45 bg-zinc-400/20 text-zinc-100",
    chaliceFill: "#e4e4e7",
  },
  bronze: {
    labelPt: "Bronze",
    labelEn: "Bronze",
    pts: 15,
    outerMetallic:
      "bg-gradient-to-br from-orange-300 via-amber-700 to-stone-800 p-[1.5px]",
    innerRing: "border-orange-400/40 shadow-[inset_0_0_16px_rgba(234,88,12,0.12)]",
    glowClass: "shadow-[0_0_14px_rgba(194,65,12,0.14)]",
    badgeClass: "border-orange-400/45 bg-orange-500/20 text-orange-200",
    chaliceFill: "#fdba74",
  },
};

function PsnTrophyChaliceSvg({
  tier,
  color,
  className = "size-4",
}: {
  tier: TrophyItemDto["tier"];
  color: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M7 4h10v5a5 5 0 0 1-10 0V4Z"
        fill={color}
        fillOpacity={tier === "platinum" ? 0.95 : 0.88}
      />
      <path
        d="M7 5H4.5A1.5 1.5 0 0 0 3 6.5v1A3.5 3.5 0 0 0 6.5 11H7M17 5h2.5A1.5 1.5 0 0 1 21 6.5v1a3.5 3.5 0 0 1-3.5 3.5H17"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M12 14v4M8.5 21h7M9.5 18h5l.8 3H8.7l.8-3Z"
        stroke={color}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {tier === "platinum" && (
        <circle cx="12" cy="7.5" r="1.4" fill="#141026" />
      )}
    </svg>
  );
}

type TrophyFilterKey =
  | "platinum"
  | "gold"
  | "silver"
  | "bronze"
  | "missable"
  | "hidden"
  | "pending";

const TROPHY_TIERS = new Set<string>(["platinum", "gold", "silver", "bronze"]);
const ALLOWED_TROPHY_FILTERS = new Set<string>([
  "platinum",
  "gold",
  "silver",
  "bronze",
  "missable",
  "hidden",
  "pending",
]);

export function TrophiesTab({
  trophies,
  roadmap = [],
  entriesByKey,
  showSpoilers,
  readOnly = false,
  onToggleTrophy,
  onRevealSpoilers,
}: TrophiesTabProps) {
  const { language, t } = useTranslation();
  const [selectedFilters, setSelectedFilters] = useState<TrophyFilterKey[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [roadmapOpen, setRoadmapOpen] = useState(false);
  const [revealedSlugs, setRevealedSlugs] = useState<Record<string, boolean>>({});
  const [failedIcons, setFailedIcons] = useState<Record<string, boolean>>({});
  const hasUserInteractedRef = useRef(false);

  useUrlParamsHydration((params) => {
    if (params.has("filtro") || params.has("filter")) {
      setSelectedFilters(
        parseMultiFilterParam(
          params,
          ["filtro", "filter"],
          ALLOWED_TROPHY_FILTERS
        ) as TrophyFilterKey[]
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

  const summaryStats = useMemo(() => {
    const totals = { platinum: 0, gold: 0, silver: 0, bronze: 0 };
    const earned = { platinum: 0, gold: 0, silver: 0, bronze: 0 };
    let totalPsnPts = 0;
    let earnedPsnPts = 0;
    let totalXboxG = 0;
    let earnedXboxG = 0;

    for (const tr of trophies) {
      totals[tr.tier] += 1;
      const pts = tr.psnPoints ?? TIER_FRAME[tr.tier].pts;
      const gx = tr.xboxGamerscore ?? 0;
      totalPsnPts += pts;
      totalXboxG += gx;
      const isDone = Boolean(
        entriesByKey[makeProgressEntryKey("trophy", tr.slug)]?.completed
      );
      if (isDone) {
        earned[tr.tier] += 1;
        earnedPsnPts += pts;
        earnedXboxG += gx;
      }
    }
    return {
      totals,
      earned,
      totalPsnPts,
      earnedPsnPts,
      totalXboxG,
      earnedXboxG,
    };
  }, [trophies, entriesByKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const tierFilters = selectedFilters.filter((f) => TROPHY_TIERS.has(f));
    const requireMissable = selectedFilters.includes("missable");
    const requireHidden = selectedFilters.includes("hidden");
    const requirePending = selectedFilters.includes("pending");

    return trophies.filter((tr) => {
      const done = Boolean(
        entriesByKey[makeProgressEntryKey("trophy", tr.slug)]?.completed
      );
      if (tierFilters.length > 0 && !tierFilters.includes(tr.tier)) {
        return false;
      }
      if (requireMissable && !tr.isMissable) return false;
      if (requireHidden && !tr.isHidden) return false;
      if (requirePending && done) return false;
      if (q) {
        const hay = `${tr.titlePt} ${tr.titleEn ?? ""} ${tr.descriptionPt} ${tr.guidePt} ${tr.chapterTag ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trophies, selectedFilters, search, entriesByKey]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedTrophies = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  return (
    <div className="space-y-4">
      {/* PSN / PS5 Metallic Tier Ribbon */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
        {(["platinum", "gold", "silver", "bronze"] as const).map((tier) => {
          const meta = TIER_FRAME[tier];
          const active = selectedFilters.includes(tier);
          return (
            <button
              key={tier}
              type="button"
              aria-pressed={active}
              onClick={() => {
                hasUserInteractedRef.current = true;
                setSelectedFilters((prev) => toggleMultiFilterValue(prev, tier));
                setPage(1);
              }}
              className={`group cursor-pointer rounded-xl ${meta.outerMetallic} text-left transition ${
                active ? "scale-[1.02] ring-2 ring-white" : "opacity-95 hover:opacity-100"
              }`}
            >
              <div className="flex h-full items-center justify-between rounded-[10px] bg-[#120e22]/95 px-3 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                  <PsnTrophyChaliceSvg
                    tier={tier}
                    color={meta.chaliceFill}
                    className="size-4 shrink-0"
                  />
                  <span>{language === "en-US" ? meta.labelEn : meta.labelPt}</span>
                </span>
                <span className="font-gta text-xs font-extrabold text-white/90">
                  {summaryStats.earned[tier]}/{summaryStats.totals[tier]}
                </span>
              </div>
            </button>
          );
        })}

        <div className="rounded-xl border border-sky-400/30 bg-[#141026]/90 px-3 py-2.5">
          <div className="text-[10px] font-bold text-sky-300 uppercase">
            Pontos PSN
          </div>
          <div className="font-gta mt-0.5 text-sm font-extrabold text-white">
            {summaryStats.earnedPsnPts} / {summaryStats.totalPsnPts}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-400/30 bg-[#141026]/90 px-3 py-2.5">
          <div className="text-[10px] font-bold text-emerald-300 uppercase">
            Xbox Gamerscore
          </div>
          <div className="font-gta mt-0.5 text-sm font-extrabold text-white">
            {summaryStats.earnedXboxG} / {summaryStats.totalXboxG}G
          </div>
        </div>
      </div>

      {/* Collapsible Platinum Roadmap */}
      {roadmap.length > 0 && (
        <div className="rounded-xl border border-sky-400/25 bg-[#141026]/90">
          <button
            type="button"
            onClick={() => setRoadmapOpen((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left"
          >
            <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-sky-200 uppercase">
              <PsnTrophyChaliceSvg tier="platinum" color="#bae6fd" className="size-4" />
              <span>
                {language === "en-US"
                  ? "Platinum Roadmap (~200h • No online trophies)"
                  : "Roteiro para Platina (~200 h • Sem troféus online)"}
              </span>
            </div>
            {roadmapOpen ? (
              <ChevronUp className="size-4 text-white/70" />
            ) : (
              <ChevronDown className="size-4 text-white/70" />
            )}
          </button>

          {roadmapOpen && (
            <div className="grid gap-3 border-t border-white/10 p-4 md:grid-cols-2 lg:grid-cols-4">
              {roadmap.map((step, idx) => (
                <div
                  key={step.titlePt}
                  className="rounded-lg border border-white/10 bg-black/35 p-3"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-sky-300">
                    <span>FASE {idx + 1}</span>
                    <span>{step.hoursLabel}</span>
                  </div>
                  <div className="mt-1 text-xs font-bold text-white">
                    {language === "en-US" && step.titleEn
                      ? step.titleEn
                      : step.titlePt}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-white/70">
                    {step.descriptionPt}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Filter & Search Toolbar */}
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
            {`${language === "en-US" ? "All" : "Todos"} (${trophies.length})`}
          </button>
          {(
            [
              {
                key: "missable",
                label: language === "en-US" ? "Missable" : "Perdíveis",
              },
              {
                key: "hidden",
                label: language === "en-US" ? "Hidden (PSN)" : "Ocultos (PSN)",
              },
              {
                key: "pending",
                label: language === "en-US" ? "Remaining" : "Pendentes",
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

          {!showSpoilers && (
            <button
              type="button"
              onClick={onRevealSpoilers}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-400 hover:text-[#141026]"
            >
              <Eye className="size-3.5" />
              {language === "en-US" ? "Reveal all hidden" : "Mostrar todos ocultos"}
            </button>
          )}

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
            placeholder={t("ui.progress.search_trophy", "Buscar troféu ou conquista...")}
            className="h-9 w-full rounded-lg border border-white/15 bg-black/40 pr-3 pl-8 text-xs text-white placeholder:text-white/45 focus:border-white/50 focus:outline-none"
          />
        </div>
      </div>

      {/* PSN / PS5 Metallic Double-Bevel Trophy Frames */}
      <div className="grid gap-3.5 md:grid-cols-2">
        {pagedTrophies.map((tr) => {
          const done = Boolean(
            entriesByKey[makeProgressEntryKey("trophy", tr.slug)]?.completed
          );
          const isCardRevealed = Boolean(revealedSlugs[tr.slug]);
          const blurred = Boolean(tr.isHidden && !showSpoilers && !isCardRevealed);
          const frame = TIER_FRAME[tr.tier];
          const title =
            language === "en-US" && tr.titleEn ? tr.titleEn : tr.titlePt;
          const psnPts = tr.psnPoints ?? frame.pts;
          const showIconImg = Boolean(tr.iconUrl && !failedIcons[tr.slug]);

          return (
            <div
              key={tr.slug}
              className={`rounded-2xl ${frame.outerMetallic} ${
                done ? `${frame.glowClass}` : "opacity-95"
              } transition`}
            >
              <article
                className={`flex h-full flex-col justify-between gap-3 rounded-[14px] border ${frame.innerRing} bg-gradient-to-b from-[#17122c] to-[#0f0b1d] p-4`}
              >
                <div className="flex items-start gap-3.5">
                  {/* PS5 Metallic Square Artwork Frame */}
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => onToggleTrophy(tr)}
                    title={
                      done
                        ? language === "en-US"
                          ? "Mark as unearned"
                          : "Marcar como não obtido"
                        : language === "en-US"
                          ? "Mark trophy as earned"
                          : "Marcar troféu como conquistado"
                    }
                    className={`relative shrink-0 cursor-pointer rounded-xl ${frame.outerMetallic} transition hover:scale-[1.03] disabled:cursor-default`}
                  >
                    <div className="relative flex size-16 items-center justify-center overflow-hidden rounded-[10px] bg-[#0b0816]">
                      {showIconImg ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={tr.iconUrl!}
                          alt={
                            blurred
                              ? language === "en-US"
                                ? "Hidden trophy"
                                : "Troféu oculto"
                              : title
                          }
                          loading="lazy"
                          onError={() =>
                            setFailedIcons((prev) => ({
                              ...prev,
                              [tr.slug]: true,
                            }))
                          }
                          className={`size-full object-cover transition ${
                            blurred
                              ? "scale-105 opacity-25 blur-[6px]"
                              : done
                                ? "opacity-100"
                                : "opacity-85"
                          }`}
                        />
                      ) : (
                        <PsnTrophyChaliceSvg
                          tier={tr.tier}
                          color={frame.chaliceFill}
                          className="size-8"
                        />
                      )}

                      {done && (
                        <span className="absolute right-1 bottom-1 flex size-5 items-center justify-center rounded-full border border-emerald-300 bg-emerald-500 text-[#0d0a1a] shadow">
                          <Check className="size-3.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-extrabold uppercase ${frame.badgeClass}`}
                        >
                          <PsnTrophyChaliceSvg
                            tier={tr.tier}
                            color={frame.chaliceFill}
                            className="size-3"
                          />
                          {language === "en-US" ? frame.labelEn : frame.labelPt}
                        </span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white/80">
                          {psnPts} PSN{tr.xboxGamerscore ? ` · ${tr.xboxGamerscore}G` : ""}
                        </span>
                        {tr.isMissable && (
                          <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300 uppercase">
                            <AlertTriangle className="size-2.5" />
                            {language === "en-US" ? "Missable" : "Perdível"}
                          </span>
                        )}
                      </div>

                      {tr.chapterTag && (
                        <span className="rounded border border-white/15 bg-black/35 px-1.5 py-0.5 text-[10px] font-semibold text-white/65">
                          {tr.chapterTag}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-start justify-between gap-2">
                      <h3
                        className={`text-sm font-extrabold tracking-tight ${
                          blurred ? "blur-[5px] select-none" : ""
                        } ${done ? "text-emerald-300" : "text-white"}`}
                      >
                        {title}
                      </h3>

                      {tr.isHidden && !showSpoilers && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedSlugs((prev) => ({
                              ...prev,
                              [tr.slug]: !prev[tr.slug],
                            }))
                          }
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-purple-400/35 bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-200 hover:bg-purple-400 hover:text-[#141026]"
                        >
                          {isCardRevealed ? (
                            <>
                              <EyeOff className="size-2.5" />
                              Ocultar
                            </>
                          ) : (
                            <>
                              <ShieldAlert className="size-2.5" />
                              Revelar
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <p
                      className={`mt-1 text-xs leading-relaxed text-white/75 ${
                        blurred ? "blur-[5px] select-none" : ""
                      }`}
                    >
                      {tr.descriptionPt}
                    </p>

                    <p
                      className={`mt-2 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px] leading-relaxed text-sky-200/90 ${
                        blurred ? "blur-[5px] select-none" : ""
                      }`}
                    >
                      {tr.guidePt}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => onToggleTrophy(tr)}
                    className={`font-gta inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold tracking-wider uppercase transition disabled:cursor-default disabled:opacity-50 ${
                      done
                        ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                        : "border-white/20 bg-white/[0.06] text-white/85 hover:border-white/50 hover:bg-white hover:text-[#141026]"
                    }`}
                  >
                    <Check className="size-3.5" />
                    {done ? "Conquistado" : "Marcar troféu"}
                  </button>

                  {(tr.linkedPinSlug || tr.linkedCategorySlug) && (
                    <Link
                      href={
                        tr.linkedPinSlug
                          ? `/?pin=${encodeURIComponent(tr.linkedPinSlug)}`
                          : `/?c=${encodeURIComponent(tr.linkedCategorySlug!)}`
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-sky-300 transition hover:border-sky-300"
                    >
                      <MapPin className="size-3" />
                      Ver no Mapa
                    </Link>
                  )}
                </div>
              </article>
            </div>
          );
        })}
      </div>

      <PaginationBar
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={pageSize}
        pageSizeOptions={[12, 24, 55]}
        onPageChange={(next) => {
          hasUserInteractedRef.current = true;
          setPage(next);
        }}
        onPageSizeChange={(next) => {
          hasUserInteractedRef.current = true;
          setPageSize(next);
          setPage(1);
        }}
        itemLabel="troféus e conquistas"
      />
    </div>
  );
}
