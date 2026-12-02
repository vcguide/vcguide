"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Images,
  Maximize2,
  Play,
  X,
} from "lucide-react";
import { useTranslation } from "@/context/TranslationContext";
import { detectCatalogVideoSource } from "@/components/common/SocialMediaGalleryField";

interface CatalogMediaCarouselProps {
  title: string;
  primaryImageUrl?: string | null;
  imageUrls?: string[];
  videoUrl?: string | null;
  aspectClass?: string;
  fallbackNode?: React.ReactNode;
  overlayTopLeft?: React.ReactNode;
  overlayTopRight?: React.ReactNode;
}

export function CatalogMediaCarousel({
  title,
  primaryImageUrl,
  imageUrls,
  videoUrl,
  aspectClass = "aspect-[16/10]",
  fallbackNode,
  overlayTopLeft,
  overlayTopRight,
}: CatalogMediaCarouselProps) {
  const { t } = useTranslation();

  const images = useMemo(() => {
    const merged: string[] = [];
    for (const candidate of [...(imageUrls ?? []), primaryImageUrl ?? ""]) {
      const trimmed = candidate?.trim();
      if (trimmed && !merged.includes(trimmed)) {
        merged.push(trimmed);
      }
    }
    return merged;
  }, [imageUrls, primaryImageUrl]);

  const videoSource = useMemo(
    () => detectCatalogVideoSource(videoUrl),
    [videoUrl]
  );

  const [mode, setMode] = useState<"photos" | "video">(
    images.length === 0 && videoSource ? "video" : "photos"
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [videoActivated, setVideoActivated] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const safeIndex = images.length > 0 ? activeIndex % images.length : 0;
  const activeUrl = images[safeIndex] ?? null;
  const hasVisiblePhoto = Boolean(activeUrl && !failedUrls[activeUrl]);
  const showVideoTab = mode === "video" && Boolean(videoSource);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLightboxOpen(false);
      } else if (event.key === "ArrowRight" && images.length > 1) {
        setActiveIndex((prev) => (prev + 1) % images.length);
      } else if (event.key === "ArrowLeft" && images.length > 1) {
        setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, images.length]);

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (images.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (images.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % images.length);
  };

  return (
    <>
      <div
        className={`relative w-full overflow-hidden bg-black/40 ${aspectClass}`}
      >
        {/* Main content: Photo Carousel OR Lazy Video Facade */}
        {showVideoTab && videoSource ? (
          videoActivated ? (
            videoSource.isDirectMedia && videoSource.embedUrl ? (
              <video
                src={videoSource.embedUrl}
                controls
                autoPlay
                playsInline
                className="h-full w-full bg-black object-contain"
              />
            ) : videoSource.embedUrl ? (
              <div className="relative h-full w-full bg-black">
                <iframe
                  src={videoSource.embedUrl}
                  title={title}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0 bg-black"
                />
                {videoUrl && (
                  <a
                    href={videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-2 bottom-2 z-20 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/80 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-md transition hover:bg-black"
                  >
                    <ExternalLink className="size-3" />
                    {videoSource.provider === "twitter"
                      ? t("ui.media.open_on_x", "Abrir no X")
                      : t("ui.media.open_external_video", "Abrir vídeo")}
                  </a>
                )}
              </div>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#0e0b1a] p-4 text-center">
                <Film className="size-7 text-fuchsia-300" />
                <p className="text-xs text-white/75">{videoSource.label}</p>
                {videoUrl && (
                  <a
                    href={videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/50 bg-fuchsia-500/20 px-3 py-1 text-xs font-semibold text-fuchsia-100 hover:bg-fuchsia-500/30"
                  >
                    <ExternalLink className="size-3.5" />
                    {t("ui.media.open_external_video", "Abrir vídeo")}
                  </a>
                )}
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!videoSource.embedUrl && !videoSource.isDirectMedia && videoUrl) {
                  window.open(videoUrl, "_blank", "noopener,noreferrer");
                  return;
                }
                setVideoActivated(true);
              }}
              className="group relative flex h-full w-full cursor-pointer items-center justify-center bg-[#0e0b1a]"
            >
              {videoSource.thumbnailUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={videoSource.thumbnailUrl}
                  alt={title}
                  loading="lazy"
                  className="h-full w-full object-cover opacity-70 transition group-hover:opacity-90"
                />
              )}
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/45">
                <span className="inline-flex size-11 items-center justify-center rounded-full border border-fuchsia-300/60 bg-fuchsia-600/80 text-white shadow-lg transition group-hover:scale-105">
                  <Play className="ml-0.5 size-5 fill-current" />
                </span>
                <span className="rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
                  {videoSource.label}
                </span>
              </div>
            </button>
          )
        ) : hasVisiblePhoto && activeUrl ? (
          <div className="group relative h-full w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeUrl}
              alt={title}
              loading="lazy"
              onError={() =>
                setFailedUrls((prev) => ({ ...prev, [activeUrl]: true }))
              }
              onClick={() => setLightboxOpen(true)}
              className="h-full w-full cursor-zoom-in object-cover transition duration-300 group-hover:scale-[1.03]"
            />

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxOpen(true);
              }}
              aria-label={t("ui.media.fullscreen", "Ampliar imagem")}
              className="absolute right-2 bottom-2 inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/70 text-white/85 opacity-0 backdrop-blur-md transition group-hover:opacity-100 hover:bg-black"
            >
              <Maximize2 className="size-3.5" />
            </button>

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label={t("ui.media.prev_photo", "Foto anterior")}
                  className="absolute top-1/2 left-2 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/70 text-white transition hover:bg-black"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label={t("ui.media.next_photo", "Próxima foto")}
                  className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/70 text-white transition hover:bg-black"
                >
                  <ChevronRight className="size-4" />
                </button>
              </>
            )}
          </div>
        ) : (
          fallbackNode ?? (
            <div className="flex h-full w-full items-center justify-center bg-[#1b1434] text-xs text-white/40">
              {t("ui.media.no_preview", "Sem prévia disponível")}
            </div>
          )
        )}

        {/* Top Left & Top Right Overlays */}
        {overlayTopLeft && (
          <div className="pointer-events-auto absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1.5">
            {overlayTopLeft}
          </div>
        )}
        {overlayTopRight && (
          <div className="pointer-events-auto absolute top-2.5 right-2.5 z-10 flex flex-wrap items-center gap-1.5">
            {overlayTopRight}
          </div>
        )}

        {/* Bottom-left switcher / counter */}
        {(images.length > 1 || (images.length > 0 && videoSource)) && (
          <div className="pointer-events-auto absolute bottom-2 left-2 z-10 flex items-center gap-1 rounded-full border border-white/15 bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
            {images.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMode("photos");
                  setVideoActivated(false);
                }}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-1.5 py-0.5 transition ${
                  !showVideoTab
                    ? "bg-sky-500/80 text-white"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <Images className="size-2.5" />
                {images.length > 1 ? `${safeIndex + 1}/${images.length}` : "1"}
              </button>
            )}
            {videoSource && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMode("video");
                }}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-1.5 py-0.5 transition ${
                  showVideoTab
                    ? "bg-fuchsia-500/85 text-white"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <Film className="size-2.5" />
                {t("ui.media.video_tab", "Vídeo")}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox Modal */}
      {lightboxOpen && activeUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label={t("ui.common.close", "Fechar")}
            className="absolute top-4 right-4 inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/70 text-white hover:bg-white/15"
          >
            <X className="size-5" />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label={t("ui.media.prev_photo", "Foto anterior")}
                className="absolute left-4 inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/70 text-white hover:bg-white/15"
              >
                <ChevronLeft className="size-5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label={t("ui.media.next_photo", "Próxima foto")}
                className="absolute right-4 inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/70 text-white hover:bg-white/15"
              >
                <ChevronRight className="size-5" />
              </button>
            </>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeUrl}
            alt={title}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-lg border border-white/15 object-contain shadow-2xl"
          />

          {images.length > 1 && (
            <div className="absolute bottom-4 rounded-full border border-white/20 bg-black/75 px-3 py-1 text-xs font-bold text-white">
              {safeIndex + 1} / {images.length} — {title}
            </div>
          )}
        </div>
      )}
    </>
  );
}
