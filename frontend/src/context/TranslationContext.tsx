"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { HttpClient } from "@/services/api/HttpClient";

interface TranslationContextValue {
  language: string;
  availableLanguages: string[];
  setLanguage: (lang: string) => void;
  t: (
    key: string,
    defaultValue?: string,
    params?: Record<string, string | number>
  ) => string;
}

const TranslationContext = createContext<TranslationContextValue | undefined>(
  undefined
);

const STORAGE_KEY = "gta6maps_lang";

function formatTemplate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  let formatted = template;
  for (const [k, v] of Object.entries(params)) {
    formatted = formatted.replaceAll(`{${k}}`, String(v));
  }
  return formatted;
}

export function TranslationProvider({
  initialLanguage,
  availableLanguages,
  initialDictionaries,
  children,
}: {
  initialLanguage: string;
  availableLanguages: string[];
  initialDictionaries: Record<string, Record<string, string>>;
  children: React.ReactNode;
}) {
  const [dictionaries, setDictionaries] =
    useState<Record<string, Record<string, string>>>(initialDictionaries);

  const [language, setLanguageState] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && availableLanguages.includes(saved)) {
        return saved;
      }
    }
    return initialLanguage;
  });

  const setLanguage = useCallback(
    (nextLang: string) => {
      if (!availableLanguages.includes(nextLang)) return;
      setLanguageState(nextLang);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, nextLang);
      }

      /* Optionally refresh live JSON dictionary from backend without blocking UI. */
      const client = new HttpClient();
      void client
        .get<{ language: string; messages: Record<string, string> }>(
          `/v1/public/translations/${encodeURIComponent(nextLang)}`
        )
        .then((res) => {
          if (res?.messages) {
            setDictionaries((prev) => ({ ...prev, [res.language]: res.messages }));
          }
        })
        .catch(() => {
          /* Fallback dictionary already hydrated from config/locales/*.json */
        });
    },
    [availableLanguages]
  );

  const t = useCallback(
    (
      key: string,
      defaultValue?: string,
      params?: Record<string, string | number>
    ): string => {
      const currentDict = dictionaries[language];
      const fallbackDict = dictionaries[initialLanguage];
      const raw = currentDict?.[key] ?? fallbackDict?.[key] ?? defaultValue ?? key;
      return formatTemplate(raw, params);
    },
    [dictionaries, language, initialLanguage]
  );

  return (
    <TranslationContext.Provider
      value={{ language, availableLanguages, setLanguage, t }}
    >
      {children}
    </TranslationContext.Provider>
  );
}

export function useTranslation(): TranslationContextValue {
  const ctx = useContext(TranslationContext);
  if (!ctx) {
    throw new Error("useTranslation must be used within a TranslationProvider");
  }
  return ctx;
}
