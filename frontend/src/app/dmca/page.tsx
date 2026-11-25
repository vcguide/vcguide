import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/common/LegalPageShell";

export const metadata: Metadata = {
  title: "Política de DMCA e Remoção de Conteúdo (Notice & Takedown)",
  description:
    "Canal oficial do GTA6 Maps para notificação de direitos autorais, marcas registradas e solicitações de remoção de conteúdo nos termos do Marco Civil da Internet e DMCA.",
  alternates: { canonical: "/dmca" },
};

export default function DmcaPage() {
  return (
    <LegalPageShell
      activeHref="/dmca"
      title="DMCA &amp; Remoção de Conteúdo"
      subtitle="Procedimento oficial de Notice and Takedown conforme o Marco Civil da Internet (Lei nº 12.965/2014, Art. 19), a LDA (Lei nº 9.610/1998) e o DMCA (17 U.S.C. § 512)."
      updatedAt="25 de novembro de 2026"
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          1. Respeito à Propriedade Intelectual
        </h2>
        <p>
          O <strong>GTA6 Maps</strong> é uma plataforma interativa independente de
          fãs e respeita integralmente direitos autorais, marcas registradas e
          direitos de imagem de terceiros. Fotos de pontos de interesse, guias em
          vídeo incorporados (via embeds oficiais), dicas e sugestões podem ser
          submetidos pela comunidade e estão sujeitos à moderação. Caso identifique
          qualquer material que infrinja seus direitos, você pode solicitar sua
          remoção imediata pelo procedimento abaixo.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          2. Como enviar uma Notificação de Remoção
        </h2>
        <p>
          Envie um e-mail para o nosso agente designado em{" "}
          <span className="font-mono font-semibold text-sky-300">
            dmca@gta6maps.com.br
          </span>{" "}
          (com cópia opcional para{" "}
          <span className="font-mono text-sky-300">contato@gta6maps.com.br</span>
          ) contendo obrigatoriamente:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            <strong>Identificação do notificante:</strong> nome completo ou razão
            social, e-mail de contato, endereço e comprovação de titularidade ou
            mandato do titular dos direitos.
          </li>
          <li>
            <strong>Localização exata (URL/Slug):</strong> o link direto da página
            ou marcador no GTA6 Maps (ex.: <code>/pin/...</code>) onde o conteúdo
            supostamente infrator está publicado.
          </li>
          <li>
            <strong>Descrição da obra protegida:</strong> explicação clara do
            material original protegido por direito autoral ou marca e em que
            consiste a violação.
          </li>
          <li>
            <strong>Declaração de boa-fé:</strong> afirmação expressa de que o uso
            reclamado não é autorizado pelo titular, representante legal ou pela
            lei aplicável, sob as penas da lei.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          3. Prazo de Atendimento (SLA) e Contranotificação
        </h2>
        <p>
          Notificações válidas e completas são analisadas com prioridade máxima e
          atendidas em até <strong>48 horas úteis</strong> com a remoção ou
          indisponibilização preventiva do conteúdo apontado. Quando o conteúdo
          tiver sido enviado por um usuário da comunidade, notificaremos o
          remetente, que poderá apresentar contranotificação fundamentada caso
          comprove licença ou autoria legítima.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          4. Vídeos Incorporados e Reincidência
        </h2>
        <p>
          Guias em vídeo exibidos nos painéis de localização utilizam players
          incorporados (embeds oficiais do YouTube) e não são hospedados nos
          servidores do GTA6 Maps. A exclusão ou alteração de visibilidade no
          provedor original reflete-se automaticamente na plataforma. Contas que
          reincidirem no envio de material protegido sem autorização são
          suspensas permanentemente conforme nossas{" "}
          <Link href="/diretrizes" className="text-sky-300 underline hover:text-white">
            Diretrizes da Comunidade
          </Link>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
