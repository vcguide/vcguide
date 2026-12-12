"use client";

import {
  BookOpen,
  Car,
  Compass,
  Gamepad2,
  MapPin,
  Route,
  ShieldCheck,
  Shirt,
  Smartphone,
  Sparkles,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useTranslation } from "@/context/TranslationContext";
import type { CategoryConfigItemDto, RegionConfigItemDto } from "@/types/config";

interface HomeEditorialGuideProps {
  regions: RegionConfigItemDto[];
  categories: CategoryConfigItemDto[];
  totalPinsCount: number;
}

export function HomeEditorialGuide({
  regions,
  categories,
  totalPinsCount,
}: HomeEditorialGuideProps) {
  const { language, t } = useTranslation();
  const isEn = language === "en-US";
  const formattedTotal = totalPinsCount.toLocaleString(isEn ? "en-US" : "pt-BR");
  const highlightedCategories = categories.slice(0, 12);

  return (
    <section
      id="guia-leonida"
      aria-labelledby="vcguide-editorial-heading"
      className="border-t border-white/15 bg-gradient-to-b from-[#17112b] via-[#221847] to-[#141026] px-4 py-12 text-white md:py-16"
    >
      <div className="mx-auto max-w-6xl space-y-12">
        {/* Intro & Editorial Overview */}
        <header className="grid gap-8 rounded-2xl border border-white/15 bg-[#141026]/80 p-6 shadow-2xl md:grid-cols-[1.4fr_1fr] md:p-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/35 bg-sky-500/15 px-3 py-1 text-[11px] font-bold tracking-wider text-sky-200 uppercase">
              <BookOpen className="size-3.5" />
              <span>
                {isEn
                  ? "Leonida & Vice City Field Manual"
                  : "Manual Editorial de Exploração de Leonida"}
              </span>
            </div>

            <h2
              id="vcguide-editorial-heading"
              className="font-gta text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl"
            >
              {isEn
                ? "Complete Interactive Guide to Leonida and Vice City (GTA 6)"
                : "Guia Completo de Exploração de Leonida e Vice City (GTA 6)"}
            </h2>

            <p className="text-sm leading-relaxed text-white/80">
              {isEn
                ? `VC Guide is an independent interactive companion created for Grand Theft Auto VI players who want fast cartographic navigation without visual clutter. Currently we index ${formattedTotal} mapped points across ${categories.length} categories covering safe houses, weapon shops, clothing boutiques, vehicle spawns, tuning garages, collectibles, and hidden secrets throughout the state of Leonida.`
                : `O VC Guide é um guia interativo independente desenvolvido para jogadores de Grand Theft Auto VI que buscam precisão cartográfica e velocidade sem poluição visual. Catalogamos ${formattedTotal} pontos distribuídos em ${categories.length} categorias — incluindo casas seguras, lojas de armas, grifes de roupas, garagens, colecionáveis, animais raros, serviços urbanos e segredos escondidos em todo o estado de Leonida.`}
            </p>

            <p className="text-sm leading-relaxed text-white/75">
              {isEn
                ? "Unlike static wikis full of unverified lists, every marker on our map integrates street-level GPS route calculation, anti-spoiler checklist tracking, store catalogs with exact in-game dollar prices, and verified community video timestamps so you can complete 100% progress cleanly on PlayStation 5 and Xbox Series X|S."
                : "Diferente de páginas estáticas com listas soltas, cada marcador no VC Guide integra traçado automático de rotas pelas vias da cidade, marcação progressiva para o 100%, catálogos detalhados de lojas com preços em dólar in-game e vídeos verificados da comunidade brasileira para ajudar você a jogar com conforto no PlayStation 5 e Xbox Series X|S."}
            </p>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href="/progresso"
                className="font-gta inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200"
              >
                <Trophy className="size-3.5" />
                {isEn ? "100% Progress Hub" : "Abrir Rastreador 100%"}
              </Link>
              <Link
                href="/sobre"
                className="font-gta inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/5 px-4 py-2 text-xs font-bold tracking-wider text-white uppercase transition hover:bg-white/15"
              >
                {t("ui.nav.about", isEn ? "About & Contact" : "Sobre o Projeto")}
              </Link>
            </div>
          </div>

          {/* 3 Feature Highlights */}
          <div className="grid gap-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-sky-300 uppercase">
                <Smartphone className="size-4" />
                <span>
                  {isEn
                    ? "Console Second-Screen Mode"
                    : "Modo Segunda Tela para Consoles"}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                {isEn
                  ? "Designed mobile-first so console players can keep Leonida open next to the couch, check off items anonymously in the browser, or sync optionally to the cloud."
                  : "Interface pensada primeiro para o celular ao lado da TV: acompanhe suas paradas, marque locais encontrados sem precisar criar conta e leve o progresso na nuvem apenas se quiser."}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-pink-300 uppercase">
                <Route className="size-4" />
                <span>
                  {isEn
                    ? "Smart Street Routing & Presets"
                    : "Rotas GPS e Filtros Inteligentes"}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                {isEn
                  ? "Press Ctrl+K (or open search) to jump directly to any neighborhood, generate multi-stop collection routes ordered along Leonida's highways, and reorder stops freely."
                  : "Use Ctrl+K para buscar qualquer bairro ou loja instantaneamente, filtre apenas essenciais ou colecionáveis e trace roteiros com múltiplas paradas ordenadas pelas rodovias de Leonida."}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-emerald-300 uppercase">
                <ShieldCheck className="size-4" />
                <span>
                  {isEn
                    ? "Curated Quality & Anti-Spoiler Policy"
                    : "Curadoria Editorial e Modo Anti-Spoiler"}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                {isEn
                  ? "Story chapters, endings, trophies, and Easter Eggs include toggleable spoiler shields, while community submissions pass moderation before appearing publicly."
                  : "Capítulos da história, finais, troféus e Easter Eggs contam com proteção anti-spoiler, e toda contribuição enviada pela comunidade passa por revisão antes de ir ao mapa."}
              </p>
            </div>
          </div>
        </header>

        {/* Catalog Hubs */}
        <section className="space-y-4">
          <div>
            <h3 className="font-gta text-xl font-extrabold tracking-wider text-white uppercase">
              {isEn
                ? "Specialized Guides & Interactive Catalogs"
                : "Guias Especializados e Catálogos do VC Guide"}
            </h3>
            <p className="mt-1 text-sm text-white/70">
              {isEn
                ? "Every guide below works independently with detailed filters, gameplay notes, and direct map links."
                : "Cada seção dedicada aprofunda mecânicas, preços, requisitos e localizações exatas integradas ao mapa."}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/outfits"
              className="group rounded-xl border border-pink-400/25 bg-[#141026]/85 p-5 transition hover:border-pink-400/60 hover:bg-[#1b1434]"
            >
              <Shirt className="size-5 text-pink-300" />
              <h4 className="font-gta mt-3 text-base font-extrabold tracking-wider text-white uppercase group-hover:text-pink-200">
                {isEn ? "Outfits & Boutiques" : "Outfits & Lojas"}
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                {isEn
                  ? "Hundreds of curated clothing combinations for Lucia Caminos and Jason Duval sorted by style, character, and boutique shopping route."
                  : "Centenas de combinações de roupas para Lucia Caminos e Jason Duval organizadas por estilo, peça, preço na loja e rota automática de compras."}
              </p>
            </Link>

            <Link
              href="/veiculos"
              className="group rounded-xl border border-amber-400/25 bg-[#141026]/85 p-5 transition hover:border-amber-400/60 hover:bg-[#1b1434]"
            >
              <Car className="size-5 text-amber-300" />
              <h4 className="font-gta mt-3 text-base font-extrabold tracking-wider text-white uppercase group-hover:text-amber-200">
                {isEn ? "Vehicles & Garage" : "Veículos & Garagem"}
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                {isEn
                  ? "Compare supercars, muscle cars, off-roaders, boats, and aircraft with performance stats, spawn points, WAiNK, and Key Cloner rules."
                  : "Compare supercarros, clássicos, off-roads, barcos e aeronaves com ficha técnica, pontos de spawn secreto, oficina recomendada, WAiNK e Key Cloner."}
              </p>
            </Link>

            <Link
              href="/easter-eggs"
              className="group rounded-xl border border-purple-400/25 bg-[#141026]/85 p-5 transition hover:border-purple-400/60 hover:bg-[#1b1434]"
            >
              <Sparkles className="size-5 text-purple-300" />
              <h4 className="font-gta mt-3 text-base font-extrabold tracking-wider text-white uppercase group-hover:text-purple-200">
                {isEn ? "Easter Eggs & Mysteries" : "Easter Eggs & Mistérios"}
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                {isEn
                  ? "Step-by-step walkthroughs with required weather, in-game time window, trigger conditions, and anti-spoiler controls."
                  : "Passo a passo detalhado com horário no relógio do jogo, condição climática, itens exigidos e revelação controlada de segredos e lendas."}
              </p>
            </Link>

            <Link
              href="/codigos"
              className="group rounded-xl border border-sky-400/25 bg-[#141026]/85 p-5 transition hover:border-sky-400/60 hover:bg-[#1b1434]"
            >
              <Gamepad2 className="size-5 text-sky-300" />
              <h4 className="font-gta mt-3 text-base font-extrabold tracking-wider text-white uppercase group-hover:text-sky-200">
                {isEn ? "Cheat Codes (PS5 & Xbox)" : "Códigos & Trapaças"}
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                {isEn
                  ? "Verified controller button sequences for PlayStation 5 and Xbox Series X|S with trophy warnings and quick-copy shortcuts."
                  : "Sequências testadas de botões para PlayStation 5 e Xbox Series X|S, alertas sobre bloqueio de troféus/conquistas e filtro por categoria."}
              </p>
            </Link>
          </div>
        </section>

        {/* Regions of Leonida */}
        <section className="space-y-4">
          <div>
            <h3 className="font-gta text-xl font-extrabold tracking-wider text-white uppercase">
              {isEn
                ? "Regions Covered on the Leonida Map"
                : "Regiões de Leonida Mapeadas"}
            </h3>
            <p className="mt-1 text-sm text-white/70">
              {isEn
                ? "Click any region to explore all mapped districts, roads, and points of interest."
                : "Cada região de Leonida conta com topografia própria, biomas distintos e categorias exclusivas de exploração."}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {regions.map((reg) => (
              <Link
                key={reg.slug}
                href={`/?at=${Math.round(reg.centerX)}_${Math.round(reg.centerY)}_${reg.defaultZoom}`}
                className="rounded-xl border border-white/15 bg-[#141026]/75 p-4 transition hover:border-sky-300/50 hover:bg-[#1b1436]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-gta flex items-center gap-1.5 text-sm font-extrabold tracking-wider text-white uppercase">
                    <Compass className="size-4 text-sky-300" />
                    {isEn ? (reg.nameEn ?? reg.namePt) : reg.namePt}
                  </span>
                  <span className="font-mono text-[10px] text-white/50">
                    X:{Math.round(reg.centerX)} Y:{Math.round(reg.centerY)}
                  </span>
                </div>
                {reg.descriptionPt && (
                  <p className="mt-2 text-xs leading-relaxed text-white/75">
                    {reg.descriptionPt}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>

        {/* Popular Map Categories */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="font-gta text-xl font-extrabold tracking-wider text-white uppercase">
                {isEn
                  ? "Browse Points of Interest by Category"
                  : "Explorar Locais por Categoria"}
              </h3>
              <p className="mt-1 text-sm text-white/70">
                {isEn
                  ? "Direct category indexes listing coordinates, region breakdowns, and route shortcuts."
                  : "Listagens organizadas por tipo de ponto de interesse com coordenadas e abertura imediata no mapa."}
              </p>
            </div>
            <Link
              href="/progresso/historia"
              className="font-gta text-xs font-bold tracking-wider text-sky-300 uppercase hover:text-white"
            >
              {isEn ? "Story Chapters & Endings →" : "Capítulos da História & Finais →"}
            </Link>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {highlightedCategories.map((cat) => (
              <Link
                key={cat.slug}
                href={`/categorias/${encodeURIComponent(cat.slug)}`}
                className="flex items-center gap-2.5 rounded-lg border border-white/12 bg-[#141026]/70 px-3.5 py-2.5 text-xs font-semibold text-white/85 transition hover:border-white/35 hover:bg-white/10 hover:text-white"
              >
                <MapPin className="size-3.5 shrink-0 text-sky-300" />
                <span className="truncate">
                  {isEn ? (cat.nameEn ?? cat.namePt) : cat.namePt}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="space-y-4 rounded-2xl border border-white/15 bg-[#141026]/80 p-6 md:p-8">
          <h3 className="font-gta text-xl font-extrabold tracking-wider text-white uppercase">
            {isEn
              ? "Frequently Asked Questions (FAQ)"
              : "Perguntas Frequentes sobre o VC Guide"}
          </h3>

          <div className="grid gap-4 md:grid-cols-2">
            <article className="space-y-1.5 rounded-xl border border-white/10 bg-black/25 p-4">
              <h4 className="text-sm font-bold text-sky-300">
                {isEn
                  ? "Do I need an account to save my 100% progress?"
                  : "Preciso criar conta para salvar meu progresso de 100%?"}
              </h4>
              <p className="text-xs leading-relaxed text-white/75">
                {isEn
                  ? "No. All discovered pins, collectibles, personal notes, and custom outfits are stored locally in your browser automatically, and you can export or import JSON backups at any time."
                  : "Não. Todos os marcadores descobertos, colecionáveis, anotações pessoais e checklists ficam salvos automaticamente no seu navegador, com opção gratuita de exportar ou importar backup JSON a qualquer momento."}
              </p>
            </article>

            <article className="space-y-1.5 rounded-xl border border-white/10 bg-black/25 p-4">
              <h4 className="text-sm font-bold text-sky-300">
                {isEn
                  ? "How do the GPS street routes work?"
                  : "Como funciona o traçado de rotas pelas ruas?"}
              </h4>
              <p className="text-xs leading-relaxed text-white/75">
                {isEn
                  ? "Our routing engine connects any category or custom selection of stops along Leonida's road graph, minimizing travel distance and letting you drag and reorder stops interactively."
                  : "Nosso roteirizador conecta pontos de uma categoria ou paradas escolhidas seguindo a malha viária de Leonida, calculando a ordem mais curta entre pontos e permitindo reordenar cada parada manualmente."}
              </p>
            </article>

            <article className="space-y-1.5 rounded-xl border border-white/10 bg-black/25 p-4">
              <h4 className="text-sm font-bold text-sky-300">
                {isEn
                  ? "Can players contribute corrections and new locations?"
                  : "A comunidade pode sugerir correções e novos locais?"}
              </h4>
              <p className="text-xs leading-relaxed text-white/75">
                {isEn
                  ? "Yes. Verified players can suggest pins, community tips, outfit builds, and video guides with exact timestamps. Every submission is reviewed by moderators for accuracy and zero spam."
                  : "Sim. Jogadores cadastrados podem enviar novos marcadores, dicas de estratégia, combinações de roupas e vídeos com minuto exato. Tudo passa pela moderação antes de ficar visível no site."}
              </p>
            </article>

            <article className="space-y-1.5 rounded-xl border border-white/10 bg-black/25 p-4">
              <h4 className="text-sm font-bold text-sky-300">
                {isEn
                  ? "Is VC Guide affiliated with Rockstar Games?"
                  : "O VC Guide tem vínculo oficial com a Rockstar Games?"}
              </h4>
              <p className="text-xs leading-relaxed text-white/75">
                {isEn
                  ? "No. VC Guide is an independent informational and cartographic fan-site. All game trademarks belong to Rockstar Games and Take-Two Interactive Software, Inc."
                  : "Não. O VC Guide é um projeto independente feito por fãs com foco informativo, editorial e utilitário. Todas as marcas registradas de GTA VI pertencem aos seus respectivos titulares."}
              </p>
            </article>
          </div>
        </section>
      </div>
    </section>
  );
}
