"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  KeyRound,
  LocateFixed,
  MapPin,
  Moon,
  Navigation,
  Pencil,
  Route,
  Share2,
  X,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import {
  AdminEntityEditorModal,
  type AdminEditorTarget,
} from "@/components/admin/AdminEntityEditorModal";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { PersonalNoteBox } from "@/components/common/PersonalNoteBox";
import { PinEasterEggGuideSection } from "@/components/map/pin-detail/PinEasterEggGuideSection";
import { PinNearbyList } from "@/components/map/pin-detail/PinNearbyList";
import { PinPhotoSection } from "@/components/map/pin-detail/PinPhotoSection";
import { PinStoreCatalogSection } from "@/components/map/pin-detail/PinStoreCatalogSection";
import { PinTipsSection } from "@/components/map/pin-detail/PinTipsSection";
import { PinVehiclesSection } from "@/components/map/pin-detail/PinVehiclesSection";
import { PinVideoSection } from "@/components/map/pin-detail/PinVideoSection";
import { AdSlot } from "@/components/monetization/AdSlot";
import { PinDetailSkeleton } from "@/components/skeletons/PinDetailSkeleton";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/context/TranslationContext";
import { resolvePinOpeningHours } from "@/data/openingHours";
import { ApiProblemError } from "@/services/api/HttpClient";
import { mapApi } from "@/services/api/clients";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";
import { canAdminEditClient } from "@/utils/staffPermissions";
import type {
  CategoryConfigItemDto,
  PinDetailDto,
  PinFeatureDto,
  PinTipDto,
  VideoProvidersConfigDto,
} from "@/types/config";

