import type { Metadata } from "next";
import { LegalPageShell } from "@/components/common/LegalPageShell";

export const metadata: Metadata = {
  title: "Política de Cookies e Publicidade",
  description:
    "Entenda quais cookies e armazenamentos locais o GTA6 Maps utiliza para sessão, preferências, análise e anúncios.",
  alternates: { canonical: "/cookies" },
};

export default function CookiesPolicyPage() {
  return (
    <LegalPageShell
      activeHref="/cookies"
      title="Política de Cookies e Publicidade"
      subtitle="Explicação clara sobre cookies, armazenamento local e como controlar suas preferências."
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          1. O que são cookies e armazenamento local?
        </h2>
        <p>
          Cookies são pequenos arquivos salvos pelo navegador quando você visita
          um site. Além deles, o GTA6 Maps utiliza o{" "}
          <code>localStorage</code> do navegador para manter seu checklist de
          locais encontrados, filtros ativos e idioma escolhido mesmo sem conta.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          2. Categorias que utilizamos
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-white/80">
          <li>
            <strong>Essenciais (sempre ativos):</strong> mantêm sua sessão
            autenticada, idioma selecionado, marcadores pessoais, progresso do
            mapa e a própria gravação da sua escolha de consentimento.
          </li>
          <li>
            <strong>Análise e desempenho:</strong> ajudam a entender quais
            regiões, categorias e rotas são mais usadas e onde ocorrem travamentos
            ou erros, permitindo melhorar a velocidade do mapa.
          </li>
          <li>
            <strong>Publicidade e parceiros (Google AdSense):</strong> usados
            apenas mediante consentimento para exibir anúncios relevantes e
            medir desempenho de campanhas que sustentam o servidor gratuito.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          3. Como alterar ou revogar seu consentimento
        </h2>
        <p>
          Você pode alterar sua escolha a qualquer momento clicando no botão{" "}
          <strong>Preferências de Cookies</strong> no rodapé desta página, ou
          bloqueando cookies diretamente nas configurações do seu navegador
          (Chrome, Safari, Firefox ou Edge).
        </p>
      </section>
    </LegalPageShell>
  );
}
