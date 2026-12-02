"use client";

import { useRef, useState } from "react";
import {
  Film,
  ImagePlus,
  Link2,
  Star,
  Upload,
  X,
} from "lucide-react";
import { useTranslation } from "@/context/TranslationContext";
import { compressImageFileToDataUrl } from "@/components/common/SocialImageField";

export interface DetectedVideoSource {
  provider:
    | "youtube"
    | "tiktok"
    | "instagram"
    | "twitter"
    | "direct_video"
    | "external";
  label: string;
  embedUrl: string | null;
  thumbnailUrl: string | null;
  isDirectMedia: boolean;
}

export function detectCatalogVideoSource(
  rawUrl?: string | null
): DetectedVideoSource | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

    // YouTube (watch, shorts, youtu.be, embed)
    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtu.be" ||
      host === "youtube-nocookie.com"
    ) {
      let videoId = "";
      if (host === "youtu.be") {
        videoId = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
      } else if (parsed.pathname.startsWith("/shorts/")) {
        videoId = parsed.pathname.split("/")[2] ?? "";
      } else if (parsed.pathname.startsWith("/embed/")) {
        videoId = parsed.pathname.split("/")[2] ?? "";
      } else {
        videoId = parsed.searchParams.get("v") ?? "";
      }

      if (/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
        return {
          provider: "youtube",
          label: "YouTube",
          embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`,
          thumbnailUrl: `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
          isDirectMedia: false,
        };
      }
    }

    // TikTok
    if (host === "tiktok.com" || host === "vm.tiktok.com") {
      const match = parsed.pathname.match(/\/video\/(\d+)/);
      const videoId = match?.[1] ?? null;
      return {
        provider: "tiktok",
        label: "TikTok",
        embedUrl: videoId
          ? `https://www.tiktok.com/embed/v2/${encodeURIComponent(videoId)}`
          : null,
        thumbnailUrl: null,
        isDirectMedia: false,
      };
    }

    // Instagram Reel / Post
    if (host === "instagram.com") {
      const match = parsed.pathname.match(/^\/(reel|reels|p)\/([A-Za-z0-9_-]+)/);
      if (match) {
        const kind = match[1] === "p" ? "p" : "reel";
        return {
          provider: "instagram",
          label: "Instagram",
          embedUrl: `https://www.instagram.com/${kind}/${encodeURIComponent(match[2])}/embed`,
          thumbnailUrl: null,
          isDirectMedia: false,
        };
      }
    }

    // X / Twitter
    if (host === "x.com" || host === "twitter.com" || host === "mobile.twitter.com") {
      const statusMatch = parsed.pathname.match(/\/status\/(\d{6,25})/);
      const statusId = statusMatch?.[1] ?? null;
      return {
        provider: "twitter",
        label: "X (Twitter)",
        embedUrl: statusId
          ? `https://platform.twitter.com/embed/Tweet.html?id=${encodeURIComponent(statusId)}&theme=dark&dnt=true`
          : null,
        thumbnailUrl: null,
        isDirectMedia: false,
      };
    }

    // Direct .mp4 / .webm
    if (/\.(mp4|webm)(\?.*)?$/i.test(parsed.pathname)) {
      return {
        provider: "direct_video",
        label: "Vídeo MP4/WebM",
        embedUrl: parsed.toString(),
        thumbnailUrl: null,
        isDirectMedia: true,
      };
    }

    return {
      provider: "external",
      label: host,
      embedUrl: null,
      thumbnailUrl: null,
      isDirectMedia: false,
    };
  } catch {
    return null;
  }
}

function isValidPhotoCandidate(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("data:image/")) return true;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

interface SocialMediaGalleryFieldProps {
  imageUrls: string[];
  onChangeImages: (next: string[]) => void;
  videoUrl: string;
  onChangeVideoUrl: (next: string) => void;
  maxImages?: number;
  disabled?: boolean;
}

