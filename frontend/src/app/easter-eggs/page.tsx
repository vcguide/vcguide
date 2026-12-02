import type { Metadata } from "next";
import { EasterEggsClient } from "@/components/easter-eggs/EasterEggsClient";
import { loadEasterEggsPageData } from "@/services/seo/CatalogPageData";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Guias de Easter Eggs & Mistérios em Leonida — GTA 6",
  description:
    "Passos verificados, horários, clima, itens necessários e modo anti-spoiler para todos os Easter Eggs e mistérios do GTA 6.",
  canonicalPath: "/easter-eggs",
  keywords: [
    "easter eggs gta 6",
    "misterios leonida gta 6",
    "ovnis segredos vice city",
  ],
});

export default async function EasterEggsPage() {
  const data = await loadEasterEggsPageData();
  const jsonLd = buildCollectionJsonLd({
    path: "/easter-eggs",
    name: "Guias de Easter Eggs & Mistérios em Leonida — GTA 6",
    description:
      "Roteiros passo a passo com modo anti-spoiler para todos os mistérios, lendas e segredos de GTA 6.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Easter Eggs", path: "/easter-eggs" },
    ],
    items: data.guides.map((g) => ({
      name: g.titlePt,
      path: `/easter-eggs?categoria=${encodeURIComponent(g.categoryCode)}`,
      image: g.coverImageUrl,
    })),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <EasterEggsClient
        initialMeta={data.meta}
        initialGuides={data.guides}
      />
    </>
  );
}
