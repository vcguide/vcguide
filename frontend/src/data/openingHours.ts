export interface OpeningHoursInfo {
  labelPt: string;
  labelEn: string;
  badgeType: "24h" | "day" | "night" | "commercial";
}

const CATEGORY_SCHEDULES: Record<string, OpeningHoursInfo> = {
  "convenience-stores": {
    labelPt: "Aberto 24 horas (24/7)",
    labelEn: "Open 24/7",
    badgeType: "24h",
  },
  "gas-stations": {
    labelPt: "Aberto 24 horas (24/7)",
    labelEn: "Open 24/7",
    badgeType: "24h",
  },
  "ev-chargers": {
    labelPt: "Disponível 24 horas",
    labelEn: "Available 24/7",
    badgeType: "24h",
  },
  atms: {
    labelPt: "Disponível 24 horas",
    labelEn: "Available 24/7",
    badgeType: "24h",
  },
  "pay-n-spray": {
    labelPt: "Aberto 24 horas",
    labelEn: "Open 24/7",
    badgeType: "24h",
  },
  "car-washes": {
    labelPt: "Aberto 24 horas",
    labelEn: "Open 24/7",
    badgeType: "24h",
  },
  safehouses: {
    labelPt: "Acesso 24 horas",
    labelEn: "24/7 Access",
    badgeType: "24h",
  },
  "ammu-nation": {
    labelPt: "Aberto 24h no jogo (horário livre)",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  "mod-shops": {
    labelPt: "Aberto 24h no jogo (oficina ativa)",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  clothing: {
    labelPt: "Aberto 24h no jogo (horário comercial livre)",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  footwear: {
    labelPt: "Aberto 24h no jogo",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  salons: {
    labelPt: "Aberto 24h no jogo",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  tattoos: {
    labelPt: "Aberto 24h no jogo",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  electronics: {
    labelPt: "Aberto 24h no jogo",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  "fast-food": {
    labelPt: "Aberto 24h no jogo",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  cafes: {
    labelPt: "Aberto 24h no jogo",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  "street-food": {
    labelPt: "Movimento diurno e noturno (24h)",
    labelEn: "Active day & night",
    badgeType: "day",
  },
  "liquor-stores": {
    labelPt: "Aberto 24h no jogo",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  bars: {
    labelPt: "Aberto 24h (pico de movimento à noite)",
    labelEn: "Open 24/7 (busiest at night)",
    badgeType: "night",
  },
  "strip-clubs": {
    labelPt: "Aberto 24h (movimento noturno intenso)",
    labelEn: "Open 24/7 (nightlife peak)",
    badgeType: "night",
  },
  gyms: {
    labelPt: "Aberto 24h no jogo",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  golf: {
    labelPt: "Recomendado durante o dia (06:00 – 19:00)",
    labelEn: "Best during daytime (06:00 – 19:00)",
    badgeType: "day",
  },
  "shooting-ranges": {
    labelPt: "Aberto 24h no jogo",
    labelEn: "Open 24/7 in-game",
    badgeType: "commercial",
  },
  "vehicle-rentals": {
    labelPt: "Disponível 24h no jogo",
    labelEn: "Available 24/7 in-game",
    badgeType: "24h",
  },
  "payday-loans": {
    labelPt: "Horário comercial / livre no jogo",
    labelEn: "Open in-game",
    badgeType: "commercial",
  },
  "bank-jobs": {
    labelPt: "Agência ativa (verifique segurança no local)",
    labelEn: "Active branch (check local security)",
    badgeType: "commercial",
  },
};

/**
 * Resolves in-game availability / opening hours for a pin.
 * Prioritizes explicit night/day time windows found in verified pin descriptions
 * (such as night-only random events or unique vehicles), then falls back to
 * establishment category schedules.
 */
export function resolvePinOpeningHours(input: {
  categorySlug: string;
  descriptionPt?: string | null;
}): OpeningHoursInfo | null {
  const desc = (input.descriptionPt ?? "").toLowerCase();

  if (
    desc.includes("at night") ||
    desc.includes("come at night") ||
    desc.includes("à noite") ||
    desc.includes("durante a noite")
  ) {
    return {
      labelPt: "Ativo à noite (21:00 – 05:00 no jogo)",
      labelEn: "Active at night (21:00 – 05:00 in-game)",
      badgeType: "night",
    };
  }

  return CATEGORY_SCHEDULES[input.categorySlug] ?? null;
}
