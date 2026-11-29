import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/common/LegalPageShell";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Sobre o VC Guide (VCG) e Contato Comercial",
  description:
    "Conheça o projeto VC Guide (VCG), cobertura completa de Leonida e Vice City (mapa, outfits, veículos, Easter Eggs e códigos) e canais de contato.",
  alternates: { canonical: "/sobre" },
};

export default function AboutPage() {
  const appConfig = LocalConfigLoader.getAppConfig();
  const brandName = appConfig.brand.name;
  const commercialEmail =
    appConfig.contact?.commercialEmail ?? "comercial@vcguide.com.br";
  const supportEmail =
    appConfig.contact?.supportEmail ?? "contato@vcguide.com.br";
  const privacyEmail =
    appConfig.contact?.privacyEmail ?? "privacidade@vcguide.com.br";
  const pinsCount = LocalConfigLoader.getPinsSeedConfig().pins.length;
  const categoriesCount = LocalConfigLoader.getCategoriesConfig().categories.length;

  return (
    <LegalPageShell
      activeHref="/sobre"
      title={`Sobre o ${brandName}`}
      subtitle="Guia completo feito para jogadores explorarem cada esquina de Leonida e Vice City com velocidade e precisão."
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          Nossa proposta
        </h2>
        <p>
          O <strong>{brandName} (VCG)</strong> nasceu para oferecer o guia mais
          completo e rápido em português: funciona com fluidez no celular ao
          lado do console (modo segunda tela) e no PC. Catalogamos{" "}
          <strong>{pinsCount.toLocaleString("pt-BR")} locais</strong> divididos
          em <strong>{categoriesCount} categorias</strong> por Vice City, Vice
          Beach, Ilhas de Leonida, Grassrivers, Port Gellhorn, Ambrosia e Mount
          Kalaga.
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
            <Link href="/outfits" className="text-sky-300 underline hover:text-white">
              Outfits &amp; Lojas
            </Link>{" "}
            com peças, valores em dólares e roteiros de compras diretos no mapa.
          </li>
          <li>
            <Link href="/veiculos" className="text-sky-300 underline hover:text-white">
              Veículos &amp; Garagem
            </Link>{" "}
            com spawns, oficinas recomendadas, WAiNK e Key Cloner.
          </li>
          <li>
            <Link href="/easter-eggs" className="text-sky-300 underline hover:text-white">
              Guias &amp; Easter Eggs
            </Link>{" "}
            com passo a passo anti-spoiler e envios da comunidade.
          </li>
          <li>
            <Link href="/codigos" className="text-sky-300 underline hover:text-white">
              Códigos de trapaça
            </Link>{" "}
            verificados para PlayStation 5 e Xbox Series X|S, além de checklist
            local ou sincronizado na nuvem.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          Contato, Parcerias, Privacidade e Publicidade
        </h2>
        <p>
          Quer anunciar no {brandName}, propor parceria como criador de
          conteúdo, reportar algum problema ou exercer direitos previstos na
          LGPD? Fale com nossa equipe:
        </p>
        <div className="rounded border border-white/15 bg-black/30 p-4 font-mono text-xs text-sky-300">
          <div>Comercial &amp; Anúncios: {commercialEmail}</div>
          <div className="mt-1">Suporte Geral: {supportEmail}</div>
          <div className="mt-1">Encarregado LGPD (DPO): {privacyEmail}</div>
        </div>
      </section>
    </LegalPageShell>
  );
}
