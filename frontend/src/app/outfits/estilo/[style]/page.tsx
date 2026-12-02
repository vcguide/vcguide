import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OutfitsClient } from "@/components/fashion/OutfitsClient";
import {
  getDistinctOutfitStyleTags,
  getStyleTagDisplayMeta,
  loadOutfitsPageData,
} from "@/services/seo/CatalogPageData";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

interface OutfitStylePageProps {
  params: Promise<{ style: string }>;
}

export function generateStaticParams(): Array<{ style: string }> {
  return getDistinctOutfitStyleTags().map((style) => ({ style }));
}

export async function generateMetadata({
  params,
}: OutfitStylePageProps): Promise<Metadata> {
  const { style } = await params;
  const normalized = decodeURIComponent(style).toLowerCase();
  const validStyles = getDistinctOutfitStyleTags();
  if (!validStyles.includes(normalized)) {
    return { title: "Estilo de outfit não encontrado" };
  }

  const display = getStyleTagDisplayMeta(normalized);
  return buildStandardMetadata({
    title: `Outfits Estilo ${display.labelPt} no GTA 6 — Leonida`,
    description: display.descriptionPt,
    canonicalPath: `/outfits/estilo/${encodeURIComponent(display.tag)}`,
    keywords: [
      `outfits ${display.tag} gta 6`,
      `roupas ${display.labelPt.toLowerCase()} gta 6`,
      "lucia e jason outfits",
      "lojas vice city",
    ],
  });
}

export default async function OutfitStylePage({ params }: OutfitStylePageProps) {
  const { style } = await params;
  const normalized = decodeURIComponent(style).toLowerCase();
  const validStyles = getDistinctOutfitStyleTags();
  if (!validStyles.includes(normalized)) notFound();

  const display = getStyleTagDisplayMeta(normalized);
  const data = await loadOutfitsPageData({
    styles: [display.tag],
  });

  const pagePath = `/outfits/estilo/${encodeURIComponent(display.tag)}`;
  const jsonLd = buildCollectionJsonLd({
    path: pagePath,
    name: `Outfits Estilo ${display.labelPt} — GTA 6`,
    description: display.descriptionPt,
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Outfits", path: "/outfits" },
      { name: display.labelPt, path: pagePath },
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
        initialStyles={[display.tag]}
        basePath="/outfits"
        seoHeading={{
          title: `Outfits ${display.labelPt} — GTA 6`,
          subtitle: `${display.descriptionPt} (${data.totalCount} combinações disponíveis)`,
        }}
      />
    </>
  );
}
