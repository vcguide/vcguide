"use client";

import { BadgeCheck, Check, Plus, Search, Shirt, Trash2, X } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { MapPinSelect } from "@/components/common/MapPinSelect";
import { SocialMediaGalleryField } from "@/components/common/SocialMediaGalleryField";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { fashionApi } from "@/services/api/clients";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import type {
  CreateOutfitCustomItemPayload,
  FashionCharacterCode,
  FashionMetaDto,
  FashionSlotCode,
  OutfitDetailDto,
  StoreItemDto,
} from "@/types/catalog";

interface OutfitBuilderModalProps {
  open: boolean;
  meta: FashionMetaDto;
  items: StoreItemDto[];
  token: string;
  isStaffAutoApprove?: boolean;
  onClose: () => void;
  onCreated: (outfit: OutfitDetailDto) => void;
  onNotify?: (kind: "success" | "info" | "error", text: string) => void;
}

const STYLE_TAGS = [
  "streetwear",
  "beachwear",
  "luxury",
  "outback",
  "smart_casual",
  "nightlife",
];

export function OutfitBuilderModal({
  open,
  meta,
  items,
  token,
  isStaffAutoApprove = false,
  onClose,
  onCreated,
  onNotify,
}: OutfitBuilderModalProps) {
  const { language, t } = useTranslation();

  const [characterCode, setCharacterCode] =
    useState<FashionCharacterCode>("lucia");
  const [titlePt, setTitlePt] = useState("");
  const [styleTag, setStyleTag] = useState("streetwear");
  const [descriptionPt, setDescriptionPt] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [itemSearch, setItemSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [customItems, setCustomItems] = useState<CreateOutfitCustomItemPayload[]>([]);
  const [customPinSlug, setCustomPinSlug] = useState("");
  const [customSlotCode, setCustomSlotCode] = useState<FashionSlotCode>("top");
  const [customNamePt, setCustomNamePt] = useState("");
  const [customBrand, setCustomBrand] = useState("");
  const [customPriceUsd, setCustomPriceUsd] = useState("150");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (
        characterCode !== "unisex" &&
        item.characterCode !== characterCode &&
        item.characterCode !== "unisex"
      ) {
        return false;
      }
      if (!q) return true;
      const hay = `${item.namePt} ${item.nameEn ?? ""} ${item.brandName ?? ""} ${item.storePinTitlePt}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, characterCode, itemSearch]);

  const selectedItems = useMemo(
    () => items.filter((it) => selectedIds.includes(it.id)),
    [items, selectedIds]
  );

  const totalPiecesCount = selectedIds.length + customItems.length;

  const totalUsd = useMemo(
      () =>
  selectedItems.reduce((sum, it) => sum + Math.max(0, it.priceUsd), 0) +
    customItems.reduce((sum, it) => sum + Math.max(0, it.priceUsd), 0),
    [selectedItems, customItems]
  );

  const uniqueStoresCount = useMemo(
      () =>
  new Set([
    ...selectedItems.map((it) => it.storePinSlug),
    ...customItems.map((it) => it.storePinSlug),
  ]).size,
    [selectedItems, customItems]
  );

  if (!open) return null;

  const toggleItem = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length + customItems.length < 12
    ? [...prev, id]
    : prev
    );
};

const handleAddCustomPiece = () => {
  if (!customPinSlug || !customNamePt.trim() || totalPiecesCount >= 12) return;
  const parsedPrice = Math.max(0, Math.round(Number(customPriceUsd) || 0));
  setCustomItems((prev) => [
    ...prev,
    {
      storePinSlug: customPinSlug,
      slotCode: customSlotCode,
      namePt: customNamePt.trim(),
      brandName: customBrand.trim() || null,
      priceUsd: parsedPrice,
    },
  ]);
  setCustomNamePt("");
  setCustomBrand("");
};

const handleRemoveCustomPiece = (index: number) => {
  setCustomItems((prev) => prev.filter((_, idx) => idx !== index));
};

const slotLabel = (code: string) => {
  const found = meta.slots.find((s) => s.code === code);
  if (!found) return code;
  return language === "en-US" ? found.labelEn : found.labelPt;
};

const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!titlePt.trim() || totalPiecesCount === 0) return;

  setIsSubmitting(true);
  try {
    const created = await fashionApi.createOutfit(
      {
        characterCode,
        titlePt: titlePt.trim(),
        descriptionPt: descriptionPt.trim() || null,
        styleTag,
        coverImageUrl: imageUrls[0] ?? null,
        imageUrls,
        videoUrl: videoUrl.trim() || null,
        items: selectedIds.map((storeItemId) => ({ storeItemId })),
        customItems: customItems.length > 0 ? customItems : undefined,
      },
      token
    );
    telemetry.track({
      eventType: "outfit_created",
      metadata: {
        characterCode,
        styleTag,
        itemsCount: created.itemsCount,
        storesCount: created.shoppingStops.length,
      },
    });
    setTitlePt("");
    setDescriptionPt("");
    setImageUrls([]);
    setVideoUrl("");
    setSelectedIds([]);
    setCustomItems([]);
    onCreated(created);
    onClose();
    onNotify?.(
      created.status === "approved" ? "success" : "info",
      created.status === "approved"
        ? t("ui.social.posted_instant_notice", "Publicado imediatamente no catálogo de Leonida!")
        : t("ui.social.pending_review_notice", "Enviado! Seu post foi para a fila de moderação.")
    );
  } catch (err) {
    const normalized = ErrorMapper.normalize(err, t);
    onNotify?.("error", normalized.message);
  } finally {
    setIsSubmitting(false);
  }
};

return (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={t("ui.fashion.create_outfit", "Criar Outfit")}
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
  >
    <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-pink-400/35 bg-[#141026] text-white shadow-2xl">
      <div className="flex items-center justify-between border-b border-white/15 bg-gradient-to-r from-[#281644] to-[#141026] px-5 py-3.5">
        <h2 className="font-gta flex items-center gap-2 text-base font-extrabold tracking-wider text-white uppercase">
          <Shirt className="size-4 text-pink-400" />
          {t("ui.fashion.builder_title", "Construtor de Outfit de Leonida")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="cursor-pointer rounded-full border border-white/15 bg-white/5 p-1.5 text-white/70 hover:bg-white/15 hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="vice-scroll flex flex-1 flex-col gap-4 overflow-y-auto p-5"
      >
        {isStaffAutoApprove && (
          <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-200">
            <BadgeCheck className="size-3.5 text-emerald-400" />
            {t(
              "ui.social.staff_instant_badge",
              "Equipe: publicação imediata sem fila"
            )}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold tracking-wider text-white/70 uppercase">
              {t("ui.fashion.outfit_title_label", "Nome do Outfit")}
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={140}
              value={titlePt}
              onChange={(e) => setTitlePt(e.target.value)}
              placeholder={t(
                "ui.fashion.outfit_title_placeholder",
                "Ex: Ocean Drive Noturno"
              )}
              className="h-9 w-full rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/40 focus:border-pink-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold tracking-wider text-white/70 uppercase">
                {t("ui.fashion.character_label", "Personagem")}
              </label>
              <select
                value={characterCode}
                onChange={(e) =>
                  setCharacterCode(e.target.value as FashionCharacterCode)
                }
                className="h-9 w-full rounded border border-white/15 bg-black/50 px-2.5 text-xs text-white focus:border-pink-400 focus:outline-none"
              >
                {meta.characters.map((c) => (
                  <option key={c.code} value={c.code}>
                    {language === "en-US" ? c.labelEn : c.labelPt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold tracking-wider text-white/70 uppercase">
                {t("ui.fashion.style_label", "Estilo")}
              </label>
              <select
                value={styleTag}
                onChange={(e) => setStyleTag(e.target.value)}
                className="h-9 w-full rounded border border-white/15 bg-black/50 px-2.5 text-xs text-white focus:border-pink-400 focus:outline-none"
              >
                {STYLE_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-pink-400/25 bg-pink-500/5 p-3">
          <div className="mb-2 text-[11px] font-bold tracking-wider text-pink-200 uppercase">
            {t(
              "ui.fashion.photo_callout",
              "Fotos do Visual (recomendado para aparecer em destaque no Lookbook)"
            )}
          </div>
          <SocialMediaGalleryField
            imageUrls={imageUrls}
            onChangeImages={setImageUrls}
            videoUrl={videoUrl}
            onChangeVideoUrl={setVideoUrl}
            disabled={isSubmitting}
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold tracking-wider text-white/70 uppercase">
            {t("ui.fashion.description_label", "Descrição (opcional)")}
          </label>
          <textarea
            rows={2}
            maxLength={600}
            value={descriptionPt}
            onChange={(e) => setDescriptionPt(e.target.value)}
            placeholder={t(
              "ui.fashion.description_placeholder",
              "Conte onde usar esse visual ou dicas de combinação..."
            )}
            className="w-full rounded border border-white/15 bg-black/40 p-2.5 text-xs text-white placeholder:text-white/40 focus:border-pink-400 focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wider text-pink-300 uppercase">
              {t("ui.fashion.select_pieces_label", "Selecionar Peças das Lojas")} (
              {totalPiecesCount}/12)
            </span>
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-white/45" />
              <input
                type="text"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder={t(
                  "ui.fashion.search_pieces_placeholder",
                  "Filtrar peça ou loja..."
                )}
                className="h-8 w-full rounded border border-white/15 bg-black/40 pr-2.5 pl-8 text-xs text-white placeholder:text-white/40 focus:border-pink-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid max-h-56 gap-1.5 overflow-y-auto rounded border border-white/10 bg-black/25 p-2 sm:grid-cols-2">
            {filteredItems.map((item) => {
              const picked = selectedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={picked}
                  onClick={() => toggleItem(item.id)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded border px-2.5 py-2 text-left text-xs transition ${picked
                      ? "border-pink-400 bg-pink-500/20 text-white"
                      : "border-white/10 bg-white/[0.03] text-white/80 hover:border-white/25"
                    }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold">
                      {language === "en-US" && item.nameEn
                        ? item.nameEn
                        : item.namePt}
                    </div>
                    <div className="truncate text-[10px] text-white/55">
                      {slotLabel(item.slotCode)} • {item.storePinTitlePt}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold text-emerald-300">
                      ${item.priceUsd}
                    </span>
                    <span
                      className={`flex size-4 items-center justify-center rounded border ${picked
                          ? "border-pink-300 bg-pink-400 text-[#141026]"
                          : "border-white/25"
                        }`}
                    >
                      {picked ? (
                        <Check className="size-3" />
                      ) : (
                        <Plus className="size-3 text-white/50" />
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Purchased Pieces Builder */}
        <div className="space-y-3 rounded-lg border border-white/10 bg-black/30 p-3.5">
          <div className="text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
            {t(
              "ui.fashion.add_custom_piece",
              "Adicionar Peça Nova com Loja e Valor"
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <MapPinSelect
              value={customPinSlug}
              onChange={setCustomPinSlug}
              preferredCategories={["clothing-store", "footwear-store", "jewelry-store", "tattoo-parlor", "barbershop"]}
              placeholder={t(
                "ui.fashion.select_store_placeholder",
                "Selecione a loja no mapa..."
              )}
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-bold text-white/60 uppercase">
                  {t("ui.fashion.slot_label", "Slot")}
                </label>
                <select
                  value={customSlotCode}
                  onChange={(e) =>
                    setCustomSlotCode(e.target.value as FashionSlotCode)
                  }
                  className="h-9 w-full rounded border border-white/15 bg-black/50 px-2 text-xs text-white focus:border-pink-400 focus:outline-none"
                >
                  {meta.slots.map((s) => (
                    <option key={s.code} value={s.code}>
                      {language === "en-US" ? s.labelEn : s.labelPt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold text-white/60 uppercase">
                  {t("ui.fashion.price_label", "Valor ($ USD)")}
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={customPriceUsd}
                  onChange={(e) => setCustomPriceUsd(e.target.value)}
                  className="h-9 w-full rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white focus:border-pink-400 focus:outline-none"
                />
              </div>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_160px_auto]">
            <input
              type="text"
              value={customNamePt}
              onChange={(e) => setCustomNamePt(e.target.value)}
              placeholder={t(
                "ui.fashion.item_name_placeholder",
                "Nome da peça (ex: Camisa Tropical Ocean)"
              )}
              className="h-9 rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/40 focus:border-pink-400 focus:outline-none"
            />
            <input
              type="text"
              value={customBrand}
              onChange={(e) => setCustomBrand(e.target.value)}
              placeholder={t("ui.fashion.brand_placeholder", "Marca")}
              className="h-9 rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/40 focus:border-pink-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={
                !customPinSlug || !customNamePt.trim() || totalPiecesCount >= 12
              }
              onClick={handleAddCustomPiece}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded border border-cyan-400/40 bg-cyan-500/20 px-3 text-xs font-bold text-cyan-200 hover:bg-cyan-500/35 disabled:opacity-40"
            >
              <Plus className="size-3.5" />
              {t("ui.fashion.submit_item_btn", "Enviar Peça")}
            </button>
          </div>

          {customItems.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[10px] font-bold text-white/60 uppercase">
                {t(
                  "ui.fashion.custom_pieces_label",
                  "Peças personalizadas compradas"
                )}
              </div>
              <ul className="space-y-1">
                {customItems.map((ci, idx) => (
                  <li
                    key={`${ci.storePinSlug}-${ci.namePt}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate text-white">
                      <strong>{ci.namePt}</strong> • {slotLabel(ci.slotCode)} •{" "}
                      <span className="text-sky-200">{ci.storePinSlug}</span> •{" "}
                      <span className="font-mono text-emerald-300">
                        ${ci.priceUsd.toLocaleString("en-US")}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCustomPiece(idx)}
                      className="text-rose-300 hover:text-white"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-3">
          <div className="flex items-center gap-3 text-xs">
            <span className="rounded border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 font-mono font-bold text-emerald-300">
              ${totalUsd.toLocaleString("en-US")}
            </span>
            <span className="text-white/70">
              {uniqueStoresCount}{" "}
              {t("ui.fashion.stores_to_visit", "loja(s) no trajeto")}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded border border-white/15 px-3.5 py-2 text-xs font-semibold text-white/75 hover:bg-white/10"
            >
              {t("ui.pin.photo_cancel_btn", "Cancelar")}
            </button>
            <button
              type="submit"
              disabled={
                  isSubmitting || !titlePt.trim() || totalPiecesCount === 0
                }
            className="font-gta cursor-pointer rounded bg-pink-500 px-4 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow hover:bg-pink-400 disabled:opacity-45"
              >
            {isSubmitting
              ? t("ui.common.saving", "Salvando...")
              : t("ui.fashion.publish_outfit_btn", "Publicar Outfit")}
          </button>
        </div>
    </div>
  </form>
      </div >
    </div >
  );
}
