import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Desafios & Combate, Pilotagem e Sobrevivência — GTA 6",
  description:
    "Acompanhe todos os 80 desafios de GTA 6 em 8 categorias com contadores de progresso e locais recomendados no mapa.",
  alternates: { canonical: "/progresso/desafios" },
};

export default function ProgressoDesafiosPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0d0a1a] p-8 text-center text-sm text-white/70">
          Carregando desafios...
        </div>
      }
    >
      <ProgressHubClient activeSubTab="challenges" catalog={catalog} />
    </Suspense>
  );
}
