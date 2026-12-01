"use client";

import { useRef, useState } from "react";
import { ImagePlus, Link2, Upload, X } from "lucide-react";
import { useTranslation } from "@/context/TranslationContext";

interface SocialImageFieldProps {
  value: string;
  onChange: (next: string) => void;
  label?: string;
  disabled?: boolean;
}

const MAX_DIMENSION_PX = 1280;
const MAX_DATA_URL_CHARS = 1_200_000;

export async function compressImageFileToDataUrl(
  file: File
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image_load_failed"));
      el.src = objectUrl;
    });

    const scale = Math.min(
      1,
      MAX_DIMENSION_PX / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
    );
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("canvas_unavailable");
    }
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL("image/webp", 0.82);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    }
    if (dataUrl.length > MAX_DATA_URL_CHARS) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.68);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function SocialImageField({
  value,
  onChange,
  label,
  disabled = false,
}: SocialImageFieldProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<"url" | "upload">("url");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const encoded = await compressImageFileToDataUrl(file);
      if (encoded.length > MAX_DATA_URL_CHARS) {
        setUploadError(t("ui.social.image_too_large"));
        return;
      }
      onChange(encoded);
    } catch {
      setUploadError(t("ui.social.image_too_large"));
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
          {label ?? t("ui.social.image_label")}
        </span>
        <div className="inline-flex rounded-lg border border-white/10 bg-[#120e1e] p-0.5 text-[11px]">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setMode("url")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition ${
              mode === "url"
                ? "bg-pink-500/20 text-pink-200"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Link2 className="h-3 w-3" />
            {t("ui.social.image_url_tab")}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => setMode("upload")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition ${
              mode === "upload"
                ? "bg-cyan-500/20 text-cyan-200"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Upload className="h-3 w-3" />
            {t("ui.social.image_upload_tab")}
          </button>
        </div>
      </div>

      {mode === "url" ? (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            placeholder={t("ui.social.image_url_placeholder")}
            className="w-full rounded-lg border border-white/10 bg-[#181326] px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-pink-400/50 focus:outline-none"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Clear image"
              className="rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={disabled}
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-cyan-400/35 bg-cyan-500/10 px-3 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
          >
            <ImagePlus className="h-4 w-4" />
            {t("ui.social.image_pick_file")}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Clear image"
              className="rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {uploadError && (
        <p className="text-[11px] font-medium text-rose-300">{uploadError}</p>
      )}

      {value.trim() && (
        <div className="relative overflow-hidden rounded-lg border border-white/10 bg-black/40">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt={t("ui.social.image_preview_alt")}
            className="max-h-36 w-full object-cover"
          />
        </div>
      )}
    </div>
  );
}
