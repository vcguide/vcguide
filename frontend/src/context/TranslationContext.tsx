"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { httpClient } from "@/services/api/clients";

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

  const [language, setLanguageState] = useState<string>(initialLanguage);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved && availableLanguages.includes(saved) && saved !== initialLanguage) {
          setLanguageState(saved);
        }
      } catch {
        /* Ignore storage restrictions */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [availableLanguages, initialLanguage]);

  const setLanguage = useCallback(
    (nextLang: string) => {
      if (!availableLanguages.includes(nextLang)) return;
      setLanguageState(nextLang);
      try {
        window.localStorage.setItem(STORAGE_KEY, nextLang);
      } catch {
        /* Ignore storage restrictions */
      }

      /* Optionally refresh live JSON dictionary from backend without blocking UI. */
      void httpClient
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

  const contextValue = useMemo<TranslationContextValue>(
    () => ({
      language,
      availableLanguages,
      setLanguage,
      t,
    }),
    [language, availableLanguages, setLanguage, t]
  );

  return (
    <TranslationContext.Provider value={contextValue}>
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
