export interface ShoppingRoutePieceInput {
  storePinId: number;
  storePinSlug: string;
  storePinTitlePt: string;
  priceUsd: number;
}

export interface ShoppingStoreStop {
  order: number;
  storePinId: number;
  storePinSlug: string;
  storePinTitlePt: string;
  itemsCount: number;
  subtotalUsd: number;
}

export interface ShoppingRouteSummary {
  stops: ShoppingStoreStop[];
  totalStoresCount: number;
  totalPriceUsd: number;
}

export interface GuideCompletionSummary {
  completedCount: number;
  totalSteps: number;
  completionPercent: number;
  isComplete: boolean;
}

/**
 * Deduplicates store stops from an outfit's pieces preserving first-seen store order,
 * accumulating per-store piece count and USD subtotal.
 */
export function deduplicateShoppingStoreStops(
  items: ShoppingRoutePieceInput[]
): ShoppingRouteSummary {
  const byPinId = new Map<number, ShoppingStoreStop>();
  let totalPriceUsd = 0;

  for (const item of items) {
    const safePrice = Math.max(0, Math.round(item.priceUsd));
    totalPriceUsd += safePrice;

    const existing = byPinId.get(item.storePinId);
    if (existing) {
      existing.itemsCount += 1;
      existing.subtotalUsd += safePrice;
      continue;
    }

    byPinId.set(item.storePinId, {
      order: byPinId.size + 1,
      storePinId: item.storePinId,
      storePinSlug: item.storePinSlug,
      storePinTitlePt: item.storePinTitlePt,
      itemsCount: 1,
      subtotalUsd: safePrice,
    });
  }

  const stops = Array.from(byPinId.values());
  return {
    stops,
    totalStoresCount: stops.length,
    totalPriceUsd,
  };
}

/**
 * Computes completion percentage and boolean flag across a guide's canonical step IDs.
 */
export function computeGuideCompletion(
  completedStepIds: Iterable<number>,
  validStepIds: Iterable<number>
): GuideCompletionSummary {
  const validSet = new Set<number>(validStepIds);
  const totalSteps = validSet.size;
  if (totalSteps === 0) {
    return {
      completedCount: 0,
      totalSteps: 0,
      completionPercent: 0,
      isComplete: false,
    };
  }

  let completedCount = 0;
  const seen = new Set<number>();
  for (const id of completedStepIds) {
    if (validSet.has(id) && !seen.has(id)) {
      seen.add(id);
      completedCount += 1;
    }
  }

  const completionPercent = Math.round((completedCount / totalSteps) * 100);
  return {
    completedCount,
    totalSteps,
    completionPercent,
    isComplete: completedCount === totalSteps,
  };
}

/**
 * Deterministically normalizes a catalog title into a URL-safe kebab-case slug.
 */
export function slugifyCatalogTitle(raw: string, suffix?: string): string {
  const base = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const safeBase = base.length > 0 ? base : "item";
  const combined = suffix ? `${safeBase}-${suffix}` : safeBase;
  return combined.slice(0, 120).replace(/-+$/g, "");
}

/**
 * Returns true when an authenticated actor holds staff/moderator/creator/admin
 * privileges sufficient to publish social catalog submissions immediately without
 * entering the human moderation queue.
 */
export function canAutoApproveCatalogSubmission(
  permissions: readonly string[],
  moduleModeratePermission: string
): boolean {
  return (
    permissions.includes("*") ||
    permissions.includes(moduleModeratePermission) ||
    permissions.includes("moderation:review") ||
    permissions.includes("admin:ops") ||
    permissions.includes("submissions:auto_approve")
  );
}
