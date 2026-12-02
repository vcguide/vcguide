import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Progresso 100%, Missões Perdíveis & Checklist — GTA 6",
  description:
    "Checklist interativo de 100% de conclusão em GTA 6 (Leonida): 35 objetivos principais, missões perdíveis por capítulo e extras com links no mapa.",
  alternates: { canonical: "/progresso" },
};

export default function ProgressoPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();
  const totalTrackablePins = LocalConfigLoader.getPinsSeedConfig().pins.filter(
    (p) => p.isTrackable !== false
  ).length;

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0d0a1a] p-8 text-center text-sm text-white/70">
          Carregando guia de progresso...
        </div>
      }
    >
      <ProgressHubClient
        activeSubTab="checklist"
        catalog={catalog}
        totalTrackablePins={totalTrackablePins}
      />
    </Suspense>
  );
}
