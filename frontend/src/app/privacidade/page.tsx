import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/common/LegalPageShell";

export const metadata: Metadata = {
  title: "Política de Privacidade e Uso de Dados (LGPD)",
  description:
    "Saiba como o GTA6 Maps coleta, armazena, protege e utiliza dados pessoais, cookies de navegação e publicidade em conformidade com a LGPD e GDPR.",
  alternates: { canonical: "/privacidade" },
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      activeHref="/privacidade"
      title="Política de Privacidade e Uso de Dados"
      subtitle="Transparência total sobre como tratamos suas informações de acordo com a LGPD (Lei nº 13.709/2018) e diretrizes de publicidade digital."
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          1. Quem somos e escopo desta política
        </h2>
        <p>
          O <strong>GTA6 Maps</strong> é uma plataforma web interativa dedicada
          ao mapeamento de locais, rotas, colecionáveis e guias de Grand Theft
          Auto VI (Leonida e Vice City). Esta política explica quais dados
          tratamos, por que os coletamos, por quanto tempo os mantemos e quais
          são seus direitos como titular.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          2. Dados que coletamos
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            <strong>Navegação sem cadastro:</strong> você pode usar o mapa,
            filtros, rotas e checklist sem criar conta. O progresso local fica
            salvo apenas no <code>localStorage</code> do seu próprio navegador.
          </li>
          <li>
            <strong>Cadastro opcional de conta:</strong> ao criar uma conta,
            coletamos seu <code>@usuário</code>, nome de exibição, endereço de
            e-mail e senha (armazenada exclusivamente em hash irreversível{" "}
            <code>bcrypt</code>).
          </li>
          <li>
            <strong>Dados técnicos e telemetria de uso:</strong> endereço IP
            (usado para segurança, proteção contra abusos e geolocalização
            aproximada por país/cidade), tipo de dispositivo, idioma preferido e
            interações agregadas no mapa (buscas, categorias acessadas, rotas
            traçadas e erros técnicos).
          </li>
          <li>
            <strong>Contribuições públicas:</strong> fotos, guias em vídeo,
            dicas e sugestões de novos locais enviados voluntariamente ficam
            associados ao seu <code>@usuário</code> público.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          3. Base legal e finalidades (LGPD)
        </h2>
        <p>
          Tratamos dados pessoais com fundamento no{" "}
          <strong>consentimento</strong> (cookies não essenciais e publicidade),
          na <strong>execução de contrato</strong> (autenticação e sincronização
          de checklist na nuvem) e no <strong>legítimo interesse</strong>{" "}
          (segurança da API, prevenção a ataques de força bruta, diagnóstico de
          erros e melhoria contínua de performance).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          4. Publicidade, Google AdSense e parceiros de marketing
        </h2>
        <p>
          Para manter o GTA6 Maps gratuito, podemos exibir anúncios fornecidos
          por redes parceiras, incluindo o <strong>Google AdSense</strong>, bem
          como links patrocinados ou programas de afiliados devidamente
          identificados.
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            Fornecedores terceiros, incluindo o Google, utilizam cookies para
            veicular anúncios com base em visitas anteriores do usuário a este
            ou a outros sites.
          </li>
          <li>
            O uso de cookies de publicidade permite que o Google e seus
            parceiros exibam anúncios mais relevantes. Você pode desativar a
            publicidade personalizada a qualquer momento nas{" "}
            <a
              href="https://adssettings.google.com"
              target="_blank"
              rel="noreferrer"
              className="text-sky-300 underline hover:text-white"
            >
              Configurações de Anúncios do Google
            </a>{" "}
            ou clicando em <strong>Preferências de Cookies</strong> no rodapé.
          </li>
          <li>
            Nunca vendemos sua base de e-mails ou dados pessoais identificáveis
            a terceiros.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          5. Retenção, geolocalização e segurança dos dados
        </h2>
        <p>
          Utilizamos criptografia em trânsito (HTTPS/TLS), isolamento de banco
          de dados e Redis em rede privada, senhas com hash forte (bcrypt) e
          controle de acesso por cargo (RBAC). A resolução geográfica aproximada
          (país/cidade para métricas agregadas de acesso) ocorre via cabeçalhos
          de borda ou consulta compatível com uso comercial sem armazenamento de
          endereço residencial exato. O histórico de segurança de IPs na conta
          mantém no máximo os <strong>10 registros mais recentes</strong>. Logs
          técnicos de requisição da API são automaticamente descartados após{" "}
          <strong>30 dias</strong> e eventos de telemetria agregada após{" "}
          <strong>90 dias</strong>.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          6. Seus direitos como titular (Art. 18 da LGPD) &amp; Autoatendimento
        </h2>
        <p>
          Você pode exercer seus direitos a qualquer momento diretamente nas{" "}
          <strong>Configurações do seu Perfil</strong> (quando conectado):
          baixar uma cópia estruturada em JSON de todos os seus dados pessoais
          (<em>Portabilidade</em>) ou executar a{" "}
          <strong>exclusão definitiva da conta</strong> com revogação imediata
          das sessões e remoção em cascata dos vínculos identificáveis. Para
          solicitações adicionais, revogação de cookies ou dúvidas, acesse{" "}
          <Link href="/sobre" className="text-sky-300 underline hover:text-white">
            Sobre &amp; Contato
          </Link>{" "}
          ou escreva para{" "}
          <span className="font-mono text-sky-300">contato@gta6maps.com.br</span>.
          Para reivindicações de direitos autorais, consulte nossa página de{" "}
          <Link href="/dmca" className="text-sky-300 underline hover:text-white">
            DMCA &amp; Remoção de Conteúdo
          </Link>{" "}
          e os{" "}
          <Link href="/creditos" className="text-sky-300 underline hover:text-white">
            Créditos &amp; Licenças
          </Link>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
