"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Plus, Shirt, Sparkles, Tag } from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { fashionApi } from "@/services/api/clients";
import { ApiProblemError } from "@/services/api/HttpClient";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import type { FashionCharacterCode, FashionSlotCode, StoreItemDto } from "@/types/catalog";

const FASHION_STORE_CATEGORIES = new Set([
  "clothing",
  "footwear",
  "salons",
  "tattoos",
]);

interface PinStoreCatalogSectionProps {
  pinSlug: string;
  categorySlug: string;
  isAuthenticated: boolean;
  onOpenAuthModal?: () => void;
  onNotify?: (kind: "success" | "info" | "error", text: string) => void;
}

export function PinStoreCatalogSection({
  pinSlug,
  categorySlug,
  isAuthenticated,
  onOpenAuthModal,
  onNotify,
}: PinStoreCatalogSectionProps) {
  const { language, t } = useTranslation();
  const queryClient = useQueryClient();
  const isFashionStore = FASHION_STORE_CATEGORIES.has(categorySlug);

  const [characterFilter, setCharacterFilter] = useState<
    "all" | FashionCharacterCode
  >("all");
  const [slotFilter, setSlotFilter] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);

  const [nameInput, setNameInput] = useState("");
  const [brandInput, setBrandInput] = useState("");
  const [priceInput, setPriceInput] = useState("120");
  const [colorInput, setColorInput] = useState("");
  const [charInput, setCharInput] = useState<FashionCharacterCode>("unisex");
  const [slotInput, setSlotInput] = useState<FashionSlotCode>(
    categorySlug === "footwear"
      ? "footwear"
      : categorySlug === "salons"
        ? "hair"
        : categorySlug === "tattoos"
          ? "tattoo"
          : "top"
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const trackedPinRef = useRef<string | null>(null);

  const { data: fashionMeta } = useQuery({
    queryKey: ["fashion-config"],
    queryFn: () => fashionApi.getConfig(),
    enabled: isFashionStore,
    staleTime: 10 * 60 * 1000,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["pin-store-items", pinSlug],
    queryFn: async () => {
      try {
        return await fashionApi.listStoreItemsByPin(pinSlug);
      } catch (err) {
        if (err instanceof ApiProblemError && err.problem.status === 404) {
          return { storePinSlug: pinSlug, items: [] as StoreItemDto[], totalCount: 0 };
        }
        throw err;
      }
    },
    enabled: isFashionStore && Boolean(pinSlug),
    retry: 0,
  });

  useEffect(() => {
    if (isFashionStore && data && trackedPinRef.current !== pinSlug) {
      trackedPinRef.current = pinSlug;
      telemetry.track({
        eventType: "store_catalog_view",
        pinSlug,
        categorySlug,
        metadata: { itemsCount: data.items.length },
      });
    }
  }, [isFashionStore, data, pinSlug, categorySlug]);

  const items = useMemo(() => data?.items ?? [], [data]);

  const availableSlots = useMemo(() => {
    const codes = Array.from(new Set(items.map((item) => item.slotCode)));
    return codes;
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (
        characterFilter !== "all" &&
        item.characterCode !== characterFilter &&
        item.characterCode !== "unisex"
      ) {
        return false;
      }
      if (slotFilter !== "all" && item.slotCode !== slotFilter) {
        return false;
      }
      return true;
    });
  }, [items, characterFilter, slotFilter]);

  if (!isFashionStore) return null;

  const slotLabel = (code: string) => {
    const found = fashionMeta?.slots.find((s) => s.code === code);
    if (!found) return code;
    return language === "en-US" ? found.labelEn : found.labelPt;
  };

  const handleSubmitItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onOpenAuthModal?.();
      return;
    }
    if (!nameInput.trim()) return;

    setIsSubmitting(true);
    try {
      const created = await fashionApi.submitStoreItem(
        {
          storePinSlug: pinSlug,
          characterCode: charInput,
          slotCode: slotInput,
          namePt: nameInput.trim(),
          brandName: brandInput.trim() || null,
          priceUsd: Math.max(0, Number(priceInput) || 0),
          colorNamePt: colorInput.trim() || null,
        }
      );
      telemetry.track({
        eventType: "store_item_submitted",
        pinSlug,
        categorySlug,
        metadata: { slotCode: slotInput, status: created.status },
      });
      setNameInput("");
      setBrandInput("");
      setColorInput("");
      setShowForm(false);
      await queryClient.invalidateQueries({
        queryKey: ["pin-store-items", pinSlug],
      });
      onNotify?.(
        "success",
        created.status === "approved"
          ? t("fashion.item.created", "Peça adicionada ao catálogo da loja.")
          : t(
              "ui.fashion.item_pending_notice",
              "Peça enviada para revisão da moderação!"
            )
      );
    } catch (err) {
      if (err instanceof ApiProblemError && err.problem.status === 401) {
        onOpenAuthModal?.();
      }
      const normalized = ErrorMapper.normalize(err, t);
      onNotify?.("error", normalized.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded border border-pink-400/25 bg-pink-500/[0.04] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="font-gta flex items-center gap-1.5 text-xs font-bold tracking-wider text-pink-300 uppercase">
          <Shirt className="size-3.5" />
          {t("ui.fashion.store_catalog", "Catálogo da Loja")}
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/85">
            {items.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            href="/outfits"
            className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-pink-200 transition hover:bg-white/15"
          >
            {t("nav.outfits", "Outfits")}
          </Link>
          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                onOpenAuthModal?.();
                return;
              }
              setShowForm((prev) => !prev);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-pink-400/35 bg-pink-500/15 px-2 py-0.5 text-[10px] font-bold text-pink-200 transition hover:bg-pink-400/30"
          >
            <Plus className="size-3" />
            {showForm
              ? t("ui.pin.photo_cancel_btn", "Cancelar")
              : t("ui.fashion.suggest_item", "Sugerir Peça")}
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => void handleSubmitItem(e)}
          className="mb-3 flex flex-col gap-2 rounded border border-pink-400/30 bg-[#141026]/95 p-2.5"
        >
          <input
            type="text"
            required
            minLength={2}
            maxLength={140}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={t(
              "ui.fashion.item_name_placeholder",
              "Nome da peça (ex: Camisa Tropical Ocean)"
            )}
            className="w-full rounded border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-pink-400 focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={charInput}
              onChange={(e) =>
                setCharInput(e.target.value as FashionCharacterCode)
              }
              aria-label={t("ui.fashion.character_label", "Personagem")}
              className="rounded border border-white/15 bg-black/50 px-2 py-1 text-xs text-white focus:border-pink-400 focus:outline-none"
            >
              <option value="unisex">{t("ui.fashion.char_unisex", "Unissex")}</option>
              <option value="lucia">Lucia</option>
              <option value="jason">Jason</option>
            </select>

            <select
              value={slotInput}
              onChange={(e) => setSlotInput(e.target.value as FashionSlotCode)}
              aria-label={t("ui.fashion.slot_label", "Slot")}
              className="rounded border border-white/15 bg-black/50 px-2 py-1 text-xs text-white focus:border-pink-400 focus:outline-none"
            >
              {(fashionMeta?.slots ?? [
                { code: "top", labelPt: "Camisas & Tops", labelEn: "Tops" },
                { code: "outerwear", labelPt: "Jaquetas", labelEn: "Outerwear" },
                { code: "bottom", labelPt: "Calças & Shorts", labelEn: "Bottoms" },
                { code: "footwear", labelPt: "Calçados", labelEn: "Footwear" },
                { code: "head", labelPt: "Cabeça & Bonés", labelEn: "Headwear" },
                { code: "eyewear", labelPt: "Óculos", labelEn: "Eyewear" },
                { code: "accessory", labelPt: "Acessórios", labelEn: "Accessories" },
                { code: "hair", labelPt: "Cabelo", labelEn: "Hair" },
                { code: "tattoo", labelPt: "Tatuagens", labelEn: "Tattoos" },
              ]).map((s) => (
                <option key={s.code} value={s.code}>
                  {language === "en-US" ? s.labelEn : s.labelPt}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="text"
              maxLength={80}
              value={brandInput}
              onChange={(e) => setBrandInput(e.target.value)}
              placeholder={t("ui.fashion.brand_placeholder", "Marca")}
              className="rounded border border-white/15 bg-black/40 px-2 py-1 text-xs text-white placeholder:text-white/40 focus:border-pink-400 focus:outline-none"
            />
            <input
              type="text"
              maxLength={60}
              value={colorInput}
              onChange={(e) => setColorInput(e.target.value)}
              placeholder={t("ui.fashion.color_placeholder", "Cor")}
              className="rounded border border-white/15 bg-black/40 px-2 py-1 text-xs text-white placeholder:text-white/40 focus:border-pink-400 focus:outline-none"
            />
            <input
              type="number"
              min={0}
              max={1000000}
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              placeholder="USD"
              className="rounded border border-white/15 bg-black/40 px-2 py-1 text-xs text-white placeholder:text-white/40 focus:border-pink-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="font-gta h-8 cursor-pointer rounded bg-pink-500 text-xs font-extrabold tracking-wider text-white uppercase shadow hover:bg-pink-400 disabled:opacity-50"
          >
            {isSubmitting
              ? t("ui.common.saving", "Salvando...")
              : t("ui.fashion.submit_item_btn", "Enviar Peça")}
          </button>
        </form>
      )}

      {/* Character filter pills */}
      <div className="mb-2 flex flex-wrap gap-1">
        {(["all", "lucia", "jason", "unisex"] as const).map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setCharacterFilter(code)}
            className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-bold uppercase transition ${
              characterFilter === code
                ? "bg-pink-500 text-white"
                : "border border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
            }`}
          >
            {code === "all"
              ? t("ui.fashion.all_characters", "Todos")
              : code}
          </button>
        ))}
      </div>

      {/* Slot filter pills */}
      {availableSlots.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setSlotFilter("all")}
            className={`cursor-pointer rounded px-2 py-0.5 text-[10px] font-medium transition ${
              slotFilter === "all"
                ? "bg-white/20 text-white"
                : "bg-white/5 text-white/60 hover:text-white"
            }`}
          >
            {t("ui.fashion.all_slots", "Todas as peças")}
          </button>
          {availableSlots.map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => setSlotFilter(slot)}
              className={`cursor-pointer rounded px-2 py-0.5 text-[10px] font-medium transition ${
                slotFilter === slot
                  ? "bg-white/20 text-white"
                  : "bg-white/5 text-white/60 hover:text-white"
              }`}
            >
              {slotLabel(slot)}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="py-2 text-center text-[11px] text-white/55">
          {t("ui.common.loading", "Carregando...")}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded border border-dashed border-white/10 bg-black/20 p-2.5 text-center text-[11px] text-white/60">
          <Sparkles className="mx-auto mb-1 size-3.5 text-pink-300/80" />
          {t(
            "ui.fashion.empty_store_catalog",
            "Nenhuma peça catalogada nesta loja ainda. Seja o primeiro a sugerir!"
          )}
        </div>
      ) : (
        <ul className="flex max-h-56 flex-col gap-1.5 overflow-y-auto pr-0.5">
          {filteredItems.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 rounded border border-white/10 bg-black/30 px-2.5 py-2 text-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-semibold text-white">
                    {language === "en-US" && item.nameEn ? item.nameEn : item.namePt}
                  </span>
                  {item.verified && (
                    <CheckCircle2 className="size-3 shrink-0 text-emerald-400" />
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-white/60">
                  <span className="inline-flex items-center gap-0.5 text-pink-300">
                    <Tag className="size-2.5" />
                    {slotLabel(item.slotCode)}
                  </span>
                  <span>•</span>
                  <span className="uppercase">{item.characterCode}</span>
                  {(item.colorNamePt || item.colorNameEn) && (
                    <>
                      <span>•</span>
                      <span>
                        {language === "en-US" && item.colorNameEn
                          ? item.colorNameEn
                          : item.colorNamePt}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <span className="shrink-0 rounded border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                ${item.priceUsd.toLocaleString("en-US")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
