"use client";

import { BadgeCheck, Plus, Sparkles, Trash2, X } from "lucide-react";
import React, { useEffect, useState } from "react";
import { MapPinSelect } from "@/components/common/MapPinSelect";
import { SocialMediaGalleryField } from "@/components/common/SocialMediaGalleryField";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { easterEggApi } from "@/services/api/clients";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import type {
  EasterEggGuideDetailDto,
  EasterEggsMetaDto,
  SubmitEasterEggStepPayload,
} from "@/types/catalog";

interface EasterEggSubmitModalProps {
  open: boolean;
  meta: EasterEggsMetaDto;
  token: string;
  isStaffAutoApprove?: boolean;
  onClose: () => void;
  onCreated: (guide: EasterEggGuideDetailDto) => void;
  onNotify?: (kind: "success" | "info" | "error", text: string) => void;
}

const ACTION_VERBS = [
  "visit",
  "inspect",
  "photograph",
  "collect",
  "wait",
  "trigger",
  "dive",
];

export function EasterEggSubmitModal({
  open,
  meta,
  token,
  isStaffAutoApprove = false,
  onClose,
  onCreated,
  onNotify,
}: EasterEggSubmitModalProps) {
  const { language, t } = useTranslation();

  const [titlePt, setTitlePt] = useState("");
  const [pinSlug, setPinSlug] = useState("");
  const [categoryCode, setCategoryCode] = useState<string>(
    meta.categories[0]?.code ?? "myth"
  );
  const [difficulty, setDifficulty] = useState<string>(
    meta.difficulties[1]?.code ?? "medium"
  );
  const [summaryPt, setSummaryPt] = useState("");
  const [triggerTimeWindow, setTriggerTimeWindow] = useState("");
  const [triggerWeather, setTriggerWeather] = useState("");
  const [chapterRequirementPt, setChapterRequirementPt] = useState("");
  const [rewardDescriptionPt, setRewardDescriptionPt] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [spoilerWarning, setSpoilerWarning] = useState(false);
  const [steps, setSteps] = useState<SubmitEasterEggStepPayload[]>([
    { titlePt: "", instructionPt: "", actionVerb: "visit", pinSlug: "" },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const validSteps = steps.filter(
    (s) => s.titlePt.trim().length >= 3 && s.instructionPt.trim().length >= 6
  );

  const canSubmit =
    !isSubmitting &&
    titlePt.trim().length >= 3 &&
    pinSlug.trim().length > 0 &&
    summaryPt.trim().length >= 10 &&
    validSteps.length >= 1 &&
    validSteps.length === steps.length;

  const updateStep = (
    index: number,
    patch: Partial<SubmitEasterEggStepPayload>
  ) => {
    setSteps((prev) =>
      prev.map((step, idx) => (idx === index ? { ...step, ...patch } : step))
    );
  };

  const addStep = () => {
    if (steps.length >= 12) return;
    setSteps((prev) => [
      ...prev,
      { titlePt: "", instructionPt: "", actionVerb: "visit", pinSlug: "" },
    ]);
  };

  const removeStep = (index: number) => {
    if (steps.length <= 1) return;
    setSteps((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setIsSubmitting(true);
    try {
      const created = await easterEggApi.submitGuide(
        {
          pinSlug,
          categoryCode,
          difficulty,
          titlePt: titlePt.trim(),
          summaryPt: summaryPt.trim(),
          triggerTimeWindow: triggerTimeWindow.trim() || null,
          triggerWeather: triggerWeather.trim() || null,
          chapterRequirementPt: chapterRequirementPt.trim() || null,
          rewardDescriptionPt: rewardDescriptionPt.trim() || null,
          coverImageUrl: imageUrls[0] ?? null,
          imageUrls,
          videoUrl: videoUrl.trim() || null,
          spoilerWarning,
          steps: validSteps.map((step) => ({
            titlePt: step.titlePt.trim(),
            instructionPt: step.instructionPt.trim(),
            actionVerb: step.actionVerb || "visit",
            requiredItemPt: step.requiredItemPt?.trim() || null,
            pinSlug: step.pinSlug?.trim() || null,
          })),
        },
        token
      );

      telemetry.track({
        eventType: "easter_egg_submitted",
        metadata: {
          categoryCode,
          difficulty,
          status: created.status,
          stepsCount: created.stepsCount,
        },
      });

      setTitlePt("");
      setPinSlug("");
      setSummaryPt("");
      setTriggerTimeWindow("");
      setTriggerWeather("");
      setChapterRequirementPt("");
      setRewardDescriptionPt("");
      setImageUrls([]);
      setVideoUrl("");
      setSpoilerWarning(false);
      setSteps([
        { titlePt: "", instructionPt: "", actionVerb: "visit", pinSlug: "" },
      ]);

      onCreated(created);
      onClose();
      onNotify?.(
        created.status === "approved" ? "success" : "info",
        created.status === "approved"
          ? t(
              "ui.social.posted_instant_notice",
              "Publicado imediatamente no catálogo de Leonida!"
            )
          : t(
              "ui.social.pending_review_notice",
              "Enviado! Seu post foi para a fila de moderação."
            )
      );
    } catch (err) {
      onNotify?.("error", ErrorMapper.normalize(err, t).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(
        "ui.easter_eggs.submit_modal_title",
        "Publicar Guia de Easter Egg"
      )}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-purple-400/35 bg-[#141026] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/15 bg-gradient-to-r from-[#281644] to-[#141026] px-5 py-3.5">
          <h2 className="font-gta flex items-center gap-2 text-base font-extrabold tracking-wider text-white uppercase">
            <Sparkles className="size-4 text-purple-400" />
            {t(
              "ui.easter_eggs.submit_modal_title",
              "Publicar Guia de Easter Egg"
            )}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="cursor-pointer rounded-full border border-white/15 bg-white/5 p-1.5 text-white/70 hover:bg-white/15 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="vice-scroll flex flex-1 flex-col gap-4 overflow-y-auto p-5"
        >
          {isStaffAutoApprove && (
            <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-200">
              <BadgeCheck className="size-3.5 text-emerald-400" />
              {t(
                "ui.social.staff_instant_badge",
                "Equipe: publicação imediata sem fila"
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                {t("ui.easter_eggs.title_label", "Título do Segredo")}
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={180}
                value={titlePt}
                onChange={(e) => setTitlePt(e.target.value)}
                placeholder="Ex: OVNI Submerso de Grassrivers"
                className="h-9 w-full rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/40 focus:border-purple-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                  {t("ui.easter_eggs.category_label", "Categoria")}
                </label>
                <select
                  value={categoryCode}
                  onChange={(e) => setCategoryCode(e.target.value)}
                  className="h-9 w-full rounded border border-white/15 bg-black/50 px-2 text-xs text-white focus:border-purple-400 focus:outline-none"
                >
                  {meta.categories.map((c) => (
                    <option key={c.code} value={c.code}>
                      {language === "en-US" ? c.labelEn : c.labelPt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                  {t("ui.easter_eggs.difficulty_label", "Dificuldade")}
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="h-9 w-full rounded border border-white/15 bg-black/50 px-2 text-xs text-white focus:border-purple-400 focus:outline-none"
                >
                  {meta.difficulties.map((d) => (
                    <option key={d.code} value={d.code}>
                      {language === "en-US" ? d.labelEn : d.labelPt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <MapPinSelect
            value={pinSlug}
            onChange={setPinSlug}
            required
            preferredCategories={["easter-egg", "secret", "landmark", "viewpoint"]}
            label={t("ui.easter_eggs.pin_label", "Local / Pino Principal no Mapa")}
            placeholder="Filtrar local ou ponto de referência..."
          />

          <div>
            <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
              {t(
                "ui.easter_eggs.summary_label",
                "Resumo e contexto de onde achar"
              )}
            </label>
            <textarea
              required
              minLength={10}
              maxLength={800}
              rows={2}
              value={summaryPt}
              onChange={(e) => setSummaryPt(e.target.value)}
              placeholder="Explique onde encontrar, qual referência representa e quais condições ativam..."
              className="w-full rounded border border-white/15 bg-black/40 p-2.5 text-xs text-white placeholder:text-white/40 focus:border-purple-400 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                {t("ui.easter_eggs.trigger_time", "Janela de horário")} (opcional)
              </label>
              <input
                type="text"
                maxLength={60}
                value={triggerTimeWindow}
                onChange={(e) => setTriggerTimeWindow(e.target.value)}
                placeholder="Ex: 00:00 - 03:00"
                className="h-9 w-full rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/40 focus:border-purple-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                {t("ui.easter_eggs.trigger_weather", "Clima")} (opcional)
              </label>
              <input
                type="text"
                maxLength={60}
                value={triggerWeather}
                onChange={(e) => setTriggerWeather(e.target.value)}
                placeholder="Ex: Tempestade / Neblina"
                className="h-9 w-full rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/40 focus:border-purple-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              maxLength={140}
              value={chapterRequirementPt}
              onChange={(e) => setChapterRequirementPt(e.target.value)}
              placeholder="Requisito de capítulo/missão (opcional)"
              className="h-9 w-full rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/40 focus:border-purple-400 focus:outline-none"
            />
            <input
              type="text"
              maxLength={400}
              value={rewardDescriptionPt}
              onChange={(e) => setRewardDescriptionPt(e.target.value)}
              placeholder={`${t("ui.easter_eggs.reward", "Recompensa")} (opcional)`}
              className="h-9 w-full rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/40 focus:border-purple-400 focus:outline-none"
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-purple-200">
            <input
              type="checkbox"
              checked={spoilerWarning}
              onChange={(e) => setSpoilerWarning(e.target.checked)}
              className="size-4 accent-purple-500"
            />
            {t("ui.easter_eggs.spoiler_toggle", "Contém spoilers da história")}
          </label>

          <SocialMediaGalleryField
            imageUrls={imageUrls}
            onChangeImages={setImageUrls}
            videoUrl={videoUrl}
            onChangeVideoUrl={setVideoUrl}
            disabled={isSubmitting}
          />

          {/* Ordered Steps Builder */}
          <div className="space-y-3 rounded-lg border border-white/10 bg-black/30 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-purple-300 uppercase">
                {t(
                  "ui.easter_eggs.steps_builder_label",
                  "Passo a Passo (como realizar)"
                )}{" "}
                ({steps.length}/12)
              </span>
              {steps.length < 12 && (
                <button
                  type="button"
                  onClick={addStep}
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-purple-400/35 bg-purple-500/20 px-2.5 py-1 text-[11px] font-bold text-purple-200 hover:bg-purple-500/35"
                >
                  <Plus className="size-3" />
                  {t("ui.easter_eggs.add_step_btn", "Adicionar Passo")}
                </button>
              )}
            </div>

            {steps.map((step, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded border border-white/10 bg-black/25 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-purple-300">
                    {t("ui.easter_eggs.step_prefix", "Passo")} #{idx + 1}
                  </span>
                  {steps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeStep(idx)}
                      className="text-rose-300 hover:text-white"
                      aria-label="Remover passo"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={160}
                    value={step.titlePt}
                    onChange={(e) =>
                      updateStep(idx, { titlePt: e.target.value })
                    }
                    placeholder={t(
                      "ui.easter_eggs.step_title_placeholder",
                      "Título do passo (ex: Vá ao píer à meia-noite)"
                    )}
                    className="h-8 rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/40 focus:border-purple-400 focus:outline-none"
                  />
                  <select
                    value={step.actionVerb ?? "visit"}
                    onChange={(e) =>
                      updateStep(idx, { actionVerb: e.target.value })
                    }
                    aria-label={t("ui.easter_eggs.action_verb_label", "Ação")}
                    className="h-8 rounded border border-white/15 bg-black/50 px-2 text-xs text-white focus:border-purple-400 focus:outline-none"
                  >
                    {ACTION_VERBS.map((verb) => (
                      <option key={verb} value={verb}>
                        {verb}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  required
                  minLength={6}
                  maxLength={600}
                  rows={2}
                  value={step.instructionPt}
                  onChange={(e) =>
                    updateStep(idx, { instructionPt: e.target.value })
                  }
                  placeholder={t(
                    "ui.easter_eggs.step_instruction_placeholder",
                    "Explique exatamente o que fazer, item ou ação necessária..."
                  )}
                  className="w-full rounded border border-white/15 bg-black/40 p-2 text-xs text-white placeholder:text-white/40 focus:border-purple-400 focus:outline-none"
                />

                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    maxLength={120}
                    value={step.requiredItemPt ?? ""}
                    onChange={(e) =>
                      updateStep(idx, { requiredItemPt: e.target.value })
                    }
                    placeholder="Item necessário (opcional)"
                    className="h-8 rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/40 focus:border-purple-400 focus:outline-none"
                  />
                  <MapPinSelect
                    value={step.pinSlug ?? ""}
                    onChange={(slug) => updateStep(idx, { pinSlug: slug })}
                    allowEmpty
                    emptyLabel="Pino deste passo (opcional)"
                    placeholder="Filtrar pino do passo..."
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-white/15 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded border border-white/15 px-3.5 py-2 text-xs font-semibold text-white/75 hover:bg-white/10"
            >
              {t("ui.pin.photo_cancel_btn", "Cancelar")}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="font-gta cursor-pointer rounded bg-purple-500 px-4 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow hover:bg-purple-400 disabled:opacity-45"
            >
              {isSubmitting
                ? t("ui.common.saving", "Salvando...")
                : t("ui.easter_eggs.submit_btn", "Enviar Easter Egg")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
