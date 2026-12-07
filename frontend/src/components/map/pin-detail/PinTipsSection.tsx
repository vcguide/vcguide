"use client";

import {
  Check,
  MessageSquarePlus,
  Pencil,
  Plus,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import React, { useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import type { PinTipDto } from "@/types/config";

interface PinTipsSectionProps {
  tips: PinTipDto[];
  currentUsername?: string | null;
  canModerate?: boolean;
  votedTipIds?: Set<number>;
  showForm: boolean;
  contentInput: string;
  isSubmitting: boolean;
  onToggleForm: () => void;
  onChangeContent: (v: string) => void;
  onSubmitTip: (e: React.FormEvent) => void;
  onToggleVoteTip: (tipId: number) => void;
  onUpdateTip?: (tipId: number, content: string) => Promise<void>;
  onDeleteTip?: (tipId: number) => Promise<void>;
}

export function PinTipsSection({
  tips,
  currentUsername,
  canModerate = false,
  votedTipIds,
  showForm,
  contentInput,
  isSubmitting,
  onToggleForm,
  onChangeContent,
  onSubmitTip,
  onToggleVoteTip,
  onUpdateTip,
  onDeleteTip,
}: PinTipsSectionProps) {
  const { language, t } = useTranslation();
  const [editingTipId, setEditingTipId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [busyTipId, setBusyTipId] = useState<number | null>(null);

  const handleSaveEdit = async (tipId: number) => {
    if (!onUpdateTip || editText.trim().length < 6) return;
    setBusyTipId(tipId);
    try {
      await onUpdateTip(tipId, editText.trim());
      setEditingTipId(null);
      setEditText("");
    } finally {
      setBusyTipId(null);
    }
  };

  const handleDelete = async (tipId: number) => {
    if (!onDeleteTip) return;
    setBusyTipId(tipId);
    try {
      await onDeleteTip(tipId);
    } finally {
      setBusyTipId(null);
    }
  };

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
          {tips.map((tip) => {
            const isAuthor = Boolean(
              currentUsername &&
                tip.authorUsername &&
                currentUsername.toLowerCase() === tip.authorUsername.toLowerCase()
            );
            const canDelete = isAuthor || canModerate;
            const isVoted = votedTipIds?.has(tip.id) ?? false;
            const isEditing = editingTipId === tip.id;

            return (
              <div
                key={tip.id}
                className="flex flex-col gap-2 rounded border border-white/10 bg-white/[0.03] p-2.5"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex flex-col gap-1.5">
                        <textarea
                          rows={2}
                          minLength={6}
                          maxLength={320}
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          className="w-full rounded border border-sky-400/40 bg-black/50 p-1.5 text-xs text-white focus:outline-none"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={
                              busyTipId === tip.id || editText.trim().length < 6
                            }
                            onClick={() => void handleSaveEdit(tip.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-bold text-[#141026] hover:bg-sky-200 disabled:opacity-50"
                          >
                            <Check className="size-3" />
                            {t("ui.common.save_short", "Salvar")}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTipId(null);
                              setEditText("");
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-[10px] text-white/75 hover:bg-white/10"
                          >
                            <X className="size-3" />
                            {t("ui.common.cancel", "Cancelar")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs leading-relaxed text-white/90">
                        {tip.content}
                      </p>
                    )}

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-white/50">
                      <span>
                        {tip.authorUsername
                          ? `@${tip.authorUsername}`
                          : t("ui.common.player", "Jogador")}{" "}
                        •{" "}
                        {new Date(tip.createdAt).toLocaleDateString(
                          language === "en-US" ? "en-US" : "pt-BR"
                        )}
                      </span>
                      {(isAuthor || canModerate) && onUpdateTip && !isEditing && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTipId(tip.id);
                            setEditText(tip.content);
                          }}
                          className="inline-flex cursor-pointer items-center gap-0.5 text-sky-300 hover:underline"
                        >
                          <Pencil className="size-2.5" />
                          {t("ui.common.edit", "Editar")}
                        </button>
                      )}
                      {canDelete && onDeleteTip && (
                        <button
                          type="button"
                          disabled={busyTipId === tip.id}
                          onClick={() => void handleDelete(tip.id)}
                          className="inline-flex cursor-pointer items-center gap-0.5 text-red-300 hover:underline disabled:opacity-50"
                        >
                          <Trash2 className="size-2.5" />
                          {t("ui.common.delete", "Excluir")}
                        </button>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleVoteTip(tip.id)}
                    title={
                      isVoted
                        ? t("ui.pin.tip_unvote", "Remover voto da dica")
                        : t("ui.pin.tip_vote", "Marcar dica como útil")
                    }
                    aria-label={
                      isVoted
                        ? t("ui.pin.tip_unvote", "Remover voto da dica")
                        : t("ui.pin.tip_vote", "Marcar dica como útil")
                    }
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition ${
                      isVoted
                        ? "border-sky-400 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30"
                        : "border-white/15 bg-white/5 text-white/85 hover:border-sky-300/60 hover:bg-white hover:text-[#141026]"
                    }`}
                  >
                    <ThumbsUp className="size-3 text-sky-300" />
                    <span>{tip.votesCount}</span>
                  </button>
                </div>
              </div>
            );
          })}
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
