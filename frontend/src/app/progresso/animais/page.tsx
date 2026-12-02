import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressHubClient } from "@/components/progress/ProgressHubClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Fauna, Avistamentos, Caça & Pesca (255 Espécies) — GTA 6",
  description:
    "Compêndio completo com 255 animais de Leonida e 35 espécies de pesca em GTA 6: habitats, horários ativos e progresso 100%.",
  alternates: { canonical: "/progresso/animais" },
};

export default function ProgressoAnimaisPage() {
  const catalog = LocalConfigLoader.getProgressCatalog();

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0d0a1a] p-8 text-center text-sm text-white/70">
          Carregando compêndio da fauna...
        </div>
      }
    >
      <ProgressHubClient activeSubTab="wildlife" catalog={catalog} />
    </Suspense>
  );
}
