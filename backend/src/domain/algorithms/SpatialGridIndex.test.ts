import { describe, expect, it } from "vitest";
import { SpatialGridIndex } from "./SpatialGridIndex.js";

describe("SpatialGridIndex", () => {
  const samplePins = [
    { id: 10, x: 100, y: 100, categorySlug: "bars" },
    { id: 2, x: 130, y: 120, categorySlug: "bars" },
    { id: 5, x: 130, y: 120, categorySlug: "bars" }, // exact distance tie with id=2
    { id: 3, x: 1800, y: -900, categorySlug: "safes" },
    { id: 4, x: -4200, y: 2400, categorySlug: "bars" },
  ];

  it("queries bounding boxes and radius accurately in O(1 + K_local)", () => {
    const grid = SpatialGridIndex.fromPoints(samplePins, 512);
    expect(grid.size).toBe(5);

    const box = grid.queryBounds({ minX: 50, maxX: 200, minY: 50, maxY: 200 });
    expect(box.map((p) => p.id)).toEqual([2, 5, 10]);

    const radius = grid.queryRadius({ x: 100, y: 100 }, 60);
    expect(radius.map((r) => r.item.id)).toEqual([10, 2, 5]);
    expect(radius[0]!.distance).toBe(0);
  });

  it("finds nearest-K across grid cells with deterministic ID tie-breaking", () => {
    const grid = SpatialGridIndex.fromPoints(samplePins, 512);
    const nearest = grid.queryNearest({ x: 130, y: 120 }, 3);
    expect(nearest.map((r) => r.item.id)).toEqual([2, 5, 10]);

    const acrossCells = grid.queryNearest({ x: 1700, y: -850 }, 1);
    expect(acrossCells[0]!.item.id).toBe(3);
  });

  it("detects possible duplicate locations filtered by category predicate", () => {
    const grid = SpatialGridIndex.fromPoints(samplePins, 512);
    const dupes = grid.findDuplicates(
      { x: 120, y: 115 },
      120,
      (item) => item.categorySlug === "bars"
    );
    expect(dupes.map((d) => d.item.id)).toEqual([2, 5, 10]);

    const nonMatchCategory = grid.findDuplicates(
      { x: 120, y: 115 },
      120,
      (item) => item.categorySlug === "safes"
    );
    expect(nonMatchCategory).toEqual([]);
  });

  it("indexes line segments across spanned cells and throws on invalid cellSize", () => {
    expect(() => new SpatialGridIndex(0)).toThrow(RangeError);
    const segIndex = new SpatialGridIndex<{ id: string }>(256);
    segIndex.insertSegment({ id: "edge-1" }, 0, 0, 1000, 0, "edge-1");
    segIndex.insertSegment({ id: "edge-2" }, 0, 900, 1000, 900, "edge-2");

    const nearFirst = segIndex.queryNearest({ x: 500, y: 20 }, 1);
    expect(nearFirst.length).toBeGreaterThan(0);
  });
});
