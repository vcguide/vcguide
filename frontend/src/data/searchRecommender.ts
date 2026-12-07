import type {
  CategoryConfigItemDto,
  PinFeatureDto,
  RegionConfigItemDto,
} from "@/types/config";

export interface AffinityEntry {
  count: number;
  lastUsedAt: number;
}

export interface SearchBehaviorProfile {
  recentQueries: string[];
  categoryAffinity: Record<string, AffinityEntry>;
  regionAffinity: Record<string, AffinityEntry>;
  recentPinSlugs: string[];
}

const STORAGE_KEY = "gta6maps-search-behavior-v1";
const HALF_LIFE_HOURS = 72;

export function createEmptyBehaviorProfile(): SearchBehaviorProfile {
  return {
    recentQueries: [],
    categoryAffinity: {},
    regionAffinity: {},
    recentPinSlugs: [],
  };
}

export function loadBehaviorProfile(): SearchBehaviorProfile {
  if (typeof window === "undefined") return createEmptyBehaviorProfile();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyBehaviorProfile();
    const parsed = JSON.parse(raw) as Partial<SearchBehaviorProfile>;
    return {
      recentQueries: Array.isArray(parsed.recentQueries)
        ? parsed.recentQueries.slice(0, 6)
        : [],
      categoryAffinity:
        parsed.categoryAffinity && typeof parsed.categoryAffinity === "object"
          ? parsed.categoryAffinity
          : {},
      regionAffinity:
        parsed.regionAffinity && typeof parsed.regionAffinity === "object"
          ? parsed.regionAffinity
          : {},
      recentPinSlugs: Array.isArray(parsed.recentPinSlugs)
        ? parsed.recentPinSlugs.slice(0, 8)
        : [],
    };
  } catch {
    return createEmptyBehaviorProfile();
  }
}

export function saveBehaviorProfile(profile: SearchBehaviorProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* Ignore storage quota errors */
  }
}

export function recordAffinityInteraction(
  profile: SearchBehaviorProfile,
  input: {
    query?: string;
    categorySlug?: string | null;
    regionSlug?: string | null;
    pinSlug?: string | null;
    now?: number;
  }
): SearchBehaviorProfile {
  const now = input.now ?? Date.now();
  const next: SearchBehaviorProfile = {
    recentQueries: [...profile.recentQueries],
    categoryAffinity: { ...profile.categoryAffinity },
    regionAffinity: { ...profile.regionAffinity },
    recentPinSlugs: [...profile.recentPinSlugs],
  };

  if (input.query && input.query.trim().length >= 2) {
    const clean = input.query.trim();
    next.recentQueries = [
      clean,
      ...next.recentQueries.filter(
        (q) => q.toLowerCase() !== clean.toLowerCase()
      ),
    ].slice(0, 6);
  }

  if (input.categorySlug) {
    const prev = next.categoryAffinity[input.categorySlug];
    next.categoryAffinity[input.categorySlug] = {
      count: Number((computeDecayScore(prev, now) + 1).toFixed(4)),
      lastUsedAt: now,
    };
  }

  if (input.regionSlug) {
    const prev = next.regionAffinity[input.regionSlug];
    next.regionAffinity[input.regionSlug] = {
      count: Number((computeDecayScore(prev, now) + 1).toFixed(4)),
      lastUsedAt: now,
    };
  }

  if (input.pinSlug) {
    next.recentPinSlugs = [
      input.pinSlug,
      ...next.recentPinSlugs.filter((s) => s !== input.pinSlug),
    ].slice(0, 8);
  }

  return next;
}

export function computeDecayScore(
  entry: AffinityEntry | undefined,
  now = Date.now()
): number {
  if (!entry || entry.count <= 0) return 0;
  const ageHours = Math.max(0, (now - entry.lastUsedAt) / 3_600_000);
  return entry.count * Math.exp((-Math.LN2 * ageHours) / HALF_LIFE_HOURS);
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function damerauLevenshteinAtMost1(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1 || la < 2 || lb < 2) return false;

  if (la === lb) {
    let diff1 = -1;
    let diff2 = -1;
    for (let i = 0; i < la; i += 1) {
      if (a[i] !== b[i]) {
        if (diff1 === -1) diff1 = i;
        else if (diff2 === -1) diff2 = i;
        else return false;
      }
    }
    if (diff2 === -1) return true;
    return (
      diff2 === diff1 + 1 && a[diff1] === b[diff2] && a[diff2] === b[diff1]
    );
  }

  const shorter = la < lb ? a : b;
  const longer = la < lb ? b : a;
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i += 1;
      j += 1;
    } else {
      if (skipped) return false;
      skipped = true;
      j += 1;
    }
  }
  return true;
}

export function matchesPinSearchQuery(
  pin: PinFeatureDto,
  normalizedQuery: string,
  tokens: readonly string[],
  extraText?: string
): boolean {
  if (!normalizedQuery || tokens.length === 0) return true;
  const p = pin.properties;
  const full = normalizeSearchText(
    `${p.titlePt} ${p.titleEn ?? ""} ${p.categoryNamePt} ${p.regionNamePt ?? ""} ${p.neighborhoodNamePt ?? ""} ${p.descriptionPt ?? ""} ${extraText ?? ""}`
  );
  let words: string[] | null = null;
  for (const tok of tokens) {
    if (full.includes(tok)) continue;
    if (tok.length >= 4) {
      if (!words) {
        words = full.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
      }
      if (
        words.some(
          (w) => Math.abs(w.length - tok.length) <= 1 && damerauLevenshteinAtMost1(tok, w)
        )
      ) {
        continue;
      }
    }
    return false;
  }
  return true;
}

