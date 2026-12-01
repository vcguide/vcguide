"use client";

import { Cookie } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/assets/BrandLogo";

export function GtaFooter() {
  const openCookieSettings = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("gta6maps:open-cookie-settings"));
    }
  };

  return (
    <footer className="mt-12 border-t border-white/15 bg-[#120d24]/90 text-white/75 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-3">
            <Link href="/" className="inline-block">
              <BrandLogo brandName="VC Guide" className="h-7" />
            </Link>
            <p className="text-xs leading-relaxed text-white/60">
              Guia e mapa interativo de exploração de Leonida e Vice City em
              português, com outfits, veículos, Easter Eggs, rotas GPS e códigos.
            </p>
            <a
              href="https://x.com/vcguidemaps"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-white/85 transition hover:border-sky-300/60 hover:bg-white/10 hover:text-white"
            >
              <span aria-hidden="true" className="font-black">𝕏</span>
              <span>@vcguidemaps</span>
            </a>
          </div>

          {/* Navegação */}
          <div>
            <h3 className="font-gta mb-3 text-xs font-extrabold tracking-widest text-white uppercase">
              Explorar
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/" className="transition hover:text-sky-300">
                  Mapa Interativo de Leonida
                </Link>
              </li>
              <li>
                <Link href="/outfits" className="transition hover:text-sky-300">
                  Outfits &amp; Lojas
                </Link>
              </li>
              <li>
                <Link href="/veiculos" className="transition hover:text-sky-300">
                  Veículos &amp; Garagem
                </Link>
              </li>
              <li>
                <Link
                  href="/easter-eggs"
                  className="transition hover:text-sky-300"
                >
                  Guias &amp; Easter Eggs
                </Link>
              </li>
              <li>
                <Link href="/codigos" className="transition hover:text-sky-300">
                  Códigos de Trapaça (PS5 &amp; Xbox)
                </Link>
              </li>
              <li>
                <Link href="/sobre" className="transition hover:text-sky-300">
                  Sobre &amp; Contato Comercial
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Privacidade */}
          <div>
            <h3 className="font-gta mb-3 text-xs font-extrabold tracking-widest text-white uppercase">
              Legal &amp; Privacidade
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link
                  href="/privacidade"
                  className="transition hover:text-sky-300"
                >
                  Política de Privacidade (LGPD)
                </Link>
              </li>
              <li>
                <Link href="/termos" className="transition hover:text-sky-300">
                  Termos e Condições de Uso
                </Link>
              </li>
              <li>
                <Link
                  href="/diretrizes"
                  className="transition hover:text-sky-300"
                >
                  Diretrizes da Comunidade
                </Link>
              </li>
              <li>
                <Link href="/cookies" className="transition hover:text-sky-300">
                  Política de Cookies &amp; Anúncios
                </Link>
              </li>
            </ul>
          </div>

          {/* Preferências & Anúncios */}
          <div>
            <h3 className="font-gta mb-3 text-xs font-extrabold tracking-widest text-white uppercase">
              Seus Dados
            </h3>
            <p className="mb-3 text-xs leading-relaxed text-white/60">
              Você controla o uso de cookies de análise e publicidade a qualquer
              momento.
            </p>
            <button
              type="button"
              onClick={openCookieSettings}
              className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/25 bg-white/5 px-3 py-1.5 text-xs font-bold tracking-wider text-white uppercase transition hover:bg-white hover:text-[#141026]"
            >
              <Cookie className="size-3.5 text-sky-300" />
              Preferências de Cookies
            </button>
          </div>
        </div>

        <div className="mt-8 border-t border-white/10 pt-5 text-[11px] leading-relaxed text-white/50">
          <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[11px] text-white/65">
            <Link href="/creditos" className="underline hover:text-white">
              Créditos &amp; Licenças (CC BY 4.0)
            </Link>
            <Link href="/dmca" className="underline hover:text-white">
              DMCA &amp; Remoção de Conteúdo
            </Link>
          </div>
          <p>
            © {new Date().getFullYear()} VC Guide (VCG). Fan-site independente
            sem vínculo, afiliação, patrocínio ou endosso da Rockstar Games ou
            Take-Two Interactive Software, Inc. Grand Theft Auto, GTA VI,
            Leonida e Vice City são marcas registradas de seus respectivos
            proprietários. Dados cartográficos baseados em dados comunitários
            sob{" "}
            <Link href="/creditos" className="underline hover:text-white">
              CC BY 4.0
            </Link>{" "}
            com atribuição a{" "}
            <a
              href="https://gtadb.org"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-white"
            >
              gtadb.org and all contributors
            </a>
            .
          </p>
        </div>
      </div>
    </footer>
  );
}
