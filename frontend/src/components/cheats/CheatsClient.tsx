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
  NotebookPen,
  RotateCcw,
  Search,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { PersonalNoteBox } from "@/components/common/PersonalNoteBox";
import { ShareFilterLinkButton } from "@/components/common/ShareFilterLinkButton";
import { AdSlot } from "@/components/monetization/AdSlot";
import { useTranslation } from "@/context/TranslationContext";
import { useUrlParamsHydration } from "@/hooks/useUrlParamsHydration";
import { useAuthStore } from "@/store/useAuthStore";
import {
  buildNoteScopeKey,
  getNoteScope,
  usePersonalNotesStore,
} from "@/store/usePersonalNotesStore";
import type { CheatCodeDto } from "@/types/config";
import {
  parseBoolFilterParam,
  parseMultiFilterParam,
  parseSingleFilterParam,
  serializeListParam,
  syncUrlSearchParams,
  toggleMultiFilterValue,
} from "@/utils/urlFilters";

interface CheatsClientProps {
  initialCheats: CheatCodeDto[];
}

const CATEGORIES = [
  { id: "all", labelPt: "Todos", labelEn: "All" },
  { id: "player", labelPt: "Personagem", labelEn: "Player" },
  { id: "weapons", labelPt: "Combate", labelEn: "Combat" },
  { id: "vehicles", labelPt: "Veículos", labelEn: "Vehicles" },
  { id: "world", labelPt: "Clima", labelEn: "Weather & World" },
  { id: "filters", labelPt: "Filtros de Tela", labelEn: "Visual Filters" },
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

const ALLOWED_CHEAT_CATEGORIES = new Set(
  CATEGORIES.filter((c) => c.id !== "all").map((c) => c.id)
);

export function CheatsClient({ initialCheats }: CheatsClientProps) {
  const { language, t } = useTranslation();
  const isEn = language === "en-US";
  const user = useAuthStore((s) => s.user);
  const notesByKey = usePersonalNotesStore((s) => s.notesByKey);
  const noteScope = getNoteScope(user?.id);

  const [query, setQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [onlyWithNotes, setOnlyWithNotes] = useState(false);
  const [platform, setPlatform] = useState<PlatformTab>("ps5");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [highlightedCheatSlug, setHighlightedCheatSlug] = useState<string | null>(
    null
  );
  const hasUserInteractedRef = useRef(false);
  const hasCheatSelectionInteractedRef = useRef(false);

  useUrlParamsHydration((params) => {
    const cheatParam = (params.get("codigo") ?? params.get("cheat"))?.trim();
    if (cheatParam) {
      setHighlightedCheatSlug(cheatParam);
    }
    if (params.has("categoria") || params.has("category")) {
      setSelectedCategories(
        parseMultiFilterParam(
          params,
          ["categoria", "category"],
          ALLOWED_CHEAT_CATEGORIES
        )
      );
    }
    const platParam = parseSingleFilterParam(
      params,
      ["plataforma", "platform"],
      new Set(["ps5", "xbox"])
    );
    if (platParam === "ps5" || platParam === "xbox") {
      setPlatform(platParam);
    }
    if (params.has("q")) {
      setQuery(params.get("q") ?? "");
    }
    if (params.has("notas") || params.has("notes")) {
      setOnlyWithNotes(parseBoolFilterParam(params, ["notas", "notes"]));
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!hasUserInteractedRef.current) return;

    syncUrlSearchParams({
      categoria: serializeListParam(selectedCategories),
      category: null,
      plataforma: platform !== "ps5" ? platform : null,
      platform: null,
      q: query.trim() || null,
      notas: onlyWithNotes ? "1" : null,
    });

    const parts: string[] = [];
    if (selectedCategories.length > 0) {
      parts.push(selectedCategories.map((c) => c.toUpperCase()).join(", "));
    }
    if (platform !== "ps5") parts.push("Xbox");
    if (query.trim()) parts.push(`"${query.trim()}"`);

    document.title =
      parts.length > 0
        ? `${isEn ? "Cheat Codes" : "Códigos"} ${parts.join(" • ")} — GTA 6 | VC Guide`
        : isEn
          ? "GTA 6 Cheat Codes PS5 & Xbox Series X|S | VC Guide"
          : "Códigos de Trapaça (Cheats) PS5 e Xbox Series X|S | VC Guide";
  }, [selectedCategories, platform, query, onlyWithNotes, isEn]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (hasCheatSelectionInteractedRef.current) {
      syncUrlSearchParams({
        codigo: highlightedCheatSlug || null,
        cheat: null,
      });
    }
    if (!highlightedCheatSlug) return;
    const match = initialCheats.find((c) => c.slug === highlightedCheatSlug);
    if (match) {
      document.title = `${match.titlePt} — ${isEn ? "GTA 6 Cheats" : "Códigos GTA 6"} | VC Guide`;
    }
    const el = document.getElementById(`cheat-${highlightedCheatSlug}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightedCheatSlug, initialCheats, isEn]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialCheats.filter((item) => {
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(item.category)
      ) {
        return false;
      }
      if (
        onlyWithNotes &&
        !notesByKey[buildNoteScopeKey(noteScope, "cheat", item.slug)]
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.titlePt} ${item.effectPt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    initialCheats,
    selectedCategories,
    onlyWithNotes,
    notesByKey,
    noteScope,
    query,
  ]);

  const hasActiveFilters =
    Boolean(query.trim()) || selectedCategories.length > 0 || onlyWithNotes;

  const handleClearFilters = () => {
    hasUserInteractedRef.current = true;
    setQuery("");
    setSelectedCategories([]);
    setOnlyWithNotes(false);
  };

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
    <div
      className="flex h-[100dvh] flex-col overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      <GtaTopBar activeTab="cheats" />

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="mb-6 border-b border-white/15 pb-4">
          <h1 className="font-gta flex items-center gap-2.5 text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
            <Gamepad2 className="size-7 text-sky-300" />
            {isEn ? "Cheat Codes — GTA 6" : "Códigos de Trapaça — GTA 6"}
          </h1>
          <p className="mt-1 text-sm text-white/65">
            {isEn
              ? "Verified official controller combinations for PS5 and Xbox Series X|S in Story Mode."
              : "Sequências oficiais verificadas para PS5 e Xbox Series X|S no Modo História."}
          </p>
        </div>

        <AdSlot slotKey="catalog_top" className="mb-5" />

        {/* How to Activate Banner with Real Controller Buttons */}
        <div className="mb-5 rounded border border-sky-400/25 bg-[#141026]/85 p-4 backdrop-blur-md">
          <div className="font-gta mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-sky-300 uppercase">
            <Info className="size-4" />
            {isEn
              ? `How to activate on controller (${platform === "ps5" ? "PS5" : "Xbox Series"})`
              : `Como ativar no controle (${platform === "ps5" ? "PS5" : "Xbox Series"})`}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/90">
            <span>{isEn ? "1. Open the phone with" : "1. Abra o celular com"}</span>
            <ControllerKeyBadge token="UP" platform={platform} />
            <span>{isEn ? "2. Hold" : "2. Segure"}</span>
            <ControllerKeyBadge
              token={platform === "ps5" ? "L1" : "LB"}
              platform={platform}
            />
            <span>{isEn ? "+ press" : "+ aperte"}</span>
            <ControllerKeyBadge
              token={platform === "ps5" ? "R1" : "RB"}
              platform={platform}
            />
            <span>
              {isEn
                ? "3. Enter the D-Pad directions."
                : "3. Digite as setas no D-Pad."}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-white/60">
            {isEn
              ? "Codes unlock under Progress -> Cheats after finishing the story and each code's challenge. Activating cheats disables trophies/achievements and saving in the current session."
              : "Os códigos liberam em Progresso → Trapaças após concluir a história e o desafio de cada código. Ativar trapaças desativa troféus/conquistas e salvamento na sessão atual."}
          </p>
        </div>

        {/* Platform Switcher (PS5 & Xbox Series ONLY) + Search */}
        <div className="mb-5 flex flex-col gap-3 rounded border border-white/15 bg-[#141026]/80 p-4 md:flex-row md:items-center md:justify-between">
          <div className="inline-flex rounded border border-white/15 bg-black/40 p-1">
            <button
              type="button"
              onClick={() => {
                hasUserInteractedRef.current = true;
                setPlatform("ps5");
              }}
              className={`font-gta cursor-pointer rounded px-4 py-1.5 text-xs font-extrabold tracking-wider uppercase transition ${
                platform === "ps5"
                  ? "bg-white text-[#141026] shadow"
                  : "text-white/70 hover:text-white"
              }`}
            >
              PlayStation 5
            </button>
            <button
              type="button"
              onClick={() => {
                hasUserInteractedRef.current = true;
                setPlatform("xbox");
              }}
              className={`font-gta cursor-pointer rounded px-4 py-1.5 text-xs font-extrabold tracking-wider uppercase transition ${
                platform === "xbox"
                  ? "bg-white text-[#141026] shadow"
                  : "text-white/70 hover:text-white"
              }`}
            >
              Xbox Series X|S
            </button>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-white/45" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                hasUserInteractedRef.current = true;
                setQuery(e.target.value);
              }}
              placeholder={
                isEn
                  ? "Search cheat code or effect..."
                  : "Buscar código ou efeito..."
              }
              className="h-9 w-full rounded border border-white/15 bg-black/40 pr-3 pl-9 text-xs text-white placeholder:text-white/45 focus:border-sky-300 focus:outline-none"
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const active =
              cat.id === "all"
                ? selectedCategories.length === 0
                : selectedCategories.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  hasUserInteractedRef.current = true;
                  if (cat.id === "all") {
                    setSelectedCategories([]);
                  } else {
                    setSelectedCategories((prev) =>
                      toggleMultiFilterValue(prev, cat.id)
                    );
                  }
                }}
                className={`font-gta cursor-pointer rounded border px-3.5 py-1.5 text-xs font-bold tracking-wider uppercase transition ${
                  active
                    ? "border-white bg-white text-[#141026]"
                    : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                {isEn ? cat.labelEn : cat.labelPt}
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={onlyWithNotes}
            onClick={() => {
              hasUserInteractedRef.current = true;
              setOnlyWithNotes((prev) => !prev);
            }}
            className={`font-gta inline-flex cursor-pointer items-center gap-1.5 rounded border px-3.5 py-1.5 text-xs font-bold tracking-wider uppercase transition ${
              onlyWithNotes
                ? "border-amber-400 bg-amber-500/20 text-amber-200"
                : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            <NotebookPen className="size-3.5" />
            {t("ui.notes.filter_only_notes", isEn ? "With Note" : "Com Anotação")}
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold tracking-wider text-white/80 uppercase hover:bg-white/15"
            >
              <RotateCcw className="size-3.5" />
              {t("ui.common.clear_filters", isEn ? "Clear filters" : "Limpar filtros")}
            </button>
          )}

          <ShareFilterLinkButton className="ml-auto rounded px-3 py-1.5 text-xs" />
        </div>

        {/* Cheats Grid with Real Directional Controller Icons */}
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#141026]/65 p-8 text-center">
            <p className="text-sm text-white/70">
              {isEn
                ? "No cheat codes matched the active filters."
                : "Nenhum código encontrado com os filtros atuais."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                <RotateCcw className="size-3.5" />
                {t("ui.common.clear_filters", isEn ? "Clear filters" : "Limpar filtros")}
              </button>
            )}
          </div>
        ) : (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {filtered.map((cheat) => {
            const rawCode =
              (platform === "ps5" ? cheat.codePs5 : cheat.codeXbox) ?? "";
            const tokens = rawCode
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
            const isCopied = copiedSlug === cheat.slug;

            const isHighlighted = highlightedCheatSlug === cheat.slug;

            return (
              <article
                key={cheat.slug}
                id={`cheat-${cheat.slug}`}
                onClick={() => {
                  hasCheatSelectionInteractedRef.current = true;
                  setHighlightedCheatSlug(cheat.slug);
                }}
                className={`flex scroll-mt-24 flex-col justify-between gap-3.5 rounded border bg-[#141026]/85 p-4 transition ${
                  isHighlighted
                    ? "border-sky-400/75 ring-1 ring-sky-400/45"
                    : "border-white/15 hover:border-sky-300/45"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-white">
                      {cheat.titlePt}
                    </h2>
                    <div className="flex items-center gap-1.5">
                      <ShareFilterLinkButton
                        label={isEn ? "Link" : "Link"}
                        copiedLabel={isEn ? "Copied!" : "Copiado!"}
                        className="px-2 py-0.5 text-[10px]"
                        onBuildUrl={() => {
                          hasCheatSelectionInteractedRef.current = true;
                          setHighlightedCheatSlug(cheat.slug);
                          if (typeof window === "undefined") return "";
                          const url = new URL(window.location.href);
                          url.searchParams.set("codigo", cheat.slug);
                          return url.toString();
                        }}
                      />
                      {cheat.verified && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <BadgeCheck className="size-3" />
                          {isEn ? "Verified" : "Verificado"}
                        </span>
                      )}
                    </div>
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
                        {isEn ? "Copied" : "Copiado"}
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" />
                        {isEn ? "Copy" : "Copiar"}
                      </>
                    )}
                  </button>
                </div>

                <PersonalNoteBox
                  targetType="cheat"
                  targetSlug={cheat.slug}
                  targetTitle={cheat.titlePt}
                  compact
                />
              </article>
            );
          })}
        </div>
        )}

        <section
          aria-labelledby="cheats-editorial-guide"
          className="mt-10 space-y-4 rounded-xl border border-white/15 bg-[#141026]/85 p-6 text-sm leading-relaxed text-white/80"
        >
          <h2
            id="cheats-editorial-guide"
            className="font-gta text-lg font-extrabold tracking-wider text-sky-300 uppercase"
          >
            {isEn
              ? "How Cheat Codes Work in GTA 6 (PS5 & Xbox Series X|S)"
              : "Como Funcionam os Códigos de Trapaça no GTA 6 (PS5 e Xbox)"}
          </h2>
          <p>
            {isEn
              ? "To activate any Story Mode cheat on PlayStation 5 or Xbox Series X|S, hold the shoulder bumper pair shown above (L1 + R1 on DualSense or LB + RB on Xbox) or type the exact directional D-Pad and face button sequence smoothly during free roam without pausing the game."
              : "Para ativar qualquer código de trapaça no Modo História do GTA 6 no PlayStation 5 ou Xbox Series X|S, segure os gatilhos superiores indicados (L1 + R1 no DualSense ou LB + RB no Xbox) ou digite a sequência completa no direcional (D-Pad) e botões principais em ritmo contínuo durante o jogo aberto, sem abrir o menu de pausa."}
          </p>
          <div className="grid gap-4 pt-2 sm:grid-cols-2">
            <div className="rounded-lg border border-amber-400/25 bg-amber-500/10 p-4 text-xs">
              <h3 className="font-gta font-bold tracking-wider text-amber-300 uppercase">
                {isEn
                  ? "Manual Save Before Activating"
                  : "Salve Antes de Ativar Códigos"}
              </h3>
              <p className="mt-1.5 text-white/80">
                {isEn
                  ? "Activating cheats temporarily disables PlayStation Trophies and Xbox Achievements for the active session. Always create a separate manual save slot before experimenting with weather, combat, or vehicle spawns."
                  : "A ativação de trapaças bloqueia temporariamente Troféus no PlayStation e Conquistas no Xbox durante a sessão atual. Crie sempre um salvamento manual separado antes de testar códigos de clima, combate ou invocação de veículos."}
              </p>
            </div>
            <div className="rounded-lg border border-sky-400/25 bg-sky-500/10 p-4 text-xs">
              <h3 className="font-gta font-bold tracking-wider text-sky-300 uppercase">
                {isEn
                  ? "Verification & Disabling Effects"
                  : "Verificação e Remoção de Efeitos"}
              </h3>
              <p className="mt-1.5 text-white/80">
                {isEn
                  ? "Toggleable codes (such as super jump, weather switches, or screen filters) can be turned off by entering the same button combination again or by reloading your saved game."
                  : "Códigos alternáveis — como clima, filtros visuais e habilidades especiais — podem ser desativados repetindo a mesma combinação de botões ou recarregando seu arquivo salvo."}
              </p>
            </div>
          </div>
        </section>
      </div>
      <div className="mx-auto w-full max-w-6xl px-4">
        <AdSlot slotKey="catalog_bottom" className="my-6" />
      </div>
      <GtaFooter />
    </div>
  );
}
