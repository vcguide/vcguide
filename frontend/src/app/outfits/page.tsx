import type { Metadata } from "next";
import { OutfitsClient } from "@/components/fashion/OutfitsClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import type { FashionStoreLocationDto, OutfitDetailDto } from "@/types/catalog";
import type { ApiEnvelopeDto } from "@/types/config";

export const metadata: Metadata = {
  title: "Outfits & Lojas de Roupas em Leonida — GTA 6",
  description:
    "Explore e monte outfits completos para Lucia Caminos e Jason Duval com preços in-game e rotas de compras diretas no mapa de Leonida.",
  alternates: { canonical: "/outfits" },
};

const STORE_CATEGORY_SET = new Set([
  "clothing",
  "footwear",
  "salons",
  "tattoos",
]);

export default async function OutfitsPage() {
  const fallback = LocalConfigLoader.buildFallbackFashionCatalog();
  const regions = LocalConfigLoader.getRegionsConfig().regions;
  const regionNameBySlug = new Map(regions.map((r) => [r.slug, r.namePt]));
  const storeLocations: FashionStoreLocationDto[] =
    LocalConfigLoader.getPinsSeedConfig()
      .pins.filter((p) => STORE_CATEGORY_SET.has(p.categorySlug))
      .map((p) => ({
        slug: p.slug,
        titlePt: p.titlePt,
        titleEn: p.titleEn ?? null,
        categorySlug: p.categorySlug as FashionStoreLocationDto["categorySlug"],
        regionSlug: p.regionSlug ?? null,
        regionNamePt: p.regionSlug ? (regionNameBySlug.get(p.regionSlug) ?? null) : null,
        x: p.x,
        y: p.y,
        descriptionPt: p.descriptionPt ?? null,
        gamePhotoUrl: p.gamePhotoUrl ?? p.screenshotUrl ?? null,
      }));

  const internalApi = (
    process.env.INTERNAL_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:3401"
  ).replace(/\/+$/, "");

  let liveOutfits: OutfitDetailDto[] | null = null;
  let liveTotalCount: number | null = null;
  try {
    const res = await fetch(`${internalApi}/v1/public/outfits?limit=24&page=1`, {
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const json = (await res.json()) as ApiEnvelopeDto<{
        outfits: OutfitDetailDto[];
        totalCount?: number;
        pagination?: { totalItems?: number };
      }>;
      if (Array.isArray(json.data?.outfits) && json.data.outfits.length > 0) {
        const fallbackBySlug = new Map(fallback.outfits.map((o) => [o.slug, o]));
        liveOutfits = json.data.outfits.map((o) => ({
          ...o,
          items: o.items ?? fallbackBySlug.get(o.slug)?.items ?? [],
          shoppingStops:
            o.shoppingStops ??
            fallbackBySlug.get(o.slug)?.shoppingStops ??
            [],
        }));
        liveTotalCount =
          json.data.pagination?.totalItems ??
          json.data.totalCount ??
          fallback.outfits.length;
      }
    }
  } catch {
    /* Fallback cleanly to LocalConfigLoader JSON catalog during build/SSR */
  }

  const initialStyleTags = Array.from(
    new Set(fallback.outfits.map((o) => o.styleTag))
  );

  return (
    <OutfitsClient
      initialMeta={fallback.meta}
      initialItems={fallback.items}
      initialOutfits={liveOutfits ?? fallback.outfits.slice(0, 24)}
      initialTotalCount={liveTotalCount ?? fallback.outfits.length}
      initialStyleTags={initialStyleTags}
      initialStoreLocations={storeLocations}
    />
  );
}
