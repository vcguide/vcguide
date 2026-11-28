import type { RoadNetworkConfig } from "../../config/ConfigSchemas.js";
import type { IRoadRouter } from "../interfaces/index.js";
import { CoordinateUtils } from "./CoordinateUtils.js";
import { SpatialGridIndex } from "./SpatialGridIndex.js";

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

interface RoadEdgeRecord {
  id: string;
  from: string;
  to: string;
  a: PlanarPoint;
  b: PlanarPoint;
  weightFactor: number;
  length: number;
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
  usedDirectFallback: boolean;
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
  usedDirectFallback: boolean;
}

export interface CorridorSuggestion {
  id: number;
  distanceToRoute: number;
}

const AVG_DRIVE_SPEED_UNITS_PER_SEC = 34;
const MAX_2OPT_ITERATIONS = 500;
const EDGE_GRID_CELL_SIZE = 512;

/**
 * Pure deterministic GPS street-routing engine for Leonida.
 * Indexes road segments in a 2D SpatialGridIndex for fast orthogonal snapping,
 * runs admissible weighted A* shortest path, TSP over real road costs
 * (Nearest-Neighbor + bounded 2-opt), and corridor proximity search.
 */
export class RoadGraphRouter implements IRoadRouter {
  private readonly nodesById = new Map<string, PlanarPoint>();
  private readonly adjacency = new Map<string, GraphEdge[]>();
  private readonly minWeightFactor: number;
  private readonly edges: RoadEdgeRecord[] = [];
  private readonly edgeGrid = new SpatialGridIndex<RoadEdgeRecord>(
    EDGE_GRID_CELL_SIZE
  );

