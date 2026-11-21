import Link from "next/link";
import { Compass, MapPin, PlayCircle, CheckCircle2, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

const highlights = [
  {
    icon: MapPin,
    title: "Mapa WebGL a 60fps",
    description:
      "Renderização fluida para milhares de pontos em Leonida e Vice City no celular e no desktop.",
  },
  {
    icon: PlayCircle,
    title: "Guias em Vídeo no Pino",
    description:
      "Vídeos curtos com timestamp exato ensinando a chegar no local, com crédito aos criadores brasileiros.",
  },
  {
    icon: CheckCircle2,
    title: "Checklist Sem Cadastro",
    description:
      "Marque itens encontrados direto no navegador e sincronize com Google ou Discord quando quiser.",
  },
  {
    icon: Smartphone,
    title: "Feito para Segunda Tela",
    description:
      "Interface mobile-first pensada para quem joga no PS5/Xbox com o celular ao lado.",
  },
];

export default function HomePage() {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-12 sm:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(168,85,247,0.22),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(249,115,22,0.18),transparent_42%)]"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-10">
        <header className="flex flex-col gap-5">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-amber-200 backdrop-blur">
            <Compass className="size-3.5 text-pink-400" />
            GTA6Maps Brasil • Base de Infraestrutura Ativa
          </div>

          <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Mapa Interativo Brasileiro do{" "}
            <span className="bg-gradient-to-r from-fuchsia-400 via-pink-400 to-amber-300 bg-clip-text text-transparent">
              GTA 6 em Leonida
            </span>
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
            Projeto estruturado com Next.js 16, MapLibre GL JS WebGL2, PostgreSQL 16
            e Redis 7 para entregar busca rápida em português, checklist local/nuvem
            e tutoriais em vídeo diretamente em cada marcador.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" className="bg-gradient-to-r from-fuchsia-600 to-orange-500 text-white hover:opacity-95">
              Em Construção — Fase 0 Concluída
            </Button>
            <Link
              href="/api/health"
              className="inline-flex h-10 items-center justify-center rounded-md border border-white/15 bg-white/5 px-4 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/10"
            >
              Verificar Status da API
            </Link>
          </div>
        </header>

        <section
          aria-label="Diferenciais planejados"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="rounded-xl border border-white/10 bg-zinc-900/75 p-5 backdrop-blur-sm"
              >
                <Icon className="mb-3 size-5 text-pink-400" />
                <h2 className="mb-1.5 text-sm font-semibold text-white">
                  {item.title}
                </h2>
                <p className="text-xs leading-relaxed text-zinc-400">
                  {item.description}
                </p>
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}
