import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Troféus, Platina & Conquistas Perdíveis — GTA 6",
  description:
    "Guia de todos os 55 troféus e conquistas de GTA 6 com filtro anti-spoilers, alertas de troféus perdíveis e links no mapa.",
  alternates: { canonical: "/progresso/trofeus" },
};

export default function ProgressoTrofeusPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0d0a1a] p-8 text-center text-sm text-white/70">
          Carregando troféus...
        </div>
      }
    >
      <ProgressHubClient activeSubTab="trophies" catalog={catalog} />
    </Suspense>
  );
}
