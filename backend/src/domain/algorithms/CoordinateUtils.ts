export interface Point2D {
  x: number;
  y: number;
}

export interface PlanarCoord {
  lon: number;
  lat: number;
}

export interface MapBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface PlanarExtent {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

export interface SpatialEntity {
  id: number;
  x: number;
  y: number;
}

export interface RouteOptimizationResult {
  orderedIds: number[];
  totalDistance: number;
}

export type YAxisOrientation = "cartesian" | "screen";

/**
 * Pure deterministic 2D coordinate, spatial filtering, checklist set-union,
 * and nearest-neighbor + 2-opt collectible route optimization algorithms.
 */
export class CoordinateUtils {
  private static assertValidBoundsAndExtent(
    bounds: MapBounds,
    extent: PlanarExtent
  ): { spanX: number; spanY: number; spanLon: number; spanLat: number } {
    if (
      !Number.isFinite(bounds.minX) ||
      !Number.isFinite(bounds.maxX) ||
      !Number.isFinite(bounds.minY) ||
      !Number.isFinite(bounds.maxY)
    ) {
      throw new RangeError("Map bounds must contain finite numeric limits.");
    }
    if (
      !Number.isFinite(extent.minLon) ||
      !Number.isFinite(extent.maxLon) ||
      !Number.isFinite(extent.minLat) ||
      !Number.isFinite(extent.maxLat)
    ) {
      throw new RangeError("Planar extent must contain finite numeric limits.");
    }
    const spanX = bounds.maxX - bounds.minX;
    const spanY = bounds.maxY - bounds.minY;
    if (spanX <= 0 || spanY <= 0) {
      throw new RangeError(
        "Map bounds must have strictly positive width and height."
      );
    }
    const spanLon = extent.maxLon - extent.minLon;
    const spanLat = extent.maxLat - extent.minLat;
    if (spanLon <= 0 || spanLat <= 0) {
      throw new RangeError(
        "Planar extent must have strictly positive longitude and latitude spans."
      );
    }
    return { spanX, spanY, spanLon, spanLat };
  }

  public static resolveOrientation(
    bounds: MapBounds,
    explicit?: YAxisOrientation
  ): YAxisOrientation {
    if (explicit) return explicit;
    return bounds.minY < 0 ? "cartesian" : "screen";
  }

  public static isWithinBounds(point: Point2D, bounds: MapBounds): boolean {
    return (
      Number.isFinite(point.x) &&
      Number.isFinite(point.y) &&
      point.x >= bounds.minX &&
      point.x <= bounds.maxX &&
      point.y >= bounds.minY &&
      point.y <= bounds.maxY
    );
  }

  /**
   * Maps game world coordinates to MapLibre GL JS v6 planar `identity` bounds.
   * Screen-origin grids (`minY >= 0`) invert Y so image top-left (`y = minY`)
   * maps to `maxLat`, while Cartesian grids (`minY < 0`) map `+Y` to North.
   */
  public static toPlanarIdentity(
    point: Point2D,
    bounds: MapBounds,
    extent: PlanarExtent,
    orientation?: YAxisOrientation
  ): PlanarCoord {
    const { spanX, spanY, spanLon, spanLat } =
      CoordinateUtils.assertValidBoundsAndExtent(bounds, extent);

    const safeX = Number.isFinite(point.x) ? point.x : bounds.minX;
    const safeY = Number.isFinite(point.y) ? point.y : bounds.minY;
    const clampedX = Math.min(Math.max(safeX, bounds.minX), bounds.maxX);
    const clampedY = Math.min(Math.max(safeY, bounds.minY), bounds.maxY);

    const ratioX = (clampedX - bounds.minX) / spanX;
    const ratioY = (clampedY - bounds.minY) / spanY;

    const rawLon = extent.minLon + ratioX * spanLon;
    const axis = CoordinateUtils.resolveOrientation(bounds, orientation);
    const rawLat =
      axis === "cartesian"
        ? extent.minLat + ratioY * spanLat
        : extent.maxLat - ratioY * spanLat;

    const lon = Math.min(180, Math.max(-180, rawLon));
    const lat = Math.min(89.9, Math.max(-89.9, rawLat));

    return {
      lon: Number(lon.toFixed(6)),
      lat: Number(lat.toFixed(6)),
    };
  }

