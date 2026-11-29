import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/common/LegalPageShell";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Política de Privacidade e Uso de Dados (LGPD)",
  description:
    "Saiba como o VC Guide coleta, armazena, protege e utiliza dados pessoais, Encarregado/DPO, cookies e publicidade Google AdSense em conformidade com a LGPD e GDPR.",
  alternates: { canonical: "/privacidade" },
};

export default function PrivacyPolicyPage() {
  const appConfig = LocalConfigLoader.getAppConfig();
  const brandName = appConfig.brand.name;
  const privacyEmail =
    appConfig.contact?.privacyEmail ?? "privacidade@vcguide.com.br";
  const supportEmail =
    appConfig.contact?.supportEmail ?? "contato@vcguide.com.br";

  return (
    <LegalPageShell
      activeHref="/privacidade"
      title="Política de Privacidade e Uso de Dados"
      subtitle="Transparência integral no tratamento de informações pessoais em conformidade com a LGPD (Lei nº 13.709/2018), Resolução CD/ANPD nº 18/2024 e políticas de publicidade."
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          1. Identificação e Encarregado pelo Tratamento (DPO)
        </h2>
        <p>
          O <strong>{brandName}</strong> é uma plataforma web interativa
          independente dedicada a guias, outfits, veículos, Easter Eggs e
          mapeamento de Leonida e Vice City. Nos termos do Art. 41 da LGPD, o
          canal oficial de contato do{" "}
          <strong>Encarregado pelo Tratamento de Dados Pessoais (DPO)</strong>{" "}
          é{" "}
          <span className="font-mono text-sky-300">{privacyEmail}</span> (com
          atendimento geral em{" "}
          <span className="font-mono text-sky-300">{supportEmail}</span>).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          2. Dados que coletamos
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            <strong>Navegação anônima:</strong> você pode consultar o mapa,
            filtros, outfits, veículos, Easter Eggs, rotas e checklist sem
            cadastro. O progresso local permanece exclusivamente no{" "}
            <code>localStorage</code> do seu navegador.
          </li>
          <li>
            <strong>Cadastro opcional de conta:</strong> ao criar conta,
            tratamos seu <code>@usuário</code>, nome de exibição, endereço de
            e-mail e senha armazenada apenas em hash irreversível{" "}
            <code>bcrypt</code> (custo 12).
          </li>
          <li>
            <strong>Contribuições públicas da comunidade:</strong> outfits,
            peças sugeridas, veículos cadastrados, guias de Easter Eggs, fotos,
            vídeos, dicas e novos marcadores enviados voluntariamente ficam
            associados ao seu <code>@usuário</code> público.
          </li>
          <li>
            <strong>Dados técnicos e telemetria consentida:</strong> IP de
            segurança (histórico limitado às 10 entradas mais recentes na conta),
            geolocalização aproximada por país/cidade e métricas agregadas de
            navegação e desempenho — estas últimas coletadas apenas se você
            autorizar Análise no painel de cookies.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          3. Bases legais e menores de idade (LGPD Art. 7º e 14)
        </h2>
        <p>
          Tratamos dados com base no <strong>consentimento explícito</strong>{" "}
          (cookies de análise e publicidade, separados da criação de conta), na{" "}
          <strong>execução de contrato</strong> (autenticação e sincronização na
          nuvem) e no <strong>legítimo interesse</strong> (defesa contra
          abusos, prevenção a brute force e auditoria técnica de erros). A
          criação de contas destina-se a maiores de 18 anos ou adolescentes com
          autorização do responsável legal; caso identifiquemos conta de criança
          sem consentimento específico, procederemos à exclusão imediata.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          4. Publicidade, Google AdSense e Consent Mode v2
        </h2>
        <p>
          Para manter o {brandName} gratuito, exibimos anúncios fornecidos por
          redes parceiras como o <strong>Google AdSense</strong> e eventuais
          links afiliados identificados. Seguimos o padrão{" "}
          <strong>Google Consent Mode v2</strong> (estados iniciais{" "}
          <code>ad_storage</code>, <code>ad_user_data</code>,{" "}
          <code>ad_personalization</code> e <code>analytics_storage</code>{" "}
          negados até sua decisão):
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            Fornecedores terceiros, incluindo o Google, utilizam cookies para
            veicular anúncios com base em visitas anteriores a este ou a outros
            sites, apenas conforme seu consentimento vigente.
          </li>
          <li>
            Você pode consultar{" "}
            <a
              href="https://policies.google.com/technologies/partner-sites"
              target="_blank"
              rel="noreferrer"
              className="text-sky-300 underline hover:text-white"
            >
              Como o Google utiliza dados de sites parceiros
            </a>
            , desativar anúncios personalizados em{" "}
            <a
              href="https://adssettings.google.com"
              target="_blank"
              rel="noreferrer"
              className="text-sky-300 underline hover:text-white"
            >
              Configurações de Anúncios do Google
            </a>{" "}
            ou revogar diretamente no botão{" "}
            <strong>Preferências de Cookies</strong> no rodapé.
          </li>
          <li>
            Jamais comercializamos listas de e-mails ou dados pessoais de
            usuários.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          5. Retenção, segurança e transferência internacional (Art. 33)
        </h2>
        <p>
          Aplicamos criptografia em trânsito (HTTPS/TLS), rede interna isolada
          para PostgreSQL e Redis, senhas em hash forte e controle estrito de
          acessos (RBAC). Logs técnicos de API expiram após{" "}
          <strong>30 dias</strong> e telemetria agregada após{" "}
          <strong>90 dias</strong>. Eventuais provedores globais de nuvem, CDN
          e publicidade operam com cláusulas contratuais adequadas de proteção
          de dados (LGPD Art. 33).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          6. Seus direitos (Art. 18 da LGPD) &amp; Autoatendimento
        </h2>
        <p>
          Na seção de configurações do seu Perfil, você pode a qualquer
          instante{" "}
          <strong>exportar todos os seus dados pessoais em JSON</strong>{" "}
          (incluindo conta, sessões, checklists, dicas, votos, outfits criados e
          salvos, veículos da garagem, envios e progresso em Easter Eggs) ou{" "}
          <strong>excluir definitivamente sua conta</strong> com revogação
          imediata de sessões e caches. Solicitações enviadas ao DPO (
          <span className="font-mono text-sky-300">{privacyEmail}</span>) são
          respondidas no prazo legal de até <strong>15 dias</strong> (LGPD Art.
          19, II). Para direitos autorais, acesse{" "}
          <Link href="/dmca" className="text-sky-300 underline hover:text-white">
            DMCA &amp; Remoção de Conteúdo
          </Link>{" "}
          e{" "}
          <Link href="/creditos" className="text-sky-300 underline hover:text-white">
            Créditos &amp; Licenças
          </Link>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
