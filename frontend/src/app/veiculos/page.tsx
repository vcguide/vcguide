import type { Metadata } from "next";
import { VehiclesClient } from "@/components/vehicles/VehiclesClient";
import { loadVehiclesPageData } from "@/services/seo/CatalogPageData";
import { buildCollectionJsonLd, buildStandardMetadata } from "@/utils/seoSchema";

export const metadata: Metadata = buildStandardMetadata({
  title: "Veículos, Spawns & Garagem em Leonida — GTA 6",
  description:
    "Lista completa de veículos únicos, spawns secretos no mapa, compatibilidade com WAiNK e Key Cloner e oficinas recomendadas no GTA 6.",
  canonicalPath: "/veiculos",
  keywords: [
    "veiculos gta 6",
    "carros secretos leonida",
    "spawns gta 6",
    "waink key cloner gta 6",
  ],
});

export default async function VehiclesPage() {
  const data = await loadVehiclesPageData();
  const jsonLd = buildCollectionJsonLd({
    path: "/veiculos",
    name: "Veículos, Spawns & Garagem em Leonida — GTA 6",
    description:
      "Catálogo completo de veículos de GTA 6 com estatísticas, spawns e compatibilidade WAiNK e Key Cloner.",
    breadcrumbs: [
      { name: "Mapa", path: "/" },
      { name: "Veículos", path: "/veiculos" },
    ],
    items: data.vehicles.map((v) => ({
      name: `${v.manufacturer} ${v.modelName}`,
      path: `/veiculos?vehicle=${encodeURIComponent(v.slug)}`,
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
      />
    </>
  );
}
