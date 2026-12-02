import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Colecionáveis & Rastreador de 100% — GTA 6",
  description:
    "Todos os 20 conjuntos colecionáveis de Leonida em GTA 6 sincronizados com seu checklist no mapa interativo.",
  canonicalPath: "/progresso/colecionaveis",
  keywords: [
    "colecionaveis gta 6",
    "mapa colecionaveis leonida",
    "rastreador 100 gta 6",
  ],
});

export default function ProgressoColecionaveisPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();
  const collectiblePinIdsByCategory =
    LocalConfigLoader.getCollectiblePinIdsByCategory();

  const jsonLd = buildCollectionJsonLd({
    path: "/progresso/colecionaveis",
    name: "Colecionáveis & Rastreador de 100% — GTA 6",
    description:
      "Conjuntos colecionáveis de GTA 6 sincronizados em tempo real com o mapa interativo.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Progresso 100%", path: "/progresso" },
      { name: "Colecionáveis", path: "/progresso/colecionaveis" },
    ],
    items: catalog.collectibleSets.map((s) => ({
      name: s.titlePt,
      path: `/?c=${encodeURIComponent(s.categorySlug)}`,
    })),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0d0a1a] p-8 text-center text-sm text-white/70">
            Carregando colecionáveis...
          </div>
        }
      >
        <ProgressHubClient
          activeSubTab="collectibles"
          catalog={catalog}
          collectiblePinIdsByCategory={collectiblePinIdsByCategory}
        />
      </Suspense>
    </>
  );
}
