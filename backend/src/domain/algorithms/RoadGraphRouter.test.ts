import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { RoadNetworkConfigSchema } from "../../config/ConfigSchemas.js";
import { RoadGraphRouter } from "./RoadGraphRouter.js";

describe("RoadGraphRouter", () => {
  const raw = fs.readFileSync(
    path.resolve(import.meta.dirname, "../../../../config/road-network.config.json"),
    "utf-8"
  );
  const network = RoadNetworkConfigSchema.parse(JSON.parse(raw));
  const router = new RoadGraphRouter(network);

  it("routes between Vice Beach and Port Gellhorn along the Leonida road network instead of a straight line", () => {
    const start = { x: 2680, y: 1200 }; // Vice Beach
    const end = { x: -4680, y: 2180 }; // Port Gellhorn

    const pathRes = router.findShortestPath(start, end);
    expect(pathRes.points.length).toBeGreaterThan(4);
    expect(pathRes.points[0]).toEqual(start);
    expect(pathRes.points[pathRes.points.length - 1]).toEqual(end);
    expect(pathRes.roadDistance).toBeGreaterThan(7000);
  });

  it("preserves manual stop order when optimizeOrder is false and optimizes when true", () => {
    const stops = [
      { id: 1, x: 2650, y: 1200 }, // Vice Beach
      { id: 2, x: -4600, y: 2200 }, // Port Gellhorn (far west)
      { id: 3, x: 1400, y: 1250 }, // Vice City Downtown (middle)
    ];

    const manual = router.planRoute({ stops, optimizeOrder: false });
    expect(manual.orderedIds).toEqual([1, 2, 3]);
    expect(manual.roadPoints.length).toBeGreaterThan(stops.length);

    const optimized = router.planRoute({
      stops,
      startPoint: { x: 2650, y: 1200 },
      optimizeOrder: true,
    });
    expect(optimized.orderedIds).toEqual([1, 3, 2]);
    expect(optimized.totalRoadDistance).toBeLessThan(manual.totalRoadDistance);
    expect(optimized.estimatedDriveSeconds).toBeGreaterThan(0);
  });

  it("finds unfound nearby pins along the route corridor", () => {
    const plan = router.planRoute({
      stops: [
        { id: 1, x: 2600, y: 1250 },
        { id: 2, x: 400, y: 1180 },
      ],
      optimizeOrder: false,
    });

    const candidates = [
      { id: 101, x: 1450, y: 1210 }, // right on Vice City Midtown corridor
      { id: 102, x: -4700, y: -3200 }, // far away in Keys/West
    ];

    const nearby = router.findNearbyAlongRoute(plan.roadPoints, candidates, 500, 5);
    expect(nearby.map((n) => n.id)).toContain(101);
    expect(nearby.map((n) => n.id)).not.toContain(102);
  });
});
