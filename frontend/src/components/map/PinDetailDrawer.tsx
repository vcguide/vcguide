"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  ImagePlus,
  KeyRound,
  MapPin,
  MessageSquarePlus,
  Moon,
  Navigation,
  Plus,
  Route,
  Send,
  Share2,
  Sparkles,
  ThumbsUp,
  Upload,
  Video,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { PlaceholderMedia } from "@/components/assets/PlaceholderMedia";
import { VideoFacadeCard } from "@/components/map/VideoFacadeCard";
import { PinDetailSkeleton } from "@/components/skeletons/PinDetailSkeleton";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/context/TranslationContext";
import { resolvePinOpeningHours } from "@/data/openingHours";
import { MapApiService } from "@/services/api/MapApiService";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";
import type {
  PinDetailDto,
  PinFeatureDto,
  PinTipDto,
  VideoProvidersConfigDto,
} from "@/types/config";

interface PinDetailDrawerProps {
  selectedFeature: PinFeatureDto | null;
  allPins?: PinFeatureDto[];
  foundPinIds: number[];
  providersConfig: VideoProvidersConfigDto;
  onClose: () => void;
  onToggleFound: (pinId: number) => void;
  onSelectPin?: (pin: PinFeatureDto) => void;
  onAddToRoute?: (pinId: number) => void;
  onOpenAuthModal?: () => void;
  onNotify?: (kind: "success" | "info" | "error", text: string) => void;
}

export function buildPinCanonicalPath(feature: PinFeatureDto): string {
  const region = feature.properties.regionSlug || "leonida";
  const category = feature.properties.categorySlug || "local";
  const slug = feature.properties.slug;
  return `/mapa/${encodeURIComponent(region)}/${encodeURIComponent(category)}/${encodeURIComponent(slug)}`;
}

