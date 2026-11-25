import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/common/LegalPageShell";

export const metadata: Metadata = {
  title: "Termos e Condições de Uso",
  description:
    "Termos de uso, aviso legal de projeto independente feito por fãs, licença de conteúdo da comunidade e regras comerciais do GTA6 Maps.",
  alternates: { canonical: "/termos" },
};

export default function TermsOfUsePage() {
  return (
    <LegalPageShell
      activeHref="/termos"
      title="Termos e Condições de Uso"
      subtitle="Regras de utilização da plataforma, propriedade intelectual, conteúdo da comunidade e transparência comercial."
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          1. Aceitação dos termos
        </h2>
        <p>
          Ao acessar ou utilizar o <strong>GTA6 Maps</strong>, você concorda com
          estes Termos de Uso, com nossa{" "}
          <Link
            href="/privacidade"
            className="text-sky-300 underline hover:text-white"
          >
            Política de Privacidade
          </Link>{" "}
          e com as{" "}
          <Link
            href="/diretrizes"
            className="text-sky-300 underline hover:text-white"
          >
            Diretrizes da Comunidade
          </Link>
          . Caso não concorde com qualquer condição, interrompa o uso do site.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          2. Aviso Legal e Propriedade Intelectual (Fan-Site)
        </h2>
        <p>
          O <strong>GTA6 Maps</strong> é um projeto independente criado por fãs
          com finalidade informativa e utilitária para jogadores.{" "}
          <strong>
            Não possuímos qualquer afiliação, patrocínio, parceria oficial ou
            endosso da Rockstar Games ou da Take-Two Interactive Software, Inc.
          </strong>{" "}
          Todas as marcas, nomes de locais, personagens, ícones e referências de
          Grand Theft Auto VI, Leonida e Vice City pertencem exclusivamente aos
          seus respectivos detentores de direitos autorais.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          3. Contas de usuário e responsabilidade
        </h2>
        <p>
          O cadastro é opcional e gratuito. Você é responsável pela
          confidencialidade da sua senha e por todas as ações realizadas sob seu{" "}
          <code>@usuário</code>. Reservamo-nos o direito de suspender ou remover
          contas que violem nossas diretrizes, realizem spam, automação abusiva
          ou tentem comprometer a segurança do serviço.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          4. Conteúdo enviado pela comunidade
        </h2>
        <p>
          Ao enviar fotos, links de guias em vídeo, dicas textuais ou sugestões
          de novos marcadores, você declara possuir direito de compartilhá-los
          e concede ao GTA6 Maps licença gratuita, não exclusiva e mundial para
          exibir e moderar esse conteúdo na plataforma, sempre mantendo o crédito
          ao seu <code>@usuário</code> ou ao criador original do vídeo.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          5. Publicidade, patrocínios e links externos
        </h2>
        <p>
          O site pode conter espaços publicitários (como Google AdSense),
          campanhas patrocinadas, promoções de parceiros e links para serviços
          externos (YouTube, Google Maps, lojas oficiais). Conteúdos patrocinados
          são claramente sinalizados. Não nos responsabilizamos por políticas ou
          produtos de sites de terceiros acessados via links externos.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          6. Disponibilidade e alterações
        </h2>
        <p>
          O serviço é oferecido &ldquo;como está&rdquo;, podendo receber
          atualizações de mapas, coordenadas, recursos e destes termos a
          qualquer momento. A continuidade do uso após alterações implica aceite
          da versão vigente.
        </p>
      </section>
    </LegalPageShell>
  );
}
