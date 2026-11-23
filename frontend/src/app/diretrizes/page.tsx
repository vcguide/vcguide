import type { Metadata } from "next";
import { LegalPageShell } from "@/components/common/LegalPageShell";

export const metadata: Metadata = {
  title: "Diretrizes da Comunidade e Moderação",
  description:
    "Regras de convivência, qualidade de envio de fotos, guias em vídeo, dicas e novos marcadores no GTA6 Maps.",
  alternates: { canonical: "/diretrizes" },
};

export default function CommunityGuidelinesPage() {
  return (
    <LegalPageShell
      activeHref="/diretrizes"
      title="Diretrizes da Comunidade"
      subtitle="Nosso objetivo é manter o mapa mais útil, confiável e respeitoso de Leonida para todos os jogadores."
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          1. Qualidade nas contribuições do mapa
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            <strong>Fotos (GTA VI e Flórida Real):</strong> envie imagens
            nítidas e diretamente relacionadas ao local selecionado. Imagens
            desfocadas, marcas d&apos;água promocionais invasivas ou fora de
            contexto serão recusadas.
          </li>
          <li>
            <strong>Guias em vídeo:</strong> informe sempre o nome real do
            criador do vídeo e, quando possível, o segundo exato em que o item
            aparece. Respeitamos os créditos de criadores brasileiros e
            internacionais.
          </li>
          <li>
            <strong>Novos marcadores e dicas:</strong> seja objetivo e claro
            (ex.: &ldquo;Atrás do balcão no 2º andar&rdquo;). Evite spoilers
            desnecessários da história principal nas descrições públicas.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          2. Condutas proibidas
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            Discurso de ódio, assédio, discriminação, conteúdo ilegal, violência
            explícita real ou material impróprio (NSFW).
          </li>
          <li>
            Spam, links maliciosos, golpes, divulgação não autorizada de
            cheats/hacks online ou vendas irregulares.
          </li>
          <li>
            Uso de bots ou scraping agressivo contra nossa API para sobrecarregar
            o servidor.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          3. Moderação e medidas aplicáveis
        </h2>
        <p>
          Envios da comunidade passam pela fila de revisão dos nossos
          moderadores e cartógrafos. Contribuidores recorrentes com bom
          histórico podem receber cargos especiais como <strong>Criador</strong>{" "}
          ou <strong>Cartógrafo</strong>. Violações podem resultar em rejeição
          do envio, remoção da dica ou suspensão definitiva da conta.
        </p>
      </section>
    </LegalPageShell>
  );
}