export function rankRegionsForPlayer(
  regions: RegionConfigItemDto[],
  profile: SearchBehaviorProfile,
  query: string,
  now = Date.now()
): Array<{ region: RegionConfigItemDto; affinityScore: number }> {
  const qNorm = normalizeSearchText(query);

  const scored = regions
    .filter((r) => {
      if (!qNorm) return true;
      return normalizeSearchText(`${r.namePt} ${r.nameEn} ${r.descriptionPt}`).includes(
        qNorm
      );
    })
    .map((region) => {
      const affinity = computeDecayScore(profile.regionAffinity[region.slug], now);
      let textBonus = 0;
      if (qNorm) {
        const nameNorm = normalizeSearchText(`${region.namePt} ${region.nameEn}`);
        if (nameNorm.startsWith(qNorm)) textBonus = 30;
        else if (nameNorm.includes(qNorm)) textBonus = 15;
      }
      return {
        region,
        affinityScore: affinity,
        totalScore: affinity * 10 + textBonus - region.sortOrder * 0.05,
      };
    });

  scored.sort(
    (a, b) =>
      b.totalScore - a.totalScore || a.region.slug.localeCompare(b.region.slug)
  );
  return scored.slice(0, 6).map(({ region, affinityScore }) => ({
    region,
    affinityScore,
  }));
}

export function rankCategoriesForPlayer(
  categories: CategoryConfigItemDto[],
  profile: SearchBehaviorProfile,
  query: string,
  now = Date.now()
): CategoryConfigItemDto[] {
  const qNorm = normalizeSearchText(query);

  const scored = categories
    .filter((c) => {
      if (!qNorm) return true;
      return normalizeSearchText(
        `${c.namePt} ${c.nameEn} ${c.groupLabelPt}`
      ).includes(qNorm);
    })
    .map((cat) => {
      const affinity = computeDecayScore(profile.categoryAffinity[cat.slug], now);
      let textBonus = 0;
      if (qNorm) {
        const nameNorm = normalizeSearchText(`${cat.namePt} ${cat.nameEn}`);
        if (nameNorm.startsWith(qNorm)) textBonus = 40;
        else if (nameNorm.includes(qNorm)) textBonus = 20;
      }
      return {
        cat,
        score: affinity * 12 + textBonus - cat.sortOrder * 0.02,
      };
    });

  scored.sort(
    (a, b) => b.score - a.score || a.cat.slug.localeCompare(b.cat.slug)
  );
  return scored.slice(0, 6).map((x) => x.cat);
}

export function rankPinsForPlayer(
  allPins: PinFeatureDto[],
  foundPinIds: number[],
  profile: SearchBehaviorProfile,
  query: string,
  now = Date.now()
): PinFeatureDto[] {
  const qNorm = normalizeSearchText(query);
  const foundSet = new Set(foundPinIds);

  /* Empty query: return personalized unfound recommendations based on player's favorite categories & regions */
  if (qNorm.length < 2) {
    const hasHistory =
      Object.keys(profile.categoryAffinity).length > 0 ||
      Object.keys(profile.regionAffinity).length > 0;
    if (!hasHistory) return [];

    const scored: Array<{ pin: PinFeatureDto; score: number }> = [];
    for (const pin of allPins) {
      if (foundSet.has(pin.id)) continue;
      const catScore = computeDecayScore(
        profile.categoryAffinity[pin.properties.categorySlug],
        now
      );
      const regScore = pin.properties.regionSlug
        ? computeDecayScore(
            profile.regionAffinity[pin.properties.regionSlug],
            now
          )
        : 0;
      const total =
        catScore * 3 + regScore * 2 + (pin.properties.hasVideo ? 0.5 : 0);
      if (total > 0) {
        scored.push({ pin, score: total });
      }
    }

    scored.sort((a, b) => b.score - a.score || a.pin.id - b.pin.id);
    return scored.slice(0, 6).map((x) => x.pin);
  }

  /* Active query: multi-token + bounded Damerau-Levenshtein (<=1 edit) with affinity + deterministic tie-break */
  const tokens = qNorm.split(" ").filter(Boolean);
  const scored: Array<{ pin: PinFeatureDto; score: number }> = [];

  for (const pin of allPins) {
    if (!matchesPinSearchQuery(pin, qNorm, tokens)) continue;
    const p = pin.properties;
    const titleNorm = normalizeSearchText(`${p.titlePt} ${p.titleEn ?? ""}`);
    const catNorm = normalizeSearchText(p.categoryNamePt);
    const regNorm = normalizeSearchText(p.regionNamePt ?? "");

    let score = 20;
    if (titleNorm.startsWith(qNorm)) score += 90;
    else if (titleNorm.includes(qNorm)) score += 50;
    if (catNorm.includes(qNorm)) score += 22;
    if (regNorm.includes(qNorm)) score += 16;

    const catAff = computeDecayScore(
      profile.categoryAffinity[p.categorySlug],
      now
    );
    const regAff = p.regionSlug
      ? computeDecayScore(profile.regionAffinity[p.regionSlug], now)
      : 0;
    score += Math.min(30, catAff * 5 + regAff * 3);

    if (!foundSet.has(pin.id)) score += 8;
    if (p.hasVideo) score += 4;

    scored.push({ pin, score });
  }

  scored.sort((a, b) => b.score - a.score || a.pin.id - b.pin.id);
  return scored.slice(0, 10).map((x) => x.pin);
}
