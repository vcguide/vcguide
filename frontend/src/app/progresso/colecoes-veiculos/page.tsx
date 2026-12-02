import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Coleções de Veículos & Destaques de Garagem — GTA 6",
  description:
    "Acompanhe 43 coleções de veículos de GTA 6 por classe e modelos raros integrados à garagem e ao mapa de Leonida.",
  alternates: { canonical: "/progresso/colecoes-veiculos" },
};

export default function ProgressoColecoesVeiculosPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0d0a1a] p-8 text-center text-sm text-white/70">
          Carregando coleções de veículos...
        </div>
      }
    >
      <ProgressHubClient activeSubTab="vehicles" catalog={catalog} />
    </Suspense>
  );
}