interface PinDetailDrawerProps {
  selectedFeature: PinFeatureDto | null;
  allPins?: PinFeatureDto[];
  categories?: CategoryConfigItemDto[];
  foundPinIds: number[];
  providersConfig: VideoProvidersConfigDto;
  pinRarityPercent?: number | null;
  totalRarityPlayers?: number;
  onClose: () => void;
  onFocusPin?: () => void;
  onToggleFound: (pinId: number) => void;
  onSelectPin?: (pin: PinFeatureDto) => void;
  onSelectNeighborhood?: (slug: string) => void;
  onAddToRoute?: (pinId: number) => void;
  onTracePinsRoute?: (pinIds: number[], label: string) => void;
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
  categories = [],
  foundPinIds,
  providersConfig,
  pinRarityPercent = null,
  totalRarityPlayers = 0,
  onClose,
  onFocusPin,
  onToggleFound,
  onSelectPin,
  onSelectNeighborhood,
  onAddToRoute,
  onTracePinsRoute,
  onOpenAuthModal,
  onNotify,
}: PinDetailDrawerProps) {
  const { language, t } = useTranslation();
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const authUser = useAuthStore((s) => s.user);
  const storedRole = useAuthStore((s) => s.role);
  const effectiveRole = storedRole ?? authUser?.role ?? null;
  const effectivePermissions = effectiveRole?.permissions ?? [];
  const canModerate = Boolean(
    isAuthenticated &&
      (canAdminEditClient(effectivePermissions, "tips:manage", effectiveRole) ||
        effectivePermissions.includes("videos:manage"))
  );
  const canAdminEditPin =
    isAuthenticated &&
    canAdminEditClient(effectivePermissions, "pins:manage", effectiveRole);

  const customPinPhotos = useMapStore((s) => s.customPinPhotos);

  const [minimized, setMinimized] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [photoKind, setPhotoKind] = useState<"ig" | "rl">("ig");
  const [adminEditTarget, setAdminEditTarget] =
    useState<AdminEditorTarget | null>(null);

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
  const [votedTipIds, setVotedTipIds] = useState<Set<number>>(() => new Set());
  const [votedVideoIds, setVotedVideoIds] = useState<Set<number>>(() => new Set());

  const isEn = language === "en-US";
  const categoryObj = categories.find(
    (c) => c.slug === selectedFeature?.properties.categorySlug
  );
  const categoryDisplayName =
    (isEn ? categoryObj?.nameEn : categoryObj?.namePt) ??
    selectedFeature?.properties.categoryNamePt ??
    "";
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

  const handleApiError = (err: unknown, fallback: string) => {
    if (err instanceof ApiProblemError && err.problem.status === 401) {
      onOpenAuthModal?.();
    }
    const normalized = ErrorMapper.normalize(err, t);
    onNotify?.("error", normalized.message || fallback);
  };

  const handleSubmitTip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug || !tipContentInput.trim()) return;
    if (!isAuthenticated) {
      onOpenAuthModal?.();
      return;
    }
    setIsSubmittingTip(true);
    try {
      await mapApi.submitPinTip(slug, tipContentInput.trim());
      setTipContentInput("");
      setShowTipForm(false);
      await queryClient.invalidateQueries({ queryKey: ["pin-tips", slug] });
      onNotify?.("success", t("pin.tip.created", "Dica publicada com sucesso."));
    } catch (err) {
      handleApiError(err, "Erro ao enviar dica.");
    } finally {
      setIsSubmittingTip(false);
    }
  };

  const handleToggleVoteTip = async (tipId: number) => {
    if (!isAuthenticated) {
      onOpenAuthModal?.();
      return;
    }
    try {
      if (votedTipIds.has(tipId)) {
        await mapApi.unvotePinTip(tipId);
        setVotedTipIds((prev) => {
          const next = new Set(prev);
          next.delete(tipId);
          return next;
        });
      } else {
        await mapApi.votePinTip(tipId);
        setVotedTipIds((prev) => new Set(prev).add(tipId));
      }
      await queryClient.invalidateQueries({ queryKey: ["pin-tips", slug] });
    } catch (err) {
      handleApiError(err, "Erro ao atualizar voto na dica.");
    }
  };

  const handleUpdateTip = async (tipId: number, content: string) => {
    if (!isAuthenticated) return;
    try {
      await mapApi.updatePinTip(tipId, content);
      await queryClient.invalidateQueries({ queryKey: ["pin-tips", slug] });
      onNotify?.("success", t("pin.tip.updated", "Dica atualizada com sucesso."));
    } catch (err) {
      handleApiError(err, "Erro ao atualizar dica.");
    }
  };

  const handleDeleteTip = async (tipId: number) => {
    if (!isAuthenticated) return;
    try {
      await mapApi.deletePinTip(tipId);
      await queryClient.invalidateQueries({ queryKey: ["pin-tips", slug] });
      onNotify?.("success", t("pin.tip.deleted", "Dica removida com sucesso."));
    } catch (err) {
      handleApiError(err, "Erro ao excluir dica.");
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
    categories,
  });

  const handleOpenPhotoEditor = () => {
    if (!isAuthenticated) {
      onOpenAuthModal?.();
      return;
    }
    setPhotoUrlInput("");
    setIsEditingPhoto((prev) => !prev);
  };

  const handleSubmitPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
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
        }
      );
      setPhotoUrlInput("");
      setIsEditingPhoto(false);
      await queryClient.invalidateQueries({
        queryKey: ["pin-detail", props.slug],
      });
      onNotify?.("success", res.message);
    } catch (err) {
      handleApiError(err, "Não foi possível enviar a foto.");
    } finally {
      setIsSavingPhoto(false);
    }
  };

  const handleSubmitVideoGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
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
        }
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
      handleApiError(err, "Erro ao enviar guia em vídeo.");
    } finally {
      setIsSubmittingVideo(false);
    }
  };

  const handleVoteVideo = async (videoId: number) => {
    if (!isAuthenticated) {
      onOpenAuthModal?.();
      return;
    }
    try {
      await mapApi.voteVideo(videoId);
      setVotedVideoIds((prev) => new Set(prev).add(videoId));
      await queryClient.invalidateQueries({
        queryKey: ["pin-detail", props.slug],
      });
      onNotify?.("success", t("video.voted.success", "Voto registrado!"));
    } catch (err) {
      handleApiError(err, "Não foi possível votar agora.");
    }
  };

  const handleUnvoteVideo = async (videoId: number) => {
    if (!isAuthenticated) return;
    try {
      await mapApi.unvoteVideo(videoId);
      setVotedVideoIds((prev) => {
        const next = new Set(prev);
        next.delete(videoId);
        return next;
      });
      await queryClient.invalidateQueries({
        queryKey: ["pin-detail", props.slug],
      });
      onNotify?.("info", t("video.unvoted.success", "Voto removido do guia."));
    } catch (err) {
      handleApiError(err, "Erro ao remover voto.");
    }
  };

  const handleDeleteVideo = async (videoId: number) => {
    if (!isAuthenticated) return;
    try {
      await mapApi.deleteVideo(videoId);
      await queryClient.invalidateQueries({
        queryKey: ["pin-detail", props.slug],
      });
      onNotify?.("success", t("video.deleted.success", "Guia em vídeo excluído."));
    } catch (err) {
      handleApiError(err, "Erro ao excluir guia em vídeo.");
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
    const text = isEn
      ? `Check out this spot in GTA 6 (${props.regionNamePt ?? "Leonida"}): ${title} — ${categoryDisplayName} #GTA6 #VCGuide`
      : `Olha esse local no GTA 6 (${props.regionNamePt ?? "Leonida"}): ${title} — ${categoryDisplayName} #GTA6 #VCGuide`;
    const intent = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`;
    window.open(intent, "_blank", "noopener,noreferrer");
    setShareOpen(false);
  };

  const handleShareInstagram = async () => {
    const shareUrl = getShareUrl();
    const caption = isEn
      ? `${title} (${props.regionNamePt ?? "Leonida"}) on GTA 6 Interactive Map & Guide 🌴\nExact location: ${shareUrl}\n#GTA6 #GTAVI #Leonida #VCGuide`
      : `${title} (${props.regionNamePt ?? "Leonida"}) no Guia & Mapa Interativo do GTA 6 🌴\nVeja a localização exata: ${shareUrl}\n#GTA6 #GTAVI #Leonida #VCGuide`;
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
      className="fixed inset-x-0 bottom-0 z-35 flex max-h-[72dvh] flex-col overflow-hidden rounded-t-2xl border-t border-white/20 bg-[#141026]/97 text-white shadow-2xl backdrop-blur-xl transition-all duration-200 md:absolute md:inset-x-auto md:top-3 md:right-3 md:bottom-auto md:max-h-[calc(100%-1.5rem)] md:w-[392px] md:rounded-lg md:border"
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
              {categoryDisplayName}
            </span>
            {(props.regionNamePt || props.neighborhoodNamePt) && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-white/60">
                <MapPin className="size-3 shrink-0 text-sky-300" />
                {props.regionNamePt && <span>{props.regionNamePt}</span>}
                {props.neighborhoodSlug && props.neighborhoodNamePt && (
                  <>
                    <span className="text-white/35">•</span>
                    <button
                      type="button"
                      onClick={() => onSelectNeighborhood?.(props.neighborhoodSlug!)}
                      className="cursor-pointer font-semibold text-pink-300 underline decoration-pink-400/40 underline-offset-2 transition hover:text-pink-200"
                    >
                      {props.neighborhoodNamePt}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onFocusPin && (
            <button
              type="button"
              onClick={onFocusPin}
              title={t("ui.map.center_on_pin", "Centralizar no mapa")}
              aria-label={t("ui.map.center_on_pin", "Centralizar no mapa")}
              className="cursor-pointer rounded-full border border-sky-400/35 bg-sky-500/15 p-1.5 text-sky-200 transition hover:bg-sky-400 hover:text-[#141026]"
            >
              <LocateFixed className="size-4" />
            </button>
          )}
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
            aria-label={t("ui.map.close_details", "Fechar detalhes")}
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
            <PinPhotoSection
              title={title}
              verified={props.verified}
              x={props.x}
              y={props.y}
              photoKind={photoKind}
              activePhotoUrl={activePhotoUrl}
              activePhotoAuthor={activePhotoAuthor}
              isEditingPhoto={isEditingPhoto}
              photoUrlInput={photoUrlInput}
              isSavingPhoto={isSavingPhoto}
              onSelectPhotoKind={(kind) => {
                setPhotoKind(kind);
                setIsEditingPhoto(false);
              }}
              onOpenEditor={handleOpenPhotoEditor}
              onCloseEditor={() => setIsEditingPhoto(false)}
              onChangePhotoUrl={setPhotoUrlInput}
              onSubmitPhoto={(e) => void handleSubmitPhoto(e)}
              onNotify={onNotify}
            />

            {/* Title (Always visible) + Opening Hours Badge + Description */}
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
              {totalRarityPlayers > 0 && pinRarityPercent !== null && (
                <div className="mt-1.5 ml-1.5 inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                  <span>
                    {pinRarityPercent < 2
                      ? t(
                          "ui.pin.rarity_ultra_rare",
                          "Menos de 2% dos jogadores encontraram isto"
                        )
                      : t(
                          "ui.pin.rarity_pct",
                          `${pinRarityPercent}% dos jogadores encontraram`,
                          { percent: pinRarityPercent }
                        )}
                  </span>
                </div>
              )}
              {!minimized && (resolved?.descriptionPt ?? props.descriptionPt) && (
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  {resolved?.descriptionPt ?? props.descriptionPt}
                </p>
              )}
            </div>

            {/* Primary Action Row */}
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

            {!minimized && (
              <>
                <PersonalNoteBox
                  targetType="pin"
                  targetSlug={props.slug}
                  targetTitle={title}
                  compact
                />

                {canAdminEditPin && (
                  <button
                    type="button"
                    onClick={() =>
                      setAdminEditTarget({
                        kind: "pin",
                        data: {
                          id: props.id,
                          slug: props.slug,
                          titlePt: resolved?.titlePt ?? props.titlePt,
                          titleEn: resolved?.titleEn ?? props.titleEn ?? null,
                          descriptionPt:
                            resolved?.descriptionPt ?? props.descriptionPt ?? null,
                          howToReachPt: resolved?.howToReachPt ?? null,
                          floridaRefPt: resolved?.floridaRefPt ?? null,
                          screenshotUrl: resolved?.screenshotUrl ?? null,
                          gamePhotoUrl: resolved?.gamePhotoUrl ?? null,
                          realPhotoUrl: resolved?.realPhotoUrl ?? null,
                          categorySlug: props.categorySlug,
                          regionSlug: props.regionSlug ?? null,
                          x: props.x,
                          y: props.y,
                          elevationHint: resolved?.elevationHint ?? "ground",
                          verified: props.verified,
                          status: "published",
                        },
                      })
                    }
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
                  >
                    <Pencil className="size-3.5" />
                    {t("ui.admin.edit_or_remove_pin", "Editar / Remover Pino (Admin)")}
                  </button>
                )}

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
                      {t("ui.pin.safe_code_title", "Senha do cofre")}
                    </div>
                    <p className="text-xs leading-relaxed text-white/85">
                      {t(
                        "ui.pin.safe_code_hint",
                        "Procure a senha anotada perto do cofre (bilhete ou prancheta no local)."
                      )}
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

                <PinStoreCatalogSection
                  pinSlug={props.slug}
                  categorySlug={props.categorySlug}
                  isAuthenticated={isAuthenticated}
                  onOpenAuthModal={onOpenAuthModal}
                  onNotify={onNotify}
                />

                <PinVehiclesSection
                  pinId={props.id}
                  pinSlug={props.slug}
                  categorySlug={props.categorySlug}
                  allPins={allPins}
                  isAuthenticated={isAuthenticated}
                  onSelectPin={onSelectPin}
                  onTracePinsRoute={onTracePinsRoute}
                  onOpenAuthModal={onOpenAuthModal}
                  onNotify={onNotify}
                />

                <PinEasterEggGuideSection
                  pinId={props.id}
                  pinSlug={props.slug}
                  categorySlug={props.categorySlug}
                  allPins={allPins}
                  isAuthenticated={isAuthenticated}
                  onSelectPin={onSelectPin}
                  onTracePinsRoute={onTracePinsRoute}
                  onOpenAuthModal={onOpenAuthModal}
                  onNotify={onNotify}
                />

                <PinNearbyList
                  nearbyPins={nearbyPins}
                  onSelectPin={onSelectPin}
                  onAddToRoute={onAddToRoute}
                />

                <PinVideoSection
                  videos={resolved?.videos ?? []}
                  fallbackCount={props.videoCount}
                  providersConfig={providersConfig}
                  canEditVideos={canModerate}
                  canDeleteVideos={canModerate}
                  votedVideoIds={votedVideoIds}
                  showForm={showVideoForm}
                  urlInput={videoUrlInput}
                  titleInput={videoTitleInput}
                  creatorInput={videoCreatorInput}
                  startSecInput={videoStartSecInput}
                  isSubmitting={isSubmittingVideo}
                  onToggleForm={() => {
                    if (!isAuthenticated) {
                      onOpenAuthModal?.();
                      return;
                    }
                    setShowVideoForm((prev) => !prev);
                  }}
                  onChangeUrl={setVideoUrlInput}
                  onChangeTitle={setVideoTitleInput}
                  onChangeCreator={setVideoCreatorInput}
                  onChangeStartSec={setVideoStartSecInput}
                  onSubmitVideo={(e) => void handleSubmitVideoGuide(e)}
                  onVoteVideo={handleVoteVideo}
                  onUnvoteVideo={handleUnvoteVideo}
                  onEditVideo={(video) =>
                    setAdminEditTarget({ kind: "video", data: video })
                  }
                  onDeleteVideo={handleDeleteVideo}
                />

                <PinTipsSection
                  tips={pinTips}
                  currentUsername={authUser?.username}
                  canModerate={canModerate}
                  votedTipIds={votedTipIds}
                  showForm={showTipForm}
                  contentInput={tipContentInput}
                  isSubmitting={isSubmittingTip}
                  onToggleForm={() => {
                    if (!isAuthenticated) {
                      onOpenAuthModal?.();
                      return;
                    }
                    setShowTipForm((prev) => !prev);
                  }}
                  onChangeContent={setTipContentInput}
                  onSubmitTip={(e) => void handleSubmitTip(e)}
                  onToggleVoteTip={(id) => void handleToggleVoteTip(id)}
                  onUpdateTip={handleUpdateTip}
                  onDeleteTip={handleDeleteTip}
                />
              </>
            )}

            <AdSlot slotKey="pin_drawer_bottom" className="mt-4" />
          </div>
        )}
      </div>

      <AdminEntityEditorModal
        target={adminEditTarget}
        isAuthenticated={isAuthenticated}
        onClose={() => setAdminEditTarget(null)}
        onSaved={async () => {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["pin-detail", props.slug] }),
            queryClient.invalidateQueries({ queryKey: ["public-pins"] }),
          ]);
        }}
        onDeleted={async () => {
          const wasPin = adminEditTarget?.kind === "pin";
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["pin-detail", props.slug] }),
            queryClient.invalidateQueries({ queryKey: ["public-pins"] }),
          ]);
          if (wasPin) {
            onClose();
          }
        }}
        onNotify={(kind, text) =>
          onNotify?.(kind === "err" ? "error" : "success", text)
        }
      />
    </aside>
  );
}
