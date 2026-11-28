import { describe, expect, it } from "vitest";
import { CoordinateUtils } from "./CoordinateUtils.js";

describe("CoordinateUtils", () => {
  const bounds = { minX: 0, maxX: 8192, minY: 0, maxY: 8192 };
  const extent = { minLon: -90, maxLon: 90, minLat: -90, maxLat: 90 };

  it("validates coordinate bounds accurately", () => {
    expect(CoordinateUtils.isWithinBounds({ x: 4096, y: 4096 }, bounds)).toBe(true);
    expect(CoordinateUtils.isWithinBounds({ x: -1, y: 4096 }, bounds)).toBe(false);
    expect(CoordinateUtils.isWithinBounds({ x: 9000, y: 100 }, bounds)).toBe(false);
  });

  it("clamps lat inside [-89.9, 89.9], handles explicit orientation, and rejects invalid spans", () => {
    const topLeft = CoordinateUtils.toPlanarIdentity({ x: 0, y: 0 }, bounds, extent);
    expect(topLeft).toEqual({ lon: -90, lat: 89.9 });

    const gtadbBounds = { minX: -16384, maxX: 16384, minY: -16384, maxY: 16384 };
    expect(
      CoordinateUtils.toPlanarIdentity(
        { x: Number.NaN, y: Number.POSITIVE_INFINITY },
        gtadbBounds,
        extent
      )
    ).toEqual({ lon: -90, lat: -89.9 });

    expect(
      CoordinateUtils.toPlanarIdentity(
        { x: 0, y: 0 },
        bounds,
        extent,
        "cartesian"
      )
    ).toEqual({ lon: -90, lat: -89.9 });

    expect(() =>
      CoordinateUtils.toPlanarIdentity(
        { x: 0, y: 0 },
        { minX: 10, maxX: 10, minY: 0, maxY: 100 },
        extent
      )
    ).toThrow(RangeError);
  });

  it("converts game coordinates to planar identity [-90, 90] and back accurately", () => {
    const center = CoordinateUtils.toPlanarIdentity({ x: 4096, y: 4096 }, bounds, extent);
    expect(center).toEqual({ lon: 0, lat: 0 });

    const topLeft = CoordinateUtils.toPlanarIdentity({ x: 0, y: 0 }, bounds, extent);
    expect(topLeft).toEqual({ lon: -90, lat: 89.9 });

    const roundTrip = CoordinateUtils.fromPlanarIdentity(
      CoordinateUtils.toPlanarIdentity({ x: 5400, y: 5200 }, bounds, extent),
      bounds,
      extent
    );
    expect(roundTrip.x).toBeCloseTo(5400, 1);
    expect(roundTrip.y).toBeCloseTo(5200, 1);

    /* GTADB Cartesian center-origin grid [-16384..16384] where +Y is North */
    const gtadbBounds = { minX: -16384, maxX: 16384, minY: -16384, maxY: 16384 };
    const northEast = CoordinateUtils.toPlanarIdentity(
      { x: 16384, y: 16384 },
      gtadbBounds,
      extent
    );
    expect(northEast).toEqual({ lon: 90, lat: 89.9 });
    const roundTripGtadb = CoordinateUtils.fromPlanarIdentity(
      CoordinateUtils.toPlanarIdentity({ x: 1409.4, y: 2803.2 }, gtadbBounds, extent),
      gtadbBounds,
      extent
    );
    expect(roundTripGtadb.x).toBeCloseTo(1409.4, 1);
    expect(roundTripGtadb.y).toBeCloseTo(2803.2, 1);
  });

  it("filters items strictly within bounding box", () => {
    const items = [
      { id: 1, x: 100, y: 100 },
      { id: 2, x: 500, y: 500 },
      { id: 3, x: 900, y: 900 },
    ];
    const inside = CoordinateUtils.filterByBoundingBox(items, {
      minX: 200,
      maxX: 600,
      minY: 200,
      maxY: 600,
    });
    expect(inside.map((i) => i.id)).toEqual([2]);
  });

  it("optimizes collectible visit order with 2-opt refinement", () => {
    const start = { x: 0, y: 0 };
    const targets = [
      { id: 3, x: 300, y: 0 },
      { id: 1, x: 100, y: 0 },
      { id: 2, x: 200, y: 0 },
    ];
    const result = CoordinateUtils.optimizeCollectibleRoute(start, targets);
    expect(result.orderedIds).toEqual([1, 2, 3]);
    expect(result.totalDistance).toBe(300);
  });

  it("merges anonymous local checklists and cloud checklists idempotently", () => {
    const merged = CoordinateUtils.mergeChecklists([12, 3, 7, 3], [7, 1, 99]);
    expect(merged).toEqual([1, 3, 7, 12, 99]);
  });
});
