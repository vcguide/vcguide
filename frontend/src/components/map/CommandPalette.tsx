"use client";

import {
  Compass,
  Gamepad2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { AssetIcon } from "@/components/assets/AssetIcon";
import { useTranslation } from "@/context/TranslationContext";
import type {
  CategoryConfigItemDto,
  PinFeatureDto,
  RegionConfigItemDto,
} from "@/types/config";

interface CommandPaletteProps {
  open: boolean;
  allPins: PinFeatureDto[];
  categories: CategoryConfigItemDto[];
  regions: RegionConfigItemDto[];
  onClose: () => void;
  onSelectPin: (pin: PinFeatureDto) => void;
  onAddPinToRoute: (pinId: number) => void;
  onJumpRegion: (region: RegionConfigItemDto) => void;
  onFocusCategory: (categorySlug: string) => void;
}

function normalize(val: string): string {
  return val
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function CommandPalette({
  open,
  allPins,
  categories,
  regions,
  onClose,
  onSelectPin,
  onAddPinToRoute,
  onJumpRegion,
  onFocusCategory,
}: CommandPaletteProps) {
  const { language, t } = useTranslation();
  const [query, setQuery] = useState("");

  const qNorm = useMemo(() => normalize(query), [query]);

  const matchedRegions = useMemo(() => {
    if (!qNorm) return regions.slice(0, 4);
    return regions
      .filter((r) => normalize(`${r.namePt} ${r.nameEn}`).includes(qNorm))
      .slice(0, 4);
  }, [qNorm, regions]);

  const matchedCategories = useMemo(() => {
    if (!qNorm) return categories.slice(0, 5);
    return categories
      .filter((c) => normalize(`${c.namePt} ${c.nameEn} ${c.groupLabelPt}`).includes(qNorm))
      .slice(0, 5);
  }, [qNorm, categories]);

  const matchedPins = useMemo(() => {
    if (qNorm.length < 2) return [];
    const hits: PinFeatureDto[] = [];
    for (const pin of allPins) {
      const p = pin.properties;
      const hay = normalize(
        `${p.titlePt} ${p.titleEn ?? ""} ${p.categoryNamePt} ${p.regionNamePt ?? ""}`
      );
      if (hay.includes(qNorm)) {
        hits.push(pin);
        if (hits.length >= 10) break;
      }
    }
    return hits;
  }, [qNorm, allPins]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Busca rápida"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[72dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 text-zinc-100 shadow-2xl">
        {/* Search Input */}
        <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
          <Search className="size-4 shrink-0 text-pink-400" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              "ui.map.search_placeholder",
              "Pesquise locais, bairros, categorias..."
            )}
            className="h-7 flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="hidden rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Grouped Results */}
        <div className="vice-scroll flex flex-1 flex-col gap-4 overflow-y-auto p-3.5">
          {matchedPins.length > 0 && (
            <section>
              <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                <MapPin className="size-3 text-pink-400" />
                Locais ({matchedPins.length})
              </div>
              <div className="flex flex-col gap-1">
                {matchedPins.map((pin) => (
                  <div
                    key={pin.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2 transition hover:bg-white/[0.08]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPin(pin);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                    >
                      <AssetIcon iconKey={pin.properties.iconKey} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">
                          {pin.properties.titlePt}
                        </div>
                        <div className="truncate text-[10px] text-zinc-400">
                          {pin.properties.categoryNamePt}
                          {pin.properties.regionNamePt
                            ? ` • ${pin.properties.regionNamePt}`
                            : ""}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onAddPinToRoute(pin.id);
                        onClose();
                      }}
                      title="Adicionar à rota"
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30"
                    >
                      <Plus className="size-3" />
                      Rota
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {matchedRegions.length > 0 && (
            <section>
              <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                <Compass className="size-3 text-amber-400" />
                Regiões
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {matchedRegions.map((reg) => (
                  <button
                    key={reg.slug}
                    type="button"
                    onClick={() => {
                      onJumpRegion(reg);
                      onClose();
                    }}
                    className="cursor-pointer rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left text-xs font-semibold text-zinc-200 transition hover:border-pink-400/40 hover:bg-pink-500/15 hover:text-white"
                  >
                    {language === "en-US" ? reg.nameEn : reg.namePt}
                  </button>
                ))}
              </div>
            </section>
          )}

          {matchedCategories.length > 0 && (
            <section>
              <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                <Sparkles className="size-3 text-fuchsia-400" />
                Categorias
              </div>
              <div className="flex flex-wrap gap-1.5">
                {matchedCategories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => {
                      onFocusCategory(cat.slug);
                      onClose();
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-pink-400/50 hover:bg-pink-500/20 hover:text-white"
                  >
                    <AssetIcon iconKey={cat.iconKey} size="sm" />
                    {language === "en-US" ? cat.nameEn : cat.namePt}
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="border-t border-white/10 pt-2">
            <Link
              href="/codigos"
              onClick={onClose}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
            >
              <span className="inline-flex items-center gap-2">
                <Gamepad2 className="size-4 text-amber-400" />
                Códigos de Trapaça (PS5 & Xbox Series X|S)
              </span>
              <span className="text-[10px] text-zinc-400">/codigos</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
