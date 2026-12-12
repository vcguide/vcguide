"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  BookOpen,
  CarFront,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  GitBranch,
  HardDrive,
  PawPrint,
  Plus,
  Share2,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import { AuthModal } from "@/components/auth/AuthModal";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { ChallengesTab } from "@/components/progress/ChallengesTab";
import { Checklist100Tab } from "@/components/progress/Checklist100Tab";
import { CollectiblesTab } from "@/components/progress/CollectiblesTab";
import { AdSlot } from "@/components/monetization/AdSlot";
import { EndingsTab } from "@/components/progress/EndingsTab";
import { StoryChaptersTab } from "@/components/progress/StoryChaptersTab";
import { TrophiesTab } from "@/components/progress/TrophiesTab";
import { VehicleCollectionsTab } from "@/components/progress/VehicleCollectionsTab";
import { WildlifeTab } from "@/components/progress/WildlifeTab";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { progressApi } from "@/services/api/clients";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";
import {
  makeProgressEntryKey,
  useProgressStore,
} from "@/store/useProgressStore";
import type {
  ChallengeItemDto,
  CollectibleSetItemDto,
  ProgressCatalogDto,
  ProgressDomainType,
  ProgressEntryDto,
  ProgressTrackItemDto,
  SharedProgressDto,
  TrophyItemDto,
  UserProgressBundleDto,
  VehicleCollectionItemDto,
  WildlifeSpeciesItemDto,
} from "@/types/config";

export type ProgressSubTabKey =
  | "checklist"
  | "story"
  | "endings"
  | "collectibles"
  | "vehicles"
  | "wildlife"
  | "trophies"
  | "challenges";

interface ProgressHubClientProps {
  activeSubTab: ProgressSubTabKey;
  catalog: ProgressCatalogDto;
  collectiblePinIdsByCategory?: Record<string, number[]>;
  totalTrackablePins?: number;
}

const SUB_TABS: Array<{
  key: ProgressSubTabKey;
  href: string;
  labelPt: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: "checklist",
    href: "/progresso",
    labelPt: "Checklist 100%",
    labelEn: "100% Checklist",
    icon: CheckCircle2,
  },
  {
    key: "collectibles",
    href: "/progresso/colecionaveis",
    labelPt: "Colecionáveis",
    labelEn: "Collectibles",
    icon: Sparkles,
  },
  {
    key: "vehicles",
    href: "/progresso/colecoes-veiculos",
    labelPt: "Coleções de Veículos",
    labelEn: "Vehicle Collections",
    icon: CarFront,
  },
  {
    key: "wildlife",
    href: "/progresso/animais",
    labelPt: "Fauna & Pesca",
    labelEn: "Wildlife",
    icon: PawPrint,
  },
  {
    key: "trophies",
    href: "/progresso/trofeus",
    labelPt: "Troféus",
    labelEn: "Trophies",
    icon: Award,
  },
  {
    key: "challenges",
    href: "/progresso/desafios",
    labelPt: "Desafios",
    labelEn: "Challenges",
    icon: Target,
  },
  {
    key: "story",
    href: "/progresso/historia",
    labelPt: "História",
    labelEn: "Story",
    icon: BookOpen,
  },
  {
    key: "endings",
    href: "/progresso/finais",
    labelPt: "Finais",
    labelEn: "Endings",
    icon: GitBranch,
  },
];

