import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/common/LegalPageShell";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Política de Cookies e Publicidade",
  description:
    "Entenda quais cookies e armazenamentos locais o VC Guide utiliza para sessão, preferências, Consent Mode v2 e Google AdSense.",
  alternates: { canonical: "/cookies" },
};

export default function CookiesPolicyPage() {
  const brandName = LocalConfigLoader.getAppConfig().brand.name;

  return (
    <LegalPageShell
      activeHref="/cookies"
      title="Política de Cookies e Publicidade"
      subtitle="Controle granular de privacidade, armazenamento local e conformidade com o Google Consent Mode v2."
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          1. O que são cookies e armazenamento local?
        </h2>
        <p>
          Cookies são pequenos identificadores salvos pelo navegador quando você
          visita um site. O <strong>{brandName}</strong> utiliza cookies
          estritamente necessários com proteção <code>HttpOnly</code>,{" "}
          <code>Secure</code> e <code>SameSite=Lax</code> (
          <code>__Host-vcg_session</code> e <code>__Host-vcg_csrf</code>) para
          manter sua sessão autenticada sem nunca expor tokens de login ao
          JavaScript ou ao <code>localStorage</code>. O{" "}
          <code>localStorage</code> armazena apenas preferências não sensíveis
          como checklist offline, filtros, idioma e escolha de privacidade.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          2. Categorias e controle independente (LGPD &amp; Consent Mode v2)
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-white/80">
          <li>
            <strong>Essenciais (sempre ativos):</strong> cookies de segurança (
            <code>__Host-vcg_session</code> HttpOnly e{" "}
            <code>__Host-vcg_csrf</code> anti-CSRF), além do armazenamento local
            para idioma selecionado, marcadores pessoais, progresso do mapa e
            registro da sua preferência de privacidade.
          </li>
          <li>
            <strong>Análise e desempenho (opt-in — <code>analytics_storage</code>):</strong>{" "}
            ativados apenas se você autorizar. Ajudam a medir tempo de resposta,
            regiões mais consultadas e falhas técnicas para otimizar rotas e mapa.
          </li>
          <li>
            <strong>Publicidade (opt-in — Google AdSense):</strong> abrangem{" "}
            <code>ad_storage</code>, <code>ad_user_data</code> e{" "}
            <code>ad_personalization</code>. Permanecem bloqueados por padrão até
            sua permissão expressa, garantindo anúncios compatíveis com o modelo
            gratuito da plataforma.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          3. Como personalizar ou revogar a qualquer momento
        </h2>
        <p>
          Clique no botão <strong>Preferências de Cookies</strong> no rodapé de
          qualquer página para ativar ou desativar individualmente{" "}
          <em>Análise</em> e <em>Publicidade</em> sem prejuízo à navegação no
          mapa. Você também pode limpar cookies diretamente nas configurações do
          seu navegador ou consultar nossa{" "}
          <Link
            href="/privacidade"
            className="text-sky-300 underline hover:text-white"
          >
            Política de Privacidade
          </Link>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
