import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OptimizedRouteResponseDto } from "@/types/config";

const stateSlots: unknown[] = [];
let slotIdx = 0;

function resetReactHooks() {
  stateSlots.length = 0;
  slotIdx = 0;
}

function resetSlotCursor() {
  slotIdx = 0;
}

function useRenderRouteHook(
  options: Parameters<typeof useRouteController>[0]
) {
  return useRouteController(options);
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

vi.mock("@/context/TranslationContext", () => ({
  useTranslation: () => ({
    language: "pt-BR",
    t: (_k: string, fb?: string) => fb ?? _k,
  }),
}));

vi.mock("@/services/analytics/TelemetryClient", () => ({
  telemetry: { track: vi.fn() },
}));

const mockPlanStreetRoute = vi.fn();
vi.mock("@/services/api/clients", () => ({
  mapApi: {
    planStreetRoute: (...args: unknown[]) => mockPlanStreetRoute(...args),
  },
}));

import { useRouteController } from "./useRouteController";

const sampleRoute = (ids: number[]): OptimizedRouteResponseDto => ({
  totalDistance: 1200,
  estimatedDriveSeconds: 180,
  usedDirectFallback: false,
  stopsCount: ids.length,
  stops: ids.map((id, idx) => ({
    order: idx + 1,
    id,
    slug: `pin-${id}`,
    titlePt: `Local ${id}`,
    categorySlug: "bars",
    categoryNamePt: "Bares",
    x: 100 * id,
    y: 200 * id,
    coordinates: [0, 0],
  })),
  lineCoordinates: [
    [0, 0],
    [1, 1],
  ],
  nearbySuggestions: [],
});

describe("useRouteController", () => {
  const onClearSelectedPin = vi.fn();
  const onFocusCoords = vi.fn();
  const onNotify = vi.fn();

  beforeEach(() => {
    resetReactHooks();
    mockPlanStreetRoute.mockReset();
    onClearSelectedPin.mockReset();
    onFocusCoords.mockReset();
    onNotify.mockReset();
  });

  it("traces category route, avoids duplicate stops, reorders/removes/optimizes, and clears cleanly", async () => {
    mockPlanStreetRoute.mockResolvedValueOnce(sampleRoute([1, 2]));
    resetSlotCursor();
    let hook = useRenderRouteHook({
      foundPinIds: [],
      onClearSelectedPin,
      onFocusCoords,
      onNotify,
    });

    await hook.handleTraceRouteForCategory("bars", "Bares");
    expect(onFocusCoords).toHaveBeenCalledWith(100, 200, 4.5);

    resetSlotCursor();
    hook = useRenderRouteHook({
      foundPinIds: [],
      onClearSelectedPin,
      onFocusCoords,
      onNotify,
    });
    expect(hook.activeRoute?.data.stops.map((s) => s.id)).toEqual([1, 2]);

    /* Duplicate stop ignored */
    await hook.handleAddStopToRoute(2);
    expect(onNotify).toHaveBeenCalledWith(
      "info",
      "Este local já está na rota ativa."
    );

    /* Add stop 3 */
    mockPlanStreetRoute.mockResolvedValueOnce(sampleRoute([1, 2, 3]));
    await hook.handleAddStopToRoute(3);
    resetSlotCursor();
    hook = useRenderRouteHook({
      foundPinIds: [],
      onClearSelectedPin,
      onFocusCoords,
      onNotify,
    });
    expect(hook.activeRoute?.data.stops.map((s) => s.id)).toEqual([1, 2, 3]);

    /* Move stop 0 -> 2 */
    mockPlanStreetRoute.mockResolvedValueOnce(sampleRoute([2, 3, 1]));
    await hook.handleMoveRouteStop(0, 2);
    expect(mockPlanStreetRoute).toHaveBeenLastCalledWith({
      pinIds: [2, 3, 1],
      excludePinIds: [],
      optimizeOrder: false,
    });

    resetSlotCursor();
    hook = useRenderRouteHook({
      foundPinIds: [],
      onClearSelectedPin,
      onFocusCoords,
      onNotify,
    });

    /* Optimize */
    mockPlanStreetRoute.mockResolvedValueOnce(sampleRoute([1, 2, 3]));
    await hook.handleOptimizeActiveRoute();
    expect(mockPlanStreetRoute).toHaveBeenLastCalledWith({
      pinIds: [2, 3, 1],
      excludePinIds: [],
      optimizeOrder: true,
    });

    hook.clearRoute();
    resetSlotCursor();
    hook = useRenderRouteHook({
      foundPinIds: [],
      onClearSelectedPin,
      onFocusCoords,
      onNotify,
    });
    expect(hook.activeRoute).toBeNull();
  });

  it("traces multi-stop shopping/guide routes and hydrates labeled shared routes", async () => {
    mockPlanStreetRoute.mockResolvedValueOnce(sampleRoute([10, 20, 30]));
    resetSlotCursor();
    let hook = useRenderRouteHook({
      foundPinIds: [],
      onClearSelectedPin,
      onFocusCoords,
      onNotify,
    });

    await hook.handleTraceRouteForPins(
      [10, 20, 10, 30, -5],
      "Vice Beach Sunset",
      true
    );
    expect(mockPlanStreetRoute).toHaveBeenCalledWith({
      pinIds: [10, 20, 30],
      optimizeOrder: true,
    });
    expect(onFocusCoords).toHaveBeenCalledWith(1000, 2000, 4.5);

    resetSlotCursor();
    hook = useRenderRouteHook({
      foundPinIds: [],
      onClearSelectedPin,
      onFocusCoords,
      onNotify,
    });
    expect(hook.activeRoute?.label).toBe("Vice Beach Sunset");

    mockPlanStreetRoute.mockResolvedValueOnce(sampleRoute([7, 9]));
    hook.hydrateSharedRoute("7,9", "Rota Lojinhas");
    await new Promise((r) => setTimeout(r, 0));

    resetSlotCursor();
    hook = useRenderRouteHook({
      foundPinIds: [],
      onClearSelectedPin,
      onFocusCoords,
      onNotify,
    });
    expect(hook.activeRoute?.label).toBe("Rota Lojinhas");
    expect(hook.activeRoute?.data.stops.map((s) => s.id)).toEqual([7, 9]);
  });
});
