import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Coleções de Veículos & Destaques de Garagem — GTA 6",
  description:
    "Acompanhe 43 coleções de veículos de GTA 6 por classe e modelos raros integrados à garagem e ao mapa de Leonida.",
  canonicalPath: "/progresso/colecoes-veiculos",
  keywords: [
    "colecoes de veiculos gta 6",
    "garagem 100 gta 6",
    "carros raros leonida",
  ],
});

export default function ProgressoColecoesVeiculosPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();

  const jsonLd = buildCollectionJsonLd({
    path: "/progresso/colecoes-veiculos",
    name: "Coleções de Veículos & Destaques — GTA 6",
    description:
      "Coleções completas de veículos por classe e raridade em Leonida.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Progresso 100%", path: "/progresso" },
      { name: "Coleções de Veículos", path: "/progresso/colecoes-veiculos" },
    ],
    items: catalog.vehicleCollections.map((c) => ({
      name: c.titlePt,
      path: `/veiculos/classe/${encodeURIComponent(c.vehicleClass)}`,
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
            Carregando coleções de veículos...
          </div>
        }
      >
        <ProgressHubClient activeSubTab="vehicles" catalog={catalog} />
      </Suspense>
    </>
  );
}
