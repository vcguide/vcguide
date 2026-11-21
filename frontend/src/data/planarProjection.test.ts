import { describe, expect, it } from "vitest";
import {
  buildSafeMaxBounds,
  projectPointToPlanarIdentity,
} from "./planarProjection";

describe("planarProjection", () => {
  const bounds = { minX: 0, maxX: 8192, minY: 0, maxY: 8192 };
  const extent = { minLon: -90, maxLon: 90, minLat: -90, maxLat: 90 };

  it("clamps MapLibre maxBounds latitude strictly within [-89.9, 89.9]", () => {
    const safe = buildSafeMaxBounds(extent);
    expect(safe).toEqual([
      [-90, -89.9],
      [90, 89.9],
    ]);
    expect(safe[0][1]).toBeGreaterThan(-90);
    expect(safe[1][1]).toBeLessThan(90);
  });

  it("maps game coordinates linearly onto planar identity space", () => {
    expect(projectPointToPlanarIdentity(4096, 4096, bounds, extent)).toEqual([
      0, 0,
    ]);
    const gtadbBounds = { minX: -16384, maxX: 16384, minY: -16384, maxY: 16384 };
    expect(
      projectPointToPlanarIdentity(16384, 16384, gtadbBounds, extent)
    ).toEqual([90, 90]);
  });
});
