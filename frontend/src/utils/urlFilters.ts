/**
 * Pure utilities for parsing, toggling, and synchronizing multi-value filters
 * with browser URL query parameters cleanly without wiping unrelated parameters
 * (such as `share`, `outfit`, `vehicle`, `pin`, or `route`).
 */

export interface MultiFilterParseOptions {
  allowDotSeparator?: boolean;
  preserveCase?: boolean;
}

export function parseMultiFilterParam(
  params: URLSearchParams,
  keys: readonly string[],
  allowed?: ReadonlySet<string>,
  options?: MultiFilterParseOptions
): string[] {
  let raw: string | null = null;
  for (const key of keys) {
    const value = params.get(key);
    if (value !== null && value.trim() !== "") {
      raw = value;
      break;
    }
  }
  if (!raw) return [];

  const splitter = options?.allowDotSeparator ? /[,.]/ : /,/;
  const seen = new Set<string>();
  const result: string[] = [];

  for (const piece of raw.split(splitter)) {
    const trimmed = piece.trim();
    if (!trimmed) continue;
    const normalized = options?.preserveCase ? trimmed : trimmed.toLowerCase();
    if (normalized === "all" || normalized === "todos" || normalized === "tudo") {
      continue;
    }
    if (allowed && !allowed.has(normalized)) continue;
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }

  return result;
}

export function parseSingleFilterParam(
  params: URLSearchParams,
  keys: readonly string[],
  allowed?: ReadonlySet<string>
): string | null {
  for (const key of keys) {
    const raw = params.get(key);
    if (raw === null) continue;
    const normalized = raw.trim().toLowerCase();
    if (!normalized) continue;
    if (allowed && !allowed.has(normalized)) continue;
    return normalized;
  }
  return null;
}

export function parseBoolFilterParam(
  params: URLSearchParams,
  keys: readonly string[]
): boolean {
  for (const key of keys) {
    const raw = params.get(key);
    if (raw === null) continue;
    const normalized = raw.trim().toLowerCase();
    if (
      normalized === "1" ||
      normalized === "true" ||
      normalized === "sim" ||
      normalized === "yes"
    ) {
      return true;
    }
    if (normalized === "0" || normalized === "false" || normalized === "no") {
      return false;
    }
  }
  return false;
}

export function parsePositiveIntParam(
  params: URLSearchParams,
  keys: readonly string[],
  fallback = 1
): number {
  for (const key of keys) {
    const raw = params.get(key);
    if (!raw) continue;
    const parsed = Number.parseInt(raw.trim(), 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      return parsed;
    }
  }
  return fallback;
}

export function toggleMultiFilterValue<T extends string>(
  current: readonly T[],
  value: T
): T[] {
  if (current.includes(value)) {
    return current.filter((item) => item !== value);
  }
  return [...current, value];
}

export function serializeListParam(values: readonly string[]): string | null {
  if (values.length === 0) return null;
  return Array.from(new Set(values)).join(",");
}

export function syncUrlSearchParams(
  updates: Record<string, string | null | undefined>,
  options?: { basePathname?: string }
): string {
  if (typeof window === "undefined") return "";

  const url = new URL(window.location.href);
  if (options?.basePathname && url.pathname !== options.basePathname) {
    url.pathname = options.basePathname;
  }

  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value === undefined || value === "") {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, value);
    }
  }

  const qs = url.searchParams.toString();
  const nextRelative = qs
    ? `${url.pathname}?${qs}${url.hash}`
    : `${url.pathname}${url.hash}`;
  const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  if (nextRelative !== currentRelative) {
    window.history.replaceState(null, "", nextRelative);
  }

  return url.toString();
}

export function buildShareableCurrentUrl(): string {
  if (typeof window === "undefined") return "";
  return window.location.href;
}
