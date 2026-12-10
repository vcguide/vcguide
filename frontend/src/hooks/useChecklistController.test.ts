import { beforeEach, describe, expect, it, vi } from "vitest";

const stateSlots: unknown[] = [];
let slotIdx = 0;

function resetReactHooks() {
  stateSlots.length = 0;
  slotIdx = 0;
}

vi.mock("react", () => ({
  useState: (initial: unknown) => {
    const idx = slotIdx++;
    if (!(idx in stateSlots)) {
      stateSlots[idx] =
        typeof initial === "function" ? (initial as () => unknown)() : initial;
    }
    const setter = (val: unknown) => {
      stateSlots[idx] =
        typeof val === "function"
          ? (val as (prev: unknown) => unknown)(stateSlots[idx])
          : val;
    };
    return [stateSlots[idx], setter];
  },
  useCallback: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

vi.mock("@/store/useMapStore", async () => {
  const actual =
    await vi.importActual<typeof import("@/store/useMapStore")>(
      "@/store/useMapStore"
    );
  const bound = ((
    selector?: (
      s: ReturnType<typeof actual.useMapStore.getState>
    ) => unknown
  ) =>
    selector
      ? selector(actual.useMapStore.getState())
      : actual.useMapStore.getState()) as typeof actual.useMapStore;
  Object.assign(bound, actual.useMapStore);
  return { ...actual, useMapStore: bound };
});

vi.mock("@/store/useAuthStore", async () => {
  const actual =
    await vi.importActual<typeof import("@/store/useAuthStore")>(
      "@/store/useAuthStore"
    );
  const bound = ((
    selector?: (
      s: ReturnType<typeof actual.useAuthStore.getState>
    ) => unknown
  ) =>
    selector
      ? selector(actual.useAuthStore.getState())
      : actual.useAuthStore.getState()) as typeof actual.useAuthStore;
  Object.assign(bound, actual.useAuthStore);
  return { ...actual, useAuthStore: bound };
});

vi.mock("@/context/TranslationContext", () => ({
  useTranslation: () => ({
    language: "pt-BR",
    t: (_k: string, fb?: string) => fb ?? _k,
  }),
}));

const mockMarkPinFound = vi.fn();
const mockUnmarkPinFound = vi.fn();

vi.mock("@/services/api/clients", () => ({
  checklistApi: {
    markPinFound: (...args: unknown[]) => mockMarkPinFound(...args),
    unmarkPinFound: (...args: unknown[]) => mockUnmarkPinFound(...args),
  },
}));

import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";
import { useChecklistController } from "./useChecklistController";

describe("useChecklistController", () => {
  beforeEach(() => {
    resetReactHooks();
    mockMarkPinFound.mockReset();
    mockUnmarkPinFound.mockReset();
    useAuthStore.getState().clearSession();
    useMapStore.setState({ foundPinIds: [] });
  });

  it("toggles pins locally for guests without API calls", async () => {
    const ctrl = useChecklistController();
    await ctrl.togglePin(42);
    expect(useMapStore.getState().foundPinIds).toEqual([42]);
    expect(mockMarkPinFound).not.toHaveBeenCalled();

    await ctrl.togglePin(42);
    expect(useMapStore.getState().foundPinIds).toEqual([]);
  });

  it("syncs authenticated checklist changes and reverts optimistic update on error", async () => {
    useAuthStore.setState({ isAuthenticated: true, syncMode: "synced" });
    mockMarkPinFound.mockResolvedValueOnce({ pinIds: [10] });
    mockUnmarkPinFound.mockRejectedValueOnce(new Error("Network offline"));

    const ctrl = useChecklistController();
    await ctrl.togglePin(10);
    expect(mockMarkPinFound).toHaveBeenCalledWith(undefined, 10);
    expect(useMapStore.getState().foundPinIds).toEqual([10]);

    /* Removing fails -> should revert back to [10] and set error toast */
    await ctrl.togglePin(10);
    expect(mockUnmarkPinFound).toHaveBeenCalledWith(undefined, 10);
    expect(useMapStore.getState().foundPinIds).toEqual([10]);
    const latestToast = stateSlots[0] as { kind: string; text: string } | null;
    expect(latestToast?.kind).toBe("error");
  });
});
