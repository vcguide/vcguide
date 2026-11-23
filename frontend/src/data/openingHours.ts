export interface OpeningHoursInfo {
  labelPt: string;
  labelEn: string;
  badgeType: "24h" | "day" | "night" | "commercial";
}

const CATEGORY_SCHEDULES: Record<string, OpeningHoursInfo> = {
  "convenience-stores": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "24h" },
  "gas-stations": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "24h" },
  "ev-chargers": { labelPt: "24h", labelEn: "24/7", badgeType: "24h" },
  atms: { labelPt: "24h", labelEn: "24/7", badgeType: "24h" },
  "pay-n-spray": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "24h" },
  "car-washes": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "24h" },
  safehouses: { labelPt: "Acesso 24h", labelEn: "24/7 Access", badgeType: "24h" },
  "ammu-nation": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  "mod-shops": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  clothing: { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  footwear: { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  salons: { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  tattoos: { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  electronics: { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  "fast-food": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  cafes: { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  "street-food": { labelPt: "Dia e noite", labelEn: "Day & night", badgeType: "day" },
  "liquor-stores": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  bars: { labelPt: "24h • Pico à noite", labelEn: "24/7 • Night peak", badgeType: "night" },
  "strip-clubs": { labelPt: "24h • Pico à noite", labelEn: "24/7 • Night peak", badgeType: "night" },
  gyms: { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  golf: { labelPt: "Dia (06h–19h)", labelEn: "Daytime (06:00–19:00)", badgeType: "day" },
  "shooting-ranges": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  "vehicle-rentals": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "24h" },
  "payday-loans": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
  "bank-jobs": { labelPt: "Aberto 24h", labelEn: "Open 24/7", badgeType: "commercial" },
};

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
      labelPt: "Só à noite (21h–05h)",
      labelEn: "Night only (21:00–05:00)",
      badgeType: "night",
    };
  }

  return CATEGORY_SCHEDULES[input.categorySlug] ?? null;
}
