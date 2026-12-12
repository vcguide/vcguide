import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/common/ContactForm";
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
  const dmcaEmail =
    appConfig.contact?.dmcaEmail ?? "dmca@vcguide.com.br";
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
          Metodologia Editorial e Curadoria da Comunidade
        </h2>
        <p>
          Cada guia publicado no <strong>{brandName}</strong> passa por um fluxo
          estruturado de verificação para evitar desinformação, guias incompletos
          ou spoilers acidentais. Nossos editores revisam coordenadas, nomes de
          bairros, rotas entre pontos de interesse, preços in-game das peças de
          roupas, estatísticas de desempenho de veículos e pré-requisitos de
          Easter Eggs antes que qualquer conteúdo receba o selo de verificado.
        </p>
        <p>
          Contribuições da comunidade — como dicas textuais, novos marcadores,
          combinações de outfits ou clipes em vídeo com marcação exata do momento
          da descoberta — passam por fila de moderação dedicada, preservando os
          créditos de quem encontrou e garantindo uma base limpa, útil e
          atualizada conforme novas informações de Grand Theft Auto VI são
          confirmadas.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          Independência Editorial, Acessibilidade e Transparência
        </h2>
        <p>
          O {brandName} é mantido de forma independente, sem vínculos societários
          com a Rockstar Games ou a Take-Two Interactive Software, Inc. Nosso
          compromisso é manter o acesso gratuito a todos os mapas, listas de
          colecionáveis, filtros por região e guias em português e inglês,
          financiando a infraestrutura de servidores com publicidade transparente
          e respeito integral à privacidade (LGPD e Consent Mode v2). Não
          exigimos cadastro para explorar, traçar rotas ou salvar o progresso
          localmente no navegador.
        </p>
      </section>

      <section id="contato" className="scroll-mt-24 space-y-4">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          Contato, Parcerias, Privacidade e Publicidade
        </h2>
        <p>
          Quer anunciar no {brandName}, propor parceria como criador de
          conteúdo, reportar algum problema ou exercer direitos previstos na
          LGPD? Envie pelo formulário abaixo ou direto para uma de nossas caixas
          oficiais:
        </p>
        <div className="grid gap-2 rounded border border-white/15 bg-black/30 p-4 font-mono text-xs text-sky-300 sm:grid-cols-2">
          <div>
            Comercial &amp; Anúncios:{" "}
            <a href={`mailto:${commercialEmail}`} className="underline hover:text-white">
              {commercialEmail}
            </a>
          </div>
          <div>
            Suporte Geral:{" "}
            <a href={`mailto:${supportEmail}`} className="underline hover:text-white">
              {supportEmail}
            </a>
          </div>
          <div>
            Encarregado LGPD (DPO):{" "}
            <a href={`mailto:${privacyEmail}`} className="underline hover:text-white">
              {privacyEmail}
            </a>
          </div>
          <div>
            Direitos Autorais (DMCA):{" "}
            <a href={`mailto:${dmcaEmail}`} className="underline hover:text-white">
              {dmcaEmail}
            </a>
          </div>
        </div>

        <ContactForm
          emails={{
            support: supportEmail,
            commercial: commercialEmail,
            privacy: privacyEmail,
            dmca: dmcaEmail,
          }}
        />
      </section>
    </LegalPageShell>
  );
}