export function PinDetailDrawer({
  selectedFeature,
  allPins = [],
  foundPinIds,
  providersConfig,
  onClose,
  onToggleFound,
  onSelectPin,
  onAddToRoute,
  onOpenAuthModal,
  onNotify,
}: PinDetailDrawerProps) {
  const { language, t } = useTranslation();
  const queryClient = useQueryClient();
  const mapApi = useMemo(() => new MapApiService(), []);
  const token = useAuthStore((s) => s.token);

  const customPinPhotos = useMapStore((s) => s.customPinPhotos);

  const [minimized, setMinimized] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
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

  const [showTipForm, setShowTipForm] = useState(false);
  const [tipContentInput, setTipContentInput] = useState("");
  const [isSubmittingTip, setIsSubmittingTip] = useState(false);

  const slug = selectedFeature?.properties.slug ?? null;

  const { data: detail, isLoading } = useQuery<PinDetailDto>({
    queryKey: ["pin-detail", slug],
    queryFn: () => mapApi.getPinDetail(slug!),
    enabled: Boolean(slug),
    retry: 1,
  });

  const { data: pinTips = [] } = useQuery<PinTipDto[]>({
    queryKey: ["pin-tips", slug],
    queryFn: () => mapApi.listPinTips(slug!),
    enabled: Boolean(slug),
    retry: 1,
  });

  const handleSubmitTip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug || !tipContentInput.trim()) return;
    if (!token) {
      onOpenAuthModal?.();
      return;
    }
    setIsSubmittingTip(true);
    try {
      await mapApi.submitPinTip(slug, tipContentInput.trim(), token);
      setTipContentInput("");
      setShowTipForm(false);
      await queryClient.invalidateQueries({ queryKey: ["pin-tips", slug] });
      onNotify?.("success", "Dica publicada na comunidade.");
    } catch (err) {
      onNotify?.(
        "error",
        err instanceof Error ? err.message : "Erro ao enviar dica."
      );
    } finally {
      setIsSubmittingTip(false);
    }
  };

  const handleVoteTip = async (tipId: number) => {
    if (!token) {
      onOpenAuthModal?.();
      return;
    }
    try {
      await mapApi.votePinTip(tipId, token);
      await queryClient.invalidateQueries({ queryKey: ["pin-tips", slug] });
    } catch {
      /* Ignore rate-limit duplicate vote */
    }
  };

  const nearbyPins = useMemo(() => {
    if (!selectedFeature || allPins.length === 0) return [];
    const foundSet = new Set(foundPinIds);
    const sx = selectedFeature.properties.x;
    const sy = selectedFeature.properties.y;
    const matches: Array<{ pin: PinFeatureDto; dist: number }> = [];
    for (const candidate of allPins) {
      if (candidate.id === selectedFeature.id) continue;
      if (foundSet.has(candidate.id)) continue;
      const dist = Math.hypot(
        candidate.properties.x - sx,
        candidate.properties.y - sy
      );
      if (dist <= 500) {
        matches.push({ pin: candidate, dist });
      }
    }
    matches.sort((a, b) => a.dist - b.dist);
    return matches.slice(0, 5);
  }, [selectedFeature, allPins, foundPinIds]);

  if (!selectedFeature) return null;

  const props = selectedFeature.properties;
  const resolved = detail ?? null;
  const isFound = foundPinIds.includes(props.id);
  const title =
    language === "en-US" && props.titleEn ? props.titleEn : props.titlePt;

  const localOverride = customPinPhotos[props.slug];

  const resolvedGamePhoto =
    resolved?.gamePhotoUrl ??
    localOverride?.gamePhotoUrl ??
    resolved?.screenshotUrl ??
    null;

  const resolvedRealPhoto =
    resolved?.realPhotoUrl ??
    localOverride?.realPhotoUrl ??
    resolved?.screenshotUrl ??
    null;

  const activePhotoUrl =
    photoKind === "ig"
      ? (resolvedGamePhoto ?? resolvedRealPhoto)
      : (resolvedRealPhoto ?? resolvedGamePhoto);

  const activePhotoAuthor =
    photoKind === "ig"
      ? (resolved?.gamePhotoAuthorUsername ?? null)
      : (resolved?.realPhotoAuthorUsername ?? null);

  const canonicalPath = buildPinCanonicalPath(selectedFeature);
  const getShareUrl = () =>
    typeof window !== "undefined"
      ? `${window.location.origin}${canonicalPath}`
      : canonicalPath;

  const googleMapsMatch = resolved?.floridaRefPt?.match(
    /https:\/\/www\.google\.com\/maps\?q=[^\s•]+/
  );
  const googleMapsUrl = googleMapsMatch ? googleMapsMatch[0] : null;
  const openingHours = resolvePinOpeningHours({
    categorySlug: props.categorySlug,
    descriptionPt: resolved?.descriptionPt ?? props.descriptionPt,
  });

  const handleOpenPhotoEditor = () => {
    if (!token) {
      onOpenAuthModal?.();
      return;
    }
    setPhotoUrlInput("");
    setIsEditingPhoto((prev) => !prev);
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

  const handleSubmitPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onOpenAuthModal?.();
      return;
    }
    const trimmed = photoUrlInput.trim();
    if (!trimmed) return;

    setIsSavingPhoto(true);
    try {
      const res = await mapApi.submitPinPhoto(
        props.slug,
        {
          kind: photoKind === "ig" ? "game" : "real",
          photoUrl: trimmed,
        },
        token
      );
      setPhotoUrlInput("");
      setIsEditingPhoto(false);
      await queryClient.invalidateQueries({
        queryKey: ["pin-detail", props.slug],
      });
      onNotify?.("success", res.message);
    } catch (err) {
      onNotify?.(
        "error",
        err instanceof Error ? err.message : "Não foi possível enviar a foto."
      );
    } finally {
      setIsSavingPhoto(false);
    }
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
      onNotify?.("success", t("video.voted.success", "Voto registrado!"));
    } catch (err) {
      onNotify?.(
        "error",
        err instanceof Error ? err.message : "Não foi possível votar agora."
      );
    }
  };

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(getShareUrl());
      setCopied(true);
      setShareOpen(false);
      onNotify?.("success", t("ui.map.copied", "Copiado!"));
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleShareX = () => {
    const shareUrl = getShareUrl();
    const text = `Olha esse local no GTA 6 (${props.regionNamePt ?? "Leonida"}): ${title} — ${props.categoryNamePt} #GTA6 #GTA6Maps`;
    const intent = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`;
    window.open(intent, "_blank", "noopener,noreferrer");
    setShareOpen(false);
  };

  const handleShareInstagram = async () => {
    const shareUrl = getShareUrl();
    const caption = `${title} (${props.regionNamePt ?? "Leonida"}) no Mapa Interativo do GTA 6 🌴\nVeja a localização exata: ${shareUrl}\n#GTA6 #GTAVI #Leonida #GTA6Maps`;
    try {
      await navigator.clipboard.writeText(caption);
      onNotify?.(
        "success",
        t(
          "ui.map.share_instagram_copied",
          "Legenda e link copiados para colar no Instagram!"
        )
      );
    } catch {
      onNotify?.("info", shareUrl);
    }
    setShareOpen(false);
  };

  return (
    <aside
      aria-label={title}
      className="fixed inset-x-2 bottom-2 z-30 flex max-h-[80dvh] flex-col overflow-hidden rounded-lg border border-white/20 bg-[#141026]/95 text-white shadow-2xl backdrop-blur-xl transition-all duration-200 md:inset-x-auto md:top-3 md:right-3 md:bottom-auto md:max-h-[calc(100dvh-1.5rem)] md:w-[392px]"
    >
      <div className="flex justify-center pt-2 md:hidden">
        <div className="h-1 w-10 rounded-full bg-white/25" />
      </div>

      {/* Header with Minimize/Maximize toggle + Close */}
      <div className="flex items-center justify-between gap-2 border-b border-white/15 bg-gradient-to-r from-[#241a47] to-[#141026] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <AssetIcon iconKey={props.iconKey} size="md" />
          <div className="min-w-0">
            <span className="font-gta block truncate text-xs font-bold tracking-wider text-white/90 uppercase">
              {props.categoryNamePt}
            </span>
            {props.regionNamePt && (
              <span className="flex items-center gap-1 text-[11px] text-white/60">
                <MapPin className="size-3 text-sky-300" />
                {props.regionNamePt}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            title={
              minimized
                ? t("ui.map.maximize", "Expandir")
                : t("ui.map.minimize", "Minimizar")
            }
            aria-label={
              minimized
                ? t("ui.map.maximize", "Expandir")
                : t("ui.map.minimize", "Minimizar")
            }
            className="cursor-pointer rounded-full border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:bg-white/15 hover:text-white"
          >
            {minimized ? (
              <ChevronDown className="size-4" />
            ) : (
              <ChevronUp className="size-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            title="ESC"
            aria-label="Fechar detalhes"
            className="cursor-pointer rounded-full border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:bg-white/15 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {/* Adaptive Scrollable Content */}
      <div className="vice-scroll overflow-y-auto p-4">
        {isLoading && !resolved ? (
          <PinDetailSkeleton />
        ) : (
          <div className="flex flex-col gap-3.5">
            {/* Preview Image + Submit New Photo + GTA VI / Real Florida Tabs */}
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

              {/* Top-Left: Submit New Photo */}
              <button
                type="button"
                onClick={handleOpenPhotoEditor}
                className="absolute top-2.5 left-2.5 inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 bg-[#141026]/85 px-2.5 py-1 text-[10px] font-bold text-white shadow backdrop-blur-md transition hover:border-sky-300 hover:bg-white hover:text-[#141026]"
              >
                <ImagePlus className="size-3 text-sky-300" />
                <span>{t("ui.pin.submit_photo", "Enviar nova foto")}</span>
              </button>

              {/* Top-Right: GTA VI / Flórida Real */}
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded bg-[#141026]/85 p-0.5 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => {
                    setPhotoKind("ig");
                    setIsEditingPhoto(false);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-0.5 text-[10px] font-bold transition ${photoKind === "ig"
                    ? "bg-white text-[#141026]"
                    : "text-white/75 hover:text-white"
                    }`}
                >
                  {t("ui.pin.photo_game_tab", "GTA VI")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPhotoKind("rl");
                    setIsEditingPhoto(false);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-0.5 text-[10px] font-bold transition ${photoKind === "rl"
                    ? "bg-white text-[#141026]"
                    : "text-white/75 hover:text-white"
                    }`}
                >
                  <Camera className="size-3" />
                  {t("ui.pin.photo_real_tab", "Flórida Real")}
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

            {/* Subtle Author Credit Pill when photo was submitted & approved */}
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

            {/* Redesigned Community Photo Submission Panel */}
            {isEditingPhoto && (
              <form
                onSubmit={(e) => void handleSubmitPhoto(e)}
                className="flex flex-col gap-3 rounded border border-sky-400/35 bg-[#141026]/95 p-3.5 shadow-lg"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-gta text-xs font-bold tracking-wider text-sky-300 uppercase">
                    {photoKind === "ig"
                      ? t(
                        "ui.pin.photo_form_title_game",
                        "Enviar nova foto — GTA VI"
                      )
                      : t(
                        "ui.pin.photo_form_title_real",
                        "Enviar nova foto — Flórida Real"
                      )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingPhoto(false)}
                    className="cursor-pointer text-xs text-white/60 hover:text-white"
                  >
                    {t("ui.pin.photo_cancel_btn", "Cancelar")}
                  </button>
                </div>

                <input
                  type="url"
                  value={photoUrlInput}
                  onChange={(e) => setPhotoUrlInput(e.target.value)}
                  placeholder={t(
                    "ui.pin.photo_url_placeholder",
                    "Cole o link da imagem (https://...)"
                  )}
                  className="h-9 w-full rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-2">
                  <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white/85 transition hover:bg-white/10">
                    <Upload className="size-3.5 text-sky-300" />
                    <span>
                      {t("ui.pin.photo_upload_btn", "Escolher arquivo")}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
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

            {/* Title (Always visible) + Opening Hours Badge + Description (Hidden when minimized) */}
            <div>
              <h2 className="text-base font-bold tracking-tight text-white md:text-lg">
                {title}
              </h2>
              {openingHours && (
                <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-zinc-200">
                  {openingHours.badgeType === "night" ? (
                    <Moon className="size-3 text-indigo-300" />
                  ) : (
                    <Clock className="size-3 text-emerald-400" />
                  )}
                  <span>
                    {language === "en-US"
                      ? openingHours.labelEn
                      : openingHours.labelPt}
                  </span>
                </div>
              )}
              {!minimized && (resolved?.descriptionPt ?? props.descriptionPt) && (
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  {resolved?.descriptionPt ?? props.descriptionPt}
                </p>
              )}
            </div>

            {/* Primary Action Row: GTA 6 White Bar Button + Route + Share */}
            <div className="relative flex items-center gap-2">
              <Button
                type="button"
                onClick={() => onToggleFound(props.id)}
                className={`font-gta h-10 flex-1 cursor-pointer rounded text-sm font-extrabold tracking-wider uppercase transition ${
                  isFound
                    ? "border border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                    : "bg-white text-[#141026] shadow hover:bg-sky-200"
                }`}
              >
                <Check className="mr-1.5 size-4" />
                {isFound
                  ? t("ui.map.found_badge", "Encontrado")
                  : t("ui.map.mark_found", "Marcar encontrado")}
              </Button>

              {onAddToRoute && (
                <button
                  type="button"
                  onClick={() => onAddToRoute(props.id)}
                  title={t("ui.map.add_to_route", "Adicionar à rota")}
                  aria-label={t("ui.map.add_to_route", "Adicionar à rota")}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded border border-white/20 bg-white/5 px-3 text-xs font-bold text-sky-300 transition hover:bg-white hover:text-[#141026]"
                >
                  <Route className="size-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShareOpen((prev) => !prev)}
                title={t("ui.map.share_title", "Compartilhar")}
                aria-label={t("ui.map.share_title", "Compartilhar")}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded border border-white/20 bg-white/5 px-3 text-xs font-medium text-white/85 transition hover:bg-white hover:text-[#141026]"
              >
                {copied ? (
                  <Check className="size-4 text-emerald-400" />
                ) : (
                  <Share2 className="size-4" />
                )}
              </button>

              {/* Share Menu Popover (X, Instagram, Copy Link) */}
              {shareOpen && (
                <div className="absolute top-12 right-0 z-40 w-56 rounded border border-white/20 bg-[#141026]/98 p-1.5 shadow-2xl backdrop-blur-xl">
                  <button
                    type="button"
                    onClick={handleShareX}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-zinc-100 transition hover:bg-white/10"
                  >
                    <span className="flex size-5 items-center justify-center rounded-md bg-black text-[11px] font-black text-white">
                      𝕏
                    </span>
                    <span>{t("ui.map.share_x", "Postar no X")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareInstagram()}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-zinc-100 transition hover:bg-white/10"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="size-4 text-pink-400"
                      aria-hidden="true"
                    >
                      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                    </svg>
                    <span>
                      {t("ui.map.share_instagram", "Legenda para Instagram")}
                    </span>
                  </button>

                  <div className="my-1 h-px bg-white/10" />

                  <button
                    type="button"
                    onClick={() => void handleCopyShare()}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-zinc-100 transition hover:bg-white/10"
                  >
                    <Copy className="size-4 text-sky-400" />
                    <span>{t("ui.map.copy_link", "Copiar link do local")}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Extended Details (Hidden when minimized) */}
            {!minimized && (
              <>
                {googleMapsUrl && (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-amber-400/50 hover:bg-amber-500/15 hover:text-white"
                  >
                    <Compass className="size-3.5 text-amber-400" />
                    {t(
                      "ui.map.open_google_maps",
                      "Ver localização real no Google Maps"
                    )}
                    <ExternalLink className="size-3 opacity-70" />
                  </a>
                )}

                {props.categorySlug === "safes" && (
                  <div className="rounded border border-sky-300/30 bg-sky-400/10 p-3">
                    <div className="font-gta mb-1 flex items-center gap-1.5 text-xs font-bold tracking-wider text-sky-300 uppercase">
                      <KeyRound className="size-3.5" />
                      Senha do cofre
                    </div>
                    <p className="text-xs leading-relaxed text-white/85">
                      Procure a senha anotada perto do cofre (bilhete ou prancheta no local).
                    </p>
                  </div>
                )}

                {resolved?.howToReachPt && (
                  <div className="rounded border border-sky-400/25 bg-sky-400/10 p-3">
                    <div className="font-gta mb-1 flex items-center gap-1.5 text-xs font-bold tracking-wider text-sky-300 uppercase">
                      <Navigation className="size-3.5" />
                      {t("ui.map.how_to_reach", "Como chegar")}
                    </div>
                    <p className="text-xs leading-relaxed break-words text-white/85">
                      {resolved.howToReachPt}
                    </p>
                  </div>
                )}

                {resolved?.floridaRefPt && (
                  <div className="rounded border border-amber-500/20 bg-amber-500/5 p-3">
                    <div className="font-gta mb-1 flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-300 uppercase">
                      <Compass className="size-3.5" />
                      {t("ui.map.florida_ref", "Referência na Flórida Real")}
                    </div>
                    <p className="text-xs leading-relaxed break-words text-white/80">
                      {resolved.floridaRefPt}
                    </p>
                  </div>
                )}

                {/* Nearby Unfound Pins within 500m */}
                {nearbyPins.length > 0 && (
                  <div className="rounded border border-white/10 bg-white/[0.02] p-3">
                    <div className="font-gta mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-white/90 uppercase">
                      <Compass className="size-3.5 text-sky-300" />
                      {t("ui.map.nearby_pins_title", "Perto deste local")}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {nearbyPins.map(({ pin, dist }) => (
                        <div
                          key={pin.id}
                          className="flex items-center justify-between gap-2 rounded border border-white/[0.08] bg-[#141026]/80 px-2.5 py-1.5"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectPin?.(pin)}
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                          >
                            <AssetIcon
                              iconKey={pin.properties.iconKey}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-white hover:text-sky-300">
                                {pin.properties.titlePt}
                              </div>
                              <div className="truncate text-[10px] text-white/55">
                                {pin.properties.categoryNamePt} • ~
                                {Math.round(dist)}m
                              </div>
                            </div>
                          </button>
                          {onAddToRoute && (
                            <button
                              type="button"
                              onClick={() => onAddToRoute(pin.id)}
                              title={t("ui.map.add_to_route", "Adicionar à rota")}
                              className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded border border-sky-300/35 bg-sky-400/15 text-sky-300 transition hover:bg-white hover:text-[#141026]"
                            >
                              <Plus className="size-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Lazy-Facade Video Guides + Community Submission */}
                <div className="flex flex-col gap-2.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-white/90 uppercase">
                      <Sparkles className="size-3.5 text-sky-300" />
                      {t("ui.map.video_guides", "Guias em Vídeo")}
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/80">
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
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-sky-300 transition hover:bg-white hover:text-[#141026]"
                    >
                      <Video className="size-3" />
                      {showVideoForm
                        ? t("ui.pin.photo_cancel_btn", "Cancelar")
                        : t("ui.map.submit_video", "Enviar Vídeo")}
                    </button>
                  </div>

                  {showVideoForm && (
                    <form
                      onSubmit={(e) => void handleSubmitVideoGuide(e)}
                      className="flex flex-col gap-2 rounded border border-sky-400/30 bg-[#141026]/95 p-3"
                    >
                      <input
                        type="url"
                        required
                        value={videoUrlInput}
                        onChange={(e) => setVideoUrlInput(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=... ou /shorts/..."
                        className="h-8 w-full rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
                      />
                      <input
                        type="text"
                        required
                        minLength={4}
                        value={videoTitleInput}
                        onChange={(e) => setVideoTitleInput(e.target.value)}
                        placeholder="Título do guia"
                        className="h-8 w-full rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={videoCreatorInput}
                          onChange={(e) => setVideoCreatorInput(e.target.value)}
                          placeholder="Criador"
                          className="col-span-2 h-8 rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
                        />
                        <input
                          type="number"
                          min={0}
                          value={videoStartSecInput}
                          onChange={(e) => setVideoStartSecInput(e.target.value)}
                          placeholder="Seg."
                          className="h-8 rounded border border-white/15 bg-black/40 px-2 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isSubmittingVideo}
                        className="font-gta h-8 cursor-pointer rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow hover:bg-sky-200 disabled:opacity-50"
                      >
                        {isSubmittingVideo
                          ? "..."
                          : t("ui.pin.photo_submit_btn", "Enviar para aprovação")}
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
                    <div className="rounded border border-dashed border-white/10 bg-white/[0.02] p-3.5 text-center text-xs text-white/45">
                      {t(
                        "ui.map.no_videos",
                        "Nenhum vídeo enviado ainda para este local."
                      )}
                    </div>
                  )}
                </div>

                {/* Community Tips ("Notas & Dicas" + Upvotes) */}
                <div className="flex flex-col gap-2.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-white/90 uppercase">
                      <MessageSquarePlus className="size-3.5 text-sky-300" />
                      Dicas da Comunidade
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/80">
                        {pinTips.length}
                      </span>
                    </h3>

                    <button
                      type="button"
                      onClick={() => {
                        if (!token) {
                          onOpenAuthModal?.();
                          return;
                        }
                        setShowTipForm((prev) => !prev);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-sky-300 transition hover:bg-white hover:text-[#141026]"
                    >
                      <Plus className="size-3" />
                      {showTipForm ? "Cancelar" : "Enviar Dica"}
                    </button>
                  </div>

                  {showTipForm && (
                    <form
                      onSubmit={(e) => void handleSubmitTip(e)}
                      className="flex flex-col gap-2 rounded border border-sky-400/30 bg-[#141026]/95 p-3"
                    >
                      <textarea
                        required
                        minLength={6}
                        maxLength={320}
                        rows={2}
                        value={tipContentInput}
                        onChange={(e) => setTipContentInput(e.target.value)}
                        placeholder="Ex.: O cofre fica atrás do balcão no 2º andar..."
                        className="w-full rounded border border-white/15 bg-black/40 p-2 text-xs text-white placeholder:text-white/40 focus:border-sky-300 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isSubmittingTip}
                        className="font-gta h-8 cursor-pointer rounded bg-white text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow hover:bg-sky-200 disabled:opacity-50"
                      >
                        {isSubmittingTip ? "Enviando..." : "Publicar Dica"}
                      </button>
                    </form>
                  )}

                  {pinTips.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      {pinTips.map((tip) => (
                        <div
                          key={tip.id}
                          className="flex items-start justify-between gap-2.5 rounded border border-white/10 bg-white/[0.03] p-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-xs leading-relaxed text-white/90">
                              {tip.content}
                            </p>
                            <div className="mt-1 text-[10px] text-white/50">
                              {tip.authorUsername
                                ? `@${tip.authorUsername}`
                                : "Jogador"}{" "}
                              •{" "}
                              {new Date(tip.createdAt).toLocaleDateString(
                                "pt-BR"
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleVoteTip(tip.id)}
                            title="Marcar dica como útil"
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
                      Nenhuma dica ainda. Seja o primeiro a ajudar a comunidade!
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
