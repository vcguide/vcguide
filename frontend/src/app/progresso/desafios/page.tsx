import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Desafios & Combate, Pilotagem e Sobrevivência — GTA 6",
  description:
    "Acompanhe todos os 80 desafios de GTA 6 em 8 categorias com contadores de progresso e locais recomendados no mapa.",
  canonicalPath: "/progresso/desafios",
  keywords: [
    "desafios gta 6",
    "combate pilotagem gta 6",
    "progresso 100 desafios",
  ],
});

export default function ProgressoDesafiosPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();

  const jsonLd = buildCollectionJsonLd({
    path: "/progresso/desafios",
    name: "Desafios de Leonida — GTA 6",
    description:
      "80 desafios oficiais em 8 categorias para completar o progresso no GTA 6.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Progresso 100%", path: "/progresso" },
      { name: "Desafios", path: "/progresso/desafios" },
    ],
    items: catalog.challenges.map((c) => ({
      name: c.titlePt,
      path: `/progresso/desafios?categoria=${encodeURIComponent(c.categoryCode)}`,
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
            Carregando desafios...
          </div>
        }
      >
        <ProgressHubClient activeSubTab="challenges" catalog={catalog} />
      </Suspense>
    </>
  );
}
