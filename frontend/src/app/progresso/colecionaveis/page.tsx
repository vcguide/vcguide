import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Colecionáveis & Rastreador de 100% — GTA 6",
  description:
    "Todos os 20 conjuntos colecionáveis de Leonida em GTA 6 sincronizados com seu checklist no mapa interativo.",
  alternates: { canonical: "/progresso/colecionaveis" },
};

export default function ProgressoColecionaveisPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();
  const collectiblePinIdsByCategory =
    LocalConfigLoader.getCollectiblePinIdsByCategory();

  return (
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
  );
}
