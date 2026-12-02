"use client";

import { useEffect, useRef } from "react";

/**
 * Hydrates client filter state from `window.location.search` without invoking
 * Next.js `useSearchParams()` inside SSR-rendered catalog pages (preserving full
 * static HTML output for crawlers) and reacts to browser back/forward history.
 */
export function useUrlParamsHydration(
  onHydrate: (params: URLSearchParams) => void
): void {
  const callbackRef = useRef(onHydrate);

  useEffect(() => {
    callbackRef.current = onHydrate;
  }, [onHydrate]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const timer = window.setTimeout(() => {
      callbackRef.current(new URLSearchParams(window.location.search));
    }, 0);

    const handlePopState = () => {
      callbackRef.current(new URLSearchParams(window.location.search));
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);
}
