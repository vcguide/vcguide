"use client";

import Link from "next/link";
import type React from "react";
import { GtaFooter } from "@/components/common/GtaFooter";
import { GtaTopBar } from "@/components/common/GtaTopBar";
import { useTranslation } from "@/context/TranslationContext";

const LEGAL_LINKS = [
  { href: "/privacidade", labelPt: "Privacidade", labelEn: "Privacy" },
  { href: "/termos", labelPt: "Termos de Uso", labelEn: "Terms of Use" },
  { href: "/diretrizes", labelPt: "Diretrizes", labelEn: "Guidelines" },
  { href: "/cookies", labelPt: "Cookies", labelEn: "Cookies" },
  { href: "/creditos", labelPt: "Créditos", labelEn: "Credits" },
  { href: "/dmca", labelPt: "DMCA", labelEn: "DMCA" },
  { href: "/sobre", labelPt: "Sobre & Contato", labelEn: "About & Contact" },
];

export function LegalPageShell({
  activeHref,
  title,
  subtitle,
  updatedAt = "29 de novembro de 2026",
  children,
}: {
  activeHref: string;
  title: string;
  subtitle: string;
  updatedAt?: string;
  children: React.ReactNode;
}) {
  const { language, t } = useTranslation();
  const isEn = language === "en-US";
  const displayUpdatedAt =
    isEn && updatedAt === "29 de novembro de 2026"
      ? "November 29, 2026"
      : updatedAt;

  return (
    <div
      className="flex h-[100dvh] flex-col overflow-y-auto text-white"
      style={{
        backgroundImage:
          "linear-gradient(155deg, #17112b 0%, #342366 48%, #5b3da8 100%)",
      }}
    >
      <GtaTopBar activeTab="map" />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:py-10">
        {/* Legal quick navigation */}
        <div className="mb-6 flex flex-wrap gap-2">
          {LEGAL_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`font-gta rounded px-3.5 py-1.5 text-xs font-extrabold tracking-wider uppercase transition ${
                activeHref === item.href
                  ? "bg-white text-[#141026] shadow"
                  : "border border-white/20 bg-[#141026]/65 text-white/75 hover:bg-white/10 hover:text-white"
              }`}
            >
              {isEn ? item.labelEn : item.labelPt}
            </Link>
          ))}
        </div>

        <article className="rounded-lg border border-white/15 bg-[#141026]/80 p-6 shadow-2xl backdrop-blur-xl md:p-8">
          <header className="border-b border-white/15 pb-5">
            <h1 className="font-gta text-2xl font-extrabold tracking-wider text-white uppercase md:text-3xl">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-white/70">{subtitle}</p>
            <p className="mt-2 font-mono text-[11px] text-sky-300">
              {t("ui.legal.last_updated", isEn ? "Last updated:" : "Última atualização:")}{" "}
              {displayUpdatedAt}
            </p>
          </header>

          <div className="mt-6 space-y-6 text-sm leading-relaxed text-white/85">
            {children}
          </div>
        </article>
      </main>

      <GtaFooter />
    </div>
  );
}
