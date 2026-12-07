"use client";

import { Check, Globe, X } from "lucide-react";
import React from "react";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";

export function LanguageSuggestionBanner() {
  const {
    language,
    availableLanguages,
    showLanguageBanner,
    setLanguage,
    confirmDetectedLanguage,
    dismissLanguageBanner,
    t,
  } = useTranslation();

  if (!showLanguageBanner || availableLanguages.length < 2) {
    return null;
  }

  const alternateLang =
    availableLanguages.find((l) => l !== language) ?? "pt-BR";
  const isEnglish = language === "en-US";

  return (
    <aside
      role="status"
      aria-live="polite"
      className="fixed right-3 bottom-16 left-3 z-40 mx-auto flex max-w-md items-center justify-between gap-2.5 rounded-xl border border-sky-400/35 bg-[#141026]/95 px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-xl md:bottom-4 md:left-1/2 md:right-auto md:-translate-x-1/2"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300">
          <Globe className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-white">
            {isEnglish
              ? "Language set to English"
              : "Idioma ajustado para Português"}
          </p>
          <p className="truncate text-[11px] text-white/65">
            {t(
              "ui.lang.auto_detected_desc",
              isEnglish
                ? "Matched your device language automatically."
                : "Detectamos o idioma do seu dispositivo."
            )}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick(
              "lang_banner_keep",
              "language_banner",
              { language }
            );
            confirmDetectedLanguage();
          }}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-sky-400 px-2.5 py-1.5 text-[11px] font-extrabold text-[#141026] transition hover:bg-sky-300"
        >
          <Check className="size-3" />
          {isEnglish ? "Keep" : "Manter"}
        </button>
        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick(
              "lang_banner_switch",
              "language_banner",
              { target: alternateLang }
            );
            setLanguage(alternateLang);
          }}
          className="cursor-pointer rounded-lg border border-white/20 bg-white/5 px-2 py-1.5 text-[11px] font-bold text-white/85 transition hover:bg-white/15"
        >
          {alternateLang === "pt-BR" ? "PT-BR" : "EN-US"}
        </button>
        <button
          type="button"
          onClick={() => {
            telemetry.trackButtonClick(
              "lang_banner_dismiss",
              "language_banner"
            );
            dismissLanguageBanner();
          }}
          aria-label={t(
            "ui.lang.dismiss_aria",
            isEnglish ? "Dismiss language banner" : "Fechar sugestão de idioma"
          )}
          className="cursor-pointer rounded-lg p-1 text-white/55 hover:bg-white/10 hover:text-white"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </aside>
  );
}
