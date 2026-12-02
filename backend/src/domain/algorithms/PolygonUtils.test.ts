import { describe, expect, it } from "vitest";
import {
  PolygonUtils,
  type NeighborhoodPolygonEntry,
  type PlanarRing,
} from "./PolygonUtils.js";

describe("PolygonUtils", () => {
  const squareRing: PlanarRing = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
    [0, 0],
  ];

  it("detects points inside and outside a polygon ring with bbox culling", () => {
    const bbox = PolygonUtils.computeRingsBbox([squareRing]);
    expect(bbox).toEqual({ minX: 0, maxX: 100, minY: 0, maxY: 100 });
    expect(PolygonUtils.isPointInMultiRing({ x: 50, y: 50 }, [squareRing], bbox)).toBe(true);
    expect(PolygonUtils.isPointInMultiRing({ x: 150, y: 50 }, [squareRing], bbox)).toBe(false);
    expect(PolygonUtils.isPointInMultiRing({ x: -10, y: 50 }, [squareRing], bbox)).toBe(false);
  });

  it("prefers the smallest-area neighborhood when districts overlap", () => {
    const county: NeighborhoodPolygonEntry = {
      slug: "vice-dale-county",
      regionSlug: "vice-city",
      countyCode: "vice_dale",
      countyNamePt: "Vice-Dale County",
      namePt: "Vice-Dale County",
      nameEn: "Vice-Dale County",
      rings: [
        [
          [-1000, -1000],
          [1000, -1000],
          [1000, 1000],
          [-1000, 1000],
          [-1000, -1000],
        ],
      ],
      bbox: { minX: -1000, maxX: 1000, minY: -1000, maxY: 1000 },
      centerX: 0,
      centerY: 0,
      areaScore: 4_000_000,
      sortOrder: 10,
    };

    const district: NeighborhoodPolygonEntry = {
      slug: "ocean-beach",
      regionSlug: "vice-beach",
      countyCode: "vice_dale",
      countyNamePt: "Vice-Dale County",
      namePt: "Ocean Beach",
      nameEn: "Ocean Beach",
      rings: [squareRing],
      bbox: { minX: 0, maxX: 100, minY: 0, maxY: 100 },
      centerX: 50,
      centerY: 50,
      areaScore: 10_000,
      sortOrder: 1,
    };

    const hit = PolygonUtils.findContainingNeighborhood({ x: 40, y: 40 }, [
      county,
      district,
    ]);
    expect(hit?.slug).toBe("ocean-beach");

    const outerHit = PolygonUtils.findContainingNeighborhood({ x: -500, y: -500 }, [
      county,
      district,
    ]);
    expect(outerHit?.slug).toBe("vice-dale-county");
  });

  it("builds a closed padded convex hull enclosing input points", () => {
    const ring = PolygonUtils.buildPaddedConvexHull(
      [
        { x: 0, y: 0 },
        { x: 200, y: 0 },
        { x: 200, y: 200 },
        { x: 0, y: 200 },
        { x: 100, y: 100 },
      ],
      100
    );
    expect(ring.length).toBeGreaterThanOrEqual(5);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    expect(PolygonUtils.isPointInRing({ x: 100, y: 100 }, ring)).toBe(true);
  });

  it("clips a polygon to a Voronoi bisector half-plane cleanly", () => {
    const clipped = PolygonUtils.clipRingToVoronoiBisector(
      squareRing,
      { x: 0, y: 50 },
      { x: 100, y: 50 }
    );
    expect(clipped.length).toBeGreaterThanOrEqual(4);
    expect(clipped[0]).toEqual(clipped[clipped.length - 1]);
    expect(PolygonUtils.isPointInRing({ x: 25, y: 50 }, clipped)).toBe(true);
    expect(PolygonUtils.isPointInRing({ x: 75, y: 50 }, clipped)).toBe(false);
    expect(Math.round(PolygonUtils.computeRingArea(clipped))).toBe(5000);
  });

  it("intersects coastline rings with Voronoi cells and smooth radius cap", () => {
    const bigCoastline: PlanarRing = [
      [-1000, -1000],
      [1000, -1000],
      [1000, 1000],
      [-1000, 1000],
      [-1000, -1000],
    ];
    const cells = PolygonUtils.clipRingsToVoronoiCell(
      [bigCoastline],
      { x: -300, y: 0 },
      [{ x: 300, y: 0 }],
      450,
      1000
    );
    expect(cells.length).toBe(1);
    expect(PolygonUtils.isPointInRing({ x: -200, y: 0 }, cells[0]!)).toBe(true);
    expect(PolygonUtils.isPointInRing({ x: 100, y: 0 }, cells[0]!)).toBe(false);
    expect(PolygonUtils.isPointInRing({ x: -900, y: 0 }, cells[0]!)).toBe(false);
  });
});
