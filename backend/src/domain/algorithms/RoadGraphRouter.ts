import type { RoadNetworkConfig } from "../../config/ConfigSchemas.js";
import { CoordinateUtils } from "./CoordinateUtils.js";

export interface PlanarPoint {
  x: number;
  y: number;
}

interface GraphEdge {
  to: string;
  distance: number;
  cost: number;
  type: string;
}

interface SnappedPoint {
  x: number;
  y: number;
  edgeFrom: string;
  edgeTo: string;
  distToFrom: number;
  distToTo: number;
  weightFactor: number;
  snapDistance: number;
}

export interface RoadPathResult {
  points: PlanarPoint[];
  roadDistance: number;
}

export interface RouteStopInput {
  id: number;
  x: number;
  y: number;
}

export interface PlannedRoadRoute {
  orderedIds: number[];
  roadPoints: PlanarPoint[];
  totalRoadDistance: number;
  estimatedDriveSeconds: number;
}

export interface CorridorSuggestion {
  id: number;
  distanceToRoute: number;
}

const DIRECT_SEGMENT_THRESHOLD = 380;
const AVG_DRIVE_SPEED_UNITS_PER_SEC = 34;

/**
 * Pure deterministic GPS street-routing engine for Leonida.
 * Performs orthogonal segment snapping, weighted A* shortest path over the
 * configurable road graph, 2-opt stop ordering, and route-corridor proximity detection.
 */
export class RoadGraphRouter {
  private readonly nodesById = new Map<string, PlanarPoint>();
  private readonly adjacency = new Map<string, GraphEdge[]>();
  private readonly minWeightFactor: number;
  private readonly edges: Array<{
    from: string;
    to: string;
    a: PlanarPoint;
    b: PlanarPoint;
    weightFactor: number;
    length: number;
  }> = [];

  constructor(network: RoadNetworkConfig) {
    let minW = 1;
    for (const node of network.nodes) {
      this.nodesById.set(node.id, { x: node.x, y: node.y });
      this.adjacency.set(node.id, []);
    }

    for (const edge of network.edges) {
      const a = this.nodesById.get(edge.from);
      const b = this.nodesById.get(edge.to);
      if (!a || !b) continue;
      if (edge.weightFactor < minW) {
        minW = edge.weightFactor;
      }

      const length = CoordinateUtils.euclideanDistance(a, b);
      const cost = length * edge.weightFactor;

      this.adjacency.get(edge.from)?.push({
        to: edge.to,
        distance: length,
        cost,
        type: edge.type,
      });
      this.adjacency.get(edge.to)?.push({
        to: edge.from,
        distance: length,
        cost,
        type: edge.type,
      });
      this.edges.push({
        from: edge.from,
        to: edge.to,
        a,
        b,
        weightFactor: edge.weightFactor,
        length,
      });
    }
    this.minWeightFactor = Math.max(0.1, minW);
  }

  public snapToRoad(point: PlanarPoint): SnappedPoint | null {
    if (this.edges.length === 0) return null;

    let best: SnappedPoint | null = null;
    for (const edge of this.edges) {
      const proj = projectPointOnSegment(point, edge.a, edge.b);
      if (!best || proj.distance < best.snapDistance) {
        best = {
          x: proj.x,
          y: proj.y,
          edgeFrom: edge.from,
          edgeTo: edge.to,
          distToFrom: CoordinateUtils.euclideanDistance(proj, edge.a),
          distToTo: CoordinateUtils.euclideanDistance(proj, edge.b),
          weightFactor: edge.weightFactor,
          snapDistance: proj.distance,
        };
      }
    }
    return best;
  }