export function ProgressHubClient({
  activeSubTab,
  catalog,
  collectiblePinIdsByCategory = {},
  totalTrackablePins = 0,
}: ProgressHubClientProps) {
  const { language, t } = useTranslation();
  const isEn = language === "en-US";
  const router = useRouter();
  const queryClient = useQueryClient();

  const [shareSlugParam, setShareSlugParam] = useState<string | null>(null);
  useUrlParamsHydration((params) => {
    setShareSlugParam(params.get("share")?.trim() || null);
  });

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const authUser = useAuthStore((s) => s.user);
  const authHydrated = useAuthStore((s) => s.hasHydrated);

  const foundPinIds = useMapStore((s) => s.foundPinIds);
  const setFoundPinIds = useMapStore((s) => s.setFoundPinIds);

  const activeSaveSlotId = useProgressStore((s) => s.activeSaveSlotId);
  const setActiveSaveSlotId = useProgressStore((s) => s.setActiveSaveSlotId);
  const saveSlots = useProgressStore((s) => s.saveSlots);
  const setSaveSlots = useProgressStore((s) => s.setSaveSlots);
  const localEntriesByKey = useProgressStore((s) => s.entriesByKey);
  const replaceServerEntries = useProgressStore((s) => s.replaceServerEntries);
  const toggleLocalEntry = useProgressStore((s) => s.toggleLocalEntry);
  const setLocalEntryCount = useProgressStore((s) => s.setLocalEntryCount);
  const showSpoilers = useProgressStore((s) => s.showSpoilers);
  const setShowSpoilers = useProgressStore((s) => s.setShowSpoilers);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"login" | "register">("login");
  const [creatingSaveOpen, setCreatingSaveOpen] = useState(false);
  const [newSaveName, setNewSaveName] = useState("");
  const [isSavingSlot, setIsSavingSlot] = useState(false);
  const [toast, setToast] = useState<{
    kind: "success" | "info" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onOpenAuthEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: "login" | "register" }>).detail;
      ev.preventDefault();
      setAuthModalTab(detail?.tab === "register" ? "register" : "login");
      setAuthModalOpen(true);
    };
    window.addEventListener("vcguide:open-auth", onOpenAuthEvent);
    return () =>
      window.removeEventListener("vcguide:open-auth", onOpenAuthEvent);
  }, []);

  useEffect(() => {
    telemetry.track({
      eventType: "progress_tab_viewed",
      pagePath: `/progresso/${activeSubTab}`,
      metadata: { tab: activeSubTab, shared: Boolean(shareSlugParam) },
    });
  }, [activeSubTab, shareSlugParam]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const { data: sharedProgress } = useQuery<SharedProgressDto>({
    queryKey: ["shared-progress", shareSlugParam],
    queryFn: () => progressApi.getSharedProgress(shareSlugParam!),
    enabled: Boolean(shareSlugParam),
    retry: 1,
  });

  const { data: userProgressBundle } = useQuery<UserProgressBundleDto>({
    queryKey: ["user-progress", authUser?.id, activeSaveSlotId],
    queryFn: () =>
      progressApi.getUserProgress(undefined, activeSaveSlotId ?? undefined),
    enabled: Boolean(isAuthenticated && authHydrated && !shareSlugParam),
    retry: 1,
  });

  useEffect(() => {
    if (!userProgressBundle || shareSlugParam) return;
    setSaveSlots(userProgressBundle.saveSlots);
    if (
      activeSaveSlotId === null ||
      !userProgressBundle.saveSlots.some((s) => s.id === activeSaveSlotId)
    ) {
      setActiveSaveSlotId(userProgressBundle.activeSaveSlot.id);
    }
    replaceServerEntries(userProgressBundle.entries);
  }, [
    userProgressBundle,
    shareSlugParam,
    activeSaveSlotId,
    setSaveSlots,
    setActiveSaveSlotId,
    replaceServerEntries,
  ]);

  const activeEntriesByKey = useMemo<Record<string, ProgressEntryDto>>(() => {
    if (shareSlugParam && sharedProgress) {
      const map: Record<string, ProgressEntryDto> = {};
      for (const e of sharedProgress.entries) {
        map[makeProgressEntryKey(e.domainType, e.itemSlug)] = e;
      }
      return map;
    }
    return localEntriesByKey;
  }, [shareSlugParam, sharedProgress, localEntriesByKey]);

  const isReadOnly = Boolean(shareSlugParam);
  const activeSlot =
    saveSlots.find((s) => s.id === activeSaveSlotId) ??
    userProgressBundle?.activeSaveSlot ??
    saveSlots[0] ??
    null;

  const main100Tracks = useMemo(
    () => catalog.tracks.filter((tr) => tr.section === "main_100"),
    [catalog.tracks]
  );

  const main100Completed = useMemo(
    () =>
      main100Tracks.filter((tr) =>
        Boolean(
          activeEntriesByKey[makeProgressEntryKey("track", tr.slug)]?.completed
        )
      ).length,
    [main100Tracks, activeEntriesByKey]
  );

  const main100Pct =
    main100Tracks.length > 0
      ? Math.min(100, Math.round((main100Completed / main100Tracks.length) * 100))
      : 0;

  const trophiesDone = useMemo(
    () =>
      catalog.trophies.filter((tr) =>
        Boolean(
          activeEntriesByKey[makeProgressEntryKey("trophy", tr.slug)]?.completed
        )
      ).length,
    [catalog.trophies, activeEntriesByKey]
  );

  const wildlifeDone = useMemo(
    () =>
      catalog.wildlife.filter((sp) =>
        Boolean(
          activeEntriesByKey[makeProgressEntryKey("wildlife", sp.slug)]?.completed
        )
      ).length,
    [catalog.wildlife, activeEntriesByKey]
  );

  const persistEntryRemote = async (
    domainType: ProgressDomainType,
    itemSlug: string,
    completedCount: number,
    completed: boolean
  ) => {
    if (!isAuthenticated || isReadOnly) return;
    try {
      await progressApi.upsertEntry(
        {
          saveSlotId: activeSaveSlotId ?? undefined,
          domainType,
          itemSlug,
          completedCount,
          completed,
        }
      );
      await queryClient.invalidateQueries({ queryKey: ["user-progress"] });
    } catch (err) {
      const normalized = ErrorMapper.normalize(err, t);
      setToast({ kind: "error", text: normalized.message });
    }
  };

  const handleToggleBooleanEntry = (
    domainType: ProgressDomainType,
    itemSlug: string,
    targetCount = 1
  ) => {
    if (isReadOnly) return;
    const next = toggleLocalEntry(domainType, itemSlug, targetCount);
    telemetry.track({
      eventType: "progress_item_toggled",
      metadata: { domainType, itemSlug, completed: next.completed },
    });
    void persistEntryRemote(
      domainType,
      itemSlug,
      next.completedCount,
      next.completed
    );
  };

  const handleUpdateCountEntry = (
    domainType: ProgressDomainType,
    itemSlug: string,
    nextCount: number,
    targetCount: number
  ) => {
    if (isReadOnly) return;
    const next = setLocalEntryCount(
      domainType,
      itemSlug,
      nextCount,
      targetCount
    );
    telemetry.track({
      eventType: "progress_item_toggled",
      metadata: {
        domainType,
        itemSlug,
        completedCount: next.completedCount,
        completed: next.completed,
      },
    });
    void persistEntryRemote(
      domainType,
      itemSlug,
      next.completedCount,
      next.completed
    );
  };

  const handleCreateSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !newSaveName.trim()) return;
    setIsSavingSlot(true);
    try {
      const created = await progressApi.createSaveSlot(
        { name: newSaveName.trim(), isPublic: true }
      );
      telemetry.track({
        eventType: "save_slot_created",
        metadata: { slotName: created.name },
      });
      setActiveSaveSlotId(created.id);
      setNewSaveName("");
      setCreatingSaveOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["user-progress"] });
      setToast({
        kind: "success",
        text: `Save "${created.name}" criado e ativado.`,
      });
    } catch (err) {
      const normalized = ErrorMapper.normalize(err, t);
      setToast({ kind: "error", text: normalized.message });
    } finally {
      setIsSavingSlot(false);
    }
  };

  const handleDeleteActiveSlot = async () => {
    if (!isAuthenticated || !activeSlot || saveSlots.length <= 1) return;
    setIsSavingSlot(true);
    try {
      await progressApi.deleteSaveSlot(activeSlot.id);
      const remaining = saveSlots.filter((s) => s.id !== activeSlot.id);
      setSaveSlots(remaining);
      setActiveSaveSlotId(remaining[0]?.id ?? null);
      await queryClient.invalidateQueries({ queryKey: ["user-progress"] });
      setToast({ kind: "info", text: "Slot de save removido." });
    } catch (err) {
      const normalized = ErrorMapper.normalize(err, t);
      setToast({ kind: "error", text: normalized.message });
    } finally {
      setIsSavingSlot(false);
    }
  };

  const handleCopyShareLink = async () => {
    if (!activeSlot) {
      setAuthModalOpen(true);
      return;
    }
    const shareUrl = `${window.location.origin}/progresso?share=${encodeURIComponent(activeSlot.shareSlug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      telemetry.track({
        eventType: "progress_shared",
        metadata: { saveSlotId: activeSlot.id },
      });
      setToast({
        kind: "success",
        text: t(
          "ui.progress.share_copied",
          "Link do seu progresso copiado para compartilhar!"
        ),
      });
    } catch {
      setToast({ kind: "info", text: shareUrl });
    }
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-y-auto bg-[#0d0a1a] text-white">
      <GtaTopBar
        activeTab="progress"
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:py-8">
        {/* Shared Progress Banner */}
        {shareSlugParam && sharedProgress && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/35 bg-sky-500/15 px-4 py-3">
            <div className="text-xs sm:text-sm">
              <span className="font-bold text-sky-200">
                Modo Somente Leitura • Progresso de @
                {sharedProgress.ownerUsername}
              </span>{" "}
              <span className="text-white/75">
                (Save: {sharedProgress.saveSlot.name})
              </span>
            </div>
            <button
              type="button"
              onClick={() => router.push("/progresso")}
              className="font-gta cursor-pointer rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-sky-200"
            >
              {isEn ? "Back to my progress" : "Voltar ao meu progresso"}
            </button>
          </div>
        )}

        {/* Hero Progress Overview */}
        <section className="rounded-2xl border border-white/15 bg-gradient-to-br from-[#241a47] via-[#17122b] to-[#110d20] p-5 shadow-2xl sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold tracking-wider text-emerald-300 uppercase">
                <CheckCircle2 className="size-3.5" />
                <span>
                  {t("ui.progress.hero_badge", "Guia Interativo 100% Leonida")}
                </span>
              </div>
              <h1 className="font-gta text-2xl font-extrabold tracking-wider text-white uppercase sm:text-3xl">
                {t("ui.progress.hero_title", "Central de Progresso — GTA 6")}
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-white/75 sm:text-sm">
                {t(
                  "ui.progress.hero_subtitle",
                  "Acompanhe requisitos do 100%, missões perdíveis por capítulo, conjuntos colecionáveis sincronizados com o mapa, coleções de veículos, fauna completa, troféus e desafios."
                )}
              </p>

              <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-white/75">
                <span className="inline-flex items-center gap-1 rounded border border-white/15 bg-black/35 px-2.5 py-1">
                  <Clock className="size-3 text-sky-300" />
                  100%: ~{catalog.summary.estimatedHours100}h
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-white/15 bg-black/35 px-2.5 py-1">
                  {isEn ? "Story:" : "História:"} {catalog.summary.storyHoursLabel}
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-white/15 bg-black/35 px-2.5 py-1">
                  {isEn ? "Story + Extras:" : "História + Extras:"}{" "}
                  {catalog.summary.storyPlusSideHoursLabel}
                </span>
              </div>
            </div>

            {/* 100% Completion Dial + Stats */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:w-[460px] lg:grid-cols-2">
              <div className="rounded-xl border border-white/15 bg-black/35 p-3">
                <div className="text-[10px] font-bold text-white/60 uppercase">
                  {isEn ? "Road to 100%" : "Rumo ao 100%"}
                </div>
                <div className="font-gta mt-1 text-2xl font-extrabold text-emerald-300">
                  {main100Pct}%
                </div>
                <div className="mt-0.5 text-[11px] text-white/65">
                  {main100Completed} / {main100Tracks.length} itens
                </div>
              </div>

              <div className="rounded-xl border border-white/15 bg-black/35 p-3">
                <div className="text-[10px] font-bold text-white/60 uppercase">
                  Pinos no Mapa
                </div>
                <div className="font-gta mt-1 text-2xl font-extrabold text-sky-300">
                  {foundPinIds.length}
                </div>
                <div className="mt-0.5 text-[11px] text-white/65">
                  de {totalTrackablePins > 0 ? totalTrackablePins : "5.244"}{" "}
                  rastreáveis
                </div>
              </div>

              <div className="rounded-xl border border-white/15 bg-black/35 p-3">
                <div className="text-[10px] font-bold text-white/60 uppercase">
                  Troféus
                </div>
                <div className="font-gta mt-1 text-xl font-extrabold text-amber-300">
                  {trophiesDone} / {catalog.trophies.length}
                </div>
                <div className="mt-0.5 text-[11px] text-white/65">
                  Platina & conquistas
                </div>
              </div>

              <div className="rounded-xl border border-white/15 bg-black/35 p-3">
                <div className="text-[10px] font-bold text-white/60 uppercase">
                  Fauna & Pesca
                </div>
                <div className="font-gta mt-1 text-xl font-extrabold text-pink-300">
                  {wildlifeDone} / {catalog.wildlife.length}
                </div>
                <div className="mt-0.5 text-[11px] text-white/65">
                  espécies registradas
                </div>
              </div>
            </div>
          </div>

          {/* 100% Progress Bar + Multi-Save / Spoilers Toolbar */}
          <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
            <div className="h-2 w-full overflow-hidden rounded-full bg-black/45">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 via-sky-400 to-pink-500 transition-all duration-300"
                style={{ width: `${main100Pct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {authHydrated && isAuthenticated && !isReadOnly ? (
                  <>
                    <div className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/35 px-2.5 py-1.5 text-xs">
                      <Cloud className="size-3.5 text-emerald-400" />
                      <select
                        value={activeSlot?.id ?? ""}
                        onChange={(e) =>
                          setActiveSaveSlotId(Number(e.target.value))
                        }
                        aria-label="Selecionar slot de save"
                        className="bg-transparent text-xs font-bold text-white focus:outline-none"
                      >
                        {saveSlots.map((slot) => (
                          <option
                            key={slot.id}
                            value={slot.id}
                            className="bg-[#141026] text-white"
                          >
                            {slot.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => setCreatingSaveOpen((v) => !v)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-xs font-bold text-white transition hover:border-white/40"
                    >
                      <Plus className="size-3.5 text-sky-300" />
                      Novo Save
                    </button>

                    {saveSlots.length > 1 && (
                      <button
                        type="button"
                        disabled={isSavingSlot}
                        onClick={() => void handleDeleteActiveSlot()}
                        title="Excluir slot atual"
                        className="inline-flex cursor-pointer items-center rounded-lg border border-rose-400/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/25 disabled:opacity-40"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCopyShareLink()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-400 hover:text-[#141026]"
                    >
                      <Share2 className="size-3.5" />
                      Compartilhar Save
                      <Copy className="size-3 opacity-75" />
                    </button>
                  </>
                ) : !isReadOnly ? (
                  <button
                    type="button"
                    onClick={() => {
                      telemetry.trackButtonClick(
                        "progress_guest_register_cta",
                        "progress_hub"
                      );
                      setAuthModalTab("register");
                      setAuthModalOpen(true);
                    }}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-pink-400/45 bg-gradient-to-r from-[#5b3da8]/60 to-[#ec4899]/40 px-3.5 py-1.5 text-xs font-bold text-white shadow transition hover:border-pink-300 hover:brightness-110"
                  >
                    <HardDrive className="size-3.5 text-pink-200" />
                    {t(
                      "ui.progress.guest_cta",
                      "Criar conta grátis para múltiplos saves na nuvem e link compartilhável"
                    )}
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => setShowSpoilers(!showSpoilers)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  showSpoilers
                    ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                    : "border-white/15 bg-black/35 text-white/75 hover:border-white/40 hover:text-white"
                }`}
              >
                {showSpoilers ? (
                  <Eye className="size-3.5" />
                ) : (
                  <EyeOff className="size-3.5" />
                )}
                <span>
                  {showSpoilers ? "Spoilers visíveis" : "Spoilers ocultos"}
                </span>
              </button>
            </div>

            {creatingSaveOpen && (
              <form
                onSubmit={(e) => void handleCreateSaveSlot(e)}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-white/15 bg-black/35 p-2.5"
              >
                <input
                  type="text"
                  value={newSaveName}
                  onChange={(e) => setNewSaveName(e.target.value)}
                  maxLength={60}
                  placeholder="Ex: Campanha Speedrun / Save 2 (100%)"
                  className="h-8 min-w-[220px] flex-1 rounded border border-white/15 bg-black/50 px-3 text-xs text-white placeholder:text-white/45 focus:border-white/50 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSavingSlot || !newSaveName.trim()}
                  className="font-gta h-8 cursor-pointer rounded bg-white px-3 text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-sky-200 disabled:opacity-40"
                >
                  Criar Slot
                </button>
              </form>
            )}
          </div>
        </section>

        {/* Sub-Tab Navigation */}
        <nav
          aria-label="Sub-abas de progresso"
          className="vice-scroll flex gap-2 overflow-x-auto pb-1"
        >
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.key;
            const href = shareSlugParam
              ? `${tab.href}?share=${encodeURIComponent(shareSlugParam)}`
              : tab.href;

            return (
              <Link
                key={tab.key}
                href={href}
                className={`font-gta inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold tracking-wider uppercase transition ${
                  active
                    ? "border-white bg-white text-[#141026] shadow-lg"
                    : "border-white/15 bg-[#141026]/85 text-white/75 hover:border-white/40 hover:text-white"
                }`}
              >
                <Icon className="size-3.5" />
                <span>{language === "en-US" ? tab.labelEn : tab.labelPt}</span>
              </Link>
            );
          })}
        </nav>

        <AdSlot slotKey="progress_top" />

        {/* Active Sub-Tab Body */}
        {activeSubTab === "checklist" && (
          <Checklist100Tab
            tracks={catalog.tracks}
            entriesByKey={activeEntriesByKey}
            showSpoilers={showSpoilers}
            readOnly={isReadOnly}
            onToggleTrack={(item: ProgressTrackItemDto) =>
              handleToggleBooleanEntry("track", item.slug, item.targetCount)
            }
            onRevealSpoilers={() => setShowSpoilers(true)}
          />
        )}

        {activeSubTab === "collectibles" && (
          <CollectiblesTab
            sets={catalog.collectibleSets}
            pinIdsByCategory={collectiblePinIdsByCategory}
            foundPinIds={foundPinIds}
            entriesByKey={activeEntriesByKey}
            readOnly={isReadOnly}
            onUpdateCount={(item: CollectibleSetItemDto, nextCount: number) =>
              handleUpdateCountEntry(
                "collectible_set",
                item.slug,
                nextCount,
                item.totalItems
              )
            }
          />
        )}

        {activeSubTab === "vehicles" && (
          <VehicleCollectionsTab
            collections={catalog.vehicleCollections}
            garageCount={userProgressBundle?.garageVehicleIds.length ?? 0}
            entriesByKey={activeEntriesByKey}
            readOnly={isReadOnly}
            onUpdateCount={(
              item: VehicleCollectionItemDto,
              nextCount: number
            ) =>
              handleUpdateCountEntry(
                "vehicle_collection",
                item.slug,
                nextCount,
                item.targetCount
              )
            }
          />
        )}

        {activeSubTab === "wildlife" && (
          <WildlifeTab
            species={catalog.wildlife}
            entriesByKey={activeEntriesByKey}
            readOnly={isReadOnly}
            onToggleSpecies={(item: WildlifeSpeciesItemDto) =>
              handleToggleBooleanEntry("wildlife", item.slug, 1)
            }
          />
        )}

        {activeSubTab === "trophies" && (
          <TrophiesTab
            trophies={catalog.trophies}
            roadmap={catalog.trophyRoadmap}
            entriesByKey={activeEntriesByKey}
            showSpoilers={showSpoilers}
            readOnly={isReadOnly}
            onToggleTrophy={(item: TrophyItemDto) =>
              handleToggleBooleanEntry("trophy", item.slug, 1)
            }
            onRevealSpoilers={() => setShowSpoilers(true)}
          />
        )}

        {activeSubTab === "challenges" && (
          <ChallengesTab
            challenges={catalog.challenges}
            entriesByKey={activeEntriesByKey}
            readOnly={isReadOnly}
            onUpdateCount={(item: ChallengeItemDto, nextCount: number) =>
              handleUpdateCountEntry(
                "challenge",
                item.slug,
                nextCount,
                item.targetCount
              )
            }
          />
        )}

        {activeSubTab === "story" && (
          <StoryChaptersTab
            chapters={catalog.storyChapters ?? []}
            entriesByKey={activeEntriesByKey}
            showSpoilers={showSpoilers}
            readOnly={isReadOnly}
            onToggleMission={(mission) =>
              handleToggleBooleanEntry("story_mission", mission.slug, 1)
            }
          />
        )}

        {activeSubTab === "endings" && (
          <EndingsTab
            storyEndings={catalog.storyEndings}
            entriesByKey={activeEntriesByKey}
            showSpoilers={showSpoilers}
            readOnly={isReadOnly}
            onToggleEndingEntry={(slug) =>
              handleToggleBooleanEntry("ending", slug, 1)
            }
          />
        )}

        <AdSlot slotKey="progress_bottom" className="mt-8" />
      </main>

      <GtaFooter />

      <AuthModal
        key={authModalTab}
        open={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(_loginData, cloudPinIds) => {
          setAuthModalOpen(false);
          if (cloudPinIds.length > 0 && foundPinIds.length === 0) {
            setFoundPinIds(cloudPinIds);
          }
          void queryClient.invalidateQueries({ queryKey: ["user-progress"] });
        }}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border px-4 py-2 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
            toast.kind === "error"
              ? "border-red-500/40 bg-red-950/90 text-red-100"
              : toast.kind === "success"
                ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-100"
                : "border-white/20 bg-zinc-900/95 text-white"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
