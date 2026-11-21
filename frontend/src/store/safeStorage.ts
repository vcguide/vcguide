import { createJSONStorage, type StateStorage } from "zustand/middleware";

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

/**
 * Returns browser `localStorage` when available and functional, falling back to
 * an in-memory no-op storage during Next.js SSR or Node test runs.
 */
export function getSafeJsonStorage<T>() {
  return createJSONStorage<T>(() => {
    if (
      typeof window !== "undefined" &&
      typeof window.localStorage !== "undefined" &&
      typeof window.localStorage.getItem === "function" &&
      typeof window.localStorage.setItem === "function"
    ) {
      return window.localStorage;
    }
    return noopStorage;
  });
}