  public static fromPlanarIdentity(
    coord: PlanarCoord,
    bounds: MapBounds,
    extent: PlanarExtent,
    orientation?: YAxisOrientation
  ): Point2D {
    const { spanX, spanY, spanLon, spanLat } =
      CoordinateUtils.assertValidBoundsAndExtent(bounds, extent);

    const safeLon = Number.isFinite(coord.lon) ? coord.lon : extent.minLon;
    const safeLat = Number.isFinite(coord.lat) ? coord.lat : extent.minLat;
    const clampedLon = Math.min(Math.max(safeLon, extent.minLon), extent.maxLon);
    const clampedLat = Math.min(
      Math.max(safeLat, Math.max(-89.9, extent.minLat)),
      Math.min(89.9, extent.maxLat)
    );

    const ratioX = (clampedLon - extent.minLon) / spanLon;
    const axis = CoordinateUtils.resolveOrientation(bounds, orientation);
    const ratioY =
      axis === "cartesian"
        ? (clampedLat - extent.minLat) / spanLat
        : (extent.maxLat - clampedLat) / spanLat;

    return {
      x: Number((bounds.minX + ratioX * spanX).toFixed(2)),
      y: Number((bounds.minY + ratioY * spanY).toFixed(2)),
    };
  }

  public static euclideanDistance(a: Point2D, b: Point2D): number {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.hypot(dx, dy);
  }

  public static filterByBoundingBox<T extends Point2D>(
    items: readonly T[],
    box: MapBounds
  ): T[] {
    return items.filter((item) => CoordinateUtils.isWithinBounds(item, box));
  }

  /**
   * Computes an efficient collectible visit path using Nearest-Neighbor construction
   * followed by 2-opt segment-reversal local optimization (deterministic open path).
   */
  public static optimizeCollectibleRoute<T extends SpatialEntity>(
    start: Point2D,
    targets: readonly T[]
  ): RouteOptimizationResult {
    if (targets.length === 0) {
      return { orderedIds: [], totalDistance: 0 };
    }

    const unvisited = [...targets];
    const tour: T[] = [];
    let current: Point2D = start;

    while (unvisited.length > 0) {
      let bestIndex = 0;
      let bestDist = Infinity;

      for (let i = 0; i < unvisited.length; i++) {
        const candidate = unvisited[i];
        if (!candidate) continue;
        const d = CoordinateUtils.euclideanDistance(current, candidate);
        if (d < bestDist || (d === bestDist && candidate.id < (unvisited[bestIndex]?.id ?? Infinity))) {
          bestDist = d;
          bestIndex = i;
        }
      }

      const chosen = unvisited.splice(bestIndex, 1)[0];
      if (chosen) {
        tour.push(chosen);
        current = chosen;
      }
    }

    /* 2-opt refinement for open path anchored at `start` */
    let improved = true;
    while (improved && tour.length >= 3) {
      improved = false;
      for (let i = 0; i < tour.length - 1; i++) {
        const prev: Point2D | undefined = i === 0 ? start : tour[i - 1];
        const a = tour[i];
        if (!prev || !a || !tour[i + 1]) continue;

        for (let j = i + 1; j < tour.length; j++) {
          const c = tour[j];
          const next = tour[j + 1];
          if (!c) continue;

          const currentCost =
            CoordinateUtils.euclideanDistance(prev, a) +
            (next ? CoordinateUtils.euclideanDistance(c, next) : 0);
          const swappedCost =
            CoordinateUtils.euclideanDistance(prev, c) +
            (next ? CoordinateUtils.euclideanDistance(a, next) : 0);

          if (swappedCost + 1e-9 < currentCost) {
            const reversed = tour.slice(i, j + 1).reverse();
            tour.splice(i, reversed.length, ...reversed);
            improved = true;
            break;
          }
        }
        if (improved) break;
      }
    }

    let totalDistance = 0;
    let cursor: Point2D = start;
    for (const item of tour) {
      totalDistance += CoordinateUtils.euclideanDistance(cursor, item);
      cursor = item;
    }

    return {
      orderedIds: tour.map((item) => item.id),
      totalDistance: Number(totalDistance.toFixed(2)),
    };
  }

  /**
   * Idempotent sorted set-union used when merging anonymous localStorage checklists
   * into authenticated cloud persistence without dropping any discovered pins.
   */
  public static mergeChecklists(
    localPinIds: readonly number[],
    cloudPinIds: readonly number[]
  ): number[] {
    const unique = new Set<number>();
    for (const id of localPinIds) {
      if (Number.isInteger(id) && id > 0) unique.add(id);
    }
    for (const id of cloudPinIds) {
      if (Number.isInteger(id) && id > 0) unique.add(id);
    }
    return [...unique].sort((a, b) => a - b);
  }
}
