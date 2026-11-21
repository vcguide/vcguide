import { beforeEach, describe, expect, it } from "vitest";
import { useMapStore } from "./useMapStore";

describe("useMapStore", () => {
  beforeEach(() => {
    useMapStore.setState({
      foundPinIds: [],
      visibleCategories: {},
      hideFound: false,
      onlyVideos: false,
      searchQuery: "",
      selectedPinSlug: null,
      activeBasemap: "satellite",
      sidebarOpen: true,
    });
  });

  it("toggles pins cleanly in ascending sorted order and initializes config defaults", () => {
    const store = useMapStore.getState();
    store.ensureCategoryDefaults([
      { slug: "bares", defaultVisible: true },
      { slug: "estudios-de-tatuagem", defaultVisible: false },
    ]);

    expect(useMapStore.getState().visibleCategories).toEqual({
      bares: true,
      "estudios-de-tatuagem": false,
    });

    expect(useMapStore.getState().toggleFoundPinLocal(12)).toBe(true);
    expect(useMapStore.getState().toggleFoundPinLocal(3)).toBe(true);
    expect(useMapStore.getState().foundPinIds).toEqual([3, 12]);

    expect(useMapStore.getState().toggleFoundPinLocal(3)).toBe(false);
    expect(useMapStore.getState().foundPinIds).toEqual([12]);

    useMapStore.getState().setFoundPinIds([8, 2, 8, 5]);
    expect(useMapStore.getState().foundPinIds).toEqual([2, 5, 8]);
  });
});
