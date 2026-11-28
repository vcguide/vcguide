import type { CategoryOpeningHoursDto } from "@/types/config";

export type OpeningHoursInfo = CategoryOpeningHoursDto;

export function resolvePinOpeningHours(input: {
  categorySlug: string;
  descriptionPt?: string | null;
  category?: { openingHours?: OpeningHoursInfo } | null;
  categories?: Array<{ slug: string; openingHours?: OpeningHoursInfo }>;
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

  if (input.category?.openingHours) {
    return input.category.openingHours;
  }

  if (input.categories) {
    const matched = input.categories.find((c) => c.slug === input.categorySlug);
    if (matched?.openingHours) {
      return matched.openingHours;
    }
  }

  return null;
}
