import { describe, expect, it } from "vitest";
import {
  buildSafeMaxBounds,
  projectPointToPlanarIdentity,
  unprojectPlanarIdentityToPoint,
} from "./planarProjection";

describe("planarProjection", () => {
  const bounds = { minX: -16384, maxX: 16384, minY: -16384, maxY: 16384 };
  const extent = { minLon: -90, maxLon: 90, minLat: -90, maxLat: 90 };

  it("projects and unprojects round-trip with .toFixed(2) precision and [-89.9, 89.9] lat clamp", () => {
    const projected = projectPointToPlanarIdentity(1409.4, 2803.2, bounds, extent);
    const back = unprojectPlanarIdentityToPoint(
      projected[0],
      projected[1],
      bounds,
      extent
    );
    expect(back.x).toBeCloseTo(1409.4, 1);
    expect(back.y).toBeCloseTo(2803.2, 1);

    const northEast = projectPointToPlanarIdentity(16384, 16384, bounds, extent);
    expect(northEast).toEqual([90, 89.9]);
  });

  it("handles non-finite values gracefully and throws RangeError on zero spans", () => {
    expect(
      projectPointToPlanarIdentity(Number.NaN, Number.POSITIVE_INFINITY, bounds, extent)
    ).toEqual([-90, -89.9]);

    expect(() =>
      projectPointToPlanarIdentity(
        0,
        0,
        { minX: 5, maxX: 5, minY: 0, maxY: 10 },
        extent
      )
    ).toThrow(RangeError);
  });

  it("clamps maxBounds latitude safely inside WebGL bounds", () => {
    expect(buildSafeMaxBounds(extent)).toEqual([
      [-90, -89.9],
      [90, 89.9],
    ]);
  });
});
