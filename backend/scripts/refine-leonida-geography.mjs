#!/usr/bin/env node
/**
 * Refines `config/neighborhoods.config.json` and `config/pins.seed.json`:
 * 1. Normalizes 3-tier hierarchy: county | city | district (+ parentCitySlug / parentCityNamePt).
 * 2. Fixes cross-county / cross-region misclassifications (e.g. Downtown/Little Cuba/Balsero in Vice-Dale,
 *    Ambrosia/Belville/Allied Crystal/Waning Sands in Leonard, Keys/Hamlet/Prison in Mariana, Millport in Lummox).
 * 3. Removes boxy/rectangular artifact sub-rings (<45k area / stray Vice Beach mainland boxes) and smooths
 *    sharp polygonal Voronoi edges via Chaikin corner cutting.
 * 4. Adds non-overlapping offshore islands/keys (e.g. Route 1, Rialto Islands, Tequesta Retreat) to their
 *    parent County MultiPolygon so coastlines and keys always respond cleanly to selection.
 * 5. Re-assigns every pin's `neighborhoodSlug` & `regionSlug` deterministically from refined geometry so
 *    cross-region leaks drop to 0.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const NEIGHBORHOODS_PATH = path.join(ROOT, "config/neighborhoods.config.json");
const PINS_PATH = path.join(ROOT, "config/pins.seed.json");

const COUNTY_META = {
  vice_dale: { code: "vice_dale", namePt: "Vice-Dale County", slug: "vice-dale-county", regionSlug: "vice-city" },
  mariana: { code: "mariana", namePt: "Mariana County", slug: "mariana-county", regionSlug: "leonida-keys" },
  kelly: { code: "kelly", namePt: "Kelly County", slug: "kelly-county", regionSlug: "port-gellhorn" },
  leonard: { code: "leonard", namePt: "Leonard County", slug: "leonard-county", regionSlug: "ambrosia" },
  lummox: { code: "lummox", namePt: "Lummox County", slug: "lummox-county", regionSlug: "mount-kalaga" },
};

/** @type {Record<string, { tier: "county"|"city"|"district"; regionSlug: string; countyCode: keyof typeof COUNTY_META; parentCitySlug?: string|null; parentCityNamePt?: string|null }>} */
const HIERARCHY_BY_SLUG = {
  // Tier 1 — Counties
  "vice-dale-county": { tier: "county", regionSlug: "vice-city", countyCode: "vice_dale" },
  "mariana-county": { tier: "county", regionSlug: "leonida-keys", countyCode: "mariana" },
  "kelly-county": { tier: "county", regionSlug: "port-gellhorn", countyCode: "kelly" },
  "leonard-county": { tier: "county", regionSlug: "ambrosia", countyCode: "leonard" },
  "lummox-county": { tier: "county", regionSlug: "mount-kalaga", countyCode: "lummox" },

  // Tier 2 — Cities & Mini-Cities
  "vice-city": { tier: "city", regionSlug: "vice-city", countyCode: "vice_dale" },
  "vice-beach": { tier: "city", regionSlug: "vice-beach", countyCode: "vice_dale" },
  "port-gellhorn": { tier: "city", regionSlug: "port-gellhorn", countyCode: "kelly" },
  "capri": { tier: "city", regionSlug: "port-gellhorn", countyCode: "kelly" },
  "ambrosia": { tier: "city", regionSlug: "ambrosia", countyCode: "leonard" },
  "hamlet": { tier: "city", regionSlug: "grassrivers", countyCode: "mariana" },
  "watson-bay": { tier: "city", regionSlug: "leonida-keys", countyCode: "mariana" },
  "peregrine-bay": { tier: "city", regionSlug: "leonida-keys", countyCode: "mariana" },
  "key-lento": { tier: "city", regionSlug: "leonida-keys", countyCode: "mariana" },
  "millport": { tier: "city", regionSlug: "mount-kalaga", countyCode: "lummox" },

  // Tier 3 — Vice City Districts (Vice-Dale County)
  "downtown": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "little-cuba": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "rockridge": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "salton": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "vice-city-international-airport": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "balsero": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "tequesta": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "tequesta-retreat": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "catalan-key": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "catalan-blvd": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "calderone-ave": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "el-joven-blvd": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "southside": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "crosstown": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "stockyard": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "bayside": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "la-perle": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "shoreline": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "port-vice-city": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "sw-4th-st": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "rialto-islands": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "gloriana-key": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "decor-district": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },
  "vice-decor-district": { tier: "district", regionSlug: "vice-city", countyCode: "vice_dale", parentCitySlug: "vice-city", parentCityNamePt: "Vice City" },

  // Tier 3 — Vice Beach Districts (Vice-Dale County)
  "washington-beach": { tier: "district", regionSlug: "vice-beach", countyCode: "vice_dale", parentCitySlug: "vice-beach", parentCityNamePt: "Vice Beach" },
  "ocean-beach": { tier: "district", regionSlug: "vice-beach", countyCode: "vice_dale", parentCitySlug: "vice-beach", parentCityNamePt: "Vice Beach" },
  "shore-dr": { tier: "district", regionSlug: "vice-beach", countyCode: "vice_dale", parentCitySlug: "vice-beach", parentCityNamePt: "Vice Beach" },
  "thompson-ave": { tier: "district", regionSlug: "vice-beach", countyCode: "vice_dale", parentCitySlug: "vice-beach", parentCityNamePt: "Vice Beach" },

  // Tier 3 — Port Gellhorn / Kelly County Districts
  "gellhorn-international-raceway": { tier: "district", regionSlug: "port-gellhorn", countyCode: "kelly", parentCitySlug: "port-gellhorn", parentCityNamePt: "Port Gellhorn" },

  // Tier 3 — Ambrosia / Leonard County Districts
  "allied-crystal": { tier: "district", regionSlug: "ambrosia", countyCode: "leonard", parentCitySlug: "ambrosia", parentCityNamePt: "Ambrosia" },
  "belville": { tier: "district", regionSlug: "ambrosia", countyCode: "leonard", parentCitySlug: "ambrosia", parentCityNamePt: "Ambrosia" },
  "waning-sands": { tier: "district", regionSlug: "ambrosia", countyCode: "leonard", parentCitySlug: "ambrosia", parentCityNamePt: "Ambrosia" },

  // Tier 3 — Mariana County Districts
  "prison": { tier: "district", regionSlug: "grassrivers", countyCode: "mariana", parentCitySlug: "hamlet", parentCityNamePt: "Hamlet" },
  "route-1": { tier: "district", regionSlug: "leonida-keys", countyCode: "mariana", parentCitySlug: "key-lento", parentCityNamePt: "Key Lento" },
};

