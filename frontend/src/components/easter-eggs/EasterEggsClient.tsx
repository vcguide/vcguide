"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  Check,
  Clock,
  CloudRain,
  Eye,
  EyeOff,
  Heart,
  MapPin,
  NotebookPen,
  Pencil,
  Plus,
  RotateCcw,
  Route,
  Search,
  Sparkles,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AdminEntityEditorModal,
  type AdminEditorTarget,
} from "@/components/admin/AdminEntityEditorModal";
import { CatalogMediaCarousel } from "@/components/common/CatalogMediaCarousel";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { PersonalNoteBox } from "@/components/common/PersonalNoteBox";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { EasterEggSubmitModal } from "@/components/easter-eggs/EasterEggSubmitModal";
import { AdSlot } from "@/components/monetization/AdSlot";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { easterEggApi } from "@/services/api/clients";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import {
  buildNoteScopeKey,
  getNoteScope,
  usePersonalNotesStore,
} from "@/store/usePersonalNotesStore";
import type {
  EasterEggGuideDetailDto,
  EasterEggGuideSummaryDto,
  EasterEggsMetaDto,
} from "@/types/catalog";
import {
  canAdminEditClient,
  canAutoApproveClient,
} from "@/utils/staffPermissions";
import {
  parseBoolFilterParam,
  parseMultiFilterParam,
  serializeListParam,
  syncUrlSearchParams,
  toggleMultiFilterValue,
} from "@/utils/urlFilters";

interface EasterEggsClientProps {
  initialMeta: EasterEggsMetaDto;
  initialGuides: EasterEggGuideDetailDto[];
  initialCategories?: string[];
  basePath?: string;
  seoHeading?: {
    title: string;
    subtitle: string;
  };
}

