import type { Metadata } from "next";
import { LegalPageShell } from "@/components/common/LegalPageShell";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Diretrizes da Comunidade e Moderação",
  description:
    "Regras de convivência, qualidade e aprovação para outfits, veículos, Easter Eggs, fotos, vídeos e marcadores no VC Guide.",
  alternates: { canonical: "/diretrizes" },
};

export default function CommunityGuidelinesPage() {
  const brandName = LocalConfigLoader.getAppConfig().brand.name;

  return (
    <LegalPageShell
      activeHref="/diretrizes"
      title="Diretrizes da Comunidade"
      subtitle={`Nosso objetivo é manter no ${brandName} o guia mais útil, seguro e confiável de Leonida para todos os jogadores.`}
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          1. Qualidade nos envios da comunidade
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            <strong>Outfits &amp; Peças de Lojas:</strong> selecione corretamente
            a loja no mapa e informe o valor aproximado em dólares ($ USD) e o
            personagem correspondente.
          </li>
          <li>
            <strong>Veículos &amp; Garagem:</strong> descreva claramente o local
            ou método de obtenção, oficina recomendada e se exige WAiNK ou Key
            Cloner.
          </li>
          <li>
            <strong>Easter Eggs &amp; Passo a Passo:</strong> organize as
            etapas em ordem lógica e marque obrigatoriamente o aviso de{" "}
            <strong>Contém spoilers</strong> sempre que envolver missões ou
            revelações da história principal.
          </li>
          <li>
            <strong>Fotos e Guias em Vídeo:</strong> envie capturas nítidas sem
            marcas d&apos;água promocionais invasivas e mantenha sempre o crédito
            ao criador original do vídeo.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          2. Condutas e conteúdos proibidos
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            Material confidencial vazado (leaks não publicados oficialmente),
            conteúdo ilegal, violência explícita real ou material impróprio
            (NSFW/ódio/assédio).
          </li>
          <li>
            Spam, links maliciosos, golpes, vendas comerciais não autorizadas ou
            divulgação de cheats/hacks maliciosos para modos online.
          </li>
          <li>
            Uso de bots ou scraping agressivo contra nossa API pública ou
            privada.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          3. Fila de revisão vs publicação da equipe
        </h2>
        <p>
          Envios feitos por jogadores entram na fila de moderação do painel{" "}
          <strong>Admin</strong> e aparecem no catálogo público após verificação
          da equipe. Contribuidores reconhecidos com cargos de{" "}
          <strong>Criador</strong>, <strong>Cartógrafo</strong> ou moderação
          contam com publicação imediata auditada pelo histórico da plataforma.
          Violações podem resultar na remoção do envio ou encerramento da conta.
        </p>
      </section>
    </LegalPageShell>
  );
}