  constructor(network: RoadNetworkConfig) {
    let minW = Infinity;
    for (const node of network.nodes) {
      this.nodesById.set(node.id, { x: node.x, y: node.y });
      this.adjacency.set(node.id, []);
    }

    for (let idx = 0; idx < network.edges.length; idx += 1) {
      const edge = network.edges[idx]!;
      const a = this.nodesById.get(edge.from);
      const b = this.nodesById.get(edge.to);
      if (!a || !b) continue;
      if (edge.weightFactor > 0 && edge.weightFactor < minW) {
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

      const edgeRecord: RoadEdgeRecord = {
        id: `${idx}:${edge.from}:${edge.to}`,
        from: edge.from,
        to: edge.to,
        a,
        b,
        weightFactor: edge.weightFactor,
        length,
      };
      this.edges.push(edgeRecord);
      this.edgeGrid.insertSegment(edgeRecord, a.x, a.y, b.x, b.y, edgeRecord.id);
    }

    for (const edgeList of this.adjacency.values()) {
      edgeList.sort((a, b) => a.to.localeCompare(b.to));
    }

    this.minWeightFactor = Number.isFinite(minW) && minW > 0 ? minW : 1;
  }

  public snapToRoad(point: PlanarPoint): SnappedPoint | null {
    if (this.edges.length === 0) return null;

    const nearest = this.edgeGrid.queryNearest(
      point,
      8,
      undefined,
      (edge, target) => projectPointOnSegment(target, edge.a, edge.b).distance
    );

    const bestEdge = nearest[0]?.item;
    if (!bestEdge) return null;

    const proj = projectPointOnSegment(point, bestEdge.a, bestEdge.b);
    return {
      x: proj.x,
      y: proj.y,
      edgeFrom: bestEdge.from,
      edgeTo: bestEdge.to,
      distToFrom: CoordinateUtils.euclideanDistance(proj, bestEdge.a),
      distToTo: CoordinateUtils.euclideanDistance(proj, bestEdge.b),
      weightFactor: bestEdge.weightFactor,
      snapDistance: proj.distance,
    };
  }

  public findShortestPath(start: PlanarPoint, end: PlanarPoint): RoadPathResult {
    const directDist = CoordinateUtils.euclideanDistance(start, end);
    if (this.edges.length === 0) {
      return {
        points: dedupePoints([start, end]),
        roadDistance: Number(directDist.toFixed(1)),
        usedDirectFallback: true,
      };
    }

    const startSnap = this.snapToRoad(start);
    const endSnap = this.snapToRoad(end);
    if (!startSnap || !endSnap) {
      return {
        points: dedupePoints([start, end]),
        roadDistance: Number(directDist.toFixed(1)),
        usedDirectFallback: true,
      };
    }

    /* Smooth continuous short-hop check: skip road detour if direct walk is shorter than snapping onto/off roads */
    const offRoadOverhead = startSnap.snapDistance + endSnap.snapDistance;
    if (directDist <= offRoadOverhead) {
      return {
        points: dedupePoints([start, end]),
        roadDistance: Number(directDist.toFixed(1)),
        usedDirectFallback: true,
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
      if (directDist + 1e-6 < total && directDist <= offRoadOverhead * 1.25) {
        return {
          points: dedupePoints([start, end]),
          roadDistance: Number(directDist.toFixed(1)),
          usedDirectFallback: true,
        };
      }
      return {
        points: dedupePoints([start, startSnap, endSnap, end]),
        roadDistance: Number(total.toFixed(1)),
        usedDirectFallback: false,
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
        usedDirectFallback: true,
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
      usedDirectFallback: false,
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
        usedDirectFallback: false,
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
          usedDirectFallback: leg.usedDirectFallback,
        };
      }
      return {
        orderedIds: [only.id],
        roadPoints: [{ x: only.x, y: only.y }],
        totalRoadDistance: 0,
        estimatedDriveSeconds: 0,
        usedDirectFallback: false,
      };
    }

    /* Cache road legs keyed by canonical node keys so pairwise matrix + route stitch share A* runs */
    const legCache = new Map<string, RoadPathResult>();
    const getLeg = (
      fromKey: string,
      fromPt: PlanarPoint,
      toKey: string,
      toPt: PlanarPoint
    ): RoadPathResult => {
      const key = `${fromKey}->${toKey}`;
      const existing = legCache.get(key);
      if (existing) return existing;
      const revKey = `${toKey}->${fromKey}`;
      const revExisting = legCache.get(revKey);
      if (revExisting) {
        const reversed: RoadPathResult = {
          points: [...revExisting.points].reverse(),
          roadDistance: revExisting.roadDistance,
          usedDirectFallback: revExisting.usedDirectFallback,
        };
        legCache.set(key, reversed);
        return reversed;
      }
      const computed = this.findShortestPath(fromPt, toPt);
      legCache.set(key, computed);
      return computed;
    };

    const stopKey = (s: RouteStopInput) => `s:${s.id}`;
    const anchorKey = "anchor";

    let orderedStops = [...stops];
    if (optimizeOrder && stops.length >= 2) {
      const anchorPt = startPoint ?? { x: stops[0]!.x, y: stops[0]!.y };
      const unvisited = [...stops];
      const tour: RouteStopInput[] = [];
      let curKey = anchorKey;
      let curPt: PlanarPoint = anchorPt;

      while (unvisited.length > 0) {
        let bestIndex = 0;
        let bestDist = Infinity;
        for (let i = 0; i < unvisited.length; i += 1) {
          const candidate = unvisited[i]!;
          const dist = getLeg(
            curKey,
            curPt,
            stopKey(candidate),
            { x: candidate.x, y: candidate.y }
          ).roadDistance;
          if (
            dist + 1e-9 < bestDist ||
            (Math.abs(dist - bestDist) <= 1e-9 &&
              candidate.id < (unvisited[bestIndex]?.id ?? Infinity))
          ) {
            bestDist = dist;
            bestIndex = i;
          }
        }
        const chosen = unvisited.splice(bestIndex, 1)[0]!;
        tour.push(chosen);
        curKey = stopKey(chosen);
        curPt = { x: chosen.x, y: chosen.y };
      }

      /* Bounded 2-opt refinement directly over the real road cost matrix */
      let iterations = 0;
      let improved = true;
      while (
        improved &&
        tour.length >= 3 &&
        iterations < MAX_2OPT_ITERATIONS
      ) {
        improved = false;
        for (let i = 0; i < tour.length - 1; i += 1) {
          const prevStop = i === 0 ? null : tour[i - 1]!;
          const prevKey = prevStop ? stopKey(prevStop) : anchorKey;
          const prevPt = prevStop
            ? { x: prevStop.x, y: prevStop.y }
            : anchorPt;
          const a = tour[i]!;

          for (let j = i + 1; j < tour.length; j += 1) {
            iterations += 1;
            const c = tour[j]!;
            const next = tour[j + 1];

            const currentCost =
              getLeg(prevKey, prevPt, stopKey(a), { x: a.x, y: a.y })
                .roadDistance +
              (next
                ? getLeg(
                    stopKey(c),
                    { x: c.x, y: c.y },
                    stopKey(next),
                    { x: next.x, y: next.y }
                  ).roadDistance
                : 0);
            const swappedCost =
              getLeg(prevKey, prevPt, stopKey(c), { x: c.x, y: c.y })
                .roadDistance +
              (next
                ? getLeg(
                    stopKey(a),
                    { x: a.x, y: a.y },
                    stopKey(next),
                    { x: next.x, y: next.y }
                  ).roadDistance
                : 0);

            if (swappedCost + 1e-6 < currentCost) {
              const reversed = tour.slice(i, j + 1).reverse();
              tour.splice(i, reversed.length, ...reversed);
              improved = true;
              break;
            }
            if (iterations >= MAX_2OPT_ITERATIONS) break;
          }
          if (improved || iterations >= MAX_2OPT_ITERATIONS) break;
        }
      }

      orderedStops = tour;
    }

    const roadPoints: PlanarPoint[] = [];
    let totalRoadDistance = 0;
    let usedDirectFallback = false;

    const appendLeg = (leg: RoadPathResult) => {
      totalRoadDistance += leg.roadDistance;
      if (leg.usedDirectFallback) {
        usedDirectFallback = true;
      }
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
    };

    if (
      startPoint &&
      orderedStops.length >= 2 &&
      CoordinateUtils.euclideanDistance(startPoint, orderedStops[0]!) > 1
    ) {
      const firstStop = orderedStops[0]!;
      appendLeg(
        getLeg(anchorKey, startPoint, stopKey(firstStop), {
          x: firstStop.x,
          y: firstStop.y,
        })
      );
    }

    for (let i = 0; i < orderedStops.length - 1; i += 1) {
      const from = orderedStops[i]!;
      const to = orderedStops[i + 1]!;
      appendLeg(
        getLeg(
          stopKey(from),
          { x: from.x, y: from.y },
          stopKey(to),
          { x: to.x, y: to.y }
        )
      );
    }

    return {
      orderedIds: orderedStops.map((s) => s.id),
      roadPoints,
      totalRoadDistance: Number(totalRoadDistance.toFixed(1)),
      estimatedDriveSeconds: Math.max(
        10,
        Math.round(totalRoadDistance / AVG_DRIVE_SPEED_UNITS_PER_SEC)
      ),
      usedDirectFallback,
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

    const candidateGrid = SpatialGridIndex.fromPoints(
      candidates,
      Math.max(256, Math.min(1024, corridorRadius))
    );
    const localCandidates = candidateGrid.queryBounds({
      minX: minX - corridorRadius,
      maxX: maxX + corridorRadius,
      minY: minY - corridorRadius,
      maxY: maxY + corridorRadius,
    });

    const matches: CorridorSuggestion[] = [];
    for (const candidate of localCandidates) {
      let minDist = Infinity;
      for (let i = 0; i < polyline.length - 1; i += 1) {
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

    matches.sort((a, b) => {
      if (Math.abs(a.distanceToRoute - b.distanceToRoute) > 1e-9) {
        return a.distanceToRoute - b.distanceToRoute;
      }
      return a.id - b.id;
    });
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
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq)
  );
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
    const parentItem = heap[parent]!;
    if (
      parentItem.f < item.f ||
      (Math.abs(parentItem.f - item.f) <= 1e-9 &&
        parentItem.id.localeCompare(item.id) <= 0)
    ) {
      break;
    }
    [heap[parent], heap[i]] = [item, parentItem];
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
      if (left < n && compareHeapItem(heap[left]!, heap[smallest]!) < 0) {
        smallest = left;
      }
      if (right < n && compareHeapItem(heap[right]!, heap[smallest]!) < 0) {
        smallest = right;
      }
      if (smallest === i) break;
      [heap[i], heap[smallest]] = [heap[smallest]!, heap[i]!];
      i = smallest;
    }
  }
  return top;
}

function compareHeapItem(
  a: { id: string; f: number },
  b: { id: string; f: number }
): number {
  if (Math.abs(a.f - b.f) > 1e-9) {
    return a.f - b.f;
  }
  return a.id.localeCompare(b.id);
}
