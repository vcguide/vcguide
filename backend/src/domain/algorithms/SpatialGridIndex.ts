import { CoordinateUtils, type MapBounds, type Point2D } from "./CoordinateUtils.js";

export interface SpatialPointEntry {
  id: string | number;
  x: number;
  y: number;
}

interface StoredSpatialEntry<T> {
  key: string;
  id: string | number;
  item: T;
  point: Point2D | null;
}

function compareSpatialIds(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  return String(a).localeCompare(String(b));
}

/**
 * Uniform 2D Spatial Grid Index (`cellSize = 512` default).
 * Provides O(1) cell insertion for points or bounding-box line segments,
 * O(1 + K_local) AABB/radius queries, and exact expanding-ring nearest-K search
 * with deterministic tie-breaking by `id`.
 */
export class SpatialGridIndex<T> {
  private readonly cellSize: number;
  private readonly cells = new Map<string, Array<StoredSpatialEntry<T>>>();
  private readonly entriesByKey = new Map<string, StoredSpatialEntry<T>>();
  private minCellX = Infinity;
  private maxCellX = -Infinity;
  private minCellY = Infinity;
  private maxCellY = -Infinity;

  constructor(cellSize = 512) {
    if (!Number.isFinite(cellSize) || cellSize <= 0) {
      throw new RangeError("SpatialGridIndex cellSize must be strictly positive.");
    }
    this.cellSize = cellSize;
  }

  public get size(): number {
    return this.entriesByKey.size;
  }

  public clear(): void {
    this.cells.clear();
    this.entriesByKey.clear();
    this.minCellX = Infinity;
    this.maxCellX = -Infinity;
    this.minCellY = Infinity;
    this.maxCellY = -Infinity;
  }

  public insertPoint(item: T, x: number, y: number, id: string | number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const key = String(id);
    const entry: StoredSpatialEntry<T> = {
      key,
      id,
      item,
      point: { x, y },
    };
    this.entriesByKey.set(key, entry);
    const cx = this.toCell(x);
    const cy = this.toCell(y);
    this.addToCell(cx, cy, entry);
  }

