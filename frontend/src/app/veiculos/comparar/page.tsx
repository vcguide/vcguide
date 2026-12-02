import type { Metadata } from "next";
import { VehiclesClient } from "@/components/vehicles/VehiclesClient";
import { loadVehiclesPageData } from "@/services/seo/CatalogPageData";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Comparador de Veículos do GTA 6 — Velocidade, Aceleração & Dirigibilidade",
  description:
    "Compare até 3 veículos do GTA 6 lado a lado com barras de desempenho em mph, aceleração, curva, preço e spawns gratuitos no mapa.",
  canonicalPath: "/veiculos/comparar",
  keywords: [
    "comparar carros gta 6",
    "truffade thrax vs progen emerus",
    "comparativo velocidade veiculos gta 6",
  ],
});

export default async function VehicleComparePage() {
  const data = await loadVehiclesPageData();
  const topDefaults = data.vehicles.slice(0, 3).map((v) => v.slug);
  const jsonLd = buildCollectionJsonLd({
    path: "/veiculos/comparar",
    name: "Comparador de Veículos — GTA 6",
    description:
      "Ferramenta interativa para comparar velocidade máxima, aceleração, dirigibilidade e custo entre veículos do GTA 6.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Veículos", path: "/veiculos" },
      { name: "Comparar", path: "/veiculos/comparar" },
    ],
    items: data.vehicles.slice(0, 20).map((v) => ({
      name: `${v.manufacturer} ${v.modelName}`,
      path: `/veiculos?aba=compare&ids=${encodeURIComponent(v.slug)}`,
      image: v.imageUrl,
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
        initialViewMode="compare"
        initialCompareIds={topDefaults}
        basePath="/veiculos"
        seoHeading={{
          title: "Comparador de Veículos — GTA 6",
          subtitle:
            "Compare até 3 modelos lado a lado por velocidade em mph, aceleração, dirigibilidade e spawns gratuitos em Leonida.",
        }}
      />
    </>
  );
}
