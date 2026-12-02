/**
 * Pure navigator/device locale matcher that picks the best supported locale
 * (`pt-BR` or `en-US`) when a first-time visitor has not manually chosen one.
 */
export interface DeviceLanguageResult {
  language: string;
  matchedFromDevice: boolean;
}

export function detectDeviceLanguage(
  browserLanguages: readonly string[] | undefined,
  availableLanguages: readonly string[],
  fallback = "pt-BR"
): DeviceLanguageResult {
  const normalizedAvailable = new Map<string, string>();
  const baseAvailable = new Map<string, string>();

  for (const lang of availableLanguages) {
    const lower = lang.trim().toLowerCase();
    normalizedAvailable.set(lower, lang);
    const base = lower.split(/[-_]/)[0];
    if (base && !baseAvailable.has(base)) {
      baseAvailable.set(base, lang);
    }
  }

  if (browserLanguages && browserLanguages.length > 0) {
    for (const candidate of browserLanguages) {
      if (!candidate || typeof candidate !== "string") continue;
      const lower = candidate.trim().toLowerCase();
      if (!lower) continue;

      const exact = normalizedAvailable.get(lower);
      if (exact) {
        return { language: exact, matchedFromDevice: true };
      }

      const base = lower.split(/[-_]/)[0];
      if (base) {
        const baseMatch = baseAvailable.get(base);
        if (baseMatch) {
          return { language: baseMatch, matchedFromDevice: true };
        }
      }
    }
  }

  const safeFallback = availableLanguages.includes(fallback)
    ? fallback
    : (availableLanguages[0] ?? fallback);
  return { language: safeFallback, matchedFromDevice: false };
}