export function EasterEggsClient({
  initialMeta,
  initialGuides,
  initialCategories = [],
  basePath = "/easter-eggs",
  seoHeading,
}: EasterEggsClientProps) {
  const { language, t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const role = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const effectiveRole = role ?? user?.role ?? null;
  const effectivePermissions = effectiveRole?.permissions;
  const isStaffAutoApprove = canAutoApproveClient(
    effectivePermissions,
    "easter_eggs:moderate",
    effectiveRole
  );
  const canAdminEdit =
    isAuthenticated &&
    canAdminEditClient(
      effectivePermissions,
      "easter_eggs:moderate",
      effectiveRole
    );
  const notesByKey = usePersonalNotesStore((s) => s.notesByKey);
  const noteScope = getNoteScope(user?.id);

  const [query, setQuery] = useState("");
  const [selectedCategories, setSelectedCategories] =
    useState<string[]>(initialCategories);
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>(
    []
  );
  const [onlyWithNotes, setOnlyWithNotes] = useState(false);
  const [activeGuideSlug, setActiveGuideSlug] = useState<string | null>(null);
  const hasUserInteractedRef = useRef(false);
  const hasGuideSelectionInteractedRef = useRef(false);
  const [revealAllSpoilers, setRevealAllSpoilers] = useState(false);
  const [revealedSlugs, setRevealedSlugs] = useState<Set<string>>(
    () => new Set()
  );
  const [busyStepId, setBusyStepId] = useState<number | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [adminEditTarget, setAdminEditTarget] =
    useState<AdminEditorTarget | null>(null);
  const [extraDetailsMap, setExtraDetailsMap] = useState<
    Record<string, EasterEggGuideDetailDto>
  >({});
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "info" | "error";
    text: string;
  } | null>(null);

  const allowedCategorySet = useMemo(
    () => new Set(initialMeta.categories.map((c) => c.code)),
    [initialMeta.categories]
  );
  const allowedDifficultySet = useMemo(
    () => new Set(initialMeta.difficulties.map((d) => d.code)),
    [initialMeta.difficulties]
  );

  useUrlParamsHydration((params) => {
    const guideParam = (params.get("guia") ?? params.get("guide"))?.trim();
    if (guideParam) {
      setActiveGuideSlug(guideParam);
      setRevealedSlugs((prev) => {
        if (prev.has(guideParam)) return prev;
        const next = new Set(prev);
        next.add(guideParam);
        return next;
      });
    }
    if (params.has("categoria") || params.has("category")) {
      setSelectedCategories(
        parseMultiFilterParam(
          params,
          ["categoria", "category"],
          allowedCategorySet
        )
      );
    }
    if (params.has("dificuldade") || params.has("difficulty")) {
      setSelectedDifficulties(
        parseMultiFilterParam(
          params,
          ["dificuldade", "difficulty"],
          allowedDifficultySet
        )
      );
    }
    if (params.has("q")) {
      setQuery(params.get("q") ?? "");
    }
    if (params.has("notas") || params.has("notes")) {
      setOnlyWithNotes(parseBoolFilterParam(params, ["notas", "notes"]));
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!hasUserInteractedRef.current) return;

    syncUrlSearchParams(
      {
        categoria: serializeListParam(selectedCategories),
        category: null,
        dificuldade: serializeListParam(selectedDifficulties),
        difficulty: null,
        q: query.trim() || null,
        notas: onlyWithNotes ? "1" : null,
      },
      { basePathname: basePath }
    );

    const parts: string[] = [];
    if (selectedCategories.length > 0) {
      parts.push(selectedCategories.map((c) => c.toUpperCase()).join(", "));
    }
    if (selectedDifficulties.length > 0) {
      parts.push(selectedDifficulties.map((d) => d.toUpperCase()).join(", "));
    }
    if (query.trim()) parts.push(`"${query.trim()}"`);

    document.title =
      parts.length > 0
        ? `Easter Eggs ${parts.join(" • ")} — GTA 6 | VC Guide`
        : "Guias de Easter Eggs & Mistérios em Leonida — GTA 6 | VC Guide";
  }, [
    selectedCategories,
    selectedDifficulties,
    query,
    onlyWithNotes,
    basePath,
  ]);

  const fallbackDetailMap = useMemo(
    () => new Map(initialGuides.map((g) => [g.slug, g])),
    [initialGuides]
  );

  const { data: activeGuideDetail } = useQuery({
    queryKey: ["easter-egg-detail", activeGuideSlug],
    queryFn: async () => {
      if (!activeGuideSlug) return null;
      try {
        return await easterEggApi.getGuideBySlug(activeGuideSlug);
      } catch {
        return fallbackDetailMap.get(activeGuideSlug) ?? null;
      }
    },
    enabled: Boolean(
      activeGuideSlug &&
        !extraDetailsMap[activeGuideSlug] &&
        !fallbackDetailMap.get(activeGuideSlug)?.steps?.length
    ),
  });

  const { data: guidesData } = useQuery({
    queryKey: ["easter-eggs-catalog"],
    queryFn: async () => {
      try {
        return await easterEggApi.listGuides({ limit: 100 });
      } catch {
        return {
          guides: initialGuides as EasterEggGuideSummaryDto[],
          totalCount: initialGuides.length,
          pagination: {
            page: 1,
            limit: 100,
            total: initialGuides.length,
            totalPages: 1,
            hasNext: false,
            hasPrev: false,
          },
        };
      }
    },
    initialData: {
      guides: initialGuides as EasterEggGuideSummaryDto[],
      totalCount: initialGuides.length,
      pagination: {
        page: 1,
        limit: 100,
        total: initialGuides.length,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    },
  });

  const { data: progressData } = useQuery({
    queryKey: ["my-easter-eggs", user?.id],
    queryFn: () => easterEggApi.listMyProgress(),
    enabled: isAuthenticated,
    retry: false,
  });

  const completedStepIds = useMemo(
    () => new Set(progressData?.completedStepIds ?? []),
    [progressData]
  );

  const likedGuideSlugs = useMemo(
    () => new Set(progressData?.likedGuideSlugs ?? []),
    [progressData]
  );

  const handleToggleGuideVote = async (slug: string) => {
    if (!isAuthenticated) {
      router.push("/?auth=login");
      return;
    }
    setFeedback(null);
    try {
      await easterEggApi.toggleVote(slug);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["easter-eggs-catalog"] }),
        queryClient.invalidateQueries({ queryKey: ["my-easter-eggs"] }),
        queryClient.invalidateQueries({ queryKey: ["profile-my-easter-eggs"] }),
      ]);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: ErrorMapper.normalize(err, t).message,
      });
    }
  };

  const guides = guidesData?.guides ?? initialGuides;

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (hasGuideSelectionInteractedRef.current) {
      syncUrlSearchParams(
        {
          guia: activeGuideSlug || null,
          guide: null,
        },
        { basePathname: basePath }
      );
    }
    if (!activeGuideSlug) return;
    const match = guides.find((g) => g.slug === activeGuideSlug);
    if (match) {
      document.title = `${match.titlePt} — Easter Eggs GTA 6 | VC Guide`;
    }
    const el = document.getElementById(`guide-${activeGuideSlug}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [activeGuideSlug, guides, basePath]);

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guides.filter((g) => {
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(g.categoryCode)
      ) {
        return false;
      }
      if (
        selectedDifficulties.length > 0 &&
        !selectedDifficulties.includes(g.difficulty)
      ) {
        return false;
      }
      if (
        onlyWithNotes &&
        !notesByKey[buildNoteScopeKey(noteScope, "easter_egg", g.slug)]
      ) {
        return false;
      }
      if (q) {
        const hay = `${g.titlePt} ${g.titleEn ?? ""} ${g.summaryPt} ${g.pinTitlePt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    guides,
    selectedCategories,
    selectedDifficulties,
    onlyWithNotes,
    notesByKey,
    noteScope,
    query,
  ]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    selectedCategories.length > 0 ||
    selectedDifficulties.length > 0 ||
    onlyWithNotes;

  const handleClearFilters = () => {
    hasUserInteractedRef.current = true;
    setQuery("");
    setSelectedCategories([]);
    setSelectedDifficulties([]);
    setOnlyWithNotes(false);
  };

  const catMeta = (code: string) =>
    initialMeta.categories.find((c) => c.code === code);
  const diffMeta = (code: string) =>
    initialMeta.difficulties.find((d) => d.code === code);

  const handleToggleSpoiler = (slug: string, guideId: number) => {
    hasGuideSelectionInteractedRef.current = true;
    const isCurrentlyRevealed = revealedSlugs.has(slug);
    setActiveGuideSlug(isCurrentlyRevealed ? null : slug);
    setRevealedSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) {
        next.delete(slug);
      } else {
        next.add(slug);
        telemetry.track({
          eventType: "spoiler_revealed",
          metadata: { guideId },
        });
      }
      return next;
    });
  };

  const handleLoadGuideSteps = async (slug: string) => {
    hasGuideSelectionInteractedRef.current = true;
    setActiveGuideSlug(slug);
    setLoadingSlug(slug);
    try {
      const detail = await easterEggApi.getGuideBySlug(slug);
      setExtraDetailsMap((prev) => ({ ...prev, [slug]: detail }));
    } catch (err) {
      setFeedback({
        kind: "error",
        text: ErrorMapper.normalize(err, t).message,
      });
    } finally {
      setLoadingSlug(null);
    }
  };

  const handleToggleStep = async (guideId: number, stepId: number) => {
    if (!isAuthenticated) {
      router.push("/?auth=login");
      return;
    }
    setFeedback(null);
    const done = completedStepIds.has(stepId);
    setBusyStepId(stepId);
    try {
      const res = done
        ? await easterEggApi.unmarkStepCompleted(guideId, stepId)
        : await easterEggApi.markStepCompleted(guideId, stepId);

      telemetry.track({
        eventType: "easter_egg_step_toggled",
        metadata: {
          guideId,
          stepId,
          completed: !done,
          completionPercent: res.summary.completionPercent,
        },
      });
      await queryClient.invalidateQueries({
        queryKey: ["my-easter-eggs"],
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: ErrorMapper.normalize(err, t).message,
      });
    } finally {
      setBusyStepId(null);
    }
  };

  return (
    <div
      className="flex h-[100dvh] flex-col overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      <GtaTopBar activeTab="easter-eggs" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h1 className="font-gta flex items-center gap-2.5 text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
              <Sparkles className="size-7 text-purple-400" />
              {seoHeading?.title ??
                t("ui.easter_eggs.guides_title", "Guias & Easter Eggs de Leonida")}
            </h1>
            <p className="mt-1 text-sm text-white/70">
              {seoHeading?.subtitle ??
                t(
                  "ui.easter_eggs.page_subtitle",
                  "Roteiros completos para desvendar lendas, OVNIs, referências e segredos subaquáticos sem spoilers acidentais."
                )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              aria-pressed={revealAllSpoilers}
              onClick={() => setRevealAllSpoilers((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-bold transition ${
                revealAllSpoilers
                  ? "border-purple-400 bg-purple-500/25 text-purple-200"
                  : "border-white/20 bg-[#141026]/80 text-white/80 hover:bg-white/10"
              }`}
            >
              {revealAllSpoilers ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
              {revealAllSpoilers
                ? t("ui.easter_eggs.hide_spoilers", "Ocultar Spoilers")
                : t("ui.easter_eggs.reveal_all_spoilers", "Revelar Todos os Spoilers")}
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  router.push("/?auth=login");
                  return;
                }
                setSubmitOpen(true);
              }}
              className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded bg-purple-500 px-4 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow-lg transition hover:bg-purple-400"
            >
              <Plus className="size-4" />
              {t("ui.easter_eggs.submit_btn", "Enviar Easter Egg")}
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`mb-4 rounded border px-4 py-2.5 text-xs font-semibold ${
              feedback.kind === "error"
                ? "border-red-400/40 bg-red-500/15 text-red-200"
                : feedback.kind === "info"
                  ? "border-purple-400/40 bg-purple-500/15 text-purple-200"
                  : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <AdSlot slotKey="catalog_top" className="mb-6" />

        {/* Filters */}
        <div className="mb-6 flex flex-col gap-3 rounded-lg border border-white/15 bg-[#141026]/80 p-4 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/45" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  hasUserInteractedRef.current = true;
                  setQuery(e.target.value);
                }}
                placeholder={t(
                  "ui.easter_eggs.search_placeholder",
                  "Buscar mistério, mito ou local..."
                )}
                className="h-9 w-full rounded border border-white/15 bg-black/40 pr-3 pl-9 text-xs text-white placeholder:text-white/45 focus:border-purple-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={selectedDifficulties.length === 0}
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  setSelectedDifficulties([]);
                }}
                className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-bold uppercase ${
                  selectedDifficulties.length === 0
                    ? "bg-white text-[#141026]"
                    : "border border-white/15 bg-white/5 text-white/75"
                }`}
              >
                {t("ui.easter_eggs.all_difficulties", "Todas dificuldades")}
              </button>
              {initialMeta.difficulties.map((d) => {
                const active = selectedDifficulties.includes(d.code);
                return (
                  <button
                    key={d.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      hasUserInteractedRef.current = true;
                      setSelectedDifficulties((prev) =>
                        toggleMultiFilterValue(prev, d.code)
                      );
                    }}
                    className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-bold uppercase ${
                      active
                        ? "bg-purple-500 text-white ring-1 ring-purple-300/60"
                        : "border border-white/15 bg-white/5 text-white/75"
                    }`}
                  >
                    {language === "en-US" ? d.labelEn : d.labelPt}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={selectedCategories.length === 0}
              onClick={() => {
                hasUserInteractedRef.current = true;
                setSelectedCategories([]);
              }}
              className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                selectedCategories.length === 0
                  ? "bg-purple-500 text-white"
                  : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
              }`}
            >
              {t("ui.fashion.all_characters", "Todos")}
            </button>
            {initialMeta.categories.map((cat) => {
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
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                    active
                      ? "bg-white text-[#141026] ring-1 ring-purple-300/60"
                      : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                  }`}
                >
                  {language === "en-US" ? cat.labelEn : cat.labelPt}
                </button>
              );
            })}

            <button
              type="button"
              aria-pressed={onlyWithNotes}
              onClick={() => {
                hasUserInteractedRef.current = true;
                setOnlyWithNotes((prev) => !prev);
              }}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold uppercase transition ${
                onlyWithNotes
                  ? "border-amber-400 bg-amber-500/20 text-amber-200"
                  : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
              }`}
            >
              <NotebookPen className="size-3" />
              {t("ui.notes.filter_only_notes", "Com Anotação")}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-white/80 hover:bg-white/15"
              >
                <RotateCcw className="size-3" />
                {t("ui.common.clear_filters", "Limpar filtros")}
              </button>
            )}

            <ShareFilterLinkButton className="ml-auto rounded-full px-3 py-1" />
          </div>
        </div>

        {/* Guides List */}
        {filteredGuides.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#141026]/65 p-8 text-center">
            <p className="text-sm text-white/70">
              {t("ui.easter_eggs.empty_filtered", "Nenhum guia encontrado com os filtros atuais.")}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                <RotateCcw className="size-3.5" />
                {t("ui.common.clear_filters", "Limpar filtros")}
              </button>
            )}
          </div>
        ) : (
        <div className="flex flex-col gap-5">
          {filteredGuides.map((summary) => {
            const detail =
              extraDetailsMap[summary.slug] ??
              (summary.slug === activeGuideSlug ? activeGuideDetail : undefined) ??
              fallbackDetailMap.get(summary.slug);
            const steps = detail?.steps ?? [];
            const isHighlighted = activeGuideSlug === summary.slug;
            const cat = catMeta(summary.categoryCode);
            const diff = diffMeta(summary.difficulty);
            const isHidden =
              summary.spoilerWarning &&
              !revealAllSpoilers &&
              !revealedSlugs.has(summary.slug);
            const title =
              language === "en-US" && summary.titleEn
                ? summary.titleEn
                : summary.titlePt;
            const summaryText =
              language === "en-US" && summary.summaryEn
                ? summary.summaryEn
                : summary.summaryPt;
            const completedCount = steps.filter((s) =>
              completedStepIds.has(s.id)
            ).length;
            const pct =
              steps.length > 0
                ? Math.round((completedCount / steps.length) * 100)
                : 0;
            const uniqueRouteSlugs = Array.from(
              new Set([
                summary.pinSlug,
                ...steps
                  .map((s) => s.pinSlug)
                  .filter((s): s is string => Boolean(s)),
              ])
            );

            return (
              <section
                key={summary.slug}
                id={`guide-${summary.slug}`}
                className={`scroll-mt-24 rounded-xl border bg-[#141026]/85 p-5 shadow-xl backdrop-blur-md transition ${
                  isHighlighted
                    ? "border-purple-400/70 ring-1 ring-purple-400/40"
                    : "border-white/15"
                }`}
              >
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-[#141026] uppercase"
                        style={{ backgroundColor: cat?.colorHex ?? "#A855F7" }}
                      >
                        {cat
                          ? language === "en-US"
                            ? cat.labelEn
                            : cat.labelPt
                          : summary.categoryCode}
                      </span>
                      <span
                        className="rounded border px-2 py-0.5 text-[10px] font-bold uppercase"
                        style={{
                          borderColor: diff?.colorHex ?? "#EAB308",
                          color: diff?.colorHex ?? "#EAB308",
                        }}
                      >
                        {diff
                          ? language === "en-US"
                            ? diff.labelEn
                            : diff.labelPt
                          : summary.difficulty}
                      </span>
                      {summary.verified && (
                        <BadgeCheck className="size-4 text-emerald-400" />
                      )}
                    </div>

                    <h2 className="font-gta text-xl font-extrabold tracking-wide text-white uppercase">
                      {title}
                    </h2>
                    {summary.authorUsername && (
                      <div className="mt-0.5 text-[11px] text-white/55">
                        {t("ui.social.author_prefix", "por")} @{summary.authorUsername}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/?pin=${encodeURIComponent(summary.pinSlug)}`}
                      className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20"
                    >
                      <MapPin className="size-3.5" />
                      {summary.pinTitlePt}
                    </Link>

                    {uniqueRouteSlugs.length > 1 && (
                      <Link
                        href={`/?routeSlugs=${encodeURIComponent(
                          uniqueRouteSlugs.join(",")
                        )}&routeLabel=${encodeURIComponent(title)}`}
                        className="inline-flex items-center gap-1 rounded border border-purple-400/35 bg-purple-500/15 px-3 py-1.5 text-xs font-bold text-purple-200 hover:bg-purple-500/30"
                      >
                        <Route className="size-3.5" />
                        {t("ui.easter_eggs.trace_steps_route", "Traçar rota dos passos")}
                      </Link>
                    )}

                    <button
                      type="button"
                      aria-pressed={likedGuideSlugs.has(summary.slug)}
                      onClick={() => void handleToggleGuideVote(summary.slug)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1.5 text-xs font-bold transition ${
                        likedGuideSlugs.has(summary.slug)
                          ? "border-pink-400/60 bg-pink-500/20 text-pink-200"
                          : "border-white/15 bg-white/5 text-pink-300 hover:bg-pink-500/15"
                      }`}
                    >
                      <Heart
                        className={`size-3.5 ${
                          likedGuideSlugs.has(summary.slug) ? "fill-current" : ""
                        }`}
                      />
                      {summary.votesCount ?? 0}
                    </button>

                    <ShareFilterLinkButton
                      label={t("ui.common.copy_link", "Copiar link")}
                      copiedLabel={t("ui.common.link_copied", "Link copiado!")}
                      className="rounded px-2.5 py-1.5"
                      onBuildUrl={() => {
                        hasGuideSelectionInteractedRef.current = true;
                        setActiveGuideSlug(summary.slug);
                        if (typeof window === "undefined") return "";
                        const url = new URL(window.location.href);
                        url.searchParams.set("guia", summary.slug);
                        return url.toString();
                      }}
                    />

                    {canAdminEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          setAdminEditTarget({
                            kind: "easter_egg",
                            data: summary,
                          })
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                      >
                        <Pencil className="size-3" />
                        {t("ui.common.edit", "Editar")}
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-white/80">
                  {summaryText}
                </p>

                {(summary.coverImageUrl ||
                  (summary.imageUrls && summary.imageUrls.length > 0) ||
                  summary.videoUrl) &&
                  !summary.spoilerWarning && (
                    <div className="mt-3 overflow-hidden rounded-lg border border-white/10">
                      <CatalogMediaCarousel
                        title={title}
                        primaryImageUrl={summary.coverImageUrl}
                        imageUrls={summary.imageUrls}
                        videoUrl={summary.videoUrl}
                        aspectClass="h-56"
                      />
                    </div>
                  )}

                {/* Triggers */}
                {(summary.triggerTimeWindow ||
                  summary.triggerWeather ||
                  summary.chapterRequirementPt) && (
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                    {summary.triggerTimeWindow && (
                      <span className="inline-flex items-center gap-1 rounded border border-sky-400/30 bg-sky-500/10 px-2.5 py-0.5 text-sky-200">
                        <Clock className="size-3" />
                        {summary.triggerTimeWindow}
                      </span>
                    )}
                    {summary.triggerWeather && (
                      <span className="inline-flex items-center gap-1 rounded border border-purple-400/30 bg-purple-500/10 px-2.5 py-0.5 text-purple-200">
                        <CloudRain className="size-3" />
                        {summary.triggerWeather}
                      </span>
                    )}
                    {summary.chapterRequirementPt && (
                      <span className="rounded border border-white/15 bg-white/5 px-2.5 py-0.5 text-white/75">
                        {language === "en-US" && summary.chapterRequirementEn
                          ? summary.chapterRequirementEn
                          : summary.chapterRequirementPt}
                      </span>
                    )}
                  </div>
                )}

                {/* Progress Bar */}
                {steps.length > 0 && (
                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-[11px] text-white/70">
                      <span>
                        {completedCount}/{steps.length}{" "}
                        {t("ui.easter_eggs.steps_done_label", "passos concluídos")}
                      </span>
                      <span className="font-bold text-purple-300">{pct}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-gradient-to-r from-purple-400 to-pink-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Steps or Spoiler Curtain */}
                {isHidden ? (
                  <div className="mt-4 rounded-lg border border-dashed border-purple-400/35 bg-black/40 p-4 text-center">
                    <p className="mb-2.5 text-xs text-white/75">
                      {t(
                        "ui.easter_eggs.spoiler_hidden_notice",
                        "Este guia contém spoilers. Ative 'Revelar Spoilers' para visualizar os passos."
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleToggleSpoiler(summary.slug, summary.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-purple-400/45 bg-purple-500/20 px-3.5 py-1.5 text-xs font-bold text-purple-200 hover:bg-purple-500/35"
                    >
                      <Eye className="size-3.5" />
                      {t("ui.easter_eggs.reveal_spoilers", "Revelar Spoilers")}
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-col gap-2.5">
                    {summary.spoilerWarning && !revealAllSpoilers && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleSpoiler(summary.slug, summary.id)
                          }
                          className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-white/55 hover:text-white"
                        >
                          <EyeOff className="size-3" />
                          {t("ui.easter_eggs.hide_spoilers", "Ocultar Spoilers")}
                        </button>
                      </div>
                    )}

                    {(summary.coverImageUrl ||
                      (summary.imageUrls && summary.imageUrls.length > 0) ||
                      summary.videoUrl) &&
                      summary.spoilerWarning && (
                        <div className="overflow-hidden rounded-lg border border-white/10">
                          <CatalogMediaCarousel
                            title={title}
                            primaryImageUrl={summary.coverImageUrl}
                            imageUrls={summary.imageUrls}
                            videoUrl={summary.videoUrl}
                            aspectClass="h-56"
                          />
                        </div>
                      )}

                    {steps.length === 0 && summary.stepsCount > 0 ? (
                      <div className="rounded-lg border border-dashed border-purple-400/35 bg-black/30 p-3 text-center">
                        <button
                          type="button"
                          disabled={loadingSlug === summary.slug}
                          onClick={() => void handleLoadGuideSteps(summary.slug)}
                          className="cursor-pointer rounded border border-purple-400/45 bg-purple-500/20 px-3.5 py-1.5 text-xs font-bold text-purple-200 hover:bg-purple-500/35 disabled:opacity-50"
                        >
                          {loadingSlug === summary.slug
                            ? t("ui.common.loading", "Carregando...")
                            : `${summary.stepsCount} passo(s) — Carregar guia`}
                        </button>
                      </div>
                    ) : (
                    <ol className="grid gap-2 md:grid-cols-2">
                      {steps.map((step) => {
                        const done = completedStepIds.has(step.id);
                        return (
                          <li
                            key={step.id}
                            className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs ${
                              done
                                ? "border-emerald-400/35 bg-emerald-500/10"
                                : "border-white/10 bg-black/30"
                            }`}
                          >
                            <button
                              type="button"
                              disabled={busyStepId === step.id}
                              onClick={() =>
                                void handleToggleStep(summary.id, step.id)
                              }
                              aria-label={`${t(
                                "ui.easter_eggs.step_prefix",
                                "Passo"
                              )} ${step.stepOrder}`}
                              className={`mt-0.5 flex size-5 shrink-0 cursor-pointer items-center justify-center rounded border transition ${
                                done
                                  ? "border-emerald-400 bg-emerald-500 text-[#141026]"
                                  : "border-white/30 bg-white/5 text-transparent hover:border-purple-300"
                              }`}
                            >
                              <Check className="size-3.5" />
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-white">
                                {step.stepOrder}.{" "}
                                {language === "en-US" && step.titleEn
                                  ? step.titleEn
                                  : step.titlePt}
                              </div>
                              <p className="mt-1 text-[11px] leading-relaxed text-white/75">
                                {language === "en-US" && step.instructionEn
                                  ? step.instructionEn
                                  : step.instructionPt}
                              </p>
                              {(step.requiredItemPt || step.pinSlug) && (
                                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px]">
                                  {step.requiredItemPt && (
                                    <span className="rounded bg-white/10 px-2 py-0.5 text-amber-200">
                                      {language === "en-US" && step.requiredItemEn
                                        ? step.requiredItemEn
                                        : step.requiredItemPt}
                                    </span>
                                  )}
                                  {step.pinSlug && (
                                    <Link
                                      href={`/?pin=${encodeURIComponent(
                                        step.pinSlug
                                      )}`}
                                      className="inline-flex items-center gap-0.5 rounded bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-200 hover:bg-sky-500/30"
                                    >
                                      <MapPin className="size-2.5" />
                                      {step.pinTitlePt ?? step.pinSlug}
                                    </Link>
                                  )}
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                    )}

                    {(summary.rewardDescriptionPt ||
                      summary.rewardDescriptionEn) && (
                      <div className="flex items-start gap-2 rounded-lg border border-amber-400/25 bg-amber-500/10 p-3 text-xs text-amber-200">
                        <Trophy className="mt-0.5 size-4 shrink-0" />
                        <span>
                          <strong>
                            {t("ui.easter_eggs.reward", "Recompensa")}:
                          </strong>{" "}
                          {language === "en-US" && summary.rewardDescriptionEn
                            ? summary.rewardDescriptionEn
                            : summary.rewardDescriptionPt}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3">
                  <PersonalNoteBox
                    targetType="easter_egg"
                    targetSlug={summary.slug}
                    targetTitle={title}
                    compact
                  />
                </div>
              </section>
            );
          })}
        </div>
        )}

        <nav
          aria-label="Explorar Easter Eggs por categoria"
          className="mt-8 rounded-xl border border-white/10 bg-[#141026]/65 p-4"
        >
          <p className="font-gta mb-2.5 text-[11px] font-bold tracking-wider text-white/60 uppercase">
            Explorar guias de Easter Eggs por categoria
          </p>
          <div className="flex flex-wrap gap-1.5">
            {initialMeta.categories.map((cat) => (
              <Link
                key={cat.code}
                href={`/easter-eggs/categoria/${encodeURIComponent(cat.code)}`}
                className="rounded border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold uppercase text-white/75 transition hover:border-purple-300/60 hover:text-purple-200"
              >
                {language === "en-US" ? cat.labelEn : cat.labelPt}
              </Link>
            ))}
          </div>
        </nav>
      </main>

      {isAuthenticated && (
        <EasterEggSubmitModal
          open={submitOpen}
          meta={initialMeta}
          isStaffAutoApprove={isStaffAutoApprove}
          onClose={() => setSubmitOpen(false)}
          onCreated={(created) => {
            if (created.status === "approved") {
              setExtraDetailsMap((prev) => ({
                ...prev,
                [created.slug]: created,
              }));
            }
            void queryClient.invalidateQueries({
              queryKey: ["easter-eggs-catalog"],
            });
          }}
          onNotify={(kind, text) => setFeedback({ kind, text })}
        />
      )}

      <AdminEntityEditorModal
        target={adminEditTarget}
        isAuthenticated={isAuthenticated}
        onClose={() => setAdminEditTarget(null)}
        onSaved={async () => {
          await queryClient.invalidateQueries({
            queryKey: ["easter-eggs-catalog"],
          });
        }}
        onNotify={(kind, text) =>
          setFeedback({ kind: kind === "err" ? "error" : "success", text })
        }
      />

      <div className="mx-auto w-full max-w-6xl px-4">
        <AdSlot slotKey="catalog_bottom" className="my-6" />
      </div>
      <GtaFooter />
    </div>
  );
}