export function SocialMediaGalleryField({
  imageUrls,
  onChangeImages,
  videoUrl,
  onChangeVideoUrl,
  maxImages = 5,
  disabled = false,
}: SocialMediaGalleryFieldProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlDraft, setUrlDraft] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const remainingSlots = Math.max(0, maxImages - imageUrls.length);
  const detectedVideo = detectCatalogVideoSource(videoUrl);

  const handleFilesSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0 || remainingSlots <= 0) return;

    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const slice = files.slice(0, remainingSlots);
      const nextImages = [...imageUrls];

      for (const file of slice) {
        if (!file.type.startsWith("image/")) {
          setErrorMsg(
            t(
              "ui.media.invalid_image",
              "Arquivo inválido. Envie apenas imagens PNG, JPG ou WebP."
            )
          );
          continue;
        }
        const compressed = await compressImageFileToDataUrl(file);
        if (!nextImages.includes(compressed)) {
          nextImages.push(compressed);
        }
      }

      if (files.length > remainingSlots) {
        setErrorMsg(
          t("ui.media.max_images_notice", "Limite máximo de {max} imagens.", {
            max: maxImages,
          })
        );
      }
      onChangeImages(nextImages.slice(0, maxImages));
    } catch {
      setErrorMsg(
        t(
          "ui.media.upload_failed",
          "Não foi possível processar uma das imagens selecionadas."
        )
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddPhotoUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed || remainingSlots <= 0) return;
    if (!isValidPhotoCandidate(trimmed)) {
      setErrorMsg(
        t(
          "ui.media.invalid_url",
          "Informe uma URL HTTPS válida de imagem ou faça upload do arquivo."
        )
      );
      return;
    }
    setErrorMsg(null);
    if (!imageUrls.includes(trimmed)) {
      onChangeImages([...imageUrls, trimmed].slice(0, maxImages));
    }
    setUrlDraft("");
  };

  const handleRemoveImage = (index: number) => {
    onChangeImages(imageUrls.filter((_, idx) => idx !== index));
  };

  const handlePromoteCover = (index: number) => {
    if (index <= 0 || index >= imageUrls.length) return;
    const selected = imageUrls[index];
    if (!selected) return;
    onChangeImages([selected, ...imageUrls.filter((_, idx) => idx !== index)]);
  };

  return (
    <div className="space-y-3 rounded-lg border border-white/15 bg-black/25 p-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-white/75 uppercase">
          <ImagePlus className="size-3.5 text-sky-300" />
          {t("ui.media.gallery_label", "Galeria de Fotos")}
        </span>
        <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-white/70">
          {imageUrls.length}/{maxImages} {t("ui.media.photos_unit", "fotos")}
        </span>
      </div>

      {/* Add image controls */}
      {remainingSlots > 0 && (
        <div className="grid gap-2 sm:grid-cols-[auto_1fr_auto]">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif"
            disabled={disabled || isProcessing}
            onChange={(e) => void handleFilesSelected(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={disabled || isProcessing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/25 disabled:opacity-50"
          >
            <Upload className="size-3.5" />
            {isProcessing
              ? t("ui.media.processing", "Processando...")
              : t("ui.media.upload_btn", "Enviar fotos")}
          </button>

          <div className="relative flex items-center">
            <Link2 className="pointer-events-none absolute left-2.5 size-3.5 text-white/40" />
            <input
              type="url"
              value={urlDraft}
              disabled={disabled || isProcessing}
              onChange={(e) => setUrlDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddPhotoUrl();
                }
              }}
              placeholder={t(
                "ui.media.photo_url_placeholder",
                "Ou cole link HTTPS da imagem..."
              )}
              className="w-full rounded-md border border-white/15 bg-[#0e0b1a] py-1.5 pr-2.5 pl-8 text-xs text-white outline-none focus:border-sky-400/60"
            />
          </div>

          <button
            type="button"
            disabled={disabled || isProcessing || !urlDraft.trim()}
            onClick={handleAddPhotoUrl}
            className="cursor-pointer rounded-md border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-40"
          >
            {t("ui.common.add", "Adicionar")}
          </button>
        </div>
      )}

      {/* Thumbnails */}
      {imageUrls.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {imageUrls.map((url, idx) => (
            <div
              key={`${idx}-${url.slice(0, 32)}`}
              className={`group relative aspect-[4/3] overflow-hidden rounded-md border bg-[#0e0b1a] ${
                idx === 0
                  ? "border-sky-400/70 ring-1 ring-sky-400/40"
                  : "border-white/15"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={`Foto ${idx + 1}`}
                className="h-full w-full object-cover"
              />

              {idx === 0 ? (
                <span className="absolute top-1 left-1 rounded bg-sky-500/90 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-white uppercase">
                  {t("ui.media.cover_badge", "Capa")}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => handlePromoteCover(idx)}
                  title={t("ui.media.make_cover", "Definir como capa")}
                  className="absolute top-1 left-1 inline-flex cursor-pointer items-center gap-0.5 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-semibold text-white/85 opacity-90 transition hover:bg-sky-500 hover:text-white"
                >
                  <Star className="size-2.5" />
                  #{idx + 1}
                </button>
              )}

              <button
                type="button"
                disabled={disabled}
                onClick={() => handleRemoveImage(idx)}
                aria-label={t("ui.media.remove_photo", "Remover foto")}
                className="absolute top-1 right-1 inline-flex size-5 cursor-pointer items-center justify-center rounded-full bg-black/80 text-white/80 transition hover:bg-red-500 hover:text-white"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {errorMsg && (
        <p className="text-[11px] font-medium text-amber-300">{errorMsg}</p>
      )}

      {/* Optional Video URL */}
      <div className="space-y-1.5 border-t border-white/10 pt-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-white/75 uppercase">
            <Film className="size-3.5 text-fuchsia-300" />
            {t("ui.media.video_label", "Vídeo Opcional (1 por envio)")}
          </label>
          {detectedVideo && (
            <span className="rounded-full border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200">
              {detectedVideo.label}
            </span>
          )}
        </div>

        <div className="relative flex items-center">
          <input
            type="url"
            value={videoUrl}
            disabled={disabled}
            onChange={(e) => onChangeVideoUrl(e.target.value)}
            placeholder={t(
              "ui.media.video_placeholder",
              "https://youtube.com/watch?v=..., Shorts, TikTok, Reels, X ou .mp4"
            )}
            className="w-full rounded-md border border-white/15 bg-[#0e0b1a] py-1.5 pr-8 pl-2.5 text-xs text-white outline-none focus:border-fuchsia-400/60"
          />
          {videoUrl && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChangeVideoUrl("")}
              aria-label={t("ui.common.clear", "Limpar")}
              className="absolute right-2 cursor-pointer text-white/50 hover:text-white"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
