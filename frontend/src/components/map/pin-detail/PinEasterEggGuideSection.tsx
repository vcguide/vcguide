"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Clock,
  CloudRain,
  Eye,
  EyeOff,
  MapPin,
  Route,
  Sparkles,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { easterEggApi } from "@/services/api/clients";
import { ApiProblemError } from "@/services/api/HttpClient";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import type { EasterEggGuideDetailDto } from "@/types/catalog";
import type { PinFeatureDto } from "@/types/config";

const EASTER_EGG_PIN_CATEGORIES = new Set([
  "easter-eggs",
  "oddities",
  "real-world-references",
  "underwater-discoveries",
]);

interface PinEasterEggGuideSectionProps {
  pinId: number;
  pinSlug: string;
  categorySlug: string;
  allPins: PinFeatureDto[];
  isAuthenticated: boolean;
  onSelectPin?: (pin: PinFeatureDto) => void;
  onTracePinsRoute?: (pinIds: number[], label: string) => void;
  onOpenAuthModal?: () => void;
  onNotify?: (kind: "success" | "info" | "error", text: string) => void;
}

export function PinEasterEggGuideSection({
  pinId,
  pinSlug,
  categorySlug,
  allPins,
  isAuthenticated,
  onSelectPin,
  onTracePinsRoute,
  onOpenAuthModal,
  onNotify,
}: PinEasterEggGuideSectionProps) {
  const { language, t } = useTranslation();
  const queryClient = useQueryClient();
  const isGuideCategory = EASTER_EGG_PIN_CATEGORIES.has(categorySlug);

  const [spoilerRevealed, setSpoilerRevealed] = useState(false);
  const [busyStepId, setBusyStepId] = useState<number | null>(null);

  const { data: guide, isLoading } = useQuery<EasterEggGuideDetailDto | null>({
    queryKey: ["pin-easter-egg", pinSlug],
    queryFn: async () => {
      try {
        return await easterEggApi.getGuideByPin(pinSlug);
      } catch (err) {
        if (err instanceof ApiProblemError && err.problem.status === 404) {
          return null;
        }
        throw err;
      }
    },
    enabled: isGuideCategory && Boolean(pinSlug),
    retry: 0,
  });

  const { data: progressData } = useQuery({
    queryKey: ["my-easter-eggs", isAuthenticated],
    queryFn: () => easterEggApi.listMyProgress(),
    enabled: isGuideCategory && isAuthenticated && Boolean(guide),
    staleTime: 60 * 1000,
  });

  const completedStepIds = useMemo(
    () => new Set(progressData?.completedStepIds ?? []),
    [progressData]
  );

  const stepPinIds = useMemo(() => {
    if (!guide || allPins.length === 0) return [];
    const bySlug = new Map(allPins.map((p) => [p.properties.slug, p.id]));
    const ordered: number[] = [pinId];
    for (const step of guide.steps) {
      if (!step.pinSlug) continue;
      const resolved = bySlug.get(step.pinSlug);
      if (resolved && !ordered.includes(resolved)) {
        ordered.push(resolved);
      }
    }
    return ordered;
  }, [guide, allPins, pinId]);

  if (!isGuideCategory || (!isLoading && !guide)) return null;
  if (!guide) return null;

  const isSpoilerHidden = guide.spoilerWarning && !spoilerRevealed;
  const completedCount = guide.steps.filter((s) =>
    completedStepIds.has(s.id)
  ).length;
  const progressPct =
    guide.steps.length > 0
      ? Math.round((completedCount / guide.steps.length) * 100)
      : 0;

  const guideTitle =
    language === "en-US" && guide.titleEn ? guide.titleEn : guide.titlePt;

  const handleToggleStep = async (stepId: number) => {
    if (!isAuthenticated) {
      onOpenAuthModal?.();
      return;
    }
    const alreadyDone = completedStepIds.has(stepId);
    setBusyStepId(stepId);
    try {
      const res = alreadyDone
        ? await easterEggApi.unmarkStepCompleted(guide.id, stepId)
        : await easterEggApi.markStepCompleted(guide.id, stepId);

      telemetry.track({
        eventType: "easter_egg_step_toggled",
        pinSlug,
        categorySlug,
        metadata: {
          guideId: guide.id,
          stepId,
          completed: !alreadyDone,
          completionPercent: res.summary.completionPercent,
        },
      });
      await queryClient.invalidateQueries({
        queryKey: ["my-easter-eggs"],
      });
      onNotify?.(
        "success",
        alreadyDone
          ? t("easter_egg.step.uncompleted", "Passo desmarcado.")
          : t("easter_egg.step.completed", "Passo concluído!")
      );
    } catch (err) {
      if (err instanceof ApiProblemError && err.problem.status === 401) {
        onOpenAuthModal?.();
      }
      const normalized = ErrorMapper.normalize(err, t);
      onNotify?.("error", normalized.message);
    } finally {
      setBusyStepId(null);
    }
  };

  return (
    <div className="rounded border border-purple-400/25 bg-purple-500/[0.05] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-purple-300 uppercase">
          <Sparkles className="size-3.5" />
          {t("ui.easter_eggs.guide_box_title", "Guia Passo a Passo")}
        </div>
        <Link
          href="/easter-eggs"
          className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-purple-200 transition hover:bg-white/15"
        >
          {t("nav.easter_eggs", "Easter Eggs")}
        </Link>
      </div>

      <div className="mb-2 text-xs font-semibold text-white">{guideTitle}</div>

      {/* Triggers / Requirements */}
      {(guide.triggerTimeWindow || guide.triggerWeather) && (
        <div className="mb-2 flex flex-wrap gap-1.5 text-[10px]">
          {guide.triggerTimeWindow && (
            <span className="inline-flex items-center gap-1 rounded border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-sky-200">
              <Clock className="size-2.5" />
              {guide.triggerTimeWindow}
            </span>
          )}
          {guide.triggerWeather && (
            <span className="inline-flex items-center gap-1 rounded border border-purple-400/30 bg-purple-500/10 px-2 py-0.5 text-purple-200">
              <CloudRain className="size-2.5" />
              {guide.triggerWeather}
            </span>
          )}
        </div>
      )}

      {/* Progress Bar */}
      <div className="mb-2.5">
        <div className="mb-1 flex items-center justify-between text-[10px] text-white/70">
          <span>
            {completedCount}/{guide.steps.length}{" "}
            {t("ui.easter_eggs.steps_done_label", "passos concluídos")}
          </span>
          <span className="font-bold text-purple-300">{progressPct}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-purple-400 to-pink-400 transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Anti-Spoiler Gate */}
      {isSpoilerHidden ? (
        <div className="rounded border border-dashed border-purple-400/35 bg-black/40 p-3 text-center">
          <p className="mb-2 text-[11px] leading-relaxed text-white/75">
            {t(
              "ui.easter_eggs.spoiler_hidden_notice",
              "Este guia contém spoilers. Ative 'Revelar Spoilers' para visualizar os passos."
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setSpoilerRevealed(true);
              telemetry.track({
                eventType: "spoiler_revealed",
                pinSlug,
                categorySlug,
                metadata: { guideId: guide.id },
              });
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-purple-400/40 bg-purple-500/20 px-3 py-1 text-[11px] font-bold text-purple-200 transition hover:bg-purple-500/35"
          >
            <Eye className="size-3.5" />
            {t("ui.easter_eggs.reveal_spoilers", "Revelar Spoilers")}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {guide.spoilerWarning && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSpoilerRevealed(false)}
                className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-white/55 hover:text-white"
              >
                <EyeOff className="size-3" />
                {t("ui.easter_eggs.hide_spoilers", "Ocultar Spoilers")}
              </button>
            </div>
          )}

          <ol className="flex flex-col gap-1.5">
            {guide.steps.map((step) => {
              const done = completedStepIds.has(step.id);
              const linkedPin =
                step.pinSlug && step.pinSlug !== pinSlug
                  ? allPins.find((p) => p.properties.slug === step.pinSlug)
                  : undefined;

              return (
                <li
                  key={step.id}
                  className={`flex items-start gap-2 rounded border p-2 text-xs transition ${
                    done
                      ? "border-emerald-400/35 bg-emerald-500/10"
                      : "border-white/10 bg-black/30"
                  }`}
                >
                  <button
                    type="button"
                    disabled={busyStepId === step.id}
                    onClick={() => void handleToggleStep(step.id)}
                    aria-label={`${t("ui.easter_eggs.step_prefix", "Passo")} ${step.stepOrder}`}
                    className={`mt-0.5 flex size-4 shrink-0 cursor-pointer items-center justify-center rounded border transition ${
                      done
                        ? "border-emerald-400 bg-emerald-500 text-[#141026]"
                        : "border-white/30 bg-white/5 text-transparent hover:border-purple-300"
                    }`}
                  >
                    <Check className="size-3" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-white">
                      {step.stepOrder}.{" "}
                      {language === "en-US" && step.titleEn
                        ? step.titleEn
                        : step.titlePt}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-white/75">
                      {language === "en-US" && step.instructionEn
                        ? step.instructionEn
                        : step.instructionPt}
                    </p>
                    {(step.requiredItemPt || linkedPin) && (
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                        {step.requiredItemPt && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-amber-200">
                            {language === "en-US" && step.requiredItemEn
                              ? step.requiredItemEn
                              : step.requiredItemPt}
                          </span>
                        )}
                        {linkedPin && onSelectPin && (
                          <button
                            type="button"
                            onClick={() => onSelectPin(linkedPin)}
                            className="inline-flex cursor-pointer items-center gap-0.5 rounded bg-sky-500/15 px-1.5 py-0.5 font-semibold text-sky-200 hover:bg-sky-500/30"
                          >
                            <MapPin className="size-2.5" />
                            {linkedPin.properties.titlePt}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {(guide.rewardDescriptionPt || guide.rewardDescriptionEn) && (
            <div className="flex items-start gap-1.5 rounded border border-amber-400/25 bg-amber-500/10 p-2 text-[11px] text-amber-200">
              <Trophy className="mt-0.5 size-3.5 shrink-0" />
              <span>
                <strong>{t("ui.easter_eggs.reward", "Recompensa")}:</strong>{" "}
                {language === "en-US" && guide.rewardDescriptionEn
                  ? guide.rewardDescriptionEn
                  : guide.rewardDescriptionPt}
              </span>
            </div>
          )}

          {stepPinIds.length > 1 && onTracePinsRoute && (
            <button
              type="button"
              onClick={() => onTracePinsRoute(stepPinIds, guideTitle)}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/30"
            >
              <Route className="size-3.5" />
              {t("ui.easter_eggs.trace_steps_route", "Traçar rota dos passos")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
