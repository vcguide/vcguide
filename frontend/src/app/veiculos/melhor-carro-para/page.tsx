import type { Metadata } from "next";
import { VehiclesClient } from "@/components/vehicles/VehiclesClient";
import { loadVehiclesPageData } from "@/services/seo/CatalogPageData";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Melhor Carro Para Cada Missão no GTA 6 — Top Rankings de Leonida",
  description:
    "Descubra o melhor carro do GTA 6 para velocidade máxima, pista, fuga policial, off-road em Grassrivers e melhor custo-benefício.",
  canonicalPath: "/veiculos/melhor-carro-para",
  keywords: [
    "melhor carro gta 6",
    "carro mais rapido gta 6",
    "melhor carro fuga offroad gta 6",
  ],
});

export default async function BestCarForPage() {
  const data = await loadVehiclesPageData();
  const scenarios = data.meta.bestCarFor ?? [];
  const jsonLd = buildCollectionJsonLd({
    path: "/veiculos/melhor-carro-para",
    name: "Melhor Carro Para Cada Cenário — GTA 6",
    description:
      "Rankings dos melhores carros de GTA 6 separados por categoria de uso.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Veículos", path: "/veiculos" },
      { name: "Melhor Carro Para", path: "/veiculos/melhor-carro-para" },
    ],
    items: scenarios.map((sc) => ({
      name: sc.titlePt,
      path: `/veiculos?aba=best&vehicle=${encodeURIComponent(sc.winnerVehicleSlug)}`,
    })),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <VehiclesClient
        initialMeta={data.meta}
        initialVehicles={data.vehicles}
        initialMapLocations={data.mapLocations}
        initialViewMode="best"
        basePath="/veiculos"
        seoHeading={{
          title: "Melhor Carro Para Cada Missão — GTA 6",
          subtitle:
            "Pódio atualizado com os melhores modelos em velocidade, pista, assaltos, trilhas e carros gratuitos de Leonida.",
        }}
      />
    </>
  );
}
