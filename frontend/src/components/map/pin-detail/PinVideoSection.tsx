"use client";

import { Sparkles, Video } from "lucide-react";
import React from "react";
import { VideoFacadeCard } from "@/components/map/VideoFacadeCard";
import { useTranslation } from "@/context/TranslationContext";
import type { PinVideoDto, VideoProvidersConfigDto } from "@/types/config";

interface PinVideoSectionProps {
  videos: PinVideoDto[];
  fallbackCount: number;
  providersConfig: VideoProvidersConfigDto;
  canEditVideos?: boolean;
  canDeleteVideos?: boolean;
  votedVideoIds?: Set<number>;
  showForm: boolean;
  urlInput: string;
  titleInput: string;
  creatorInput: string;
  startSecInput: string;
  isSubmitting: boolean;
  onToggleForm: () => void;
  onChangeUrl: (v: string) => void;
  onChangeTitle: (v: string) => void;
  onChangeCreator: (v: string) => void;
  onChangeStartSec: (v: string) => void;
  onSubmitVideo: (e: React.FormEvent) => void;
  onVoteVideo: (videoId: number) => Promise<void>;
  onUnvoteVideo?: (videoId: number) => Promise<void>;
  onEditVideo?: (video: PinVideoDto) => void;
  onDeleteVideo?: (videoId: number) => Promise<void>;
}

export function PinVideoSection({
  videos,
  fallbackCount,
  providersConfig,
  canEditVideos = false,
  canDeleteVideos = false,
  votedVideoIds,
  showForm,
  urlInput,
  titleInput,
  creatorInput,
  startSecInput,
  isSubmitting,
  onToggleForm,
  onChangeUrl,
  onChangeTitle,
  onChangeCreator,
  onChangeStartSec,
  onSubmitVideo,
  onVoteVideo,
  onUnvoteVideo,
  onEditVideo,
  onDeleteVideo,
}: PinVideoSectionProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-2.5 pt-1">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-white/90 uppercase">
          <Sparkles className="size-3.5 text-sky-300" />
          {t("ui.map.video_guides", "Guias em Vídeo")}
          <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/80">
            {videos.length || fallbackCount}
          </span>
        </h3>

        <button
          type="button"
          onClick={onToggleForm}
          className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-sky-300 transition hover:bg-white hover:text-[#141026]"
        >
          <Video className="size-3" />
          {showForm
            ? t("ui.pin.photo_cancel_btn", "Cancelar")
            : t("ui.map.submit_video", "Enviar Vídeo")}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={onSubmitVideo}
          className="flex flex-col gap-2 rounded border border-sky-400/30 bg-[#141026]/95 p-3"
        >
          <input
            type="url"
            required
            aria-label={t("ui.video.url_label", "URL do vídeo")}
            value={urlInput}
            onChange={(e) => onChangeUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=... /shorts/..."
            className="h-8 w-full rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
          />
          <input
            type="text"
            required
            minLength={4}
            aria-label={t("ui.video.title_label", "Título do guia")}
            value={titleInput}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder={t("ui.video.title_label", "Título do guia")}
            className="h-8 w-full rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              required
              minLength={2}
              aria-label={t("ui.video.creator_label", "Criador")}
              value={creatorInput}
              onChange={(e) => onChangeCreator(e.target.value)}
              placeholder={t("ui.video.creator_label", "Criador")}
              className="col-span-2 h-8 rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
            />
            <input
              type="number"
              min={0}
              aria-label="Segundo inicial"
              value={startSecInput}
              onChange={(e) => onChangeStartSec(e.target.value)}
              placeholder="Seg."
              className="h-8 rounded border border-white/15 bg-black/40 px-2 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="font-gta h-8 cursor-pointer rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow hover:bg-sky-200 disabled:opacity-50"
          >
            {isSubmitting
              ? "..."
              : t("ui.pin.photo_submit_btn", "Enviar para aprovação")}
          </button>
        </form>
      )}

      {videos.length > 0 ? (
        <div className="flex flex-col gap-3">
          {videos.map((video) => (
            <VideoFacadeCard
              key={video.id}
              video={video}
              providersConfig={providersConfig}
              isVoted={votedVideoIds?.has(video.id) ?? false}
              canEdit={canEditVideos}
              canDelete={canDeleteVideos}
              onVoteVideo={onVoteVideo}
              onUnvoteVideo={onUnvoteVideo}
              onEditVideo={onEditVideo}
              onDeleteVideo={onDeleteVideo}
            />
          ))}
        </div>
      ) : (
        <div className="rounded border border-dashed border-white/10 bg-white/[0.02] p-3.5 text-center text-xs text-white/45">
          {t("ui.map.no_videos", "Nenhum vídeo enviado ainda para este local.")}
        </div>
      )}
    </div>
  );
}
