export interface PreNormalizedTextEntry {
  titleNorm: string;
  categoryNorm: string;
  regionNorm: string;
  descriptionNorm: string;
  fullNorm: string;
  wordTokens: string[];
}

/**
 * Pure text normalization, multi-token tokenization, bounded Damerau-Levenshtein
 * typo tolerance (edit distance <= 1 for tokens >= 4 chars), and relevance scoring.
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function tokenizeSearchQuery(query: string): string[] {
  const norm = normalizeSearchText(query);
  if (!norm) return [];
  return norm.split(" ").filter(Boolean);
}

/**
 * Computes Optimal String Alignment (restricted Damerau-Levenshtein) bounded to <= 1 edit:
 * single substitution, insertion, deletion, or adjacent character transposition.
 */
export function damerauLevenshteinAtMost1(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (la < 2 || lb < 2) return false;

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
    if (diff2 === -1) return true; // 1 substitution
    return (
      diff2 === diff1 + 1 &&
      a[diff1] === b[diff2] &&
      a[diff2] === b[diff1]
    );
  }

  /* Insertion / deletion of 1 character */
  const shorter = la < lb ? a : b;
  const longer = la < lb ? b : a;
  let i = 0;
  let j = 0;
  let usedSkip = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i += 1;
      j += 1;
    } else {
      if (usedSkip) return false;
      usedSkip = true;
      j += 1;
    }
  }
  return true;
}

export function preNormalizePinText(fields: {
  titlePt: string;
  titleEn?: string | null;
  descriptionPt?: string | null;
  categoryNamePt: string;
  regionNamePt?: string | null;
}): PreNormalizedTextEntry {
  const titleNorm = normalizeSearchText(
    `${fields.titlePt} ${fields.titleEn ?? ""}`
  );
  const categoryNorm = normalizeSearchText(fields.categoryNamePt);
  const regionNorm = normalizeSearchText(fields.regionNamePt ?? "");
  const descriptionNorm = normalizeSearchText(fields.descriptionPt ?? "");
  const fullNorm = `${titleNorm} ${categoryNorm} ${regionNorm} ${descriptionNorm}`.trim();
  const wordTokens = [
    ...new Set(
      fullNorm
        .split(/[^a-z0-9]+/)
        .filter((tok) => tok.length >= 2)
    ),
  ];
  return {
    titleNorm,
    categoryNorm,
    regionNorm,
    descriptionNorm,
    fullNorm,
    wordTokens,
  };
}

/**
 * Matches all query tokens against a pre-normalized entry (exact substring or
 * <= 1 Damerau-Levenshtein edit against any word token for tokens >= 4 chars).
 * Returns higher score for better matches, or `null` if unmatched.
 */
export function scorePreNormalizedMatch(
  entry: PreNormalizedTextEntry,
  qNorm: string,
  tokens: readonly string[]
): number | null {
  if (!qNorm || tokens.length === 0) return 0;

  let fuzzyEditsUsed = 0;
  for (const tok of tokens) {
    if (entry.fullNorm.includes(tok)) {
      continue;
    }
    if (tok.length >= 4) {
      const fuzzyHit = entry.wordTokens.some((word) => {
        if (Math.abs(word.length - tok.length) > 1) return false;
        return damerauLevenshteinAtMost1(tok, word);
      });
      if (fuzzyHit) {
        fuzzyEditsUsed += 1;
        continue;
      }
    }
    return null;
  }

  let score = 20 - fuzzyEditsUsed * 8;
  if (entry.titleNorm.startsWith(qNorm)) score += 90;
  else if (entry.titleNorm.includes(qNorm)) score += 50;
  if (entry.categoryNorm.includes(qNorm)) score += 22;
  if (entry.regionNorm.includes(qNorm)) score += 16;
  if (entry.descriptionNorm.includes(qNorm)) score += 8;

  return score;
}
