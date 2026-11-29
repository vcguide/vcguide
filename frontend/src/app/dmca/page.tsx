import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/common/LegalPageShell";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Política de DMCA e Remoção de Conteúdo (Notice & Takedown)",
  description:
    "Canal oficial do VC Guide para notificação de direitos autorais, marcas registradas e remoção rápida nos termos do Marco Civil da Internet e DMCA § 512.",
  alternates: { canonical: "/dmca" },
};

export default function DmcaPage() {
  const appConfig = LocalConfigLoader.getAppConfig();
  const brandName = appConfig.brand.name;
  const dmcaEmail = appConfig.contact?.dmcaEmail ?? "dmca@vcguide.com.br";
  const supportEmail =
    appConfig.contact?.supportEmail ?? "contato@vcguide.com.br";

  return (
    <LegalPageShell
      activeHref="/dmca"
      title="DMCA &amp; Remoção de Conteúdo"
      subtitle="Procedimento oficial de Notice and Takedown conforme o Marco Civil da Internet (Lei nº 12.965/2014, Art. 19), a LDA (Lei nº 9.610/1998) e o DMCA (17 U.S.C. § 512)."
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          1. Respeito à Propriedade Intelectual
        </h2>
        <p>
          O <strong>{brandName}</strong> é um guia independente de fãs e
          respeita integralmente direitos autorais, marcas registradas e
          direitos de imagem de terceiros. Fotos, outfits, registros de
          veículos, guias de Easter Eggs, dicas e embeds de vídeo enviados pela
          comunidade passam por moderação e podem ser imediatamente removidos
          mediante notificação válida abaixo.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          2. Como enviar uma Notificação de Remoção
        </h2>
        <p>
          Encaminhe sua notificação ao nosso agente designado em{" "}
          <span className="font-mono font-semibold text-sky-300">
            {dmcaEmail}
          </span>{" "}
          (cópia opcional para{" "}
          <span className="font-mono text-sky-300">{supportEmail}</span>)
          informando:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            <strong>Identificação do notificante:</strong> nome completo ou razão
            social, e-mail de contato, endereço e comprovação de titularidade ou
            procuração do titular dos direitos.
          </li>
          <li>
            <strong>Localização exata (URL/Slug):</strong> o link direto da página
            no {brandName} (ex.: <code>/locais/...</code>,{" "}
            <code>/outfits</code>, <code>/veiculos</code> ou{" "}
            <code>/easter-eggs</code>) onde o conteúdo apontado está publicado.
          </li>
          <li>
            <strong>Descrição da obra protegida:</strong> identificação clara da
            obra original protegida e demonstração objetiva da suposta violação.
          </li>
          <li>
            <strong>Declaração de boa-fé:</strong> afirmação expressa de que o uso
            reclamado não é autorizado pelo titular, agente legal ou pela lei
            aplicável, sob as penas da lei.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          3. Prazo de Atendimento (SLA) e Contranotificação
        </h2>
        <p>
          Notificações válidas são tratadas com prioridade máxima e atendidas em
          até <strong>48 horas úteis</strong> com a remoção ou bloqueio
          preventivo do conteúdo indicado. O autor da contribuição é notificado
          e pode apresentar contranotificação formal nos termos do DMCA caso
          comprove licença ou autoria legítima.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          4. Vídeos Incorporados e Reincidência (17 U.S.C. § 512(i))
        </h2>
        <p>
          Guias em vídeo utilizam players oficiais incorporados (YouTube) e não
          são hospedados nos servidores do {brandName}. Contas que reincidirem
          no envio de material protegido sem autorização ou vazamentos são
          encerradas definitivamente conforme nossas{" "}
          <Link href="/diretrizes" className="text-sky-300 underline hover:text-white">
            Diretrizes da Comunidade
          </Link>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
