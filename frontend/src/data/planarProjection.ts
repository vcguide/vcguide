import type { MapConfigDto } from "@/types/config";

/**
 * Pure client- and server-safe coordinate projection matching backend
 * `CoordinateUtils.toPlanarIdentity` (`[0..8192] -> [-90..90]` planar grid).
 */
export function projectPointToPlanarIdentity(
  x: number,
  y: number,
  bounds: MapConfigDto["bounds"],
  extent: MapConfigDto["planarExtent"]
): [number, number] {
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;
  const clampedX = Math.min(Math.max(x, bounds.minX), bounds.maxX);
  const clampedY = Math.min(Math.max(y, bounds.minY), bounds.maxY);

  const ratioX = (clampedX - bounds.minX) / spanX;
  const ratioY = (clampedY - bounds.minY) / spanY;

  const lon = extent.minLon + ratioX * (extent.maxLon - extent.minLon);
  const lat =
    bounds.minY < 0
      ? extent.minLat + ratioY * (extent.maxLat - extent.minLat)
      : extent.maxLat - ratioY * (extent.maxLat - extent.minLat);

  return [Number(lon.toFixed(6)), Number(lat.toFixed(6))];
}

/**
 * Inverse planar identity projection converting MapLibre `[lon, lat]` back to
 * Leonida world coordinates `{ x, y }` (used for personal map notes).
 */
export function unprojectPlanarIdentityToPoint(
  lon: number,
  lat: number,
  bounds: MapConfigDto["bounds"],
  extent: MapConfigDto["planarExtent"]
): { x: number; y: number } {
  const spanLon = extent.maxLon - extent.minLon;
  const spanLat = extent.maxLat - extent.minLat;
  const ratioX = (lon - extent.minLon) / spanLon;
  const ratioY =
    bounds.minY < 0
      ? (lat - extent.minLat) / spanLat
      : (extent.maxLat - lat) / spanLat;

  return {
    x: Number((bounds.minX + ratioX * (bounds.maxX - bounds.minX)).toFixed(1)),
    y: Number((bounds.minY + ratioY * (bounds.maxY - bounds.minY)).toFixed(1)),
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
