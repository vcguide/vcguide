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

  /**
   * Clips a polygon ring against an arbitrary half-plane `{ p | (p - point) · normal <= 0 }`.
   */
  public static clipRingToHalfPlane(
    ring: PlanarRing,
    px: number,
    py: number,
    nx: number,
    ny: number
  ): PlanarRing {
    const open =
      ring.length > 1 &&
      ring[0]![0] === ring[ring.length - 1]![0] &&
      ring[0]![1] === ring[ring.length - 1]![1]
        ? ring.slice(0, -1)
        : ring;
    if (open.length < 3) return [];

    const out: PlanarRing = [];
    const evalDist = (pt: [number, number]) =>
      (pt[0] - px) * nx + (pt[1] - py) * ny;

    let prev = open[open.length - 1]!;
    let dPrev = evalDist(prev);

    for (const curr of open) {
      const dCurr = evalDist(curr);
      const currInside = dCurr <= 0;
      const prevInside = dPrev <= 0;

      if (currInside) {
        if (!prevInside) {
          const denom = dPrev - dCurr;
          const t = Math.abs(denom) < 1e-9 ? 0.5 : dPrev / denom;
          out.push([
            Math.round(prev[0] + (curr[0] - prev[0]) * t),
            Math.round(prev[1] + (curr[1] - prev[1]) * t),
          ]);
        }
        out.push([Math.round(curr[0]), Math.round(curr[1])]);
      } else if (prevInside) {
        const denom = dPrev - dCurr;
        const t = Math.abs(denom) < 1e-9 ? 0.5 : dPrev / denom;
        out.push([
          Math.round(prev[0] + (curr[0] - prev[0]) * t),
          Math.round(prev[1] + (curr[1] - prev[1]) * t),
        ]);
      }

      prev = curr;
      dPrev = dCurr;
    }

    if (out.length < 3) return [];
    const dedup: PlanarRing = [];
    for (const pt of out) {
      const last = dedup[dedup.length - 1];
      if (!last || last[0] !== pt[0] || last[1] !== pt[1]) {
        dedup.push(pt);
      }
    }
    if (
      dedup.length > 1 &&
      dedup[0]![0] === dedup[dedup.length - 1]![0] &&
      dedup[0]![1] === dedup[dedup.length - 1]![1]
    ) {
      dedup.pop();
    }
    if (dedup.length < 3) return [];
    dedup.push([...dedup[0]!] as [number, number]);
    return dedup;
  }

  /**
   * Clips a ring so every kept point is closer to `seedA` than `seedB`.
   */
  public static clipRingToVoronoiBisector(
    ring: PlanarRing,
    seedA: Point2D,
    seedB: Point2D
  ): PlanarRing {
    const mx = (seedA.x + seedB.x) / 2;
    const my = (seedA.y + seedB.y) / 2;
    const nx = seedB.x - seedA.x;
    const ny = seedB.y - seedA.y;
    if (Math.hypot(nx, ny) < 1e-6) return ring;
    return PolygonUtils.clipRingToHalfPlane(ring, mx, my, nx, ny);
  }

  /**
   * Intersects high-resolution coastline rings with a Voronoi cell (and optional
   * 16-sided smooth radius cap) so highlighted regions hug real shorelines cleanly.
   */
  public static clipRingsToVoronoiCell(
    rings: readonly PlanarRing[],
    seed: Point2D,
    neighbors: readonly Point2D[],
    maxRadius?: number,
    minArea = 15_000
  ): PlanarRing[] {
    const halfPlanes: Array<{ px: number; py: number; nx: number; ny: number }> = [];

    for (const other of neighbors) {
      const nx = other.x - seed.x;
      const ny = other.y - seed.y;
      const dist = Math.hypot(nx, ny);
      if (dist < 1e-6) continue;
      if (maxRadius !== undefined && dist > maxRadius * 2.2) continue;
      halfPlanes.push({
        px: (seed.x + other.x) / 2,
        py: (seed.y + other.y) / 2,
        nx,
        ny,
      });
    }

    if (maxRadius !== undefined && maxRadius > 0) {
      const sides = 16;
      for (let i = 0; i < sides; i += 1) {
        const theta = (i * Math.PI * 2) / sides;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        halfPlanes.push({
          px: seed.x + maxRadius * cosT,
          py: seed.y + maxRadius * sinT,
          nx: cosT,
          ny: sinT,
        });
      }
    }

    const kept: PlanarRing[] = [];
    for (const rawRing of rings) {
      let current = rawRing;
      for (const hp of halfPlanes) {
        const bbox = PolygonUtils.computeRingsBbox([current]);
        const cx = (bbox.minX + bbox.maxX) / 2;
        const cy = (bbox.minY + bbox.maxY) / 2;
        const halfDiag =
          Math.hypot(bbox.maxX - bbox.minX, bbox.maxY - bbox.minY) / 2;
        const nLen = Math.hypot(hp.nx, hp.ny) || 1;
        const signedCenterDist =
          ((cx - hp.px) * hp.nx + (cy - hp.py) * hp.ny) / nLen;

        if (signedCenterDist < -halfDiag - 1) {
          continue; // Entire ring is strictly inside this half-plane
        }
        if (signedCenterDist > halfDiag + 1) {
          current = []; // Entire ring is strictly outside
          break;
        }
        current = PolygonUtils.clipRingToHalfPlane(
          current,
          hp.px,
          hp.py,
          hp.nx,
          hp.ny
        );
        if (current.length < 4) break;
      }

      if (current.length >= 4 && PolygonUtils.computeRingArea(current) >= minArea) {
        kept.push(current);
      }
    }

    return kept;
  }
}
