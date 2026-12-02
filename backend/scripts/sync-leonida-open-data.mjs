import fs from "node:fs";
import path from "node:path";

const repoDir = path.resolve(import.meta.dirname, "../..");
const configDir = path.join(repoDir, "config");

const BASE_URL = "https://fbritoferreira.github.io/gta6/data";

function slugify(raw) {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 110);
}

function toPlanar(nx, ny) {
  return {
    x: Math.round((Number(nx) - 512) * 32),
    y: Math.round((512 - Number(ny)) * 32),
  };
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
  return Number.isFinite(minX)
    ? { minX, maxX, minY, maxY }
    : { minX: 0, maxX: 0, minY: 0, maxY: 0 };
}

function computeRingsArea(rings) {
  let total = 0;
  for (const ring of rings) {
    if (ring.length < 3) continue;
    let s = 0;
    for (let i = 0; i < ring.length; i += 1) {
      const [x1, y1] = ring[i];
      const [x2, y2] = ring[(i + 1) % ring.length];
      s += x1 * y2 - x2 * y1;
    }
    total += Math.abs(s) / 2;
  }
  return Math.round(total);
}

function isPointInRing(px, py, ring) {
  if (ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersects =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-9) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function buildPaddedConvexHull(points, padding = 280) {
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
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  const hull = [...lower, ...upper];
  if (hull.length < 3) return buildPaddedConvexHull(sorted.slice(0, 1), padding);
  const cx = hull.reduce((acc, p) => acc + p.x, 0) / hull.length;
  const cy = hull.reduce((acc, p) => acc + p.y, 0) / hull.length;
  const ring = hull.map((p) => {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round(p.x + (dx / len) * padding), Math.round(p.y + (dy / len) * padding)];
  });
  ring.push([...ring[0]]);
  return ring;
}

