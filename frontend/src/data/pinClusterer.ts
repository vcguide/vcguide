import type { PinFeatureDto } from "@/types/config";

export interface PinClusterGroup {
  clusterKey: string;
  count: number;
  dominantIconKey: string;
  dominantCategoryNamePt: string;
  dominantCategorySlug: string;
  dominantCount: number;
  coordinates: [number, number];
  bounds: [[number, number], [number, number]];
  members: PinFeatureDto[];
}

export interface ClusterPinsOptions {
  zoom: number;
  enabled: boolean;
  maxClusterZoom: number;
  radiusPx: number;
  pinnedSelectedSlug?: string | null;
}

export interface ClusteredPinsResult {
  collection: GeoJSON.FeatureCollection;
  clustersByKey: Map<string, PinClusterGroup>;
}

/**
 * Spatial greedy clustering in MapLibre `identity` pixel space.
 * Groups overlapping markers within `radiusPx` and elects the category icon
 * with the highest local count plus a numeric badge label (`N` or `99+`).
 */
export function clusterPinsAtZoom(
  pins: PinFeatureDto[],
  options: ClusterPinsOptions
): ClusteredPinsResult {
  const clustersByKey = new Map<string, PinClusterGroup>();

  if (!options.enabled || options.zoom >= options.maxClusterZoom || pins.length <= 1) {
    return {
      collection: {
        type: "FeatureCollection",
        features: pins as unknown as GeoJSON.Feature[],
      },
      clustersByKey,
    };
  }

  const worldSize = 512 * Math.pow(2, options.zoom);
  const radiusPx = Math.max(8, options.radiusPx);
  const cellSize = Math.max(12, radiusPx);

  const pxs = new Float64Array(pins.length);
  const pys = new Float64Array(pins.length);
  const grid = new Map<string, number[]>();

  for (let i = 0; i < pins.length; i += 1) {
    const [lon, lat] = pins[i].geometry.coordinates;
    const px = ((lon + 180) / 360) * worldSize;
    const py = ((90 - lat) / 180) * worldSize;
    pxs[i] = px;
    pys[i] = py;
    const gx = Math.floor(px / cellSize);
    const gy = Math.floor(py / cellSize);
    const cellKey = `${gx},${gy}`;
    let bucket = grid.get(cellKey);
    if (!bucket) {
      bucket = [];
      grid.set(cellKey, bucket);
    }
    bucket.push(i);
  }

  const assigned = new Uint8Array(pins.length);
  const pinnedIndices: number[] = [];
  if (options.pinnedSelectedSlug) {
    for (let i = 0; i < pins.length; i += 1) {
      if (pins[i].properties.slug === options.pinnedSelectedSlug) {
        assigned[i] = 1;
        pinnedIndices.push(i);
      }
    }
  }
  const features: GeoJSON.Feature[] = [];
  let clusterIdx = 0;

  for (let i = 0; i < pins.length; i += 1) {
    if (assigned[i]) continue;
    assigned[i] = 1;

    const members: PinFeatureDto[] = [pins[i]];
    const cx = Math.floor(pxs[i] / cellSize);
    const cy = Math.floor(pys[i] / cellSize);

    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const bucket = grid.get(`${cx + dx},${cy + dy}`);
        if (!bucket) continue;
        for (const j of bucket) {
          if (assigned[j]) continue;
          if (Math.hypot(pxs[j] - pxs[i], pys[j] - pys[i]) <= radiusPx) {
            assigned[j] = 1;
            members.push(pins[j]);
          }
        }
      }
    }

    if (members.length === 1) {
      features.push(pins[i] as unknown as GeoJSON.Feature);
      continue;
    }

    const countsByIcon = new Map<
      string,
      { count: number; categoryNamePt: string; categorySlug: string }
    >();
    let sumLon = 0;
    let sumLat = 0;
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;

    for (const m of members) {
      const [lon, lat] = m.geometry.coordinates;
      sumLon += lon;
      sumLat += lat;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;

      const iconKey = m.properties.iconKey;
      const prev = countsByIcon.get(iconKey);
      if (prev) {
        prev.count += 1;
      } else {
        countsByIcon.set(iconKey, {
          count: 1,
          categoryNamePt: m.properties.categoryNamePt,
          categorySlug: m.properties.categorySlug,
        });
      }
    }

    let dominantIconKey = members[0].properties.iconKey;
    let dominantCategoryNamePt = members[0].properties.categoryNamePt;
    let dominantCategorySlug = members[0].properties.categorySlug;
    let dominantCount = 0;

    for (const [iconKey, stat] of countsByIcon.entries()) {
      if (stat.count > dominantCount) {
        dominantCount = stat.count;
        dominantIconKey = iconKey;
        dominantCategoryNamePt = stat.categoryNamePt;
        dominantCategorySlug = stat.categorySlug;
      }
    }

    const count = members.length;
    const coordinates: [number, number] = [sumLon / count, sumLat / count];
    const bounds: [[number, number], [number, number]] = [
      [minLon, minLat],
      [maxLon, maxLat],
    ];
    const badgeLabel = count > 99 ? "99+" : String(count);
    const countBadgeImage = `cluster-badge-${badgeLabel}`;
    const clusterKey = `cluster-${clusterIdx}`;
    clusterIdx += 1;

    clustersByKey.set(clusterKey, {
      clusterKey,
      count,
      dominantIconKey,
      dominantCategoryNamePt,
      dominantCategorySlug,
      dominantCount,
      coordinates,
      bounds,
      members,
    });

    features.push({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates,
      },
      properties: {
        isCluster: true,
        clusterKey,
        clusterCount: count,
        iconKey: dominantIconKey,
        countBadgeImage,
        dominantCategoryNamePt,
        dominantCategorySlug,
        dominantCount,
      },
    });
  }

  for (const idx of pinnedIndices) {
    features.push(pins[idx] as unknown as GeoJSON.Feature);
  }

  return {
    collection: {
      type: "FeatureCollection",
      features,
    },
    clustersByKey,
  };
}
