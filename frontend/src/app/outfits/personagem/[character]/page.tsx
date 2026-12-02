import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OutfitsClient } from "@/components/fashion/OutfitsClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { loadOutfitsPageData } from "@/services/seo/CatalogPageData";
import type { FashionCharacterCode } from "@/types/catalog";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

interface OutfitCharacterPageProps {
  params: Promise<{ character: string }>;
}

export function generateStaticParams(): Array<{ character: string }> {
  const meta = LocalConfigLoader.buildFallbackFashionCatalog().meta;
  return meta.characters.map((ch) => ({ character: ch.code }));
}

export async function generateMetadata({
  params,
}: OutfitCharacterPageProps): Promise<Metadata> {
  const { character } = await params;
  const normalized = decodeURIComponent(character).toLowerCase();
  const meta = LocalConfigLoader.buildFallbackFashionCatalog().meta;
  const charMeta = meta.characters.find((c) => c.code === normalized);
  if (!charMeta) {
    return { title: "Outfits por personagem não encontrados" };
  }

  const label = charMeta.labelPt;
  return buildStandardMetadata({
    title: `Outfits para ${label} no GTA 6 — Lookbook & Lojas de Leonida`,
    description: `Melhores combinações de roupas, preços por loja e rotas no mapa para ${label} no GTA 6 em Leonida e Vice City.`,
    canonicalPath: `/outfits/personagem/${encodeURIComponent(charMeta.code)}`,
    keywords: [
      `outfits ${label} gta 6`,
      `roupas ${charMeta.code} gta 6`,
      "lojas de roupas leonida",
      "vc guide outfits",
    ],
  });
}

export default async function OutfitCharacterPage({
  params,
}: OutfitCharacterPageProps) {
  const { character } = await params;
  const normalized = decodeURIComponent(character).toLowerCase();
  const fallbackMeta = LocalConfigLoader.buildFallbackFashionCatalog().meta;
  const charMeta = fallbackMeta.characters.find((c) => c.code === normalized);
  if (!charMeta) notFound();

  const data = await loadOutfitsPageData({
    characters: [charMeta.code as FashionCharacterCode],
  });

  const pagePath = `/outfits/personagem/${encodeURIComponent(charMeta.code)}`;
  const jsonLd = buildCollectionJsonLd({
    path: pagePath,
    name: `Outfits para ${charMeta.labelPt} — GTA 6`,
    description: `Catálogo completo de outfits e lojas para ${charMeta.labelPt} em Leonida.`,
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Outfits", path: "/outfits" },
      { name: charMeta.labelPt, path: pagePath },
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
        initialCharacters={[charMeta.code as FashionCharacterCode]}
        basePath="/outfits"
        seoHeading={{
          title: `Outfits para ${charMeta.labelPt} — Leonida`,
          subtitle: `Explore ${data.totalCount} combinações oficiais e da comunidade para ${charMeta.labelPt} com preços, peças por loja e rotas no mapa.`,
        }}
      />
    </>
  );
}
