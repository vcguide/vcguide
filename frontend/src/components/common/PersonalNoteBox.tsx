"use client";

import { useEffect, useState } from "react";
import { Lock, NotebookPen, Pencil, Save, Trash2, X } from "lucide-react";
import { useTranslation } from "@/context/TranslationContext";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import {
  buildNoteScopeKey,
  getNoteScope,
  usePersonalNotesStore,
} from "@/store/usePersonalNotesStore";
import type { PersonalNoteTargetType } from "@/types/config";

interface PersonalNoteBoxProps {
  targetType: PersonalNoteTargetType;
  targetSlug: string;
  targetTitle?: string | null;
  compact?: boolean;
}

const MAX_NOTE_LENGTH = 1000;

export function PersonalNoteBox({
  targetType,
  targetSlug,
  targetTitle = null,
  compact = false,
}: PersonalNoteBoxProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const scope = getNoteScope(user?.id);
  const scopeKey = buildNoteScopeKey(scope, targetType, targetSlug);

  const note = usePersonalNotesStore((s) => s.notesByKey[scopeKey] ?? null);
  const hydrateFromCloud = usePersonalNotesStore((s) => s.hydrateFromCloud);
  const saveNote = usePersonalNotesStore((s) => s.saveNote);
  const deleteNote = usePersonalNotesStore((s) => s.deleteNote);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated && user?.id) {
      void hydrateFromCloud(undefined, user.id);
    }
  }, [isAuthenticated, user?.id, hydrateFromCloud]);

  const handleOpenEditor = () => {
    setDraft(note?.content ?? "");
    setFeedbackError(null);
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setFeedbackError(null);
    try {
      await saveNote({
        scope,
        targetType,
        targetSlug,
        targetTitle,
        content: draft,
        isAuthenticated,
      });
      setIsEditing(false);
    } catch (error) {
      setFeedbackError(
        ErrorMapper.normalize(error, t).message ||
          t("ui.notes.save_error", "Não foi possível salvar sua anotação.")
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setFeedbackError(null);
    try {
      await deleteNote({
        scope,
        targetType,
        targetSlug,
        isAuthenticated,
      });
      setDraft("");
      setIsEditing(false);
    } catch (error) {
      setFeedbackError(
        ErrorMapper.normalize(error, t).message ||
          t("ui.notes.delete_error", "Não foi possível excluir sua anotação.")
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!isEditing && !note) {
    return (
      <div className={compact ? "pt-1" : "pt-2"}>
        <button
          type="button"
          onClick={handleOpenEditor}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:border-amber-300/60 hover:bg-amber-500/20"
        >
          <NotebookPen className="size-3" />
          {t("ui.notes.add_private", "Anotação pessoal")}
          <Lock className="size-2.5 opacity-70" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-amber-400/30 bg-amber-950/20 p-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
          <Lock className="size-3" />
          {t("ui.notes.private_label", "Só você vê esta anotação")}
        </span>
        {!isEditing && note && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleOpenEditor}
              aria-label={t("ui.common.edit", "Editar")}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-amber-100/80 hover:bg-amber-500/20 hover:text-white"
            >
              <Pencil className="size-2.5" />
              {t("ui.common.edit", "Editar")}
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleDelete()}
              aria-label={t("ui.common.delete", "Excluir")}
              className="inline-flex cursor-pointer items-center rounded p-1 text-red-300/80 hover:bg-red-500/20 hover:text-red-200 disabled:opacity-40"
            >
              <Trash2 className="size-3" />
            </button>
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, MAX_NOTE_LENGTH))}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                void handleSave();
              }
            }}
            rows={compact ? 2 : 3}
            disabled={isSaving}
            placeholder={t(
              "ui.notes.placeholder",
              "Escreva um lembrete pessoal (ex: spawn, rota, preço, dica)..."
            )}
            className="w-full rounded-md border border-amber-400/30 bg-[#0e0b1a] p-2 text-xs text-white outline-none focus:border-amber-300"
          />

          {feedbackError && (
            <p className="text-[11px] font-medium text-red-300">
              {feedbackError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] text-white/45">
              {draft.length}/{MAX_NOTE_LENGTH} •{" "}
              {isAuthenticated
                ? t("ui.notes.sync_account", "Sincronizado na conta")
                : t("ui.notes.sync_local", "Salvo neste navegador")}
            </span>
            <div className="flex items-center gap-1.5">
              {note && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleDelete()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-400/30 bg-red-500/10 px-2 py-1 text-[11px] font-semibold text-red-200 hover:bg-red-500/20 disabled:opacity-40"
                >
                  <Trash2 className="size-3" />
                  {t("ui.common.delete", "Excluir")}
                </button>
              )}
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setIsEditing(false);
                  setFeedbackError(null);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-semibold text-white/75 hover:bg-white/10"
              >
                <X className="size-3" />
                {t("ui.common.cancel", "Cancelar")}
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleSave()}
                className="inline-flex cursor-pointer items-center gap-1 rounded bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-[#141026] hover:bg-amber-300 disabled:opacity-50"
              >
                <Save className="size-3" />
                {isSaving
                  ? t("ui.common.saving", "Salvando...")
                  : t("ui.common.save", "Salvar")}
              </button>
            </div>
          </div>
        </div>
      ) : (
        note && (
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-amber-100/90">
            {note.content}
          </p>
        )
      )}
    </div>
  );
}
