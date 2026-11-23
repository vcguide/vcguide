import type { Metadata } from "next";
import { CheatsClient } from "@/components/cheats/CheatsClient";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Códigos de Trapaça (Cheats) PS5 e Xbox Series X|S",
  description:
    "Sequências oficiais de códigos de trapaça do GTA 6 em português para PlayStation 5 e Xbox Series X|S.",
};

export default function CheatsPage() {
  const seed = LocalConfigLoader.getCheatsSeedConfig();
  const initialCheats = seed.cheats.map((c, idx) => ({
    id: idx + 1,
    ...c,
  }));

  return <CheatsClient initialCheats={initialCheats} />;
}
