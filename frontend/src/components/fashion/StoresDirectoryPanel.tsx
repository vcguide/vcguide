"use client";

import {
  ChevronDown,
  ChevronUp,
  MapPin,
  RotateCcw,
  Search,
  Shirt,
  Store,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import type {
  FashionMetaDto,
  FashionStoreLocationDto,
  StoreItemDto,
} from "@/types/catalog";

interface StoresDirectoryPanelProps {
  storeLocations: FashionStoreLocationDto[];
  approvedItems: StoreItemDto[];
  storeMetas: FashionMetaDto["stores"];
}

type StoreCategoryFilter = "all" | "clothing" | "footwear" | "salons" | "tattoos";

const CATEGORY_LABELS: Record<
  Exclude<StoreCategoryFilter, "all">,
  { pt: string; en: string; cls: string }
> = {
  clothing: {
    pt: "Roupas",
    en: "Clothing",
    cls: "border-pink-400/35 bg-pink-500/15 text-pink-200",
  },
  footwear: {
    pt: "Calçados",
    en: "Footwear",
    cls: "border-sky-400/35 bg-sky-500/15 text-sky-200",
  },
  salons: {
    pt: "Salões & Cabelo",
    en: "Salons & Hair",
    cls: "border-purple-400/35 bg-purple-500/15 text-purple-200",
  },
  tattoos: {
    pt: "Tatuagens",
    en: "Tattoos",
    cls: "border-amber-400/35 bg-amber-500/15 text-amber-200",
  },
};

export function StoresDirectoryPanel({
  storeLocations,
  approvedItems,
  storeMetas,
}: StoresDirectoryPanelProps) {
  const { language, t } = useTranslation();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<StoreCategoryFilter>("all");
  const [regionFilter, setRegionFilter] = useState<string>("all");
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);

  const metaByPinSlug = useMemo(
    () => new Map(storeMetas.map((m) => [m.pinSlug, m])),
    [storeMetas]
  );

  const itemsByStoreSlug = useMemo(() => {
    const map = new Map<string, StoreItemDto[]>();
    for (const item of approvedItems) {
      const list = map.get(item.storePinSlug) ?? [];
      list.push(item);
      map.set(item.storePinSlug, list);
    }
    return map;
  }, [approvedItems]);

  const availableRegions = useMemo(() => {
    const map = new Map<string, string>();
    for (const store of storeLocations) {
      if (store.regionSlug) {
        map.set(store.regionSlug, store.regionNamePt ?? store.regionSlug);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [storeLocations]);

  const countsByCategory = useMemo(() => {
    const counts: Record<StoreCategoryFilter, number> = {
      all: storeLocations.length,
      clothing: 0,
      footwear: 0,
      salons: 0,
      tattoos: 0,
    };
    for (const s of storeLocations) {
      counts[s.categorySlug] = (counts[s.categorySlug] ?? 0) + 1;
    }
    return counts;
  }, [storeLocations]);

  const filteredStores = useMemo(() => {
    const q = query.trim().toLowerCase();
    return storeLocations.filter((store) => {
      if (category !== "all" && store.categorySlug !== category) return false;
      if (regionFilter !== "all" && store.regionSlug !== regionFilter) return false;
      if (q) {
        const meta = metaByPinSlug.get(store.slug);
        const hay = `${store.titlePt} ${store.titleEn ?? ""} ${store.regionNamePt ?? ""} ${store.descriptionPt ?? ""} ${meta?.specialtyPt ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [storeLocations, category, regionFilter, query, metaByPinSlug]);

  const hasFilters = Boolean(query.trim()) || category !== "all" || regionFilter !== "all";

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-xl border border-white/15 bg-[#141026]/80 p-4 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/45" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                "ui.fashion.search_stores_placeholder",
                "Buscar loja por nome, bairro ou região de Leonida..."
              )}
              className="h-9 w-full rounded border border-white/15 bg-black/40 pr-3 pl-9 text-xs text-white placeholder:text-white/40 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            aria-label={t("ui.fashion.filter_region", "Filtrar por região")}
            className="h-9 rounded border border-white/15 bg-black/50 px-3 text-xs text-white focus:border-sky-400 focus:outline-none"
          >
            <option value="all">
              {t("ui.fashion.all_regions", "Todas as regiões")}
            </option>
            {availableRegions.map(([slug, name]) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("all");
                setRegionFilter("all");
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white/80 hover:bg-white/15"
            >
              <RotateCcw className="size-3.5" />
              {t("ui.common.clear_filters", "Limpar")}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "clothing", "footwear", "salons", "tattoos"] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${
                  category === cat
                    ? "bg-sky-400 text-[#141026]"
                    : "border border-white/15 bg-white/5 text-white/75 hover:text-white"
                }`}
              >
                {cat === "all"
                  ? t("ui.fashion.all_stores", "Todas")
                  : language === "en-US"
                    ? CATEGORY_LABELS[cat].en
                    : CATEGORY_LABELS[cat].pt}{" "}
                ({countsByCategory[cat]})
              </button>
            )
          )}
        </div>
      </div>

      {filteredStores.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#141026]/65 p-8 text-center text-xs text-white/65">
          {language === "en-US"
            ? "No stores matched your current filters."
            : "Nenhuma loja encontrada com os filtros atuais."}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredStores.map((store) => {
            const catMeta = CATEGORY_LABELS[store.categorySlug];
            const brandMeta = metaByPinSlug.get(store.slug);
            const storeItems = itemsByStoreSlug.get(store.slug) ?? [];
            const isExpanded = expandedSlug === store.slug;

            return (
              <article
                key={store.slug}
                className="flex flex-col gap-3 rounded-xl border border-white/15 bg-[#141026]/85 p-4 shadow-lg backdrop-blur-md transition hover:border-sky-400/45"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${catMeta.cls}`}
                      >
                        {language === "en-US" ? catMeta.en : catMeta.pt}
                      </span>
                      {store.regionNamePt && (
                        <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-white/75">
                          {store.regionNamePt}
                        </span>
                      )}
                    </div>
                    <h3 className="font-gta flex items-center gap-1.5 text-base font-extrabold tracking-wide text-white uppercase">
                      <Store className="size-4 shrink-0 text-sky-300" />
                      <span className="truncate">{store.titlePt}</span>
                    </h3>
                  </div>

                  <span className="shrink-0 rounded border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[10px] text-white/55">
                    {Math.round(store.x)}, {Math.round(store.y)}
                  </span>
                </div>

                {(brandMeta?.specialtyPt || store.descriptionPt) && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-white/70">
                    {language === "en-US" && brandMeta?.specialtyEn
                      ? brandMeta.specialtyEn
                      : (brandMeta?.specialtyPt ?? store.descriptionPt)}
                  </p>
                )}

                {storeItems.length > 0 && isExpanded && (
                  <div className="rounded-lg border border-white/10 bg-black/35 p-2.5">
                    <div className="mb-1.5 text-[10px] font-bold tracking-wider text-pink-300 uppercase">
                      {language === "en-US"
                        ? `Registered items at this store (${storeItems.length})`
                        : `Peças registradas nesta loja (${storeItems.length})`}
                    </div>
                    <ul className="flex flex-col gap-1">
                      {storeItems.slice(0, 6).map((piece) => (
                        <li
                          key={piece.id}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="truncate text-white/85">
                            {language === "en-US" && piece.nameEn
                              ? piece.nameEn
                              : piece.namePt}
                          </span>
                          <span className="shrink-0 font-mono font-bold text-emerald-300">
                            ${piece.priceUsd.toLocaleString("en-US")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                  {storeItems.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSlug(isExpanded ? null : store.slug)
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-pink-400/30 bg-pink-500/10 px-2.5 py-1 text-[11px] font-bold text-pink-200 hover:bg-pink-500/20"
                    >
                      <Shirt className="size-3" />
                      {storeItems.length}{" "}
                      {language === "en-US"
                        ? storeItems.length === 1
                          ? "item"
                          : "items"
                        : storeItems.length === 1
                          ? "peça"
                          : "peças"}
                      {isExpanded ? (
                        <ChevronUp className="size-3" />
                      ) : (
                        <ChevronDown className="size-3" />
                      )}
                    </button>
                  ) : (
                    <span className="text-[11px] text-white/45">
                      {t("ui.fashion.store_on_map", "Localização verificada no mapa")}
                    </span>
                  )}

                  <Link
                    href={`/?pin=${encodeURIComponent(store.slug)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/35"
                  >
                    <MapPin className="size-3.5 text-sky-300" />
                    {t("ui.fashion.go_to_store_map", "Ir para a loja no mapa")}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
