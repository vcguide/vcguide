import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/common/LegalPageShell";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Sobre o GTA6 Maps e Contato Comercial",
  description:
    "Conheça o projeto GTA6 Maps, cobertura completa do mapa de Leonida e Vice City e canais de contato para parcerias, publicidade e imprensa.",
  alternates: { canonical: "/sobre" },
};

export default function AboutPage() {
  const pinsCount = LocalConfigLoader.getPinsSeedConfig().pins.length;
  const categoriesCount = LocalConfigLoader.getCategoriesConfig().categories.length;

  return (
    <LegalPageShell
      activeHref="/sobre"
      title="Sobre o GTA6 Maps"
      subtitle="Feito para jogadores explorarem cada esquina de Leonida e Vice City com velocidade e precisão."
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          Nossa proposta
        </h2>
        <p>
          O <strong>GTA6 Maps</strong> nasceu para resolver um problema simples:
          oferecer um mapa rápido em português que funcione tão bem no celular
          ao lado do console (modo segunda tela) quanto no monitor do PC.
          Catalogamos <strong>{pinsCount.toLocaleString("pt-BR")} locais</strong>{" "}
          divididos em <strong>{categoriesCount} categorias</strong> por Vice
          City, Vice Beach, Ilhas de Leonida, Grassrivers, Port Gellhorn,
          Ambrosia e Mount Kalaga.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          Recursos principais
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            Rotas GPS traçadas pelas ruas da cidade com reordenação por arrastar
            e soltar e sugestões de pontos no caminho.
          </li>
          <li>
            Checklist sincronizado na nuvem (ou 100% local no navegador) e
            compartilhamento de rotas e filtros por link.
          </li>
          <li>
            <Link href="/codigos" className="text-sky-300 underline hover:text-white">
              Códigos de trapaça
            </Link>{" "}
            verificados para PlayStation 5 e Xbox Series X|S.
          </li>
          <li>
            Fotos comparativas (GTA VI vs Flórida Real), dicas da comunidade com
            votos úteis e guias curtos em vídeo com crédito aos criadores.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          Contato, Parcerias e Publicidade
        </h2>
        <p>
          Quer anunciar no GTA6 Maps, propor parceria como criador de conteúdo,
          reportar algum problema ou exercer direitos previstos na LGPD? Fale
          com nossa equipe:
        </p>
        <div className="rounded border border-white/15 bg-black/30 p-4 font-mono text-xs text-sky-300">
          <div>Comercial &amp; Parcerias: comercial@gta6maps.com.br</div>
          <div className="mt-1">Privacidade &amp; Suporte: contato@gta6maps.com.br</div>
        </div>
      </section>
    </LegalPageShell>
  );
}