function inferRegionSlug(x, y, regions) {
  let best = regions[0];
  let bestDist = Infinity;
  for (const r of regions) {
    const d = Math.hypot(x - r.centerX, y - r.centerY);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best.slug;
}

function inferCountyForRegion(regionSlug, areaStr) {
  const areaLower = String(areaStr || "").toLowerCase();
  if (areaLower.includes("kelly")) return { code: "kelly", namePt: "Kelly County" };
  if (areaLower.includes("leonard")) return { code: "leonard", namePt: "Leonard County" };
  if (areaLower.includes("mariana")) return { code: "mariana", namePt: "Mariana County" };
  if (areaLower.includes("lummox")) return { code: "lummox", namePt: "Lummox County" };
  if (areaLower.includes("vice-dale")) return { code: "vice_dale", namePt: "Vice-Dale County" };
  switch (regionSlug) {
    case "vice-city":
    case "vice-beach":
    case "leonida-keys":
      return { code: "vice_dale", namePt: "Vice-Dale County" };
    case "port-gellhorn":
      return { code: "kelly", namePt: "Kelly County" };
    case "ambrosia":
      return { code: "kelly", namePt: "Kelly County" };
    case "grassrivers":
      return { code: "mariana", namePt: "Mariana County" };
    default:
      return { code: "leonard", namePt: "Leonard County" };
  }
}

const NON_TRACKABLE_CATEGORIES = new Set([
  "bars",
  "street-food",
  "cafes",
  "fast-food",
  "liquor-stores",
  "convenience-stores",
  "clothing",
  "footwear",
  "electronics",
  "salons",
  "tattoos",
  "ammu-nation",
  "gas-stations",
  "pay-n-spray",
  "mod-shops",
  "car-washes",
  "ev-chargers",
  "garages",
  "vehicle-rentals",
  "atms",
  "train-stations",
  "bus-stops",
  "ferry-terminals",
  "safehouses",
  "landmarks",
  "real-world-references",
  "map-notes",
  "misc-map-pins",
  "shopping-malls",
  "parking-lots",
  "helipads",
  "delivery-points",
]);

const NEW_CATEGORIES = [
  {
    slug: "yellow-loot-boxes",
    groupKey: "cars_money",
    groupLabelPt: "Carros e Dinheiro",
    namePt: "Caixas de Saque Amarelas",
    nameEn: "Yellow Loot Boxes",
    iconKey: "yellow-loot-boxes",
    colorHex: "#eab308",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 205,
  },
  {
    slug: "scoop-containers",
    groupKey: "collectibles",
    groupLabelPt: "Colecionáveis",
    namePt: "Contêineres SCOOP",
    nameEn: "SCOOP Containers",
    iconKey: "scoop-containers",
    colorHex: "#14b8a6",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 525,
  },
  {
    slug: "hidden-packages",
    groupKey: "collectibles",
    groupLabelPt: "Colecionáveis",
    namePt: "Pacotes Ocultos",
    nameEn: "Hidden Packages",
    iconKey: "hidden-packages",
    colorHex: "#f59e0b",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 530,
  },
  {
    slug: "waink-scans",
    groupKey: "collectibles",
    groupLabelPt: "Colecionáveis",
    namePt: "Scans WAiNK",
    nameEn: "WAiNK Scans",
    iconKey: "waink-scans",
    colorHex: "#22c55e",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 535,
  },
  {
    slug: "street-art",
    groupKey: "collectibles",
    groupLabelPt: "Colecionáveis",
    namePt: "Arte de Rua (Ahol)",
    nameEn: "Ahol Street Art",
    iconKey: "street-art",
    colorHex: "#a855f7",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 540,
  },
  {
    slug: "towable-atms",
    groupKey: "crime_jobs",
    groupLabelPt: "Crimes e Trabalhos",
    namePt: "Caixas Rebocáveis",
    nameEn: "Towable ATMs",
    iconKey: "towable-atms",
    colorHex: "#10b981",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 305,
  },
  {
    slug: "luxury-watches",
    groupKey: "collectibles",
    groupLabelPt: "Colecionáveis",
    namePt: "Relógios de Luxo",
    nameEn: "Luxury Watches",
    iconKey: "luxury-watches",
    colorHex: "#facc15",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 545,
  },
  {
    slug: "treasures",
    groupKey: "collectibles",
    groupLabelPt: "Colecionáveis",
    namePt: "Tesouros & Recompensas",
    nameEn: "Treasures",
    iconKey: "treasures",
    colorHex: "#d97706",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 550,
  },
  {
    slug: "weapon-pickups",
    groupKey: "crime_jobs",
    groupLabelPt: "Crimes e Trabalhos",
    namePt: "Armas no Mapa",
    nameEn: "Weapon Pickups",
    iconKey: "weapon-pickups",
    colorHex: "#ef4444",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 315,
  },
  {
    slug: "helipads",
    groupKey: "transport",
    groupLabelPt: "Transporte",
    namePt: "Helipontos",
    nameEn: "Helipads",
    iconKey: "helipads",
    colorHex: "#38bdf8",
    defaultVisible: true,
    isTrackable: false,
    sortOrder: 245,
  },
  {
    slug: "book-swaps",
    groupKey: "collectibles",
    groupLabelPt: "Colecionáveis",
    namePt: "Trocas de Livros",
    nameEn: "Book Swaps",
    iconKey: "book-swaps",
    colorHex: "#8b5cf6",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 625,
  },
  {
    slug: "bottles",
    groupKey: "collectibles",
    groupLabelPt: "Colecionáveis",
    namePt: "Mensagens na Garrafa",
    nameEn: "Messages in a Bottle",
    iconKey: "bottles",
    colorHex: "#06b6d4",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 635,
  },
  {
    slug: "wildlife-sightings",
    groupKey: "activities",
    groupLabelPt: "Atividades e Missões",
    namePt: "Avistamentos de Fauna",
    nameEn: "Wildlife Sightings",
    iconKey: "wildlife-sightings",
    colorHex: "#84cc16",
    defaultVisible: true,
    isTrackable: true,
    sortOrder: 485,
  },
];

function mapExternalLocationCategory(loc) {
  const kind = String(loc.kind || "").toLowerCase();
  const type = String(loc.type || "").toLowerCase();
  const name = String(loc.name || "").toLowerCase();

  if (type.includes("yellow loot box")) return "yellow-loot-boxes";
  if (type.includes("scoop container")) return "scoop-containers";
  if (type.includes("luxury watch")) return "luxury-watches";
  if (type.includes("ahol") || kind === "streetart") return "street-art";
  if (type.includes("parking garage") || name.includes("parking garage")) return "parking-lots";
  if (type.includes("helipad") || name.includes("helipad")) return "helipads";
  if (type.includes("kitty litter")) return "kitty-litter-labs";
  if (type.includes("under the bridge") || kind === "bridge") return "aerial-stunts";
  if (type.includes("knife flight") || kind === "knife") return "aerial-stunts";
  if (type.includes("easter egg")) return "easter-eggs";
  if (type.includes("wyman car") || type.includes("vehicle request")) return "vehicle-thefts";
  if (type.includes("clothing pickups")) return "style-unlocks";
  if (type.includes("shipwreck")) return "kenton-sets";
  if (type.includes("car meet")) return "races";
  if (type.includes("phone store") || type.includes("electronics")) return "electronics";
  if (type.includes("comics")) return "magazines";
  if (type.includes("nightclub")) return "strip-clubs";
  if (type.includes("pool")) return "pool-tables";
  if (type.includes("mini golf") || type.includes("golf")) return "golf";
  if (type.includes("gym")) return "gyms";
  if (type.includes("cinema") || type.includes("landmark") || type.includes("city / town")) return "landmarks";
  if (type.includes("police") || type.includes("fire station") || type.includes("hospital")) return "landmarks";

  if (kind === "card") return "collectible-cards";
  if (kind === "package") return "hidden-packages";
  if (kind === "towatm") return "towable-atms";
  if (kind === "waink") return "waink-scans";
  if (kind === "treasure") return "treasures";
  if (kind === "bookswap") return "book-swaps";
  if (kind === "bottle") return "bottles";
  if (kind === "meteorite") return "meteorites";
  if (kind === "flamingo") return "flamingos";
  if (kind === "underwater") return "underwater-discoveries";
  if (kind === "kenton") return "kenton-sets";
  if (kind === "playlist") return "playlists";
  if (kind === "mural") return "murals";
  if (kind === "magazine") return "magazines";
  if (kind === "meditation") return "meditation-spots";
  if (kind === "hoop") return "basketball-hoops";
  if (kind === "basejump") return "base-jumps";
  if (kind === "stunt") return "stunt-jumps";
  if (kind === "race") return "races";
  if (kind === "drone") return "drone-trials";
  if (kind === "range") return "shooting-ranges";
  if (kind === "arcade") return "arcade-games";
  if (kind === "fishing") return "fishing";
  if (kind === "hunting") return "hunting";
  if (kind === "gang") return "gang-operations";
  if (kind === "smash") return "smash-n-grabs";
  if (kind === "payday") return "payday-loans";
  if (kind === "safe") return "safes";
  if (kind === "fence") return type.includes("pay") ? "pay-n-spray" : "delivery-points";
  if (kind === "event") return "random-events";
  if (kind === "vehicle") return "unique-vehicles";
  if (kind === "weapon") return type.includes("unique") ? "weapon-variants" : "weapon-pickups";
  if (kind === "bank") return type.includes("atm") ? "atms" : "bank-jobs";
  if (kind === "store") return type.includes("liquor") ? "liquor-stores" : "convenience-stores";
  if (kind === "safehouse") return type.includes("garage") ? "garages" : "safehouses";

  if (kind === "shop") {
    if (type.includes("atm")) return "atms";
    if (type.includes("ev charger")) return "ev-chargers";
    if (type.includes("clothes")) return "clothing";
    if (type.includes("shoe")) return "footwear";
    if (type.includes("ammu")) return "ammu-nation";
    if (type.includes("gas station")) return "gas-stations";
    if (type.includes("hair")) return "salons";
    if (type.includes("tattoo")) return "tattoos";
    if (type.includes("mod shop")) return "mod-shops";
    if (type.includes("car wash")) return "car-washes";
    if (type.includes("rental")) return "vehicle-rentals";
    if (name.includes("mall") || name.includes("plaza") || name.includes("galleria")) return "shopping-malls";
    return "convenience-stores";
  }

  if (kind === "food") {
    if (type.includes("street food")) return "street-food";
    if (type.includes("bar")) return "bars";
    if (type.includes("caf")) return "cafes";
    if (type.includes("fast")) return "fast-food";
    return "street-food";
  }

  if (kind === "transport") {
    if (type.includes("bus")) return "bus-stops";
    if (type.includes("ferry")) return "ferry-terminals";
    if (type.includes("station") || type.includes("airport")) return "train-stations";
    if (type.includes("marina")) return "fishing";
    return "bus-stops";
  }

  if (name.includes("mall") || name.includes("bayside") || name.includes("plaza")) {
    return "shopping-malls";
  }
  return "misc-map-pins";
}

function mapPlaceCategory(place) {
  const kind = String(place.kind || "").toLowerCase();
  const name = String(place.name || "").toLowerCase();
  if (name.includes("mall") || name.includes("galleria") || name.includes("shopping") || name.includes("plaza")) {
    return "shopping-malls";
  }
  if (name.includes("parking") || name.includes("garagem")) return "parking-lots";
  if (kind === "hotel") return "landmarks";
  if (kind === "nature") return "wildlife-sightings";
  if (kind === "safehouse") return "safehouses";
  if (kind === "shop") return "clothing";
  if (kind === "food") return "bars";
  if (kind === "transport") return "train-stations";
  return "real-world-references";
}

function findContainingNeighborhood(point, neighborhoods) {
  const matches = [];
  for (const n of neighborhoods) {
    if (
      point.x < n.bbox.minX ||
      point.x > n.bbox.maxX ||
      point.y < n.bbox.minY ||
      point.y > n.bbox.maxY
    ) {
      continue;
    }
    if (n.rings.some((ring) => isPointInRing(point.x, point.y, ring))) {
      matches.push(n);
    }
  }
  if (matches.length > 0) {
    matches.sort((a, b) => a.areaScore - b.areaScore || a.sortOrder - b.sortOrder);
    return matches[0];
  }
  let nearest = null;
  let bestDistSq = 950 * 950;
  for (const n of neighborhoods) {
    const dx = point.x - n.centerX;
    const dy = point.y - n.centerY;
    const dSq = dx * dx + dy * dy;
    if (dSq <= bestDistSq) {
      bestDistSq = dSq;
      nearest = n;
    }
  }
  return nearest;
}

async function main() {
  console.log("Fetching open CC BY 4.0 datasets from fbritoferreira.github.io/gta6...");
  const [districtsRaw, locationsRaw, placesRaw] = await Promise.all([
    fetch(`${BASE_URL}/districts.json`).then((r) => r.json()),
    fetch(`${BASE_URL}/locations.json`).then((r) => r.json()),
    fetch(`${BASE_URL}/places.json`).then((r) => r.json()),
  ]);

  const regionsCfg = JSON.parse(fs.readFileSync(path.join(configDir, "regions.config.json"), "utf8"));
  const catsCfg = JSON.parse(fs.readFileSync(path.join(configDir, "categories.config.json"), "utf8"));
  const pinsCfg = JSON.parse(fs.readFileSync(path.join(configDir, "pins.seed.json"), "utf8"));

  // 1. Update categories with isTrackable & add new categories
  const existingCatSlugs = new Set(catsCfg.categories.map((c) => c.slug));
  for (const cat of catsCfg.categories) {
    if (typeof cat.isTrackable !== "boolean") {
      cat.isTrackable = !NON_TRACKABLE_CATEGORIES.has(cat.slug);
    }
  }
  for (const nc of NEW_CATEGORIES) {
    if (!existingCatSlugs.has(nc.slug)) {
      catsCfg.categories.push(nc);
      existingCatSlugs.add(nc.slug);
    }
  }
  catsCfg.version = "2.1.0";
  fs.writeFileSync(path.join(configDir, "categories.config.json"), JSON.stringify(catsCfg, null, 2) + "\n");

  const trackableBySlug = new Map(catsCfg.categories.map((c) => [c.slug, Boolean(c.isTrackable)]));

  // 2. Build config/neighborhoods.config.json from districts.json + places.json named areas + counties
  const neighborhoods = [];
  const seenNeighborhoodSlugs = new Set();

  let orderCounter = 10;
  for (const d of districtsRaw) {
    const slug = slugify(d.name);
    const rings = (d.rings || [])
      .map((ring) =>
        ring.map(([nx, ny]) => {
          const pt = toPlanar(nx, ny);
          return [pt.x, pt.y];
        })
      )
      .filter((ring) => ring.length >= 3)
      .map((ring) => {
        const first = ring[0];
        const last = ring[ring.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) {
          ring.push([...first]);
        }
        return ring;
      });
    if (rings.length === 0) continue;
    const center = toPlanar(d.x, d.y);
    const bbox = computeRingsBbox(rings);
    const regionSlug = inferRegionSlug(center.x, center.y, regionsCfg.regions);
    const county = inferCountyForRegion(regionSlug, d.name);
    seenNeighborhoodSlugs.add(slug);
    neighborhoods.push({
      slug,
      regionSlug,
      countyCode: county.code,
      countyNamePt: county.namePt,
      namePt: d.name,
      nameEn: d.name,
      isCounty: false,
      rings,
      bbox,
      centerX: center.x,
      centerY: center.y,
      areaScore: computeRingsArea(rings),
      sortOrder: orderCounter,
    });
    orderCounter += 10;
  }

  // Group places.json by primary neighborhood area (sub-districts & counties)
  const areaBuckets = new Map();
  const countyBuckets = new Map();
  for (const p of placesRaw) {
    if (typeof p.x !== "number" || typeof p.y !== "number") continue;
    const pt = toPlanar(p.x, p.y);
    const parts = String(p.area || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of parts) {
      if (/county$/i.test(part)) {
        const cKey = part;
        if (!countyBuckets.has(cKey)) countyBuckets.set(cKey, []);
        countyBuckets.get(cKey).push(pt);
      }
    }
    const primary = parts[0];
    if (primary && !/county$/i.test(primary) && !/^leonida$/i.test(primary)) {
      if (!areaBuckets.has(primary)) areaBuckets.set(primary, { pts: [], area: p.area });
      areaBuckets.get(primary).pts.push(pt);
    }
  }

  for (const [areaName, bucket] of areaBuckets.entries()) {
    if (bucket.pts.length < 4) continue;
    const slug = slugify(areaName);
    if (!slug || seenNeighborhoodSlugs.has(slug)) continue;
    const ring = buildPaddedConvexHull(bucket.pts, 260);
    const rings = [ring];
    const bbox = computeRingsBbox(rings);
    const cx = Math.round(bucket.pts.reduce((s, p) => s + p.x, 0) / bucket.pts.length);
    const cy = Math.round(bucket.pts.reduce((s, p) => s + p.y, 0) / bucket.pts.length);
    const regionSlug = inferRegionSlug(cx, cy, regionsCfg.regions);
    const county = inferCountyForRegion(regionSlug, bucket.area);
    seenNeighborhoodSlugs.add(slug);
    neighborhoods.push({
      slug,
      regionSlug,
      countyCode: county.code,
      countyNamePt: county.namePt,
      namePt: areaName,
      nameEn: areaName,
      isCounty: false,
      rings,
      bbox,
      centerX: cx,
      centerY: cy,
      areaScore: computeRingsArea(rings),
      sortOrder: orderCounter,
    });
    orderCounter += 10;
  }

  for (const [countyName, pts] of countyBuckets.entries()) {
    if (pts.length < 4) continue;
    const slug = slugify(countyName);
    if (!slug || seenNeighborhoodSlugs.has(slug)) continue;
    const ring = buildPaddedConvexHull(pts, 750);
    const rings = [ring];
    const bbox = computeRingsBbox(rings);
    const cx = Math.round(pts.reduce((s, p) => s + p.x, 0) / pts.length);
    const cy = Math.round(pts.reduce((s, p) => s + p.y, 0) / pts.length);
    const regionSlug = inferRegionSlug(cx, cy, regionsCfg.regions);
    const county = inferCountyForRegion(regionSlug, countyName);
    seenNeighborhoodSlugs.add(slug);
    neighborhoods.push({
      slug,
      regionSlug,
      countyCode: county.code,
      countyNamePt: county.namePt,
      namePt: countyName,
      nameEn: countyName,
      isCounty: true,
      rings,
      bbox,
      centerX: cx,
      centerY: cy,
      areaScore: Math.max(computeRingsArea(rings), 50_000_000),
      sortOrder: 9000 + orderCounter,
    });
    orderCounter += 10;
  }

  fs.writeFileSync(
    path.join(configDir, "neighborhoods.config.json"),
    JSON.stringify({ version: "1.0.0", neighborhoods }, null, 2) + "\n"
  );
  console.log(`Generated ${neighborhoods.length} neighborhoods/counties in config/neighborhoods.config.json`);

  // 3. Merge existing VC Guide pins + locations.json + places.json cleanly
  const finalPins = [];
  const usedSlugs = new Set();
  const spatialIndexByCat = new Map();

  function addSpatialPin(pin) {
    if (!spatialIndexByCat.has(pin.categorySlug)) {
      spatialIndexByCat.set(pin.categorySlug, []);
    }
    spatialIndexByCat.get(pin.categorySlug).push(pin);
  }

  function hasNearbyDuplicate(categorySlug, x, y, titleNorm) {
    const arr = spatialIndexByCat.get(categorySlug);
    if (!arr) return false;
    for (const p of arr) {
      const dist = Math.hypot(p.x - x, p.y - y);
      if (dist <= 35) return true;
      if (dist <= 120) {
        const pNorm = (p.titleEn || p.titlePt || "").toLowerCase().trim();
        if (pNorm === titleNorm) return true;
      }
    }
    return false;
  }

  // Retain all 2,837 existing curated VC Guide pins first!
  for (const rawPin of pinsCfg.pins) {
    const nb = findContainingNeighborhood({ x: rawPin.x, y: rawPin.y }, neighborhoods);
    const pin = {
      ...rawPin,
      neighborhoodSlug: rawPin.neighborhoodSlug || nb?.slug || null,
      isTrackable:
        typeof rawPin.isTrackable === "boolean"
          ? rawPin.isTrackable
          : (trackableBySlug.get(rawPin.categorySlug) ?? true),
      isMissable: Boolean(rawPin.isMissable),
      sourceExternalId: rawPin.sourceExternalId || `vcg:${rawPin.slug}`,
    };
    usedSlugs.add(pin.slug);
    finalPins.push(pin);
    addSpatialPin(pin);
  }
  const initialCount = finalPins.length;

  let addedFromLocations = 0;
  let seq = 1;
  for (const loc of locationsRaw) {
    if (typeof loc.x !== "number" || typeof loc.y !== "number") continue;
    const { x, y } = toPlanar(loc.x, loc.y);
    if (x < -16384 || x > 16384 || y < -16384 || y > 16384) continue;

    const categorySlug = mapExternalLocationCategory(loc);
    const rawName = String(loc.name || loc.type || "Local em Leonida").trim();
    const titleNorm = rawName.toLowerCase();
    if (hasNearbyDuplicate(categorySlug, x, y, titleNorm)) {
      continue;
    }

    const regionSlug = inferRegionSlug(x, y, regionsCfg.regions);
    const nb = findContainingNeighborhood({ x, y }, neighborhoods);
    let slug = slugify(`gtadb-${categorySlug}-${loc.id || seq}`);
    if (!slug || usedSlugs.has(slug)) {
      slug = `${slug || "pin"}-${seq}`;
    }
    usedSlugs.add(slug);
    seq += 1;

    const nbLabel = nb ? ` • ${nb.namePt} (${nb.countyNamePt})` : "";
    const desc = loc.description
      ? `${loc.description}${nbLabel}`
      : `${loc.type || categorySlug} mapeado em Leonida${nbLabel}. Dados base comunitários GTADB (CC BY 4.0).`;

    const pin = {
      slug,
      titlePt: rawName.slice(0, 175),
      titleEn: rawName.slice(0, 175),
      descriptionPt: desc,
      howToReachPt: `Coordenadas em Leonida: X: ${x}, Y: ${y}${nb ? ` (${nb.namePt})` : ""}.`,
      categorySlug,
      regionSlug,
      neighborhoodSlug: nb?.slug || null,
      x,
      y,
      elevationHint: "ground",
      verified: true,
      isTrackable: trackableBySlug.get(categorySlug) ?? true,
      isMissable: false,
      sourceExternalId: loc.id ? `gtadb:${loc.id}` : `gtadb:loc:${seq}`,
      screenshotUrl: null,
      gamePhotoUrl: null,
      realPhotoUrl: null,
    };

    finalPins.push(pin);
    addSpatialPin(pin);
    addedFromLocations += 1;
  }

  // Enrich with places.json (shopping malls, landmarks, notable venues not yet covered)
  let addedFromPlaces = 0;
  for (const pl of placesRaw) {
    if (typeof pl.x !== "number" || typeof pl.y !== "number") continue;
    const { x, y } = toPlanar(pl.x, pl.y);
    if (x < -16384 || x > 16384 || y < -16384 || y > 16384) continue;

    const categorySlug = mapPlaceCategory(pl);
    const rawName = String(pl.name || "Ponto de Referência").trim();
    const titleNorm = rawName.toLowerCase();

    // Check across landmarks + real-world-references + categorySlug within 140 units
    let dup = hasNearbyDuplicate(categorySlug, x, y, titleNorm);
    if (!dup && categorySlug !== "shopping-malls") {
      for (const otherCat of ["landmarks", "real-world-references"]) {
        const list = spatialIndexByCat.get(otherCat) || [];
        if (list.some((p) => (p.titleEn || p.titlePt || "").toLowerCase().trim() === titleNorm && Math.hypot(p.x - x, p.y - y) <= 220)) {
          dup = true;
          break;
        }
      }
    }
    if (dup) continue;

    const regionSlug = inferRegionSlug(x, y, regionsCfg.regions);
    const nb = findContainingNeighborhood({ x, y }, neighborhoods);
    let slug = slugify(`place-${pl.id || rawName}-${seq}`);
    if (!slug || usedSlugs.has(slug)) slug = `${slug}-${seq}`;
    usedSlugs.add(slug);
    seq += 1;

    const areaText = pl.area ? ` • Área: ${pl.area}` : "";
    const realText = pl.real_life ? ` Inspirado em: ${pl.real_life}.` : "";
    const pin = {
      slug,
      titlePt: rawName.slice(0, 175),
      titleEn: rawName.slice(0, 175),
      descriptionPt: `Local catalogado em Leonida${areaText}.${realText}`.trim(),
      howToReachPt: `Coordenadas em Leonida: X: ${x}, Y: ${y}${pl.area ? ` (${pl.area})` : ""}.`,
      floridaRefPt: pl.real_life || undefined,
      categorySlug,
      regionSlug,
      neighborhoodSlug: nb?.slug || null,
      x,
      y,
      elevationHint: "ground",
      verified: true,
      isTrackable: trackableBySlug.get(categorySlug) ?? false,
      isMissable: false,
      sourceExternalId: pl.id ? `gtadb-place:${pl.id}` : `gtadb-place:${seq}`,
      screenshotUrl: null,
      gamePhotoUrl: null,
      realPhotoUrl: null,
    };
    finalPins.push(pin);
    addSpatialPin(pin);
    addedFromPlaces += 1;
  }

  fs.writeFileSync(
    path.join(configDir, "pins.seed.json"),
    JSON.stringify({ version: "3.0.0", pins: finalPins }, null, 2) + "\n"
  );

  console.log(
    `Pins sync complete: ${initialCount} curated + ${addedFromLocations} locations + ${addedFromPlaces} places = ${finalPins.length} total pins!`
  );
  console.log(
    `Trackable pins: ${finalPins.filter((p) => p.isTrackable).length}, Non-trackable POIs: ${finalPins.filter((p) => !p.isTrackable).length}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