function pointInRing(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInRings(rings, x, y) {
  for (const r of rings) {
    if (pointInRing(r, x, y)) return true;
  }
  return false;
}

function ringSignedArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

function ringArea(ring) {
  return Math.abs(ringSignedArea(ring));
}

function ringCentroid(ring) {
  if (ring.length === 0) return [0, 0];
  let sx = 0;
  let sy = 0;
  const n = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring.length - 1
    : ring.length;
  for (let i = 0; i < n; i++) {
    sx += ring[i][0];
    sy += ring[i][1];
  }
  return [sx / Math.max(1, n), sy / Math.max(1, n)];
}

function computeRingsBbox(rings) {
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
  return { minX, maxX, minY, maxY };
}

function computeMultiRingCenter(rings) {
  let best = rings[0];
  let bestA = -1;
  for (const r of rings) {
    const a = ringArea(r);
    if (a > bestA) {
      bestA = a;
      best = r;
    }
  }
  const [cx, cy] = ringCentroid(best);
  return { centerX: Math.round(cx * 10) / 10, centerY: Math.round(cy * 10) / 10 };
}

function closeRing(ring) {
  if (ring.length === 0) return ring;
  const rounded = ring.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  const [fx, fy] = rounded[0];
  const [lx, ly] = rounded[rounded.length - 1];
  if (fx !== lx || fy !== ly) rounded.push([fx, fy]);
  return rounded;
}

/**
 * Chaikin corner cutting on angular rings (< 26 pts) so sharp Voronoi cuts look like natural borders.
 */
function smoothRingChaikin(ring, iterations = 2) {
  const open =
    ring.length > 2 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.slice(0, -1)
      : ring.slice();
  if (open.length < 4 || open.length >= 26) return closeRing(ring);

  let pts = open;
  for (let it = 0; it < iterations; it++) {
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[(i + 1) % pts.length];
      next.push([0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1]);
      next.push([0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1]);
    }
    pts = next;
  }
  return closeRing(pts);
}

