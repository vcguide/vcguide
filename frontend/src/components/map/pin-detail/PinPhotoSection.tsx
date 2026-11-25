"use client";

import { BadgeCheck, Camera, ImagePlus, Send, Upload } from "lucide-react";
import Link from "next/link";
import React, { useState } from "react";
import { PlaceholderMedia } from "@/components/assets/PlaceholderMedia";
import { useTranslation } from "@/context/TranslationContext";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

interface PinPhotoSectionProps {
  title: string;
  verified: boolean;
  x: number;
  y: number;
  photoKind: "ig" | "rl";
  activePhotoUrl: string | null;
  activePhotoAuthor: string | null;
  isEditingPhoto: boolean;
  photoUrlInput: string;
  isSavingPhoto: boolean;
  onSelectPhotoKind: (kind: "ig" | "rl") => void;
  onOpenEditor: () => void;
  onCloseEditor: () => void;
  onChangePhotoUrl: (val: string) => void;
  onSubmitPhoto: (e: React.FormEvent) => void;
  onNotify?: (kind: "success" | "info" | "error", text: string) => void;
}

export function PinPhotoSection({
  title,
  verified,
  x,
  y,
  photoKind,
  activePhotoUrl,
  activePhotoAuthor,
  isEditingPhoto,
  photoUrlInput,
  isSavingPhoto,
  onSelectPhotoKind,
  onOpenEditor,
  onCloseEditor,
  onChangePhotoUrl,
  onSubmitPhoto,
  onNotify,
}: PinPhotoSectionProps) {
  const { t } = useTranslation();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const showRealImage = Boolean(activePhotoUrl && failedUrl !== activePhotoUrl);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      onNotify?.(
        "error",
        t("ui.pin.photo_too_large", "Arquivo muito grande (máximo 5 MB).")
      );
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChangePhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-white/10 bg-zinc-900">
        {showRealImage && activePhotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={activePhotoUrl}
            src={activePhotoUrl}
            alt={title}
            onError={() => setFailedUrl(activePhotoUrl)}
            className="h-full w-full object-cover"
          />
        ) : (
          <PlaceholderMedia
            type="pinScreenshot"
            alt={title}
            className="opacity-85"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-transparent to-transparent" />

        <button
          type="button"
          onClick={onOpenEditor}
          className="absolute top-2.5 left-2.5 inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 bg-[#141026]/85 px-2.5 py-1 text-[10px] font-bold text-white shadow backdrop-blur-md transition hover:border-sky-300 hover:bg-white hover:text-[#141026]"
        >
          <ImagePlus className="size-3 text-sky-300" />
          <span>{t("ui.pin.submit_photo", "Enviar nova foto")}</span>
        </button>

        <div className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded bg-[#141026]/85 p-0.5 backdrop-blur-md">
          <button
            type="button"
            onClick={() => onSelectPhotoKind("ig")}
            className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-0.5 text-[10px] font-bold transition ${
              photoKind === "ig"
                ? "bg-white text-[#141026]"
                : "text-white/75 hover:text-white"
            }`}
          >
            {t("ui.pin.photo_game_tab", "GTA VI")}
          </button>
          <button
            type="button"
            onClick={() => onSelectPhotoKind("rl")}
            className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-0.5 text-[10px] font-bold transition ${
              photoKind === "rl"
                ? "bg-white text-[#141026]"
                : "text-white/75 hover:text-white"
            }`}
          >
            <Camera className="size-3" />
            {t("ui.pin.photo_real_tab", "Flórida Real")}
          </button>
        </div>

        <div className="absolute right-2.5 bottom-2.5 left-2.5 flex flex-wrap items-center justify-between gap-2">
          {verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 backdrop-blur">
              <BadgeCheck className="size-3.5" />
              {t("ui.map.verified", "Verificado")}
            </span>
          )}
          <span className="rounded-full bg-black/70 px-2 py-0.5 font-mono text-[10px] text-zinc-200 backdrop-blur">
            X:{x.toFixed(0)} Y:{y.toFixed(0)}
          </span>
        </div>
      </div>

      {activePhotoAuthor && (
        <div className="-mt-1.5 flex items-center justify-end text-[11px] text-zinc-400">
          <span>
            {t("ui.pin.photo_credit", "Imagem enviada por")}{" "}
            <Link
              href={`/perfil/${encodeURIComponent(activePhotoAuthor)}`}
              className="font-semibold text-sky-300 transition hover:text-white hover:underline"
            >
              @{activePhotoAuthor}
            </Link>
          </span>
        </div>
      )}

      {isEditingPhoto && (
        <form
          onSubmit={onSubmitPhoto}
          className="flex flex-col gap-3 rounded border border-sky-400/35 bg-[#141026]/95 p-3.5 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-gta text-xs font-bold tracking-wider text-sky-300 uppercase">
              {photoKind === "ig"
                ? t("ui.pin.photo_form_title_game", "Enviar nova foto — GTA VI")
                : t(
                    "ui.pin.photo_form_title_real",
                    "Enviar nova foto — Flórida Real"
                  )}
            </span>
            <button
              type="button"
              onClick={onCloseEditor}
              className="cursor-pointer text-xs text-white/60 hover:text-white"
            >
              {t("ui.pin.photo_cancel_btn", "Cancelar")}
            </button>
          </div>

          <input
            type="url"
            aria-label={t(
              "ui.pin.photo_url_placeholder",
              "Cole o link da imagem (https://...)"
            )}
            value={photoUrlInput}
            onChange={(e) => onChangePhotoUrl(e.target.value)}
            placeholder={t(
              "ui.pin.photo_url_placeholder",
              "Cole o link da imagem (https://...)"
            )}
            className="h-9 w-full rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2">
            <label
              htmlFor="pin-photo-file-input"
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white/85 transition hover:bg-white/10"
            >
              <Upload className="size-3.5 text-sky-300" />
              <span>{t("ui.pin.photo_upload_btn", "Escolher arquivo")}</span>
              <input
                id="pin-photo-file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <button
              type="submit"
              disabled={isSavingPhoto || !photoUrlInput.trim()}
              className="font-gta inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded bg-white px-3 text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200 disabled:opacity-50"
            >
              <Send className="size-3.5" />
              <span>
                {isSavingPhoto
                  ? "..."
                  : t("ui.pin.photo_submit_btn", "Enviar para aprovação")}
              </span>
            </button>
          </div>

          <p className="text-[11px] leading-snug text-zinc-400">
            {t(
              "ui.pin.photo_hint",
              "Envios da comunidade passam por aprovação e exibem seu @ como crédito."
            )}
          </p>
        </form>
      )}
    </>
  );
}
