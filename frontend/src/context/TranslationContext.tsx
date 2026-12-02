"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { publicApi } from "@/services/api/clients";
import { detectDeviceLanguage } from "@/utils/languageDetection";

interface TranslationContextValue {
  language: string;
  availableLanguages: string[];
  detectedDeviceLanguage: string | null;
  showLanguageBanner: boolean;
  setLanguage: (lang: string) => void;
  confirmDetectedLanguage: () => void;
  dismissLanguageBanner: () => void;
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
const BANNER_DISMISSED_KEY = "gta6maps-lang-banner-dismissed-v1";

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
  const [detectedDeviceLanguage, setDetectedDeviceLanguage] = useState<
    string | null
  >(null);
  const [showLanguageBanner, setShowLanguageBanner] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved && availableLanguages.includes(saved)) {
          if (saved !== initialLanguage) {
            setLanguageState(saved);
          }
          document.documentElement.lang = saved;
          return;
        }

        const browserLangs =
          navigator.languages && navigator.languages.length > 0
            ? navigator.languages
            : navigator.language
              ? [navigator.language]
              : [];

        const detected = detectDeviceLanguage(
          browserLangs,
          availableLanguages,
          initialLanguage
        );

        if (detected.matchedFromDevice) {
          setDetectedDeviceLanguage(detected.language);
          if (detected.language !== initialLanguage) {
            setLanguageState(detected.language);
            document.documentElement.lang = detected.language;
          }
          const dismissed =
            window.localStorage.getItem(BANNER_DISMISSED_KEY) === "1";
          if (!dismissed && detected.language !== initialLanguage) {
            setShowLanguageBanner(true);
            telemetry.track({
              eventType: "language_auto_detected",
              language: detected.language,
              metadata: {
                fromDefault: initialLanguage,
                navigatorLanguages: browserLangs.slice(0, 3),
              },
            });
          }
        }
      } catch {
        /* Ignore storage restrictions */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [availableLanguages, initialLanguage]);

  const dismissLanguageBanner = useCallback(() => {
    setShowLanguageBanner(false);
    try {
      window.localStorage.setItem(BANNER_DISMISSED_KEY, "1");
    } catch {
      /* Ignore storage restrictions */
    }
  }, []);

  const setLanguage = useCallback(
    (nextLang: string) => {
      if (!availableLanguages.includes(nextLang)) return;
      setLanguageState((prev) => {
        if (prev !== nextLang) {
          telemetry.track({
            eventType: "language_switched",
            language: nextLang,
            metadata: { from: prev, to: nextLang },
          });
        }
        return nextLang;
      });
      setShowLanguageBanner(false);
      if (typeof document !== "undefined") {
        document.documentElement.lang = nextLang;
      }
      try {
        window.localStorage.setItem(STORAGE_KEY, nextLang);
        window.localStorage.setItem(BANNER_DISMISSED_KEY, "1");
      } catch {
        /* Ignore storage restrictions */
      }

      /* Optionally refresh live JSON dictionary from backend without blocking UI. */
      void publicApi
        .getTranslations(nextLang)
        .then((res) => {
          if (res?.messages) {
            setDictionaries((prev) => ({
              ...prev,
              [res.language]: res.messages,
            }));
          }
        })
        .catch(() => {
          /* Fallback dictionary already hydrated from config/locales/*.json */
        });
    },
    [availableLanguages]
  );

  const confirmDetectedLanguage = useCallback(() => {
    setLanguage(language);
  }, [language, setLanguage]);

  const t = useCallback(
    (
      key: string,
      defaultValue?: string,
      params?: Record<string, string | number>
    ): string => {
      const currentDict = dictionaries[language];
      const fallbackDict = dictionaries[initialLanguage];
      const raw =
        currentDict?.[key] ?? fallbackDict?.[key] ?? defaultValue ?? key;
      return formatTemplate(raw, params);
    },
    [dictionaries, language, initialLanguage]
  );

  const contextValue = useMemo<TranslationContextValue>(
    () => ({
      language,
      availableLanguages,
      detectedDeviceLanguage,
      showLanguageBanner,
      setLanguage,
      confirmDetectedLanguage,
      dismissLanguageBanner,
      t,
    }),
    [
      language,
      availableLanguages,
      detectedDeviceLanguage,
      showLanguageBanner,
      setLanguage,
      confirmDetectedLanguage,
      dismissLanguageBanner,
      t,
    ]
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
