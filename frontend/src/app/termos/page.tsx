import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/common/LegalPageShell";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Termos e Condições de Uso",
  description:
    "Termos de uso, aviso legal de projeto independente feito por fãs, licença de conteúdo da comunidade e regras comerciais do VC Guide (VCG).",
  alternates: { canonical: "/termos" },
};

export default function TermsOfUsePage() {
  const brandName = LocalConfigLoader.getAppConfig().brand.name;

  return (
    <LegalPageShell
      activeHref="/termos"
      title="Termos e Condições de Uso"
      subtitle="Regras de utilização da plataforma, propriedade intelectual, conteúdo da comunidade, maioridade e transparência comercial."
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          1. Aceitação dos termos e idade mínima
        </h2>
        <p>
          Ao acessar ou utilizar o <strong>{brandName}</strong>, você concorda
          com estes Termos de Uso e declara ter <strong>18 anos ou mais</strong>{" "}
          (ou utilizar a plataforma mediante consentimento e supervisão de seu
          responsável legal, considerando a classificação indicativa madura da
          franquia abordada e o Art. 14 da LGPD). Consulte também nossa{" "}
          <Link
            href="/privacidade"
            className="text-sky-300 underline hover:text-white"
          >
            Política de Privacidade
          </Link>{" "}
          e as{" "}
          <Link
            href="/diretrizes"
            className="text-sky-300 underline hover:text-white"
          >
            Diretrizes da Comunidade
          </Link>
          .
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          2. Aviso Legal e Propriedade Intelectual (Fan-Site Independente)
        </h2>
        <p>
          O <strong>{brandName}</strong> é um projeto independente criado por
          fãs com finalidade exclusivamente informativa, editorial e utilitária
          para jogadores.{" "}
          <strong>
            Não possuímos qualquer afiliação, patrocínio, vínculo societário,
            parceria oficial ou endosso da Rockstar Games ou da Take-Two
            Interactive Software, Inc.
          </strong>{" "}
          Não vendemos nem licenciamos ativos originais de jogos de terceiros: a
          monetização restringe-se à sustentabilidade da infraestrutura web e
          do trabalho editorial independente da plataforma. Todas as marcas,
          nomes de locais, personagens e referências de Grand Theft Auto VI,
          Leonida e Vice City pertencem exclusivamente aos seus respectivos
          titulares de direitos.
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
          contas que violem nossas diretrizes, realizem spam, automação abusiva,
          enviem material vazado ou tentem comprometer a segurança do serviço.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          4. Conteúdo enviado pela comunidade (UGC)
        </h2>
        <p>
          Ao publicar{" "}
          <strong>
            outfits, peças de lojas, veículos, guias de Easter Eggs, fotos, links
            de vídeos incorporados, dicas textuais ou sugestões de marcadores
          </strong>
          , você declara ser autor ou possuir permissão legítima para
          compartilhá-los e concede ao {brandName} licença gratuita, não
          exclusiva e mundial para exibir, indexar e moderar esse conteúdo na
          plataforma, preservando o crédito ao seu <code>@usuário</code> ou ao
          criador original do vídeo. Você pode excluir sua conta ou solicitar a
          remoção de conteúdo a qualquer momento.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          5. Publicidade, patrocínios e links externos (CONAR / CDC)
        </h2>
        <p>
          Para manter o acesso gratuito à comunidade, o site exibe espaços
          publicitários (incluindo redes como o <strong>Google AdSense</strong>
          ), além de possíveis parcerias comerciais, links de afiliados ou
          planos opcionais sobre recursos próprios da plataforma web. Toda
          publicidade ou conteúdo patrocinado é claramente identificado conforme
          as normas do CDC e do CONAR. Não nos responsabilizamos por políticas ou
          serviços de sites terceiros acessados via links externos.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          6. Disponibilidade, alterações e foro
        </h2>
        <p>
          O serviço é oferecido &ldquo;como está&rdquo;, podendo receber
          atualizações de mapas, coordenadas, recursos e destes termos a
          qualquer momento. A versão vigente e sua data de atualização ficam
          sempre publicadas nesta página, regida pelas leis da República
          Federativa do Brasil.
        </p>
      </section>
    </LegalPageShell>
  );
}
