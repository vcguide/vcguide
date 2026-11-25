"use client";

import { MessageSquarePlus, Plus, ThumbsUp } from "lucide-react";
import React from "react";
import { useTranslation } from "@/context/TranslationContext";
import type { PinTipDto } from "@/types/config";

interface PinTipsSectionProps {
  tips: PinTipDto[];
  showForm: boolean;
  contentInput: string;
  isSubmitting: boolean;
  onToggleForm: () => void;
  onChangeContent: (v: string) => void;
  onSubmitTip: (e: React.FormEvent) => void;
  onVoteTip: (tipId: number) => void;
}

export function PinTipsSection({
  tips,
  showForm,
  contentInput,
  isSubmitting,
  onToggleForm,
  onChangeContent,
  onSubmitTip,
  onVoteTip,
}: PinTipsSectionProps) {
  const { language, t } = useTranslation();

  return (
    <div className="flex flex-col gap-2.5 pt-1">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-white/90 uppercase">
          <MessageSquarePlus className="size-3.5 text-sky-300" />
          {t("ui.pin.tips_title", "Dicas da Comunidade")}
          <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/80">
            {tips.length}
          </span>
        </h3>

        <button
          type="button"
          onClick={onToggleForm}
          className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-sky-300 transition hover:bg-white hover:text-[#141026]"
        >
          <Plus className="size-3" />
          {showForm
            ? t("ui.pin.photo_cancel_btn", "Cancelar")
            : t("ui.pin.submit_tip", "Enviar Dica")}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={onSubmitTip}
          className="flex flex-col gap-2 rounded border border-sky-400/30 bg-[#141026]/95 p-3"
        >
          <textarea
            required
            minLength={6}
            maxLength={320}
            rows={2}
            aria-label={t("ui.pin.submit_tip", "Enviar Dica")}
            value={contentInput}
            onChange={(e) => onChangeContent(e.target.value)}
            placeholder={t(
              "ui.pin.tip_placeholder",
              "Ex.: O cofre fica atrás do balcão no 2º andar..."
            )}
            className="w-full rounded border border-white/15 bg-black/40 p-2 text-xs text-white placeholder:text-white/40 focus:border-sky-300 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="font-gta h-8 cursor-pointer rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow hover:bg-sky-200 disabled:opacity-50"
          >
            {isSubmitting
              ? "..."
              : t("ui.pin.tip_submit_btn", "Publicar Dica")}
          </button>
        </form>
      )}

      {tips.length > 0 ? (
        <div className="flex flex-col gap-2">
          {tips.map((tip) => (
            <div
              key={tip.id}
              className="flex items-start justify-between gap-2.5 rounded border border-white/10 bg-white/[0.03] p-2.5"
            >
              <div className="min-w-0">
                <p className="text-xs leading-relaxed text-white/90">
                  {tip.content}
                </p>
                <div className="mt-1 text-[10px] text-white/50">
                  {tip.authorUsername ? `@${tip.authorUsername}` : "Jogador"} •{" "}
                  {new Date(tip.createdAt).toLocaleDateString(
                    language === "en-US" ? "en-US" : "pt-BR"
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onVoteTip(tip.id)}
                title={t("ui.pin.tip_vote", "Marcar dica como útil")}
                aria-label={t("ui.pin.tip_vote", "Marcar dica como útil")}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-semibold text-white/85 transition hover:border-sky-300/60 hover:bg-white hover:text-[#141026]"
              >
                <ThumbsUp className="size-3 text-sky-300" />
                <span>{tip.votesCount}</span>
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded border border-dashed border-white/10 bg-white/[0.02] p-3 text-center text-xs text-white/45">
          {t(
            "ui.pin.no_tips",
            "Nenhuma dica ainda. Seja o primeiro a ajudar a comunidade!"
          )}
        </div>
      )}
    </div>
  );
}