function pointDistToRing(ring, x, y) {
  let best = Infinity;
  for (let i = 0; i < ring.length - 1; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lenSq)) : 0;
    const px = ax + t * dx;
    const py = ay + t * dy;
    const d = Math.hypot(x - px, y - py);
    if (d < best) best = d;
  }
  return best;
}

function minDistanceToNeighborhood(n, x, y) {
  if (pointInRings(n.rings, x, y)) return 0;
  let best = Infinity;
  for (const r of n.rings) {
    const d = pointDistToRing(r, x, y);
    if (d < best) best = d;
  }
  return best;
}

function ringsIntersectQuick(ringA, ringB) {
  for (const [x, y] of ringA) {
    if (pointInRing(ringB, x, y)) return true;
  }
  for (const [x, y] of ringB) {
    if (pointInRing(ringA, x, y)) return true;
  }
  return false;
}

const neighborhoodsDoc = JSON.parse(fs.readFileSync(NEIGHBORHOODS_PATH, "utf8"));
const pinsDoc = JSON.parse(fs.readFileSync(PINS_PATH, "utf8"));

const pins = pinsDoc.pins;

// Pass 1: clean rings & attach canonical hierarchy metadata
const cleanedNeighborhoods = neighborhoodsDoc.neighborhoods.map((n) => {
  const meta = HIERARCHY_BY_SLUG[n.slug];
  if (!meta) {
    throw new Error(`Missing HIERARCHY_BY_SLUG entry for ${n.slug}`);
  }
  const countyInfo = COUNTY_META[meta.countyCode];
  let rings = n.rings.map((r) => closeRing(r));

  if (meta.tier !== "county") {
    // Drop mainland stray rectangle in vice-beach (ring west of Biscayne Bay)
    if (n.slug === "vice-beach") {
      rings = rings.filter((r) => ringCentroid(r)[0] >= 200);
    }

    // Remove tiny stray/Voronoi artifact slivers when a neighborhood has multiple rings
    if (rings.length > 1) {
      const kept = rings.filter((r) => {
        const area = ringArea(r);
        const insidePinCount = pins.filter((p) => pointInRing(r, p.x, p.y)).length;
        if (area < 38_000 && r.length <= 16 && insidePinCount <= 1) return false;
        if (area < 50_000 && r.length <= 10 && insidePinCount === 0) return false;
        return true;
      });
      if (kept.length > 0) rings = kept;
    }

    // Smooth sharp Voronoi polygons (< 26 vertices)
    rings = rings.map((r) => smoothRingChaikin(r, 2));
  } else {
    // Also prune meaningless tiny 0-pin noise rings (<15k) inside counties
    if (rings.length > 1) {
      const kept = rings.filter((r) => {
        const area = ringArea(r);
        if (area >= 20_000) return true;
        return pins.some((p) => pointInRing(r, p.x, p.y));
      });
      if (kept.length > 0) rings = kept;
    }
  }

  const bbox = computeRingsBbox(rings);
  const { centerX, centerY } = computeMultiRingCenter(rings);
  const totalRingArea = rings.reduce((acc, r) => acc + ringArea(r), 0);

  return {
    slug: n.slug,
    regionSlug: meta.regionSlug,
    countyCode: countyInfo.code,
    countyNamePt: countyInfo.namePt,
    namePt: n.namePt,
    nameEn: n.nameEn,
    isCounty: meta.tier === "county",
    tier: meta.tier,
    parentCitySlug: meta.parentCitySlug ?? null,
    parentCityNamePt: meta.parentCityNamePt ?? null,
    rings,
    bbox,
    centerX,
    centerY,
    areaScore: meta.tier === "county" ? 50_000_000 : Math.round(totalRingArea),
    sortOrder: n.sortOrder ?? 0,
  };
});

// Pass 2: add disjoint offshore island/key rings (such as Route 1 bridges, Rialto Islands, Tequesta Retreat)
// into their parent County MultiPolygon so no coastal strip/key goes unselectable at county level.
const bySlug = new Map(cleanedNeighborhoods.map((n) => [n.slug, n]));
let addedIslandRings = 0;
for (const n of cleanedNeighborhoods) {
  if (n.tier === "county") continue;
  const parentCounty = bySlug.get(COUNTY_META[n.countyCode].slug);
  if (!parentCounty) continue;

  for (const r of n.rings) {
    const area = ringArea(r);
    if (area < 25_000) continue;
    const [cx, cy] = ringCentroid(r);
    if (pointInRings(parentCounty.rings, cx, cy)) continue;
    const touchesAnyCounty = cleanedNeighborhoods
      .filter((c) => c.tier === "county")
      .some((c) => c.rings.some((cr) => ringsIntersectQuick(r, cr)));
    if (touchesAnyCounty) continue;

    parentCounty.rings.push(r);
    addedIslandRings += 1;
  }
}
for (const c of cleanedNeighborhoods.filter((n) => n.tier === "county")) {
  c.bbox = computeRingsBbox(c.rings);
}

