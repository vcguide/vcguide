import type { Metadata } from "next";
import { VehiclesClient } from "@/components/vehicles/VehiclesClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import type { VehicleDto } from "@/types/catalog";
import type { ApiEnvelopeDto } from "@/types/config";

export const metadata: Metadata = {
  title: "Veículos, Spawns & Garagem em Leonida — GTA 6",
  description:
    "Lista completa de veículos únicos, spawns secretos no mapa, compatibilidade com WAiNK e Key Cloner e oficinas recomendadas.",
  alternates: { canonical: "/veiculos" },
};

export default async function VehiclesPage() {
  const fallback = LocalConfigLoader.buildFallbackVehiclesCatalog();

  const internalApi = (
    process.env.INTERNAL_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:3401"
  ).replace(/\/+$/, "");

  let liveVehicles: VehicleDto[] | null = null;
  try {
    const res = await fetch(`${internalApi}/v1/public/vehicles?limit=100`, {
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const json = (await res.json()) as ApiEnvelopeDto<{
        vehicles: VehicleDto[];
      }>;
      if (Array.isArray(json.data?.vehicles) && json.data.vehicles.length > 0) {
        liveVehicles = json.data.vehicles;
      }
    }
  } catch {
    /* Fallback to local JSON vehicles config */
  }

  return (
    <VehiclesClient
      initialMeta={fallback.meta}
      initialVehicles={liveVehicles ?? fallback.vehicles}
    />
  );
}