  public findShortestPath(start: PlanarPoint, end: PlanarPoint): RoadPathResult {
    const directDist = CoordinateUtils.euclideanDistance(start, end);
    if (directDist <= DIRECT_SEGMENT_THRESHOLD || this.edges.length === 0) {
      return {
        points: dedupePoints([start, end]),
        roadDistance: Number(directDist.toFixed(1)),
      };
    }

    const startSnap = this.snapToRoad(start);
    const endSnap = this.snapToRoad(end);
    if (!startSnap || !endSnap) {
      return {
        points: dedupePoints([start, end]),
        roadDistance: Number(directDist.toFixed(1)),
      };
    }

    /* If both points snap to the exact same road segment, drive directly along it */
    const sameSegment =
      (startSnap.edgeFrom === endSnap.edgeFrom &&
        startSnap.edgeTo === endSnap.edgeTo) ||
      (startSnap.edgeFrom === endSnap.edgeTo &&
        startSnap.edgeTo === endSnap.edgeFrom);
    if (sameSegment) {
      const alongSeg = CoordinateUtils.euclideanDistance(startSnap, endSnap);
      const total = startSnap.snapDistance + alongSeg + endSnap.snapDistance;
      return {
        points: dedupePoints([start, startSnap, endSnap, end]),
        roadDistance: Number(total.toFixed(1)),
      };
    }

    const START_ID = "__start__";
    const END_ID = "__end__";

    const gScore = new Map<string, number>([[START_ID, 0]]);
    const distScore = new Map<string, number>([[START_ID, 0]]);
    const cameFrom = new Map<string, string>();
    const closed = new Set<string>();

    const heap: Array<{ id: string; f: number }> = [
      { id: START_ID, f: directDist * this.minWeightFactor },
    ];

    const getPoint = (id: string): PlanarPoint => {
      if (id === START_ID) return startSnap;
      if (id === END_ID) return endSnap;
      return this.nodesById.get(id)!;
    };

    const getNeighbors = (id: string): GraphEdge[] => {
      if (id === START_ID) {
        return [
          {
            to: startSnap.edgeFrom,
            distance: startSnap.distToFrom,
            cost: startSnap.distToFrom * startSnap.weightFactor,
            type: "snap",
          },
          {
            to: startSnap.edgeTo,
            distance: startSnap.distToTo,
            cost: startSnap.distToTo * startSnap.weightFactor,
            type: "snap",
          },
        ];
      }

      const base = this.adjacency.get(id) ?? [];
      if (id === endSnap.edgeFrom || id === endSnap.edgeTo) {
        const d =
          id === endSnap.edgeFrom ? endSnap.distToFrom : endSnap.distToTo;
        return [
          ...base,
          {
            to: END_ID,
            distance: d,
            cost: d * endSnap.weightFactor,
            type: "snap",
          },
        ];
      }
      return base;
    };

    let found = false;
    while (heap.length > 0) {
      const current = heapPop(heap)!;
      if (closed.has(current.id)) continue;
      if (current.id === END_ID) {
        found = true;
        break;
      }
      closed.add(current.id);

      const currentG = gScore.get(current.id) ?? Infinity;
      const currentD = distScore.get(current.id) ?? 0;

      for (const edge of getNeighbors(current.id)) {
        if (closed.has(edge.to)) continue;
        const tentativeG = currentG + edge.cost;
        if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
          cameFrom.set(edge.to, current.id);
          gScore.set(edge.to, tentativeG);
          distScore.set(edge.to, currentD + edge.distance);
          const h =
            CoordinateUtils.euclideanDistance(getPoint(edge.to), endSnap) *
            this.minWeightFactor;
          heapPush(heap, { id: edge.to, f: tentativeG + h });
        }
      }
    }

    if (!found) {
      return {
        points: dedupePoints([start, end]),
        roadDistance: Number(directDist.toFixed(1)),
      };
    }

    const nodePath: PlanarPoint[] = [];
    let cursor: string | undefined = END_ID;
    while (cursor) {
      nodePath.push(getPoint(cursor));
      cursor = cameFrom.get(cursor);
    }
    nodePath.reverse();

    const fullPoints = dedupePoints([start, ...nodePath, end]);
    const roadDist =
      startSnap.snapDistance +
      (distScore.get(END_ID) ?? directDist) +
      endSnap.snapDistance;

