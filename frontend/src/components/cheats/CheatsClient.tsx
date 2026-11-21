"use client";

import { ArrowLeft, Check, Copy, Gamepad2, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { CheatCodeDto } from "@/types/config";

interface CheatsClientProps {
  initialCheats: CheatCodeDto[];
}

const CATEGORIES = [
  { id: "all", label: "Todos" },
  { id: "player", label: "Personagem" },
  { id: "weapons", label: "Armas" },
  { id: "vehicles", label: "Veículos" },
  { id: "wanted", label: "Polícia" },
  { id: "world", label: "Mundo & Clima" },
];

type PlatformTab = "ps5" | "xbox" | "pc" | "phone";

export function CheatsClient({ initialCheats }: CheatsClientProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [platform, setPlatform] = useState<PlatformTab>("ps5");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialCheats.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (q) {
        const hay =
          `${item.titlePt} ${item.effectPt} ${item.codePc ?? ""} ${item.phoneNumber ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialCheats, category, query]);

  const getCodeForPlatform = (cheat: CheatCodeDto): string => {
    if (platform === "ps5") return cheat.codePs5 ?? "Em breve";
    if (platform === "xbox") return cheat.codeXbox ?? "Em breve";
    if (platform === "pc") return cheat.codePc ?? "Em breve";
    return cheat.phoneNumber ?? "Em breve";
  };

  const handleCopy = async (slug: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug(null), 1600);
    } catch {
      setCopiedSlug(null);
    }
  };

  return (
    <div className="h-[100dvh] overflow-y-auto bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-pink-400 hover:text-pink-300"
            >
              <ArrowLeft className="size-3.5" />
              Voltar para o Mapa de Leonida
            </Link>
            <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-white md:text-3xl">
              <Gamepad2 className="size-7 text-pink-500" />
              Códigos de Trapaça — GTA 6 Brasil
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Comandos rápidos para PS5, Xbox Series X|S, PC e discagem no
              celular do jogo.
            </p>
          </div>
        </div>

        {/* Platform Switcher + Search */}
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "ps5", label: "PS5" },
                { id: "xbox", label: "Xbox Series" },
                { id: "pc", label: "PC" },
                { id: "phone", label: "Celular" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPlatform(tab.id)}
                className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  platform === tab.id
                    ? "bg-gradient-to-r from-fuchsia-600 to-orange-500 text-white shadow"
                    : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-zinc-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar código ou efeito..."
              className="h-9 w-full rounded-xl border border-white/15 bg-zinc-950 pr-3 pl-9 text-xs text-white placeholder:text-zinc-500 focus:border-pink-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="mb-6 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                category === cat.id
                  ? "border-pink-500/60 bg-pink-500/20 text-pink-200"
                  : "border-white/10 bg-white/5 text-zinc-400 hover:text-white"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Cheats Grid */}
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((cheat) => {
            const codeValue = getCodeForPlatform(cheat);
            const isCopied = copiedSlug === cheat.slug;
            return (
              <article
                key={cheat.slug}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-zinc-900/80 p-4 transition hover:border-pink-500/35"
              >
                <div>
                  <h2 className="text-base font-bold text-white">
                    {cheat.titlePt}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    {cheat.effectPt}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5">
                  <code className="font-mono text-xs font-bold text-amber-300">
                    {codeValue}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopy(cheat.slug, codeValue)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/15"
                  >
                    {isCopied ? (
                      <>
                        <Check className="size-3.5 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
