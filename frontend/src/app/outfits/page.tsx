import type { Metadata } from "next";
import { OutfitsClient } from "@/components/fashion/OutfitsClient";
import { loadOutfitsPageData } from "@/services/seo/CatalogPageData";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Outfits & Lojas de Roupas em Leonida — GTA 6",
  description:
    "Explore e monte outfits completos para Lucia Caminos e Jason Duval com preços in-game, peças por loja e rotas de compras diretas no mapa de Leonida.",
  canonicalPath: "/outfits",
  keywords: [
    "outfits gta 6",
    "roupas lucia gta 6",
    "roupas jason gta 6",
    "lojas de roupas leonida",
    "vc guide outfits",
  ],
});

export default async function OutfitsPage() {
  const data = await loadOutfitsPageData();
  const jsonLd = buildCollectionJsonLd({
    path: "/outfits",
    name: "Outfits & Lojas de Roupas em Leonida — GTA 6",
    description:
      "Catálogo completo de visuais, peças de vestuário e lojas de Leonida para Lucia e Jason em GTA 6.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Outfits", path: "/outfits" },
    ],
    items: data.outfits.map((o) => ({
      name: o.titlePt,
      path: `/outfits?outfit=${encodeURIComponent(o.slug)}`,
      image: o.coverImageUrl,
    })),
    totalItemsCount: data.totalCount,
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <OutfitsClient
        initialMeta={data.meta}
        initialItems={data.items}
        initialOutfits={data.outfits}
        initialTotalCount={data.totalCount}
        initialStyleTags={data.styleTags}
        initialStoreLocations={data.storeLocations}
      />
    </>
  );
}
