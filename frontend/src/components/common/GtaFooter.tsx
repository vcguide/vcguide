"use client";

import { Cookie } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/assets/BrandLogo";
import { useTranslation } from "@/context/TranslationContext";

export function GtaFooter() {
  const { language, t } = useTranslation();
  const isEn = language === "en-US";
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
              {t(
                "ui.footer.tagline",
                isEn
                  ? "Interactive exploration map and guide for Leonida and Vice City with outfits, vehicles, Easter Eggs, GPS routes, and cheat codes."
                  : "Guia e mapa interativo de exploração de Leonida e Vice City em português, com outfits, veículos, Easter Eggs, rotas GPS e códigos."
              )}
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

          {/* Navigation */}
          <div>
            <h3 className="font-gta mb-3 text-xs font-extrabold tracking-widest text-white uppercase">
              {t("ui.footer.explore", isEn ? "Explore" : "Explorar")}
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/" className="transition hover:text-sky-300">
                  {t(
                    "ui.footer.interactive_map",
                    isEn ? "Leonida Interactive Map" : "Mapa Interativo de Leonida"
                  )}
                </Link>
              </li>
              <li>
                <Link href="/outfits" className="transition hover:text-sky-300">
                  {t(
                    "ui.footer.outfits_stores",
                    isEn ? "Outfits & Stores" : "Outfits & Lojas"
                  )}
                </Link>
              </li>
              <li>
                <Link href="/veiculos" className="transition hover:text-sky-300">
                  {t(
                    "ui.footer.vehicles_garage",
                    isEn ? "Vehicles & Garage" : "Veículos & Garagem"
                  )}
                </Link>
              </li>
              <li>
                <Link
                  href="/easter-eggs"
                  className="transition hover:text-sky-300"
                >
                  {t(
                    "ui.footer.easter_eggs",
                    isEn ? "Guides & Easter Eggs" : "Guias & Easter Eggs"
                  )}
                </Link>
              </li>
              <li>
                <Link href="/codigos" className="transition hover:text-sky-300">
                  {t(
                    "ui.footer.cheats",
                    isEn
                      ? "Cheat Codes (PS5 & Xbox)"
                      : "Códigos de Trapaça (PS5 & Xbox)"
                  )}
                </Link>
              </li>
              <li>
                <Link href="/sobre" className="transition hover:text-sky-300">
                  {t(
                    "ui.footer.about_ads",
                    isEn ? "About & Business Contact" : "Sobre & Contato Comercial"
                  )}
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Privacy */}
          <div>
            <h3 className="font-gta mb-3 text-xs font-extrabold tracking-widest text-white uppercase">
              {t("ui.footer.legal", isEn ? "Legal & Privacy" : "Legal & Privacidade")}
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link
                  href="/privacidade"
                  className="transition hover:text-sky-300"
                >
                  {t(
                    "ui.footer.privacy",
                    isEn ? "Privacy Policy (LGPD)" : "Política de Privacidade (LGPD)"
                  )}
                </Link>
              </li>
              <li>
                <Link href="/termos" className="transition hover:text-sky-300">
                  {t(
                    "ui.footer.terms",
                    isEn ? "Terms of Service" : "Termos e Condições de Uso"
                  )}
                </Link>
              </li>
              <li>
                <Link
                  href="/diretrizes"
                  className="transition hover:text-sky-300"
                >
                  {t(
                    "ui.footer.guidelines",
                    isEn ? "Community Guidelines" : "Diretrizes da Comunidade"
                  )}
                </Link>
              </li>
              <li>
                <Link href="/cookies" className="transition hover:text-sky-300">
                  {t(
                    "ui.footer.cookies",
                    isEn ? "Cookies & Ads Policy" : "Política de Cookies & Anúncios"
                  )}
                </Link>
              </li>
            </ul>
          </div>

          {/* Preferences & Ads */}
          <div>
            <h3 className="font-gta mb-3 text-xs font-extrabold tracking-widest text-white uppercase">
              {t("ui.footer.your_data", isEn ? "Your Data" : "Seus Dados")}
            </h3>
            <p className="mb-3 text-xs leading-relaxed text-white/60">
              {t(
                "ui.footer.cookie_control_desc",
                isEn
                  ? "You control analytics and advertising cookie preferences at any time."
                  : "Você controla o uso de cookies de análise e publicidade a qualquer momento."
              )}
            </p>
            <button
              type="button"
              onClick={openCookieSettings}
              className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded border border-white/25 bg-white/5 px-3 py-1.5 text-xs font-bold tracking-wider text-white uppercase transition hover:bg-white hover:text-[#141026]"
            >
              <Cookie className="size-3.5 text-sky-300" />
              {t(
                "ui.footer.cookie_prefs",
                isEn ? "Cookie Preferences" : "Preferências de Cookies"
              )}
            </button>
          </div>
        </div>

        <div className="mt-8 border-t border-white/10 pt-5 text-[11px] leading-relaxed text-white/50">
          <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[11px] text-white/65">
            <Link href="/creditos" className="underline hover:text-white">
              {t(
                "ui.footer.credits_licenses",
                isEn ? "Credits & Licenses (CC BY 4.0)" : "Créditos & Licenças (CC BY 4.0)"
              )}
            </Link>
            <Link href="/dmca" className="underline hover:text-white">
              {t(
                "ui.footer.dmca",
                isEn ? "DMCA & Content Removal" : "DMCA & Remoção de Conteúdo"
              )}
            </Link>
          </div>
          <p>
            © {new Date().getFullYear()} VC Guide (VCG).{" "}
            {t(
              "ui.footer.disclaimer_prefix",
              isEn
                ? "Independent fan-site with no affiliation, sponsorship, or endorsement from Rockstar Games or Take-Two Interactive Software, Inc. Grand Theft Auto, GTA VI, Leonida, and Vice City are trademarks of their respective owners. Map cartography based on community data under"
                : "Fan-site independente sem vínculo, afiliação, patrocínio ou endosso da Rockstar Games ou Take-Two Interactive Software, Inc. Grand Theft Auto, GTA VI, Leonida e Vice City são marcas registradas de seus respectivos proprietários. Dados cartográficos baseados em dados comunitários sob"
            )}{" "}
            <Link href="/creditos" className="underline hover:text-white">
              CC BY 4.0
            </Link>{" "}
            {t("ui.footer.attribution_connector", isEn ? "with attribution to" : "com atribuição a")}{" "}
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
