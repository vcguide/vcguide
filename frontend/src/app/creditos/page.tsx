import type { Metadata } from "next";
import { LegalPageShell } from "@/components/common/LegalPageShell";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export const metadata: Metadata = {
  title: "Créditos, Licenças Abertas e Atribuições (CC BY 4.0)",
  description:
    "Atribuições de dados comunitários sob Creative Commons (CC BY 4.0), licenças de geolocalização, bibliotecas abertas e identidade visual original do VC Guide.",
  alternates: { canonical: "/creditos" },
};

export default function CreditsPage() {
  const brandName = LocalConfigLoader.getAppConfig().brand.name;

  return (
    <LegalPageShell
      activeHref="/creditos"
      title="Créditos, Licenças &amp; Atribuições"
      subtitle={`Reconhecimento transparente das fontes comunitárias, licenças Creative Commons e tecnologias abertas que viabilizam o ${brandName}.`}
    >
      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          1. Base Cartográfica Comunitária (CC BY 4.0)
        </h2>
        <p>
          Parte das coordenadas iniciais de pontos de interesse, regiões de
          referência e taxonomia comunitária do projeto utiliza e adapta dados
          catalogados colaborativamente por{" "}
          <a
            href="https://gtadb.org"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-sky-300 underline hover:text-white"
          >
            gtadb.org and all contributors
          </a>
          , licenciados sob a licença{" "}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-sky-300 underline hover:text-white"
          >
            Creative Commons Attribution 4.0 International (CC BY 4.0)
          </a>
          .
        </p>
        <p className="text-white/75">
          <strong>Alterações realizadas:</strong> normalização de coordenadas para
          projeção planar WebGL2 customizada, polígonos de bairros e condados,
          tradução e adaptação editorial para português brasileiro (PT-BR),
          categorização ampliada e verificação contínua com envios da comunidade
          lusófona. O uso desta base não implica endosso dos autores originais ao{" "}
          {brandName}.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          2. Identidade Visual Original Vice Neon Deco &amp; Ícones
        </h2>
        <p>
          O logotipo <strong>{brandName} (VCG)</strong>, a bússola tática em
          gradiente neon, todos os marcadores do mapa (atlas vetorial SVG/Sprite
          2x) e os ícones de interface são ilustrações vetoriais originais do
          projeto ou baseadas em{" "}
          <a
            href="https://lucide.dev"
            target="_blank"
            rel="noreferrer"
            className="text-sky-300 underline hover:text-white"
          >
            Lucide Icons
          </a>{" "}
          (licença ISC), sem reutilização de marcas registradas ou ativos
          proprietários fechados de terceiros.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          3. Geolocalização de Tráfego (Uso Comercial Autorizado)
        </h2>
        <p>
          Estatísticas geográficas agregadas de disponibilidade utilizam cabeçalhos
          de borda e a API pública{" "}
          <a
            href="https://www.geojs.io/"
            target="_blank"
            rel="noreferrer"
            className="text-sky-300 underline hover:text-white"
          >
            GeoJS
          </a>
          , alimentada pelos bancos GeoLite2 da MaxMind sob licença{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/"
            target="_blank"
            rel="noreferrer"
            className="text-sky-300 underline hover:text-white"
          >
            CC BY-SA 4.0
          </a>
          .
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          4. Tecnologias e Código Aberto
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-white/80">
          <li>
            <strong>MapLibre GL JS</strong> (BSD-3-Clause) — renderização WebGL2
            de mapas e camadas vetoriais.
          </li>
          <li>
            <strong>Next.js &amp; React</strong> (MIT) — aplicação web e rotas
            estáticas/SSR.
          </li>
          <li>
            <strong>Fastify, Drizzle ORM &amp; Zod</strong> (MIT) — API REST,
            tipagem e validação estrita de contratos.
          </li>
          <li>
            <strong>Barlow Condensed / Barlow</strong> (SIL Open Font License) —
            tipografia da interface.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-gta text-lg font-bold tracking-wider text-sky-300 uppercase">
          5. Aviso de Propriedade Intelectual (Fan-Site)
        </h2>
        <p>
          O {brandName} é um projeto independente feito por fãs, sem vínculo,
          patrocínio ou afiliação à <strong>Rockstar Games</strong> ou à{" "}
          <strong>Take-Two Interactive Software, Inc.</strong> Todos os nomes de
          marcas, cidades fictícias e referências ao universo Grand Theft Auto
          pertencem aos seus respectivos titulares.
        </p>
      </section>
    </LegalPageShell>
  );
}
