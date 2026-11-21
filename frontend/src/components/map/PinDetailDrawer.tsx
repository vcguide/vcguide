"use client";

import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Camera,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Globe,
  MapPin,
  Navigation,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { PlaceholderMedia } from "@/components/assets/PlaceholderMedia";
import { PinDetailSkeleton } from "@/components/skeletons/PinDetailSkeleton";
import { VideoFacadeCard } from "@/components/map/VideoFacadeCard";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/context/TranslationContext";
import { MapApiService } from "@/services/api/MapApiService";
import { useAuthStore } from "@/store/useAuthStore";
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
}

export function PinDetailDrawer({
  selectedFeature,
  foundPinIds,
  providersConfig,
  onClose,
  onToggleFound,
}: PinDetailDrawerProps) {
  const { language, t } = useTranslation();
  const mapApi = useMemo(() => new MapApiService(), []);
  const syncMode = useAuthStore((s) => s.syncMode);
  const user = useAuthStore((s) => s.user);
  const [copied, setCopied] = useState(false);
  const [photoKind, setPhotoKind] = useState<"rl" | "ig">("rl");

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

  const gtadbId = props.slug.startsWith("gtadb-l")
    ? props.slug.replace(/^gtadb-/i, "").toUpperCase()
    : null;

  const activePhotoUrl = gtadbId
    ? `/api/photos/${gtadbId},${photoKind}.jpg`
    : (resolved?.screenshotUrl ?? null);

  /* Extract Google Maps URL if embedded in floridaRefPt */
  const googleMapsMatch = resolved?.floridaRefPt?.match(
    /https:\/\/www\.google\.com\/maps\?q=[^\s•]+/
  );
  const googleMapsUrl = googleMapsMatch ? googleMapsMatch[0] : null;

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
                {gtadbId ? ` • #${gtadbId}` : ""}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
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
            {/* Preview / Screenshot Header with IG vs RL photo toggle */}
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

              {gtadbId && (
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/75 p-0.5 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => setPhotoKind("rl")}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                      photoKind === "rl"
                        ? "bg-pink-500 text-white"
                        : "text-zinc-300 hover:text-white"
                    }`}
                  >
                    <Camera className="size-3" />
                    Flórida Real
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoKind("ig")}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                      photoKind === "ig"
                        ? "bg-orange-500 text-white"
                        : "text-zinc-300 hover:text-white"
                    }`}
                  >
                    GTA VI
                  </button>
                </div>
              )}

              <div className="absolute right-2.5 bottom-2.5 left-2.5 flex flex-wrap items-center justify-between gap-2">
                {props.verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 backdrop-blur">
                    <BadgeCheck className="size-3.5" />
                    {t("ui.map.verified", "Verificado")}
                  </span>
                )}
                <span className="rounded-full bg-black/70 px-2 py-0.5 font-mono text-[10px] text-zinc-200 backdrop-blur">
                  X:{props.x.toFixed(1)} Y:{props.y.toFixed(1)}
                </span>
              </div>
            </div>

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

            {/* External GTADB & Google Maps Quick Links */}
            {gtadbId && (
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`https://map.gtadb.org/#${gtadbId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-pink-400/50 hover:bg-pink-500/15 hover:text-white"
                >
                  <Globe className="size-3.5 text-pink-400" />
                  GTADB #{gtadbId}
                  <ExternalLink className="size-3 opacity-70" />
                </a>

                {googleMapsUrl ? (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-amber-400/50 hover:bg-amber-500/15 hover:text-white"
                  >
                    <Compass className="size-3.5 text-amber-400" />
                    Google Maps (FL)
                    <ExternalLink className="size-3 opacity-70" />
                  </a>
                ) : (
                  <a
                    href={`https://markers.gtadb.org/#C1,VI,${props.x.toFixed(3)},${props.y.toFixed(3)},4.000`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-sky-400/50 hover:bg-sky-500/15 hover:text-white"
                  >
                    <MapPin className="size-3.5 text-sky-400" />
                    Markers GTADB
                    <ExternalLink className="size-3 opacity-70" />
                  </a>
                )}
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

            {/* Lazy-Facade Video Guides */}
            <div className="flex flex-col gap-2.5 pt-1">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-zinc-200 uppercase">
                  <Sparkles className="size-3.5 text-pink-400" />
                  {t("ui.map.video_guides", "Guias em Vídeo — Como Chegar")}
                </h3>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                  {resolved?.videos?.length ?? props.videoCount}
                </span>
              </div>

              {resolved?.videos && resolved.videos.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {resolved.videos.map((video) => (
                    <VideoFacadeCard
                      key={video.id}
                      video={video}
                      providersConfig={providersConfig}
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
