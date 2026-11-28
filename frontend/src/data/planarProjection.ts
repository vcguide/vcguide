import type { MapConfigDto } from "@/types/config";

export type PlanarYAxisOrientation = "cartesian" | "screen";

function assertValidProjectionConfig(
  bounds: MapConfigDto["bounds"],
  extent: MapConfigDto["planarExtent"]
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

function resolveOrientation(
  bounds: MapConfigDto["bounds"],
  explicit?: PlanarYAxisOrientation
): PlanarYAxisOrientation {
  if (explicit) return explicit;
  return bounds.minY < 0 ? "cartesian" : "screen";
}

/**
 * Pure client- and server-safe coordinate projection aligned 1:1 with backend
 * `CoordinateUtils.toPlanarIdentity` (`[-89.9..89.9]` lat clamp + span/finite guards).
 */
export function projectPointToPlanarIdentity(
  x: number,
  y: number,
  bounds: MapConfigDto["bounds"],
  extent: MapConfigDto["planarExtent"],
  orientation?: PlanarYAxisOrientation
): [number, number] {
  const { spanX, spanY, spanLon, spanLat } = assertValidProjectionConfig(
    bounds,
    extent
  );

  const safeX = Number.isFinite(x) ? x : bounds.minX;
  const safeY = Number.isFinite(y) ? y : bounds.minY;
  const clampedX = Math.min(Math.max(safeX, bounds.minX), bounds.maxX);
  const clampedY = Math.min(Math.max(safeY, bounds.minY), bounds.maxY);

  const ratioX = (clampedX - bounds.minX) / spanX;
  const ratioY = (clampedY - bounds.minY) / spanY;

  const rawLon = extent.minLon + ratioX * spanLon;
  const axis = resolveOrientation(bounds, orientation);
  const rawLat =
    axis === "cartesian"
      ? extent.minLat + ratioY * spanLat
      : extent.maxLat - ratioY * spanLat;

  const lon = Math.min(180, Math.max(-180, rawLon));
  const lat = Math.min(89.9, Math.max(-89.9, rawLat));

  return [Number(lon.toFixed(6)), Number(lat.toFixed(6))];
}

/**
 * Inverse planar identity projection converting MapLibre `[lon, lat]` back to
 * Leonida world coordinates `{ x, y }` (aligned to `.toFixed(2)` with backend).
 */
export function unprojectPlanarIdentityToPoint(
  lon: number,
  lat: number,
  bounds: MapConfigDto["bounds"],
  extent: MapConfigDto["planarExtent"],
  orientation?: PlanarYAxisOrientation
): { x: number; y: number } {
  const { spanX, spanY, spanLon, spanLat } = assertValidProjectionConfig(
    bounds,
    extent
  );

  const safeLon = Number.isFinite(lon) ? lon : extent.minLon;
  const safeLat = Number.isFinite(lat) ? lat : extent.minLat;
  const clampedLon = Math.min(Math.max(safeLon, extent.minLon), extent.maxLon);
  const clampedLat = Math.min(
    Math.max(safeLat, Math.max(-89.9, extent.minLat)),
    Math.min(89.9, extent.maxLat)
  );

  const ratioX = (clampedLon - extent.minLon) / spanLon;
  const axis = resolveOrientation(bounds, orientation);
  const ratioY =
    axis === "cartesian"
      ? (clampedLat - extent.minLat) / spanLat
      : (extent.maxLat - clampedLat) / spanLat;

  return {
    x: Number((bounds.minX + ratioX * spanX).toFixed(2)),
    y: Number((bounds.minY + ratioY * spanY).toFixed(2)),
  };
}

/**
 * Computes valid MapLibre `LngLatBoundsLike` strictly within WebGL/LngLat range
 * (`lat` in `[-89.9, 89.9]`, `lon` in `[-180, 180]`) so `setMaxBounds` never throws.
 */
export function buildSafeMaxBounds(
  extent: MapConfigDto["planarExtent"]
): [[number, number], [number, number]] {
  const minLon = Math.max(-180, extent.minLon);
  const maxLon = Math.min(180, extent.maxLon);
  const minLat = Math.max(-89.9, extent.minLat);
  const maxLat = Math.min(89.9, extent.maxLat);

  return [
    [minLon, minLat],
    [maxLon, maxLat],
  ];
}
