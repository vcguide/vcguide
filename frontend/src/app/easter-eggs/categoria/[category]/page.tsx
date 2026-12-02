import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EasterEggsClient } from "@/components/easter-eggs/EasterEggsClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { loadEasterEggsPageData } from "@/services/seo/CatalogPageData";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

interface EasterEggCategoryPageProps {
  params: Promise<{ category: string }>;
}

export function generateStaticParams(): Array<{ category: string }> {
  const meta = LocalConfigLoader.buildFallbackEasterEggsCatalog().meta;
  return meta.categories.map((cat) => ({ category: cat.code }));
}

export async function generateMetadata({
  params,
}: EasterEggCategoryPageProps): Promise<Metadata> {
  const { category } = await params;
  const normalized = decodeURIComponent(category).toLowerCase();
  const meta = LocalConfigLoader.buildFallbackEasterEggsCatalog().meta;
  const cat = meta.categories.find((c) => c.code === normalized);
  if (!cat) {
    return { title: "Categoria de Easter Eggs não encontrada" };
  }

  return buildStandardMetadata({
    title: `${cat.labelPt} no GTA 6 — Guias de Easter Eggs de Leonida`,
    description: `Passo a passo completo para descobrir todos os segredos de ${cat.labelPt} no mapa do GTA 6 com horários, clima e modo anti-spoiler.`,
    canonicalPath: `/easter-eggs/categoria/${encodeURIComponent(cat.code)}`,
    keywords: [
      `${cat.labelPt.toLowerCase()} gta 6`,
      "easter eggs leonida",
      "misterios vice city gta 6",
    ],
  });
}

export default async function EasterEggCategoryPage({
  params,
}: EasterEggCategoryPageProps) {
  const { category } = await params;
  const normalized = decodeURIComponent(category).toLowerCase();
  const data = await loadEasterEggsPageData();
  const cat = data.meta.categories.find((c) => c.code === normalized);
  if (!cat) notFound();

  const matchingGuides = data.guides.filter((g) => g.categoryCode === cat.code);
  const pagePath = `/easter-eggs/categoria/${encodeURIComponent(cat.code)}`;
  const jsonLd = buildCollectionJsonLd({
    path: pagePath,
    name: `${cat.labelPt} — Easter Eggs GTA 6`,
    description: `Todos os guias da categoria ${cat.labelPt} em Leonida.`,
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Easter Eggs", path: "/easter-eggs" },
      { name: cat.labelPt, path: pagePath },
    ],
    items: matchingGuides.map((g) => ({
      name: g.titlePt,
      path: `/easter-eggs?categoria=${encodeURIComponent(cat.code)}`,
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
        initialCategories={[cat.code]}
        basePath="/easter-eggs"
        seoHeading={{
          title: `${cat.labelPt} — Easter Eggs GTA 6`,
          subtitle: `Roteiros detalhados para desvendar ${matchingGuides.length} segredo(s) da categoria ${cat.labelPt} com proteção anti-spoilers.`,
        }}
      />
    </>
  );
}
