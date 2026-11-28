/**
 * Compares an HTTP `If-None-Match` header (which may contain `*`, weak `W/` tags,
 * or multiple comma-separated ETags) against the current response ETag.
 */
export function isIfNoneMatchSatisfied(
  headerValue: string | string[] | undefined,
  currentEtag: string
): boolean {
  if (!headerValue) return false;
  const raw = Array.isArray(headerValue) ? headerValue.join(",") : headerValue;
  const stripWeak = (tag: string) => tag.trim().replace(/^W\//, "");
  const normalizedTarget = stripWeak(currentEtag);

  for (const part of raw.split(",")) {
    const candidate = part.trim();
    if (!candidate) continue;
    if (candidate === "*") return true;
    if (stripWeak(candidate) === normalizedTarget) return true;
  }

  return false;
}
