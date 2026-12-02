"use client";

import {
  BadgeCheck,
  Bookmark,
  Camera,
  Heart,
  Loader2,
  MapPin,
  Pencil,
  Route,
  Shirt,
  Store,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { CatalogMediaCarousel } from "@/components/common/CatalogMediaCarousel";
import { PersonalNoteBox } from "@/components/common/PersonalNoteBox";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { useTranslation } from "@/context/TranslationContext";
import type {
  FashionCharacterCode,
  OutfitDetailDto,
  OutfitSummaryDto,
} from "@/types/catalog";

interface OutfitDetailModalProps {
  outfit: OutfitSummaryDto | null;
  detail?: OutfitDetailDto | null;
  loadingDetail?: boolean;
  isLiked: boolean;
  isSaved: boolean;
  canAdminEdit: boolean;
  characterColor: (code: FashionCharacterCode) => string;
  slotLabel: (code: string) => string;
  onClose: () => void;
  onToggleVote: (slug: string) => void;
  onToggleSave: (slug: string) => void;
  onAdminEdit: (outfit: OutfitSummaryDto) => void;
}

export function OutfitDetailModal({
  outfit,
  detail,
  loadingDetail = false,
  isLiked,
  isSaved,
  canAdminEdit,
  characterColor,
  slotLabel,
  onClose,
  onToggleVote,
  onToggleSave,
  onAdminEdit,
}: OutfitDetailModalProps) {
  const { language, t } = useTranslation();

  useEffect(() => {
    if (!outfit) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [outfit, onClose]);

  const activeOutfit = detail ?? outfit;

  const uniqueStores = useMemo(() => {
    if (!detail?.items) return [];
    const seen = new Map<
      string,
      { storePinSlug: string; storePinTitlePt: string; count: number; subtotal: number }
    >();
    for (const item of detail.items) {
      const existing = seen.get(item.storePinSlug);
      if (existing) {
        existing.count += 1;
        existing.subtotal += item.priceUsd;
      } else {
        seen.set(item.storePinSlug, {
          storePinSlug: item.storePinSlug,
          storePinTitlePt: item.storePinTitlePt,
          count: 1,
          subtotal: item.priceUsd,
        });
      }
    }
    return Array.from(seen.values());
  }, [detail]);

  if (!outfit || !activeOutfit) return null;

  const title =
    language === "en-US" && activeOutfit.titleEn
      ? activeOutfit.titleEn
      : activeOutfit.titlePt;
  const desc =
    language === "en-US" && activeOutfit.descriptionEn
      ? activeOutfit.descriptionEn
      : activeOutfit.descriptionPt;
  const hasMedia = Boolean(
    activeOutfit.coverImageUrl ||
      (activeOutfit.imageUrls && activeOutfit.imageUrls.length > 0) ||
      activeOutfit.videoUrl
  );
  const routeHref =
    activeOutfit.storePinSlugs.length > 0
      ? `/?routeSlugs=${encodeURIComponent(
          activeOutfit.storePinSlugs.join(",")
        )}&routeLabel=${encodeURIComponent(title)}`
      : "/";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-pink-400/30 bg-[#141026] text-white shadow-2xl md:grid md:grid-cols-[minmax(280px,380px)_1fr]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("ui.common.close", "Fechar")}
          className="absolute top-3 right-3 z-30 inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/70 text-white/85 backdrop-blur-md transition hover:bg-black hover:text-white"
        >
          <X className="size-4" />
        </button>

        {/* Left: Visual Lookbook Media */}
        <div className="relative bg-[#0c0918] md:border-r md:border-white/10">
          {hasMedia ? (
            <CatalogMediaCarousel
              title={title}
              primaryImageUrl={activeOutfit.coverImageUrl}
              imageUrls={activeOutfit.imageUrls}
              videoUrl={activeOutfit.videoUrl}
              aspectClass="aspect-[4/3] md:aspect-auto md:h-full md:min-h-[420px]"
            />
          ) : (
            <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_top_right,rgba(236,72,153,0.22),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(6,182,212,0.18),transparent_55%)] p-6 text-center md:h-full md:min-h-[420px]">
              <div className="flex size-16 items-center justify-center rounded-2xl border border-pink-400/35 bg-pink-500/15 text-pink-200 shadow-lg">
                <Shirt className="size-8" />
              </div>
              <div className="space-y-1">
                <p className="font-gta text-sm font-extrabold tracking-wider text-white uppercase">
                  {title}
                </p>
                <p className="max-w-[230px] text-[11px] leading-relaxed text-white/60">
                  {t(
                    "ui.fashion.no_photo_placeholder",
                    "Visual catalogado sem screenshot do jogo ainda."
                  )}
                </p>
              </div>
              {canAdminEdit && (
                <button
                  type="button"
                  onClick={() => onAdminEdit(activeOutfit)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/20 px-3.5 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-500/30"
                >
                  <Camera className="size-3.5" />
                  {t("ui.admin.add_photo_btn", "Adicionar foto / vídeo (Admin)")}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Info, Store Locations, Pieces & Notes */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5 sm:p-6">
          <div className="pr-8">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#141026] uppercase"
                style={{
                  backgroundColor: characterColor(activeOutfit.characterCode),
                }}
              >
                {activeOutfit.characterCode}
              </span>
              <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white/80 uppercase">
                {activeOutfit.styleTag}
              </span>
              {activeOutfit.verified && (
                <BadgeCheck className="size-4 text-emerald-400" />
              )}
              <span className="rounded border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-300">
                ${activeOutfit.totalPriceUsd.toLocaleString("en-US")}
              </span>
            </div>

            <h2 className="font-gta text-2xl font-extrabold tracking-wide text-white uppercase">
              {title}
            </h2>

            {activeOutfit.authorUsername && (
              <p className="mt-0.5 text-xs text-white/55">
                {t("ui.social.author_prefix", "por")} @{activeOutfit.authorUsername}
              </p>
            )}

            {desc && (
              <p className="mt-2.5 text-xs leading-relaxed text-white/80">
                {desc}
              </p>
            )}
          </div>

          {/* Interactive Actions Bar */}
          <div className="flex flex-wrap items-center gap-2 border-y border-white/10 py-3">
            <button
              type="button"
              aria-pressed={isLiked}
              onClick={() => onToggleVote(activeOutfit.slug)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                isLiked
                  ? "border-pink-400/60 bg-pink-500/25 text-pink-200"
                  : "border-white/15 bg-white/5 text-pink-300 hover:bg-pink-500/15"
              }`}
            >
              <Heart className={`size-3.5 ${isLiked ? "fill-current" : ""}`} />
              <span>{activeOutfit.votesCount}</span>
              <span className="hidden sm:inline">
                {isLiked ? t("ui.common.liked", "Curtido") : t("ui.common.like", "Gostei")}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={isSaved}
              onClick={() => onToggleSave(activeOutfit.slug)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                isSaved
                  ? "border-amber-400/55 bg-amber-500/20 text-amber-200"
                  : "border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
              }`}
            >
              <Bookmark className={`size-3.5 ${isSaved ? "fill-current" : ""}`} />
              <span>{activeOutfit.savesCount}</span>
              <span className="hidden sm:inline">
                {isSaved ? t("ui.common.saved", "Salvo") : t("ui.common.save", "Salvar")}
              </span>
            </button>

            <Link
              href={routeHref}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/30"
            >
              <Route className="size-3.5" />
              {t("ui.fashion.plot_shopping_route", "Traçar rota de compras")}
            </Link>

            <ShareFilterLinkButton
              label={t("ui.common.copy_link", "Copiar link")}
              copiedLabel={t("ui.common.link_copied", "Link copiado!")}
              onBuildUrl={() => {
                if (typeof window === "undefined") return "";
                const url = new URL(window.location.href);
                url.searchParams.set("outfit", activeOutfit.slug);
                return url.toString();
              }}
            />

            {canAdminEdit && (
              <button
                type="button"
                onClick={() => onAdminEdit(activeOutfit)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Pencil className="size-3.5" />
                {t("ui.admin.edit_or_remove", "Editar / Remover")}
              </button>
            )}
          </div>

          {/* Stores Quick Navigation */}
          {uniqueStores.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-sky-300 uppercase">
                <Store className="size-3.5" />
                {t("ui.fashion.stores_to_visit", "Lojas para visitar no mapa")} (
                {uniqueStores.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {uniqueStores.map((store) => (
                  <Link
                    key={store.storePinSlug}
                    href={`/?pin=${encodeURIComponent(store.storePinSlug)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-100 transition hover:border-sky-300 hover:bg-sky-500/25"
                  >
                    <MapPin className="size-3 text-sky-300" />
                    <span>{store.storePinTitlePt}</span>
                    <span className="font-mono text-[10px] text-emerald-300">
                      ${store.subtotal.toLocaleString("en-US")}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Complete Item Breakdown with Direct Map Pin per Piece */}
          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold tracking-wider text-pink-300 uppercase">
              <span>
                {t("ui.fashion.pieces_breakdown", "Peças deste Outfit")} (
                {detail?.items.length ?? activeOutfit.itemsCount})
              </span>
              {loadingDetail && (
                <Loader2 className="size-3.5 animate-spin text-pink-300" />
              )}
            </div>

            {loadingDetail && !detail?.items ? (
              <div className="rounded-lg border border-white/10 bg-black/30 p-4 text-center text-xs text-white/60">
                Carregando lista completa de peças e lojas...
              </div>
            ) : detail?.items && detail.items.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {detail.items.map((piece) => (
                  <li
                    key={piece.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/35 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-pink-500/20 px-1.5 py-0.5 text-[10px] font-bold text-pink-200 uppercase">
                          {slotLabel(piece.slotCode)}
                        </span>
                        <span className="truncate font-bold text-white">
                          {language === "en-US" && piece.nameEn
                            ? piece.nameEn
                            : piece.namePt}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-white/65">
                        {piece.brandName && <span>{piece.brandName}</span>}
                        {piece.colorNamePt && <span>• {piece.colorNamePt}</span>}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-emerald-300">
                        ${piece.priceUsd.toLocaleString("en-US")}
                      </span>
                      <Link
                        href={`/?pin=${encodeURIComponent(piece.storePinSlug)}`}
                        className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/30"
                      >
                        <MapPin className="size-3" />
                        {piece.storePinTitlePt}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-lg border border-dashed border-white/15 bg-black/25 p-3 text-xs text-white/60">
                Nenhuma peça detalhada cadastrada neste outfit.
              </div>
            )}
          </div>

          {/* Private Personal Note */}
          <PersonalNoteBox
            targetType="outfit"
            targetSlug={activeOutfit.slug}
            targetTitle={title}
            compact
          />
        </div>
      </div>
    </div>
  );
}
