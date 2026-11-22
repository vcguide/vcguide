"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BadgeCheck,
  Check,
  Copy,
  Gamepad2,
  Info,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { CheatCodeDto } from "@/types/config";

interface CheatsClientProps {
  initialCheats: CheatCodeDto[];
}

const CATEGORIES = [
  { id: "all", label: "Todos" },
  { id: "player", label: "Personagem" },
  { id: "weapons", label: "Combate" },
  { id: "vehicles", label: "Veículos" },
  { id: "world", label: "Clima" },
  { id: "filters", label: "Filtros de Tela" },
];

type PlatformTab = "ps5" | "xbox";

function ControllerKeyBadge({
  token,
  platform,
}: {
  token: string;
  platform: PlatformTab;
}) {
  const key = token.trim().toUpperCase();
  const accentBorder =
    platform === "ps5"
      ? "border-sky-400/35 bg-zinc-900 text-white"
      : "border-emerald-400/35 bg-zinc-900 text-white";

  if (key === "UP") {
    return (
      <span
        title="D-Pad Cima"
        className={`inline-flex size-8 items-center justify-center rounded-lg border shadow-inner ${accentBorder}`}
      >
        <ArrowUp className="size-4 stroke-[2.6]" />
      </span>
    );
  }
  if (key === "DOWN") {
    return (
      <span
        title="D-Pad Baixo"
        className={`inline-flex size-8 items-center justify-center rounded-lg border shadow-inner ${accentBorder}`}
      >
        <ArrowDown className="size-4 stroke-[2.6]" />
      </span>
    );
  }
  if (key === "LEFT") {
    return (
      <span
        title="D-Pad Esquerda"
        className={`inline-flex size-8 items-center justify-center rounded-lg border shadow-inner ${accentBorder}`}
      >
        <ArrowLeft className="size-4 stroke-[2.6]" />
      </span>
    );
  }
  if (key === "RIGHT") {
    return (
      <span
        title="D-Pad Direita"
        className={`inline-flex size-8 items-center justify-center rounded-lg border shadow-inner ${accentBorder}`}
      >
        <ArrowRight className="size-4 stroke-[2.6]" />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 font-mono text-xs font-extrabold shadow-inner ${accentBorder}`}
    >
      {key}
    </span>
  );
}

function formatCopyText(raw: string, platform: PlatformTab): string {
  const map: Record<string, string> = {
    UP: "↑",
    DOWN: "↓",
    LEFT: "←",
    RIGHT: "→",
  };
  const prefix = platform === "ps5" ? "[Segure L1 + R1] " : "[Segure LB + RB] ";
  const arrows = raw
    .split(",")
    .map((s) => map[s.trim().toUpperCase()] ?? s.trim())
    .join(" ");
  return `${prefix}${arrows}`;
}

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
        const hay = `${item.titlePt} ${item.effectPt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialCheats, category, query]);

  const handleCopy = async (slug: string, rawCode: string) => {
    try {
      await navigator.clipboard.writeText(formatCopyText(rawCode, platform));
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug(null), 1600);
    } catch {
      setCopiedSlug(null);
    }
  };

  return (
    <div className="h-[100dvh] overflow-y-auto bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <Link
          href="/"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-pink-400 hover:text-pink-300"
        >
          <ArrowLeft className="size-3.5" />
          Voltar para o Mapa
        </Link>

        <div className="mb-6">
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-white md:text-3xl">
            <Gamepad2 className="size-7 text-pink-500" />
            Códigos de Trapaça — GTA 6
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Sequências oficiais verificadas para PS5 e Xbox Series X|S no Modo
            História.
          </p>
        </div>

        {/* How to Activate Banner with Real Controller Buttons */}
        <div className="mb-5 rounded-2xl border border-pink-500/25 bg-pink-500/[0.06] p-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-pink-300">
            <Info className="size-4" />
            Como ativar no controle ({platform === "ps5" ? "PS5" : "Xbox Series"})
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-200">
            <span>1. Abra o celular com</span>
            <ControllerKeyBadge token="UP" platform={platform} />
            <span>2. Segure</span>
            <ControllerKeyBadge
              token={platform === "ps5" ? "L1" : "LB"}
              platform={platform}
            />
            <span>+ aperte</span>
            <ControllerKeyBadge
              token={platform === "ps5" ? "R1" : "RB"}
              platform={platform}
            />
            <span>3. Digite as setas no D-Pad.</span>
          </div>
          <p className="mt-2 text-[11px] text-zinc-400">
            Os códigos liberam em Progresso → Trapaças após concluir a história
            e o desafio de cada código. Ativar trapaças desativa troféus/conquistas
            e salvamento na sessão atual.
          </p>
        </div>

        {/* Platform Switcher (PS5 & Xbox Series ONLY) + Search */}
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-white/10 bg-zinc-900/70 p-4 md:flex-row md:items-center md:justify-between">
          <div className="inline-flex rounded-xl border border-white/10 bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => setPlatform("ps5")}
              className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-bold transition ${
                platform === "ps5"
                  ? "bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              PlayStation 5
            </button>
            <button
              type="button"
              onClick={() => setPlatform("xbox")}
              className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-bold transition ${
                platform === "xbox"
                  ? "bg-gradient-to-r from-emerald-500 to-green-600 text-white shadow"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Xbox Series X|S
            </button>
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
              className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                category === cat.id
                  ? "border-pink-500/60 bg-pink-500/20 text-pink-200"
                  : "border-white/10 bg-white/5 text-zinc-400 hover:text-white"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Cheats Grid with Real Directional Controller Icons */}
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((cheat) => {
            const rawCode =
              (platform === "ps5" ? cheat.codePs5 : cheat.codeXbox) ?? "";
            const tokens = rawCode
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
            const isCopied = copiedSlug === cheat.slug;

            return (
              <article
                key={cheat.slug}
                className="flex flex-col justify-between gap-3.5 rounded-2xl border border-white/10 bg-zinc-900/80 p-4 transition hover:border-pink-500/35"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-white">
                      {cheat.titlePt}
                    </h2>
                    {cheat.verified && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        <BadgeCheck className="size-3" />
                        Verificado
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    {cheat.effectPt}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-zinc-950/90 p-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {tokens.map((tok, idx) => (
                      <ControllerKeyBadge
                        key={`${cheat.slug}-${idx}`}
                        token={tok}
                        platform={platform}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopy(cheat.slug, rawCode)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 transition hover:bg-white/15"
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