    return {
      points: fullPoints,
      roadDistance: Number(roadDist.toFixed(1)),
    };
  }

  public planRoute(input: {
    stops: readonly RouteStopInput[];
    startPoint?: PlanarPoint;
    optimizeOrder?: boolean;
  }): PlannedRoadRoute {
    const { stops, startPoint, optimizeOrder = true } = input;
    if (stops.length === 0) {
      return {
        orderedIds: [],
        roadPoints: [],
        totalRoadDistance: 0,
        estimatedDriveSeconds: 0,
      };
    }

    if (stops.length === 1) {
      const only = stops[0]!;
      if (startPoint) {
        const leg = this.findShortestPath(startPoint, { x: only.x, y: only.y });
        return {
          orderedIds: [only.id],
          roadPoints: leg.points,
          totalRoadDistance: leg.roadDistance,
          estimatedDriveSeconds: Math.max(
            5,
            Math.round(leg.roadDistance / AVG_DRIVE_SPEED_UNITS_PER_SEC)
          ),
        };
      }
      return {
        orderedIds: [only.id],
        roadPoints: [{ x: only.x, y: only.y }],
        totalRoadDistance: 0,
        estimatedDriveSeconds: 0,
      };
    }

    let orderedStops = [...stops];
    if (optimizeOrder) {
      const anchor = startPoint ?? { x: stops[0]!.x, y: stops[0]!.y };
      const tsp = CoordinateUtils.optimizeCollectibleRoute(anchor, stops);
      const byId = new Map(stops.map((s) => [s.id, s]));
      orderedStops = tsp.orderedIds
        .map((id) => byId.get(id))
        .filter((s): s is RouteStopInput => s !== undefined);
    }

    const roadPoints: PlanarPoint[] = [];
    let totalRoadDistance = 0;

    for (let i = 0; i < orderedStops.length - 1; i++) {
      const from = orderedStops[i]!;
      const to = orderedStops[i + 1]!;
      const leg = this.findShortestPath(
        { x: from.x, y: from.y },
        { x: to.x, y: to.y }
      );
      totalRoadDistance += leg.roadDistance;
      for (const pt of leg.points) {
        if (
          roadPoints.length === 0 ||
          CoordinateUtils.euclideanDistance(
            roadPoints[roadPoints.length - 1]!,
            pt
          ) > 1
        ) {
          roadPoints.push(pt);
        }
      }
    }

    return {
      orderedIds: orderedStops.map((s) => s.id),
      roadPoints,
      totalRoadDistance: Number(totalRoadDistance.toFixed(1)),
      estimatedDriveSeconds: Math.max(
        10,
        Math.round(totalRoadDistance / AVG_DRIVE_SPEED_UNITS_PER_SEC)
      ),
    };
  }

  public findNearbyAlongRoute(
    polyline: readonly PlanarPoint[],
    candidates: readonly RouteStopInput[],
    corridorRadius = 520,
    maxSuggestions = 8
  ): CorridorSuggestion[] {
    if (polyline.length < 2 || candidates.length === 0) {
      return [];
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of polyline) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    minX -= corridorRadius;
    maxX += corridorRadius;
    minY -= corridorRadius;
    maxY += corridorRadius;

    const matches: CorridorSuggestion[] = [];
    for (const candidate of candidates) {
      if (
        candidate.x < minX ||
        candidate.x > maxX ||
        candidate.y < minY ||
        candidate.y > maxY
      ) {
        continue;
      }
      let minDist = Infinity;
      for (let i = 0; i < polyline.length - 1; i++) {
        const proj = projectPointOnSegment(
          candidate,
          polyline[i]!,
          polyline[i + 1]!
        );
        if (proj.distance < minDist) {
          minDist = proj.distance;
        }
        if (minDist <= 40) break;
      }

      if (minDist <= corridorRadius) {
        matches.push({
          id: candidate.id,
          distanceToRoute: Number(minDist.toFixed(1)),
        });
      }
    }

    matches.sort((a, b) => a.distanceToRoute - b.distanceToRoute);
    return matches.slice(0, maxSuggestions);
  }
}

function projectPointOnSegment(
  p: PlanarPoint,
  a: PlanarPoint,
  b: PlanarPoint
): PlanarPoint & { distance: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return {
      x: a.x,
      y: a.y,
      distance: CoordinateUtils.euclideanDistance(p, a),
    };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return {
    x: Number(projX.toFixed(2)),
    y: Number(projY.toFixed(2)),
    distance: CoordinateUtils.euclideanDistance(p, { x: projX, y: projY }),
  };
}

function dedupePoints(points: PlanarPoint[]): PlanarPoint[] {
  const out: PlanarPoint[] = [];
  for (const pt of points) {
    const prev = out[out.length - 1];
    if (!prev || CoordinateUtils.euclideanDistance(prev, pt) > 1) {
      out.push(pt);
    }
  }
  return out;
}

function heapPush(
  heap: Array<{ id: string; f: number }>,
  item: { id: string; f: number }
): void {
  heap.push(item);
  let i = heap.length - 1;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (heap[parent]!.f <= heap[i]!.f) break;
    [heap[parent], heap[i]] = [heap[i]!, heap[parent]!];
    i = parent;
  }
}

function heapPop(
  heap: Array<{ id: string; f: number }>
): { id: string; f: number } | undefined {
  if (heap.length === 0) return undefined;
  const top = heap[0]!;
  const last = heap.pop()!;
  if (heap.length > 0) {
    heap[0] = last;
    let i = 0;
    const n = heap.length;
    while (true) {
      let smallest = i;
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      if (left < n && heap[left]!.f < heap[smallest]!.f) smallest = left;
      if (right < n && heap[right]!.f < heap[smallest]!.f) smallest = right;
      if (smallest === i) break;
      [heap[i], heap[smallest]] = [heap[smallest]!, heap[i]!];
      i = smallest;
    }
  }
  return top;
}
