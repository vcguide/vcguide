"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  Camera,
  Check,
  Compass,
  Copy,
  ExternalLink,
  ImagePlus,
  MapPin,
  Navigation,
  RotateCcw,
  Save,
  Share2,
  Sparkles,
  Upload,
  Video,
  X,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { PlaceholderMedia } from "@/components/assets/PlaceholderMedia";
import { PinDetailSkeleton } from "@/components/skeletons/PinDetailSkeleton";
import { VideoFacadeCard } from "@/components/map/VideoFacadeCard";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/context/TranslationContext";
import { MapApiService } from "@/services/api/MapApiService";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";
import type {
  PinDetailDto,
  PinFeatureDto,
  VideoProvidersConfigDto,
} from "@/types/config";

interface PinDetailDrawerProps {
  selectedFeature: PinFeatureDto | null;
  foundPinIds: number[];
  providersConfig: VideoProvidersConfigDto;
  onClose: () => void;
  onToggleFound: (pinId: number) => void;
  onOpenAuthModal?: () => void;
  onNotify?: (kind: "success" | "info" | "error", text: string) => void;
}

export function PinDetailDrawer({
  selectedFeature,
  foundPinIds,
  providersConfig,
  onClose,
  onToggleFound,
  onOpenAuthModal,
  onNotify,
}: PinDetailDrawerProps) {
  const { language, t } = useTranslation();
  const queryClient = useQueryClient();
  const mapApi = useMemo(() => new MapApiService(), []);
  const syncMode = useAuthStore((s) => s.syncMode);
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);

  const customPinPhotos = useMapStore((s) => s.customPinPhotos);
  const setCustomPinPhoto = useMapStore((s) => s.setCustomPinPhoto);

  const [copied, setCopied] = useState(false);
  const [photoKind, setPhotoKind] = useState<"ig" | "rl">("ig");
  const [isEditingPhoto, setIsEditingPhoto] = useState(false);
  const [photoUrlInput, setPhotoUrlInput] = useState("");
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);

  const [showVideoForm, setShowVideoForm] = useState(false);
  const [videoUrlInput, setVideoUrlInput] = useState("");
  const [videoTitleInput, setVideoTitleInput] = useState("");
  const [videoCreatorInput, setVideoCreatorInput] = useState("");
  const [videoStartSecInput, setVideoStartSecInput] = useState("0");
  const [isSubmittingVideo, setIsSubmittingVideo] = useState(false);

  const slug = selectedFeature?.properties.slug ?? null;

  const { data: detail, isLoading } = useQuery<PinDetailDto>({
    queryKey: ["pin-detail", slug],
    queryFn: () => mapApi.getPinDetail(slug!),
    enabled: Boolean(slug),
    retry: 1,
  });

  if (!selectedFeature) return null;

  const props = selectedFeature.properties;
  const resolved = detail ?? null;
  const isFound = foundPinIds.includes(props.id);
  const title =
    language === "en-US" && props.titleEn ? props.titleEn : props.titlePt;

  const localOverride = customPinPhotos[props.slug];

  const resolvedGamePhoto =
    localOverride?.gamePhotoUrl !== undefined
      ? localOverride.gamePhotoUrl
      : (resolved?.gamePhotoUrl ?? resolved?.screenshotUrl ?? null);

  const resolvedRealPhoto =
    localOverride?.realPhotoUrl !== undefined
      ? localOverride.realPhotoUrl
      : (resolved?.realPhotoUrl ?? resolved?.screenshotUrl ?? null);

  const activePhotoUrl =
    photoKind === "ig"
      ? (resolvedGamePhoto ?? resolvedRealPhoto)
      : (resolvedRealPhoto ?? resolvedGamePhoto);

  /* Extract Google Maps URL if embedded in floridaRefPt */
  const googleMapsMatch = resolved?.floridaRefPt?.match(
    /https:\/\/www\.google\.com\/maps\?q=[^\s•]+/
  );
  const googleMapsUrl = googleMapsMatch ? googleMapsMatch[0] : null;

  const handleOpenPhotoEditor = () => {
    const currentVal =
      photoKind === "ig" ? (resolvedGamePhoto ?? "") : (resolvedRealPhoto ?? "");
    setPhotoUrlInput(currentVal);
    setIsEditingPhoto(true);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoUrlInput(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCustomPhoto = async () => {
    const trimmed = photoUrlInput.trim() || null;
    const targetKind = photoKind === "ig" ? "game" : "real";

    /* Always save immediately in localStorage so it works without login */
    setCustomPinPhoto(props.slug, targetKind, trimmed);

    /* If logged in, also persist to PostgreSQL + Redis */
    if (token) {
      setIsSavingPhoto(true);
      try {
        await mapApi.updatePinMedia(
          props.slug,
          targetKind === "game"
            ? { gamePhotoUrl: trimmed }
            : { realPhotoUrl: trimmed },
          token
        );
        await queryClient.invalidateQueries({
          queryKey: ["pin-detail", props.slug],
        });
      } catch {
        /* Local override remains active even if network fails */
      } finally {
        setIsSavingPhoto(false);
      }
    }

    setIsEditingPhoto(false);
  };

  const handleResetCustomPhoto = async () => {
    const targetKind = photoKind === "ig" ? "game" : "real";
    setCustomPinPhoto(props.slug, targetKind, null);
    setPhotoUrlInput("");
    setIsEditingPhoto(false);
  };

  const handleSubmitVideoGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onOpenAuthModal?.();
      return;
    }
    setIsSubmittingVideo(true);
    try {
      const res = await mapApi.submitVideoGuide(
        props.slug,
        {
          url: videoUrlInput.trim(),
          titlePt: videoTitleInput.trim(),
          creatorName: videoCreatorInput.trim(),
          startSeconds: Math.max(0, Number(videoStartSecInput) || 0),
        },
        token
      );
      setVideoUrlInput("");
      setVideoTitleInput("");
      setVideoCreatorInput("");
      setVideoStartSecInput("0");
      setShowVideoForm(false);
      await queryClient.invalidateQueries({
        queryKey: ["pin-detail", props.slug],
      });
      onNotify?.("success", res.message);
    } catch (err) {
      onNotify?.(
        "error",
        err instanceof Error ? err.message : "Erro ao enviar guia em vídeo."
      );
    } finally {
      setIsSubmittingVideo(false);
    }
  };

  const handleVoteVideo = async (videoId: number) => {
    if (!token) {
      onOpenAuthModal?.();
      return;
    }
    try {
      await mapApi.voteVideo(videoId, token);
      onNotify?.("success", "Voto útil registrado no guia!");
    } catch (err) {
      onNotify?.(
        "error",
        err instanceof Error ? err.message : "Não foi possível votar agora."
      );
    }
  };

  const handleCopyShare = async () => {
    if (typeof window === "undefined") return;
    const shareUrl = `${window.location.origin}/?pin=${encodeURIComponent(props.slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <aside
      aria-label={title}
      className="fixed inset-x-2 bottom-2 z-30 flex max-h-[78dvh] flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/95 text-zinc-100 shadow-2xl backdrop-blur-xl md:inset-x-auto md:top-3 md:right-3 md:bottom-3 md:max-h-none md:w-[395px]"
    >
      <div className="flex justify-center pt-2 md:hidden">
        <div className="h-1 w-10 rounded-full bg-white/25" />
      </div>

      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <AssetIcon iconKey={props.iconKey} size="md" />
          <div className="min-w-0">
            <span className="block truncate text-xs font-semibold text-zinc-200">
              {props.categoryNamePt}
            </span>
            {props.regionNamePt && (
              <span className="flex items-center gap-1 text-[11px] text-zinc-400">
                <MapPin className="size-3 text-pink-400" />
                {props.regionNamePt}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Fechar detalhes (ESC)"
          aria-label="Fechar detalhes"
          className="cursor-pointer rounded-full border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:bg-white/15 hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="vice-scroll flex-1 overflow-y-auto p-4">
        {isLoading && !resolved ? (
          <PinDetailSkeleton />
        ) : (
          <div className="flex flex-col gap-4">
            {/* Preview / Screenshot Header with GTA VI vs Flórida Real toggle + High-Res Editor */}
            <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-white/10 bg-zinc-900">
              {activePhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={activePhotoUrl}
                  src={activePhotoUrl}
                  alt={title}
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

              {/* Top-Left Edit High-Res Photo Trigger */}
              <button
                type="button"
                onClick={handleOpenPhotoEditor}
                title="Editar ou enviar imagem em alta resolução"
                className="absolute top-2.5 left-2.5 inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-black/75 px-2.5 py-1 text-[10px] font-bold text-zinc-100 shadow backdrop-blur-md transition hover:border-pink-400 hover:bg-pink-500/30 hover:text-white"
              >
                <ImagePlus className="size-3 text-pink-400" />
                <span>Editar Foto HD</span>
              </button>

              {/* Top-Right Photo Kind Toggle (GTA VI vs Flórida Real) */}
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/75 p-0.5 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => {
                    setPhotoKind("ig");
                    setIsEditingPhoto(false);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                    photoKind === "ig"
                      ? "bg-orange-500 text-white"
                      : "text-zinc-300 hover:text-white"
                  }`}
                >
                  GTA VI
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPhotoKind("rl");
                    setIsEditingPhoto(false);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                    photoKind === "rl"
                      ? "bg-pink-500 text-white"
                      : "text-zinc-300 hover:text-white"
                  }`}
                >
                  <Camera className="size-3" />
                  Flórida Real
                </button>
              </div>

              <div className="absolute right-2.5 bottom-2.5 left-2.5 flex flex-wrap items-center justify-between gap-2">
                {props.verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 backdrop-blur">
                    <BadgeCheck className="size-3.5" />
                    {t("ui.map.verified", "Verificado")}
                  </span>
                )}
                <span className="rounded-full bg-black/70 px-2 py-0.5 font-mono text-[10px] text-zinc-200 backdrop-blur">
                  X:{props.x.toFixed(0)} Y:{props.y.toFixed(0)}
                </span>
              </div>
            </div>

            {/* Editable High-Resolution Image Panel (GTA VI / Flórida Real) */}
            {isEditingPhoto && (
              <div className="flex flex-col gap-2.5 rounded-xl border border-pink-500/35 bg-zinc-900/95 p-3.5 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-pink-300">
                    Imagem HD —{" "}
                    {photoKind === "ig" ? "GTA VI (In-Game)" : "Flórida Real"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingPhoto(false)}
                    className="cursor-pointer text-xs text-zinc-400 hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>

                <input
                  type="url"
                  value={photoUrlInput}
                  onChange={(e) => setPhotoUrlInput(e.target.value)}
                  placeholder="Cole a URL da imagem (https://...) ou envie arquivo abaixo"
                  className="h-9 w-full rounded-lg border border-white/15 bg-zinc-950 px-3 text-xs text-white placeholder:text-zinc-500 focus:border-pink-400 focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 transition hover:bg-white/10">
                    <Upload className="size-3.5 text-pink-400" />
                    <span>Enviar do Computador</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleResetCustomPhoto()}
                      title="Restaurar imagem padrão"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-white/10"
                    >
                      <RotateCcw className="size-3" />
                      Padrão
                    </button>

                    <button
                      type="button"
                      disabled={isSavingPhoto}
                      onClick={() => void handleSaveCustomPhoto()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-gradient-to-r from-fuchsia-600 to-orange-500 px-3 py-1.5 text-[11px] font-bold text-white shadow hover:opacity-95 disabled:opacity-50"
                    >
                      <Save className="size-3" />
                      {isSavingPhoto ? "Salvando..." : "Salvar Foto HD"}
                    </button>
                  </div>
                </div>

                <p className="text-[10px] leading-snug text-zinc-400">
                  Você também pode definir `gamePhotoUrl` e `realPhotoUrl`
                  diretamente em `config/pins.seed.json`.
                </p>
              </div>
            )}

            {/* Title & Description */}
            <div>
              <h2 className="text-lg font-bold tracking-tight text-white">
                {title}
              </h2>
              {(resolved?.descriptionPt ?? props.descriptionPt) && (
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  {resolved?.descriptionPt ?? props.descriptionPt}
                </p>
              )}
            </div>

            {/* Prominent Mark Found CTA */}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={() => onToggleFound(props.id)}
                className={`h-11 flex-1 cursor-pointer rounded-xl text-sm font-bold transition ${
                  isFound
                    ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                    : "bg-gradient-to-r from-fuchsia-600 via-rose-500 to-orange-500 text-white shadow-lg hover:opacity-95"
                }`}
              >
                <Check className="mr-1.5 size-4" />
                {isFound
                  ? `${t("ui.map.found_badge", "Encontrado")} ✓`
                  : t("ui.map.mark_found", "Marcar como Encontrado")}
              </Button>

              <button
                type="button"
                onClick={() => void handleCopyShare()}
                title={t("ui.map.copy_link", "Copiar link")}
                className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
              >
                {copied ? (
                  <>
                    <Copy className="size-4 text-emerald-400" />
                    <span className="hidden sm:inline">
                      {t("ui.map.copied", "Copiado")}
                    </span>
                  </>
                ) : (
                  <Share2 className="size-4" />
                )}
              </button>
            </div>

            <div className="text-[11px] text-zinc-500">
              {user && syncMode === "synced"
                ? `Progresso sincronizado na nuvem (@${user.username})`
                : "Progresso salvo automaticamente neste navegador"}
            </div>

            {/* External Google Maps Quick Link when available */}
            {googleMapsUrl && (
              <div>
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-amber-400/50 hover:bg-amber-500/15 hover:text-white"
                >
                  <Compass className="size-3.5 text-amber-400" />
                  Abrir Localização Real no Google Maps (Flórida)
                  <ExternalLink className="size-3 opacity-70" />
                </a>
              </div>
            )}

            {/* How to Reach Card */}
            {resolved?.howToReachPt && (
              <div className="rounded-xl border border-pink-500/25 bg-pink-500/5 p-3.5">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-pink-300">
                  <Navigation className="size-3.5" />
                  {t("ui.map.how_to_reach", "Como chegar")}
                </div>
                <p className="text-xs leading-relaxed break-words text-zinc-200">
                  {resolved.howToReachPt}
                </p>
              </div>
            )}

            {/* Florida Reference */}
            {resolved?.floridaRefPt && (
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <Compass className="size-3.5" />
                  {t("ui.map.florida_ref", "Referência na Flórida Real")}
                </div>
                <p className="text-xs leading-relaxed break-words text-zinc-300">
                  {resolved.floridaRefPt}
                </p>
              </div>
            )}

            {/* Lazy-Facade Video Guides + Community Submission */}
            <div className="flex flex-col gap-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-zinc-200 uppercase">
                  <Sparkles className="size-3.5 text-pink-400" />
                  {t("ui.map.video_guides", "Guias em Vídeo — Como Chegar")}
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                    {resolved?.videos?.length ?? props.videoCount}
                  </span>
                </h3>

                <button
                  type="button"
                  onClick={() => {
                    if (!token) {
                      onOpenAuthModal?.();
                      return;
                    }
                    setShowVideoForm((prev) => !prev);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-pink-500/35 bg-pink-500/15 px-2.5 py-1 text-[10px] font-bold text-pink-200 transition hover:bg-pink-500/25"
                >
                  <Video className="size-3" />
                  {showVideoForm ? "Fechar" : "Enviar Vídeo"}
                </button>
              </div>

              {showVideoForm && (
                <form
                  onSubmit={(e) => void handleSubmitVideoGuide(e)}
                  className="flex flex-col gap-2 rounded-xl border border-pink-500/30 bg-zinc-900/95 p-3"
                >
                  <div className="text-[11px] font-bold text-pink-300">
                    Enviar Guia Curto (YouTube, Shorts, TikTok ou Reels)
                  </div>
                  <input
                    type="url"
                    required
                    value={videoUrlInput}
                    onChange={(e) => setVideoUrlInput(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... ou /shorts/..."
                    className="h-8 w-full rounded-lg border border-white/15 bg-zinc-950 px-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-pink-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    minLength={4}
                    value={videoTitleInput}
                    onChange={(e) => setVideoTitleInput(e.target.value)}
                    placeholder="Título curto (ex.: Como entrar pela garagem lateral)"
                    className="h-8 w-full rounded-lg border border-white/15 bg-zinc-950 px-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-pink-400 focus:outline-none"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={videoCreatorInput}
                      onChange={(e) => setVideoCreatorInput(e.target.value)}
                      placeholder="Criador BR"
                      className="col-span-2 h-8 rounded-lg border border-white/15 bg-zinc-950 px-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-pink-400 focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={videoStartSecInput}
                      onChange={(e) => setVideoStartSecInput(e.target.value)}
                      placeholder="Seg. (0)"
                      title="Tempo inicial em segundos"
                      className="h-8 rounded-lg border border-white/15 bg-zinc-950 px-2 text-xs text-white placeholder:text-zinc-500 focus:border-pink-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmittingVideo}
                    className="h-8 cursor-pointer rounded-lg bg-gradient-to-r from-fuchsia-600 to-orange-500 text-xs font-bold text-white shadow hover:opacity-95 disabled:opacity-50"
                  >
                    {isSubmittingVideo ? "Enviando..." : "Publicar / Enviar para Moderação"}
                  </button>
                </form>
              )}

              {resolved?.videos && resolved.videos.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {resolved.videos.map((video) => (
                    <VideoFacadeCard
                      key={video.id}
                      video={video}
                      providersConfig={providersConfig}
                      onVoteVideo={handleVoteVideo}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-4 text-center text-xs text-zinc-500">
                  {t(
                    "ui.map.no_videos",
                    "Ainda não há vídeos enviados para este ponto."
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