  public insertSegment(
    item: T,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    id: string | number
  ): void {
    if (
      !Number.isFinite(ax) ||
      !Number.isFinite(ay) ||
      !Number.isFinite(bx) ||
      !Number.isFinite(by)
    ) {
      return;
    }
    const key = String(id);
    const entry: StoredSpatialEntry<T> = {
      key,
      id,
      item,
      point: { x: (ax + bx) / 2, y: (ay + by) / 2 },
    };
    this.entriesByKey.set(key, entry);

    const cx0 = this.toCell(Math.min(ax, bx));
    const cx1 = this.toCell(Math.max(ax, bx));
    const cy0 = this.toCell(Math.min(ay, by));
    const cy1 = this.toCell(Math.max(ay, by));
    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cy = cy0; cy <= cy1; cy += 1) {
        this.addToCell(cx, cy, entry);
      }
    }
  }

  public static fromPoints<P extends SpatialPointEntry>(
    items: readonly P[],
    cellSize = 512
  ): SpatialGridIndex<P> {
    const index = new SpatialGridIndex<P>(cellSize);
    for (const item of items) {
      index.insertPoint(item, item.x, item.y, item.id);
    }
    return index;
  }

  public queryBounds(bounds: MapBounds): T[] {
    if (this.entriesByKey.size === 0) return [];
    const cx0 = this.toCell(Math.min(bounds.minX, bounds.maxX));
    const cx1 = this.toCell(Math.max(bounds.minX, bounds.maxX));
    const cy0 = this.toCell(Math.min(bounds.minY, bounds.maxY));
    const cy1 = this.toCell(Math.max(bounds.minY, bounds.maxY));

    const seen = new Set<string>();
    const results: Array<{ entry: StoredSpatialEntry<T> }> = [];

    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cy = cy0; cy <= cy1; cy += 1) {
        const bucket = this.cells.get(this.cellKey(cx, cy));
        if (!bucket) continue;
        for (const entry of bucket) {
          if (seen.has(entry.key)) continue;
          seen.add(entry.key);
          if (entry.point && !CoordinateUtils.isWithinBounds(entry.point, bounds)) {
            continue;
          }
          results.push({ entry });
        }
      }
    }

    results.sort((a, b) => compareSpatialIds(a.entry.id, b.entry.id));
    return results.map((r) => r.entry.item);
  }

  public queryRadius(
    center: Point2D,
    radius: number,
    distanceFn?: (item: T, center: Point2D) => number
  ): Array<{ item: T; distance: number }> {
    if (
      this.entriesByKey.size === 0 ||
      !Number.isFinite(center.x) ||
      !Number.isFinite(center.y) ||
      !Number.isFinite(radius) ||
      radius < 0
    ) {
      return [];
    }

    const cx0 = this.toCell(center.x - radius);
    const cx1 = this.toCell(center.x + radius);
    const cy0 = this.toCell(center.y - radius);
    const cy1 = this.toCell(center.y + radius);

    const seen = new Set<string>();
    const matches: Array<{ id: string | number; item: T; distance: number }> = [];

    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cy = cy0; cy <= cy1; cy += 1) {
        const bucket = this.cells.get(this.cellKey(cx, cy));
        if (!bucket) continue;
        for (const entry of bucket) {
          if (seen.has(entry.key)) continue;
          seen.add(entry.key);
          const dist = distanceFn
            ? distanceFn(entry.item, center)
            : entry.point
              ? CoordinateUtils.euclideanDistance(center, entry.point)
              : Infinity;
          if (dist <= radius) {
            matches.push({ id: entry.id, item: entry.item, distance: dist });
          }
        }
      }
    }

    matches.sort((a, b) => {
      if (Math.abs(a.distance - b.distance) > 1e-9) {
        return a.distance - b.distance;
      }
      return compareSpatialIds(a.id, b.id);
    });

    return matches.map(({ item, distance }) => ({ item, distance }));
  }

  public queryNearest(
    center: Point2D,
    k: number,
    maxRadius?: number,
    distanceFn?: (item: T, center: Point2D) => number
  ): Array<{ item: T; distance: number }> {
    if (
      this.entriesByKey.size === 0 ||
      k <= 0 ||
      !Number.isFinite(center.x) ||
      !Number.isFinite(center.y)
    ) {
      return [];
    }

    const limitK = Math.min(k, this.entriesByKey.size);
    const originCx = this.toCell(center.x);
    const originCy = this.toCell(center.y);
    const maxSpanX = Math.max(
      Math.abs(originCx - this.minCellX),
      Math.abs(this.maxCellX - originCx)
    );
    const maxSpanY = Math.max(
      Math.abs(originCy - this.minCellY),
      Math.abs(this.maxCellY - originCy)
    );
    const maxGridRings = Math.max(maxSpanX, maxSpanY);
    const maxAllowedRings =
      maxRadius !== undefined && Number.isFinite(maxRadius)
        ? Math.min(maxGridRings, Math.ceil(maxRadius / this.cellSize) + 1)
        : maxGridRings;

    const seen = new Set<string>();
    const candidates: Array<{ id: string | number; item: T; distance: number }> = [];

    const sortAndTrim = () => {
      candidates.sort((a, b) => {
        if (Math.abs(a.distance - b.distance) > 1e-9) {
          return a.distance - b.distance;
        }
        return compareSpatialIds(a.id, b.id);
      });
    };

    for (let ring = 0; ring <= maxAllowedRings; ring += 1) {
      const minRingDistance =
        ring === 0
          ? 0
          : this.minDistanceToRingBoundary(center, originCx, originCy, ring);

      if (maxRadius !== undefined && minRingDistance > maxRadius) {
        break;
      }
      if (candidates.length >= limitK) {
        sortAndTrim();
        const kthDist = candidates[limitK - 1]!.distance;
        if (minRingDistance > kthDist + 1e-9) {
          break;
        }
      }

      for (let cx = originCx - ring; cx <= originCx + ring; cx += 1) {
        for (let cy = originCy - ring; cy <= originCy + ring; cy += 1) {
          if (
            ring > 0 &&
            cx !== originCx - ring &&
            cx !== originCx + ring &&
            cy !== originCy - ring &&
            cy !== originCy + ring
          ) {
            continue;
          }
          const bucket = this.cells.get(this.cellKey(cx, cy));
          if (!bucket) continue;
          for (const entry of bucket) {
            if (seen.has(entry.key)) continue;
            seen.add(entry.key);
            const dist = distanceFn
              ? distanceFn(entry.item, center)
              : entry.point
                ? CoordinateUtils.euclideanDistance(center, entry.point)
                : Infinity;
            if (maxRadius !== undefined && dist > maxRadius) continue;
            candidates.push({ id: entry.id, item: entry.item, distance: dist });
          }
        }
      }
    }

    sortAndTrim();
    return candidates
      .slice(0, limitK)
      .map(({ item, distance }) => ({ item, distance }));
  }

  /**
   * Finds potential geographic duplicate items within `radius` world units,
   * optionally filtered by a domain predicate (e.g. matching `categorySlug`).
   */
  public findDuplicates(
    center: Point2D,
    radius = 120,
    predicate?: (item: T) => boolean,
    distanceFn?: (item: T, center: Point2D) => number
  ): Array<{ item: T; distance: number }> {
    const matches = this.queryRadius(center, radius, distanceFn);
    if (!predicate) return matches;
    return matches.filter((m) => predicate(m.item));
  }

  private toCell(coord: number): number {
    return Math.floor(coord / this.cellSize);
  }

  private cellKey(cx: number, cy: number): string {
    return `${cx}:${cy}`;
  }

  private addToCell(cx: number, cy: number, entry: StoredSpatialEntry<T>): void {
    const key = this.cellKey(cx, cy);
    let bucket = this.cells.get(key);
    if (!bucket) {
      bucket = [];
      this.cells.set(key, bucket);
    }
    bucket.push(entry);
    if (cx < this.minCellX) this.minCellX = cx;
    if (cx > this.maxCellX) this.maxCellX = cx;
    if (cy < this.minCellY) this.minCellY = cy;
    if (cy > this.maxCellY) this.maxCellY = cy;
  }

  private minDistanceToRingBoundary(
    center: Point2D,
    originCx: number,
    originCy: number,
    ring: number
  ): number {
    const minWorldX = (originCx - ring + 1) * this.cellSize;
    const maxWorldX = (originCx + ring) * this.cellSize;
    const minWorldY = (originCy - ring + 1) * this.cellSize;
    const maxWorldY = (originCy + ring) * this.cellSize;
    const dx = Math.min(
      Math.max(0, center.x - minWorldX),
      Math.max(0, maxWorldX - center.x)
    );
    const dy = Math.min(
      Math.max(0, center.y - minWorldY),
      Math.max(0, maxWorldY - center.y)
    );
    return Math.min(dx, dy);
  }
}
