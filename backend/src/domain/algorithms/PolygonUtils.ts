import type { MapBounds, Point2D } from "./CoordinateUtils.js";

export type PlanarRing = Array<[number, number]>;

export interface NeighborhoodPolygonEntry {
  slug: string;
  regionSlug: string;
  countyCode: string;
  countyNamePt: string;
  namePt: string;
  nameEn: string;
  rings: PlanarRing[];
  bbox: MapBounds;
  centerX: number;
  centerY: number;
  areaScore: number;
  sortOrder: number;
}

/**
 * Pure deterministic 2D planar polygon utilities (Ray-Casting, Bounding Box
 * culling, Shoelace area, Convex Hull, and neighborhood matching).
 */
export class PolygonUtils {
  public static computeRingsBbox(rings: readonly PlanarRing[]): MapBounds {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const ring of rings) {
      for (const [x, y] of ring) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }

    if (!Number.isFinite(minX)) {
      return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    }

    return { minX, maxX, minY, maxY };
  }

  public static computeRingArea(ring: PlanarRing): number {
    if (ring.length < 3) return 0;
    let sum = 0;
    for (let i = 0; i < ring.length; i += 1) {
      const [x1, y1] = ring[i]!;
      const [x2, y2] = ring[(i + 1) % ring.length]!;
      sum += x1 * y2 - x2 * y1;
    }
    return Math.abs(sum) / 2;
  }

  public static computeRingsArea(rings: readonly PlanarRing[]): number {
    let total = 0;
    for (const ring of rings) {
      total += PolygonUtils.computeRingArea(ring);
    }
    return Math.round(total);
  }

  public static isWithinBbox(point: Point2D, bbox: MapBounds): boolean {
    return (
      point.x >= bbox.minX &&
      point.x <= bbox.maxX &&
      point.y >= bbox.minY &&
      point.y <= bbox.maxY
    );
  }

  public static isPointInRing(point: Point2D, ring: PlanarRing): boolean {
    if (ring.length < 3) return false;
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]!;
      const [xj, yj] = ring[j]!;
      const intersects =
        yi > point.y !== yj > point.y &&
        point.x < ((xj - xi) * (point.y - yi)) / (yj - yi || 1e-9) + xi;
      if (intersects) {
        inside = !inside;
      }
    }
    return inside;
  }

  public static isPointInMultiRing(
    point: Point2D,
    rings: readonly PlanarRing[],
    bbox?: MapBounds
  ): boolean {
    if (rings.length === 0) return false;
    if (bbox && !PolygonUtils.isWithinBbox(point, bbox)) {
      return false;
    }
    for (const ring of rings) {
      if (PolygonUtils.isPointInRing(point, ring)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Finds the most specific (smallest areaScore) neighborhood containing the point,
   * optionally falling back to nearest center within maxFallbackDistance.
   */
  public static findContainingNeighborhood<T extends NeighborhoodPolygonEntry>(
    point: Point2D,
    neighborhoods: readonly T[],
    maxFallbackDistance = 950
  ): T | null {
    const matches: T[] = [];
    for (const n of neighborhoods) {
      if (PolygonUtils.isPointInMultiRing(point, n.rings, n.bbox)) {
        matches.push(n);
      }
    }

    if (matches.length > 0) {
      matches.sort((a, b) => a.areaScore - b.areaScore || a.sortOrder - b.sortOrder);
      return matches[0]!;
    }

    if (maxFallbackDistance <= 0) return null;

    let nearest: T | null = null;
    let bestDistSq = maxFallbackDistance * maxFallbackDistance;
    for (const n of neighborhoods) {
      if (
        point.x < n.bbox.minX - maxFallbackDistance ||
        point.x > n.bbox.maxX + maxFallbackDistance ||
        point.y < n.bbox.minY - maxFallbackDistance ||
        point.y > n.bbox.maxY + maxFallbackDistance
      ) {
        continue;
      }
      const dx = point.x - n.centerX;
      const dy = point.y - n.centerY;
      const distSq = dx * dx + dy * dy;
      if (distSq <= bestDistSq) {
        bestDistSq = distSq;
        nearest = n;
      }
    }
    return nearest;
  }

  /**
   * Monotone chain convex hull for 2D planar points, padded outward by `padding` units.
   */
  public static buildPaddedConvexHull(
    points: readonly Point2D[],
    padding = 260
  ): PlanarRing {
    const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
    if (sorted.length < 3) {
      const cx = sorted.reduce((acc, p) => acc + p.x, 0) / Math.max(1, sorted.length);
      const cy = sorted.reduce((acc, p) => acc + p.y, 0) / Math.max(1, sorted.length);
      const r = Math.max(padding, 450);
      return [
        [Math.round(cx - r), Math.round(cy - r)],
        [Math.round(cx + r), Math.round(cy - r)],
        [Math.round(cx + r), Math.round(cy + r)],
        [Math.round(cx - r), Math.round(cy + r)],
        [Math.round(cx - r), Math.round(cy - r)],
      ];
    }

    const cross = (o: Point2D, a: Point2D, b: Point2D) =>
      (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

    const lower: Point2D[] = [];
    for (const p of sorted) {
      while (
        lower.length >= 2 &&
        cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0
      ) {
        lower.pop();
      }
      lower.push(p);
    }

    const upper: Point2D[] = [];
    for (let i = sorted.length - 1; i >= 0; i -= 1) {
      const p = sorted[i]!;
      while (
        upper.length >= 2 &&
        cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0
      ) {
        upper.pop();
      }
      upper.push(p);
    }

    lower.pop();
    upper.pop();
    const hull = [...lower, ...upper];
    if (hull.length < 3) {
      return PolygonUtils.buildPaddedConvexHull(sorted.slice(0, 1), padding);
    }

    const cx = hull.reduce((acc, p) => acc + p.x, 0) / hull.length;
    const cy = hull.reduce((acc, p) => acc + p.y, 0) / hull.length;

    const ring: PlanarRing = hull.map((p) => {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      return [
        Math.round(p.x + (dx / len) * padding),
        Math.round(p.y + (dy / len) * padding),
      ];
    });
    ring.push([...ring[0]!] as [number, number]);
    return ring;
  }
}