// Pass 3: Deterministically align every pin's neighborhoodSlug + regionSlug
const districts = cleanedNeighborhoods.filter((n) => n.tier === "district").sort((a, b) => a.areaScore - b.areaScore);
const cities = cleanedNeighborhoods.filter((n) => n.tier === "city").sort((a, b) => a.areaScore - b.areaScore);
const counties = cleanedNeighborhoods.filter((n) => n.tier === "county").sort((a, b) => a.areaScore - b.areaScore);

function findBestNeighborhoodForPoint(x, y) {
  const districtHits = districts.filter(
    (d) => x >= d.bbox.minX && x <= d.bbox.maxX && y >= d.bbox.minY && y <= d.bbox.maxY && pointInRings(d.rings, x, y)
  );
  if (districtHits.length > 0) return districtHits[0];

  const cityHits = cities.filter(
    (c) => x >= c.bbox.minX && x <= c.bbox.maxX && y >= c.bbox.minY && y <= c.bbox.maxY && pointInRings(c.rings, x, y)
  );
  if (cityHits.length > 0) return cityHits[0];

  const countyHits = counties.filter(
    (c) => x >= c.bbox.minX && x <= c.bbox.maxX && y >= c.bbox.minY && y <= c.bbox.maxY && pointInRings(c.rings, x, y)
  );
  if (countyHits.length > 0) return countyHits[0];

  // Fallback to closest coastal district/city within 450 units, else closest county
  let best = null;
  let bestDist = Infinity;
  for (const pool of [districts, cities]) {
    for (const candidate of pool) {
      const dist = minDistanceToNeighborhood(candidate, x, y);
      if (dist <= 450 && dist < bestDist) {
        bestDist = dist;
        best = candidate;
      }
    }
    if (best) return best;
  }

  for (const county of counties) {
    const dist = minDistanceToNeighborhood(county, x, y);
    if (dist < bestDist) {
      bestDist = dist;
      best = county;
    }
  }
  return best;
}

let updatedRegionCount = 0;
let updatedNeighborhoodCount = 0;

const updatedPins = pins.map((pin) => {
  const target = findBestNeighborhoodForPoint(pin.x, pin.y);
  if (!target) return pin;

  let nextRegionSlug = target.regionSlug;
  if (target.slug === "mariana-county") {
    nextRegionSlug = pin.y > -2800 ? "grassrivers" : "leonida-keys";
  }

  if (pin.regionSlug !== nextRegionSlug) updatedRegionCount += 1;
  if (pin.neighborhoodSlug !== target.slug) updatedNeighborhoodCount += 1;

  return {
    ...pin,
    regionSlug: nextRegionSlug,
    neighborhoodSlug: target.slug,
  };
});

neighborhoodsDoc.version = "2026-12-08-r2";
neighborhoodsDoc.neighborhoods = cleanedNeighborhoods;
pinsDoc.pins = updatedPins;

fs.writeFileSync(NEIGHBORHOODS_PATH, `${JSON.stringify(neighborhoodsDoc, null, 2)}\n`, "utf8");
fs.writeFileSync(PINS_PATH, `${JSON.stringify(pinsDoc, null, 2)}\n`, "utf8");

// Verification summary
const mismatchedPins = updatedPins.filter((p) => {
  const n = bySlug.get(p.neighborhoodSlug);
  if (!n) return true;
  if (n.slug === "mariana-county") return !["grassrivers", "leonida-keys"].includes(p.regionSlug);
  return n.regionSlug !== p.regionSlug;
});

console.log(JSON.stringify({
  totalNeighborhoods: cleanedNeighborhoods.length,
  tiers: {
    county: counties.length,
    city: cities.length,
    district: districts.length,
  },
  addedIslandRings,
  totalPins: updatedPins.length,
  updatedRegionCount,
  updatedNeighborhoodCount,
  mismatchedRegionNeighborhoodPins: mismatchedPins.length,
}, null, 2));
