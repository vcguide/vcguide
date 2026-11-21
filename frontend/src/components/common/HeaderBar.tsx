"use client";

import Image from "next/image";
import { useTranslation } from "@/context/TranslationContext";

export function HeaderBar({
  logoSrc,
  brandName,
}: {
  logoSrc: string;
  brandName: string;
}) {
  const { language, availableLanguages, setLanguage, t } = useTranslation();

  return (
    <nav className="flex w-full items-center justify-between gap-4 border-b border-white/10 pb-4">
      <div className="flex items-center gap-3">
        <Image
          src={logoSrc}
          alt={brandName}
          width={180}
          height={36}
          priority
          className="h-9 w-auto"
        />
      </div>

      <div className="flex items-center gap-2">
        <span className="hidden text-xs text-zinc-400 sm:inline">
          {t("ui.home.language_label", "Idioma")}:
        </span>
        {availableLanguages.map((lang) => (
          <button
            key={lang}
            type="button"
            onClick={() => setLanguage(lang)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              language === lang
                ? "bg-pink-500/20 text-pink-300 border border-pink-500/40"
                : "bg-white/5 text-zinc-400 border border-white/10 hover:text-white"
            }`}
          >
            {lang}
          </button>
        ))}
      </div>
    </nav>
  );
}
