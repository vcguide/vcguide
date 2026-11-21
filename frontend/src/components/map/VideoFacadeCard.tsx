"use client";

import { ExternalLink, Play, Video } from "lucide-react";
import { useState } from "react";
import { PlaceholderMedia } from "@/components/assets/PlaceholderMedia";
import { useTranslation } from "@/context/TranslationContext";
import type { PinVideoDto, VideoProvidersConfigDto } from "@/types/config";

interface VideoFacadeCardProps {
  video: PinVideoDto;
  providersConfig: VideoProvidersConfigDto;
}

function formatSeconds(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

/**
 * Lazy-facade player matching engineering guidelines: never mounts an iframe
 * until the user explicitly clicks play, preserving 60fps mobile scrolling & LCP.
 */
export function VideoFacadeCard({
  video,
  providersConfig,
}: VideoFacadeCardProps) {
  const { t } = useTranslation();
  const [activated, setActivated] = useState(false);

  const providerSpec = providersConfig.providers.find(
    (p) => p.id === video.provider
  );

  const thumbnailUrl =
    video.thumbnailUrl ??
    (providerSpec?.thumbnailUrlTemplate
      ? providerSpec.thumbnailUrlTemplate.replace("{videoId}", video.videoId)
      : null);

  const embedUrl = providerSpec
    ? providerSpec.embedUrlTemplate
        .replace("{videoId}", encodeURIComponent(video.videoId))
        .replace("{startSeconds}", String(video.startSeconds || 0))
    : null;

  return (
    <article className="overflow-hidden rounded-xl border border-white/10 bg-zinc-900/90">
      <div className="relative aspect-video w-full bg-zinc-950">
        {activated && embedUrl ? (
          <iframe
            src={embedUrl}
            title={video.titlePt}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              if (embedUrl) setActivated(true);
            }}
            className="group relative flex h-full w-full cursor-pointer items-center justify-center overflow-hidden"
            aria-label={`${t("ui.map.play_video", "Assistir guia no player")}: ${video.titlePt}`}
          >
            {thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={thumbnailUrl}
                alt={video.titlePt}
                loading="lazy"
                className="h-full w-full object-cover opacity-80 transition duration-300 group-hover:scale-105 group-hover:opacity-95"
              />
            ) : (
              <PlaceholderMedia
                type="videoThumbnail"
                alt={video.titlePt}
                className="opacity-70"
              />
            )}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

            <div className="relative z-10 flex size-14 items-center justify-center rounded-full bg-gradient-to-r from-fuchsia-600 to-orange-500 text-white shadow-xl ring-4 ring-white/20 transition group-hover:scale-110">
              <Play className="ml-0.5 size-6 fill-current" />
            </div>

            {video.startSeconds > 0 && (
              <span className="absolute right-2.5 bottom-2.5 z-10 rounded-md bg-black/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                @ {formatSeconds(video.startSeconds)}
              </span>
            )}
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-white">
            {video.titlePt}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-400">
            <Video className="size-3 shrink-0 text-pink-400" />
            <span className="truncate">{video.creatorName}</span>
          </div>
        </div>

        <a
          href={video.originalUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
        >
          Abrir
          <ExternalLink className="size-3" />
        </a>
      </div>
    </article>
  );
}
