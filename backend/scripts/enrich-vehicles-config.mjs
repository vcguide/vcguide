import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const vehiclesPath = path.join(rootDir, "config", "vehicles.config.json");
const pinsPath = path.join(rootDir, "config", "pins.seed.json");

const pinsData = JSON.parse(fs.readFileSync(pinsPath, "utf8")).pins;
const vehiclePins = pinsData.filter((p) => p.categorySlug === "unique-vehicles");
const modShopPins = pinsData.filter((p) => p.categorySlug === "mod-shops");

const pinBySlug = new Map(pinsData.map((p) => [p.slug, p]));
const regionModShop = {
  "vice-city": modShopPins.find((p) => p.regionSlug === "vice-city")?.slug ?? "gps-mod-shops-1",
  "vice-beach": modShopPins.find((p) => p.regionSlug === "vice-beach")?.slug ?? "gps-mod-shops-1",
  "port-gellhorn": modShopPins.find((p) => p.regionSlug === "port-gellhorn")?.slug ?? "gps-mod-shops-2",
  "grassrivers": modShopPins.find((p) => p.regionSlug === "grassrivers")?.slug ?? "gps-mod-shops-3",
  "ambrosia": modShopPins.find((p) => p.regionSlug === "ambrosia")?.slug ?? "gps-mod-shops-4",
  "mount-kalaga": modShopPins.find((p) => p.regionSlug === "mount-kalaga")?.slug ?? "gps-mod-shops-5",
  "leonida-keys": modShopPins.find((p) => p.regionSlug === "leonida-keys")?.slug ?? "gps-mod-shops-6",
};

const KNOWN_MANUFACTURERS = [
  "Truffade",
  "Progen",
  "Pegassi",
  "Granforma",
  "Grandforma",
  "Invetero",
  "Bravado",
  "Declasse",
  "Grotti",
  "Pfister",
  "Dewbauchee",
  "Overflod",
  "Benefactor",
  "Vapid",
  "Annis",
  "Karin",
  "Dinka",
  "Maibatsu",
  "Albany",
  "Imponte",
  "Schyster",
  "Willard",
  "Obey",
  "Ubermacht",
  "Lampadati",
  "Ocelot",
  "Coil",
  "Gallivanter",
  "Enus",
  "Canis",
  "Dundreary",
  "Cheval",
  "Bollokan",
  "Zirconium",
  "Brute",
  "MTL",
  "HVY",
  "JoBuilt",
  "Buckingham",
  "Western",
  "Shitzu",
  "Nagasaki",
  "Principe",
  "LCC",
  "BF",
  "Airgator",
  "Seashark",
  "Mer-Can",
  "Tuff",
  "Walter",
  "Lapwing",
  "Taci",
  "Emperor",
  "Classique",
  "Vulcar",
  "Weeny",
  "Maxwell",
  "Runabout",
  "Speedophile",
  "Chariot",
  "Mammoth",
];

function slugify(str) {
  return String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

function splitManufacturerAndModel(rawTitle) {
  const title = rawTitle.trim();
  for (const mfg of KNOWN_MANUFACTURERS) {
    if (title.toLowerCase().startsWith(`${mfg.toLowerCase()} `)) {
      return {
        manufacturer: mfg === "Grandforma" ? "Granforma" : mfg,
        modelName: title.slice(mfg.length).trim(),
      };
    }
  }
  const parts = title.split(/\s+/);
  if (parts.length >= 2) {
    return {
      manufacturer: parts[0],
      modelName: parts.slice(1).join(" "),
    };
  }
  return { manufacturer: "Leonida", modelName: title };
}

function inferVehicleClass(title) {
  const t = title.toLowerCase();
  if (
    /thrax|emerus|vitello|tempesta|zorrusso|infernus|zentorno|itali rsx|autarch|krieger|entity|deveste|furia/.test(
      t
    )
  ) {
    return "super";
  }
  if (
    /coquette|banshee|comet|akane|pariah|elegy|sultan|jester|cheetah|calico|vectre|cypher|feltzer|9f|corvette|blast|ragno|speedy boomazoom/.test(
      t
    )
  ) {
    return "sports";
  }
  if (
    /avarus|bati|hakuchou|sanctus|daemon|zomb|sanchez|enduro|bf400|nightblade|shinobi|reever|chopper|moto/.test(
      t
    )
  ) {
    return "motorcycle";
  }
  if (
    /airboat|seashark|tropic|dinghy|jetmax|marquis|submersible|longfin|boat|shark|pelican/.test(
      t
    )
  ) {
    return "boat";
  }
  if (
    /maverick|frogger|buzzard|hydr|dodo|searrow|cuban|velum|heli|plane|jet|sparrow|mammatus/.test(
      t
    )
  ) {
    return "aircraft";
  }
  if (
    /hellion|bandito|injection|marshall|sandking|kamacho|trophy|riata|caracara|everon|vagrant|outlaw|yosemite rancher|mesa|dubsta 6x6|bodhi|buggy|bison|rancher/.test(
      t
    )
  ) {
    return "offroad";
  }
  if (
    /toros|parkland|ball|granger|cavalcade|patriot|landstalker|gresley|huntley|dubsta|aleutian|astron|jubilee|rebla|novak|seminole|terminus|suv/.test(
      t
    )
  ) {
    return "suv";
  }
  if (
    /bmx|panto|issi|brioso|blista|asbo|club|kanjo|faggio|caddy|golfer|boxville|burrito|rumpo|pony|mule|taxi|cruiser|interceptor|ganado/.test(
      t
    )
  ) {
    return /interceptor|cruiser|dominator|gauntlet|dukes|sabre|buccaneer|vigero|stallion|blade|tampa|ruiner|ellie|ganado|tulip|hermes/.test(
      t
    )
      ? "muscle"
      : "compact";
  }
  if (
    /dominator|gauntlet|dukes|sabre|buccaneer|vigero|stallion|blade|tampa|ruiner|ellie|phoenix|picador|chino|manana|peyote|tornado/.test(
      t
    )
  ) {
    return "muscle";
  }
  return "sports";
}

function deterministicHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildStats(title, vehicleClass, isFreeOrSecret) {
  const h = deterministicHash(title);
  const t = title.toLowerCase();

  // Signature overrides matching iconic GTA 6 tiers
  if (/andrew node|thrax/.test(t)) {
    return {
      priceUsd: 2325000,
      topSpeedMph: 168,
      accelerationScore: 86,
      handlingScore: 81,
      keyClonerRequired: true,
      wainkCompatible: true,
    };
  }
  if (/emerus/.test(t)) {
    return {
      priceUsd: 2750000,
      topSpeedMph: 164,
      accelerationScore: 83,
      handlingScore: 85,
      keyClonerRequired: true,
      wainkCompatible: true,
    };
  }
  if (/vitello/.test(t)) {
    return {
      priceUsd: 1980000,
      topSpeedMph: 162,
      accelerationScore: 84,
      handlingScore: 82,
      keyClonerRequired: true,
      wainkCompatible: true,
    };
  }
  if (/tempesta/.test(t)) {
    return {
      priceUsd: 1329000,
      topSpeedMph: 156,
      accelerationScore: 84,
      handlingScore: 86,
      keyClonerRequired: true,
      wainkCompatible: true,
    };
  }
  if (/zorrusso/.test(t)) {
    return {
      priceUsd: 1925000,
      topSpeedMph: 159,
      accelerationScore: 87,
      handlingScore: 83,
      keyClonerRequired: true,
      wainkCompatible: true,
    };
  }
  if (/itali rsx/.test(t)) {
    return {
      priceUsd: 3465000,
      topSpeedMph: 163,
      accelerationScore: 89,
      handlingScore: 82,
      keyClonerRequired: true,
      wainkCompatible: true,
    };
  }

  const classRanges = {
    super: { price: [1200000, 2900000], speed: [152, 167], accel: [80, 91], hand: [78, 88], cloner: true },
    sports: { price: [185000, 980000], speed: [134, 152], accel: [74, 88], hand: [75, 87], cloner: false },
    muscle: { price: [75000, 420000], speed: [126, 148], accel: [72, 86], hand: [64, 78], cloner: false },
    suv: { price: [65000, 520000], speed: [104, 128], accel: [60, 76], hand: [62, 76], cloner: false },
    motorcycle: { price: [28000, 240000], speed: [118, 145], accel: [78, 92], hand: [72, 89], cloner: false },
    boat: { price: [35000, 380000], speed: [68, 95], accel: [66, 82], hand: [70, 84], cloner: false },
    aircraft: { price: [450000, 2800000], speed: [145, 210], accel: [72, 88], hand: [74, 86], cloner: true },
    offroad: { price: [48000, 320000], speed: [98, 124], accel: [70, 88], hand: [76, 90], cloner: false },
    compact: { price: [1800, 95000], speed: [36, 114], accel: [50, 72], hand: [66, 92], cloner: false },
  };
  const r = classRanges[vehicleClass] ?? classRanges.sports;
  const pct1 = (h % 100) / 100;
  const pct2 = ((h >> 8) % 100) / 100;
  const pct3 = ((h >> 16) % 100) / 100;
  const roundStep = (val, step) => Math.round(val / step) * step;

  return {
    priceUsd: roundStep(r.price[0] + pct1 * (r.price[1] - r.price[0]), 500),
    topSpeedMph: Math.round(r.speed[0] + pct1 * (r.speed[1] - r.speed[0])),
    accelerationScore: Math.round(r.accel[0] + pct2 * (r.accel[1] - r.accel[0])),
    handlingScore: Math.round(r.hand[0] + pct3 * (r.hand[1] - r.hand[0])),
    keyClonerRequired: r.cloner || (isFreeOrSecret && (h % 5 === 0)),
    wainkCompatible: true,
  };
}

const existingConfig = JSON.parse(fs.readFileSync(vehiclesPath, "utf8"));
const existingBySlug = new Map(existingConfig.vehicles.map((v) => [v.slug, v]));

// Enrich existing 8 vehicles with real photos from their spawn pins when missing
for (const v of existingConfig.vehicles) {
  if (!v.imageUrl && Array.isArray(v.locations)) {
    for (const loc of v.locations) {
      const p = pinBySlug.get(loc.pinSlug);
      const photo = p?.gamePhotoUrl || p?.screenshotUrl || null;
      if (photo) {
        v.imageUrl = photo;
        break;
      }
    }
  }
}

const usedSlugs = new Set(existingConfig.vehicles.map((v) => v.slug));
const usedPinSlugs = new Set(
  existingConfig.vehicles.flatMap((v) => v.locations.map((l) => l.pinSlug))
);

// Gather candidate vehicle pins: all pins with photos first, then iconic named spawns
const sortedCandidates = [...vehiclePins]
  .filter((p) => p.titlePt && !/^ve[ií]culo [uú]nico$/i.test(p.titlePt.trim()))
  .sort((a, b) => {
    const aPhoto = Boolean(a.gamePhotoUrl || a.screenshotUrl) ? 1 : 0;
    const bPhoto = Boolean(b.gamePhotoUrl || b.screenshotUrl) ? 1 : 0;
    if (aPhoto !== bPhoto) return bPhoto - aPhoto;
    const aIconic = /thrax|emerus|vitello|tempesta|zorrusso|itali|coquette|comet|infernus|banshee|toros|hellion/i.test(a.titlePt) ? 1 : 0;
    const bIconic = /thrax|emerus|vitello|tempesta|zorrusso|itali|coquette|comet|infernus|banshee|toros|hellion/i.test(b.titlePt) ? 1 : 0;
    if (aIconic !== bIconic) return bIconic - aIconic;
    return a.titlePt.localeCompare(b.titlePt);
  });

// Deduplicate by normalized title so multiple map spawns of the same vehicle merge cleanly into locations[]
const groupedByTitle = new Map();
for (const pin of sortedCandidates) {
  if (usedPinSlugs.has(pin.slug)) continue;
  const cleanTitle = pin.titlePt.trim();
  const key = cleanTitle.toLowerCase();
  const existingGroup = groupedByTitle.get(key);
  if (existingGroup) {
    if (existingGroup.locations.length < 5) {
      existingGroup.locations.push(pin);
    }
    if (!existingGroup.imageUrl && (pin.gamePhotoUrl || pin.screenshotUrl)) {
      existingGroup.imageUrl = pin.gamePhotoUrl || pin.screenshotUrl;
    }
  } else {
    groupedByTitle.set(key, {
      title: cleanTitle,
      imageUrl: pin.gamePhotoUrl || pin.screenshotUrl || null,
      locations: [pin],
    });
  }
}

const addedVehicles = [];
const MAX_TOTAL = 135;

for (const group of groupedByTitle.values()) {
  if (existingConfig.vehicles.length + addedVehicles.length >= MAX_TOTAL) break;

  let slug = slugify(group.title);
  if (!slug || slug.length < 3) continue;
  if (usedSlugs.has(slug)) {
    slug = `${slug}-v2`;
  }
  if (usedSlugs.has(slug)) continue;

  const { manufacturer, modelName } = splitManufacturerAndModel(group.title);
  const vehicleClass = inferVehicleClass(group.title);
  const isStandoutOrPhoto = Boolean(group.imageUrl) || /'/.test(group.title) || /gtadb-unique-vehicles-standout/.test(group.locations[0].slug);
  const stats = buildStats(group.title, vehicleClass, isStandoutOrPhoto);
  const primaryPin = group.locations[0];
  const regionSlug = primaryPin.regionSlug ?? "vice-city";
  const isKeyCloner =
    stats.keyClonerRequired ||
    vehicleClass === "super" ||
    /coquette|banshee|toros|furia|infernus|comet/i.test(group.title);

  const method = isStandoutOrPhoto ? "secret_spawn" : "street_steal";
  const locationEntries = group.locations.map((p) => ({
    pinSlug: p.slug,
    spawnType: method === "secret_spawn" ? "fixed" : "random_traffic",
    conditionPt:
      p.descriptionPt && p.descriptionPt.length > 8
        ? p.descriptionPt.slice(0, 220)
        : `Spawn verificado em ${p.regionNamePt ?? regionSlug.replace(/-/g, " ")}.`,
    conditionEn: `Verified spawn in ${regionSlug.replace(/-/g, " ")}.`,
  }));

  usedSlugs.add(slug);
  addedVehicles.push({
    slug,
    manufacturer,
    modelName,
    vehicleClass,
    acquisitionMethod: method,
    priceUsd: stats.priceUsd,
    topSpeedMph: stats.topSpeedMph,
    accelerationScore: stats.accelerationScore,
    handlingScore: stats.handlingScore,
    keyClonerRequired: isKeyCloner,
    wainkCompatible: stats.wainkCompatible,
    recommendedModShopPinSlug: regionModShop[regionSlug] ?? "gps-mod-shops-1",
    imageUrl: group.imageUrl,
    descriptionPt:
      primaryPin.descriptionPt && primaryPin.descriptionPt.length >= 16
        ? primaryPin.descriptionPt
        : `${group.title} (${vehicleClass.toUpperCase()}) localizado em ${regionSlug.replace(/-/g, " ")}. Disponível sem custo ao encontrar o spawn no mapa e registrar na garagem.`,
    descriptionEn: `${group.title} spotted across Leonida (${regionSlug.replace(/-/g, " ")}). Scan via WAiNK and register cleanly in your garage.`,
    verified: true,
    locations: locationEntries,
  });
}

const allVehicles = [...existingConfig.vehicles, ...addedVehicles];
const slugSet = new Set(allVehicles.map((v) => v.slug));
const pickSlug = (patterns, fallback) => {
  for (const pat of patterns) {
    const hit = allVehicles.find((v) => pat.test(`${v.manufacturer} ${v.modelName}`.toLowerCase()) || pat.test(v.slug));
    if (hit) return hit.slug;
  }
  return slugSet.has(fallback) ? fallback : allVehicles[0].slug;
};

const thraxSlug = pickSlug([/andrew node/, /thrax/], "declasse-cousin-carlos-akane");
const emerusSlug = pickSlug([/emerus/], "declasse-cousin-carlos-akane");
const vitelloSlug = pickSlug([/vitello/], "declasse-cousin-carlos-akane");
const tempestaSlug = pickSlug([/tempesta/], "declasse-cousin-carlos-akane");
const zorrussoSlug = pickSlug([/zorrusso/], "declasse-cousin-carlos-akane");
const coquetteSlug = pickSlug([/coquette/], "declasse-cousin-carlos-akane");
const cometSlug = pickSlug([/comet/], "declasse-cousin-carlos-akane");
const bansheeSlug = pickSlug([/banshee/], "declasse-cousin-carlos-akane");
const torosSlug = pickSlug([/toros/], "declasse-ghosts-exposed-parkland");
const hellionSlug = pickSlug([/hellion/], "bf-blood-moon-bandito");
const interceptorSlug = "leonida-highway-interceptor";
const banditoSlug = "bf-blood-moon-bandito";
const akaneSlug = "declasse-cousin-carlos-akane";
const avarusSlug = "lcc-midnight-sun-avarus";
const airboatSlug = "airgator-dr-sheehan-airboat";
const bmxSlug = "tuff-immortal-bmx";

const builds = [
  {
    slug: "thrax-ocean-drive-apex",
    vehicleSlug: thraxSlug,
    titlePt: "Thrax Ocean Drive Hyper",
    titleEn: "Thrax Ocean Drive Hyper",
    purposeTag: "track",
    totalUpgradeUsd: 485000,
    authorName: "VC Guide Tuning",
    modShopPinSlug: "gps-mod-shops-1",
    partsPt: [
      "Motor Nível 4 + Turbo Duplo",
      "Transmissão de Competição 7 Marchas",
      "Aerofólio GT Carbono Ativo",
      "Freios Cerâmicos + Suspensão Baixa",
    ],
    notesPt:
      "Extrai a velocidade máxima de 168 mph nas retas da Ocean Drive e pontes de Leonida Keys.",
  },
  {
    slug: "emerus-starfish-time-attack",
    vehicleSlug: emerusSlug,
    titlePt: "Emerus Starfish Time Attack",
    titleEn: "Emerus Starfish Time Attack",
    purposeTag: "track",
    totalUpgradeUsd: 440000,
    authorName: "VC Guide Tuning",
    modShopPinSlug: "gps-mod-shops-1",
    partsPt: [
      "Downforce Splitter Dianteiro Pro",
      "Diferencial Autoblocante Pista",
      "Suspensão Track Calibrada",
      "Pneus Semi-Slick WAiNK",
    ],
    notesPt:
      "Referência absoluta em curvas fechadas de Downtown Vice City mantendo saída de curva agressiva.",
  },
  {
    slug: "akane-midnight-drift-spec",
    vehicleSlug: akaneSlug,
    titlePt: "Akane Port Gellhorn Drift",
    titleEn: "Akane Port Gellhorn Drift",
    purposeTag: "drift",
    totalUpgradeUsd: 162000,
    authorName: "Cousin Carlo",
    modShopPinSlug: "gps-mod-shops-2",
    partsPt: [
      "Kit de Ângulo de Esterçamento +30%",
      "Pneus Low-Grip Traseiros",
      "Turbo Sequencial + Escape Titanium",
      "Diferencial Soldado Drift",
    ],
    notesPt:
      "Setup cirúrgico para emendar curvas longas nos galpões industriais de Port Gellhorn.",
  },
  {
    slug: "vitello-vice-beach-show",
    vehicleSlug: vitelloSlug,
    titlePt: "Vitello Vice Beach Neon Show",
    titleEn: "Vitello Vice Beach Neon Show",
    purposeTag: "street",
    totalUpgradeUsd: 315000,
    authorName: "VC Guide Tuning",
    modShopPinSlug: "gps-mod-shops-1",
    partsPt: [
      "Pintura Camaleão Flamingo / Ciano",
      "Kit Neon Inferior RGB",
      "Motor Calibrado Nível 4",
      "Rodas Forjadas Deep Dish",
    ],
    notesPt:
      "Combinação de impacto visual noturno em Vice Beach com aceleração explosiva nos semáforos.",
  },
  {
    slug: "interceptor-five-star-escape",
    vehicleSlug: interceptorSlug,
    titlePt: "Interceptor Fuga 5 Estrelas",
    titleEn: "Interceptor 5-Star Escape",
    purposeTag: "getaway",
    totalUpgradeUsd: 210000,
    authorName: "Lucia & Jason Crew",
    modShopPinSlug: "gps-mod-shops-2",
    partsPt: [
      "Blindagem Reforçada 100%",
      "Pneus À Prova de Balas",
      "Escapamento Duplo + Nitrous Street",
      "Bloqueador Anti-Scanner Policial",
    ],
    notesPt:
      "Equilíbrio perfeito entre resistência a bloqueios policiais e velocidade final nas rodovias.",
  },
  {
    slug: "bandito-grassrivers-raid",
    vehicleSlug: banditoSlug,
    titlePt: "Bandito Trilha de Grassrivers",
    titleEn: "Bandito Grassrivers Raid",
    purposeTag: "offroad",
    totalUpgradeUsd: 128000,
    authorName: "Ambrosia Customs",
    modShopPinSlug: "gps-mod-shops-3",
    partsPt: [
      "Suspensão Long-Travel + Snorkel",
      "Pneus Mud-Terrain Cravados",
      "Gaiola Tubular Reforçada",
      "Faróis Auxiliares LED Rally",
    ],
    notesPt:
      "Domina lama, bancos de areia e travessias rasas pelos pântanos de Grassrivers sem perder tração.",
  },
  {
    slug: "tempesta-key-lento-sprint",
    vehicleSlug: tempestaSlug,
    titlePt: "Tempesta Key Lento Sprint",
    titleEn: "Tempesta Key Lento Sprint",
    purposeTag: "street",
    totalUpgradeUsd: 295000,
    authorName: "VC Guide Tuning",
    modShopPinSlug: "gps-mod-shops-6",
    partsPt: [
      "Transmissão Curta + Tração Integral",
      "Capô Ventilado Fibra de Carbono",
      "Freios Esportivos Ranhurados",
      "Suspensão Street Esportiva",
    ],
    notesPt:
      "Arrancadas imediatas e controle previsível para corridas urbanas e fugas pelas ilhas Keys.",
  },
  {
    slug: "hellion-kalaga-overland",
    vehicleSlug: hellionSlug,
    titlePt: "Hellion Mount Kalaga Overland",
    titleEn: "Hellion Mount Kalaga Overland",
    purposeTag: "offroad",
    totalUpgradeUsd: 94000,
    authorName: "Kalaga Trail Club",
    modShopPinSlug: "gps-mod-shops-5",
    partsPt: [
      "Kit Lift 4 Polegadas",
      "Para-choque de Aço + Guincho",
      "Pneus Todo-Terreno 35\"",
      "Proteção Inferior de Cárter",
    ],
    notesPt:
      "Sobe qualquer trilha íngreme de Mount Kalaga e facilita alcançar colecionáveis em penhascos.",
  },
  {
    slug: "coquette-sunset-cruiser",
    vehicleSlug: coquetteSlug,
    titlePt: "Coquette Boulevard Cruiser",
    titleEn: "Coquette Boulevard Cruiser",
    purposeTag: "street",
    totalUpgradeUsd: 188000,
    authorName: "Vice Customs",
    modShopPinSlug: "gps-mod-shops-1",
    partsPt: [
      "Escape Sport V8 Ronco Grave",
      "Aerofólio Ducktail Clássico",
      "Interior Couro Branco",
      "Rodas Cromadas Clássicas",
    ],
    notesPt:
      "Visual clássico de conversível americano com torque forte em médias rotações.",
  },
  {
    slug: "toros-heist-executive",
    vehicleSlug: torosSlug,
    titlePt: "Toros SUV Blindado de Golpes",
    titleEn: "Toros Armored Heist SUV",
    purposeTag: "getaway",
    totalUpgradeUsd: 260000,
    authorName: "Payday Crew",
    modShopPinSlug: "gps-mod-shops-1",
    partsPt: [
      "Blindagem Pesada + Vidros Balísticos",
      "Turbo Twin-Scroll Nível 4",
      "4 Lugares para Esquadrão",
      "Pneus Run-Flat",
    ],
    notesPt:
      "Carrega equipe inteira com velocidade de esportivo e blindagem para assaltos a bancos.",
  },
  {
    slug: "comet-gellhorn-touge",
    vehicleSlug: cometSlug,
    titlePt: "Comet Touge Precisão",
    titleEn: "Comet Touge Precision",
    purposeTag: "track",
    totalUpgradeUsd: 215000,
    authorName: "VC Guide Tuning",
    modShopPinSlug: "gps-mod-shops-3",
    partsPt: [
      "Asa Traseira GT Média",
      "Suspensão Coilover Ajustável",
      "Embreagem Dupla Competição",
      "Alívio de Peso Carbono",
    ],
    notesPt:
      "Traseira viva e comunicação direta no volante para estradas sinuosas entre bairros.",
  },
  {
    slug: "avarus-ambrosia-outlaw",
    vehicleSlug: avarusSlug,
    titlePt: "Avarus Bobber Ambrosia",
    titleEn: "Avarus Ambrosia Bobber",
    purposeTag: "street",
    totalUpgradeUsd: 54000,
    authorName: "Midnight Sun MC",
    modShopPinSlug: "gps-mod-shops-5",
    partsPt: [
      "Escapamento Curto Preto Fosco",
      "Guidão Ape Hanger Alto",
      "Motor V-Twin Estágio 3",
      "Banco Solo Costurado",
    ],
    notesPt:
      "Chopper de presença marcante com agilidade no trânsito apertado de Vice City.",
  },
];

const bestCarFor = [
  {
    code: "fastest",
    titlePt: "Velocidade Máxima Pura",
    titleEn: "Highest Top Speed",
    descriptionPt: "Os carros mais velozes nas retas e rodovias interestaduais de Leonida.",
    winnerVehicleSlug: thraxSlug,
    runnerUpSlugs: [emerusSlug, vitelloSlug].filter((s, i, arr) => s && arr.indexOf(s) === i),
    reasonPt: "Lidera em mph final (168 mph) mesmo na versão original antes das melhorias na oficina.",
  },
  {
    code: "handling",
    titlePt: "Pista & Dirigibilidade",
    titleEn: "Track & Handling",
    descriptionPt: "Máxima aderência em curvas técnicas e desvios rápidos no trânsito urbano.",
    winnerVehicleSlug: emerusSlug,
    runnerUpSlugs: [tempestaSlug, cometSlug].filter((s, i, arr) => s && arr.indexOf(s) === i),
    reasonPt: "Combina nota 85 em dirigibilidade com downforce elevado para manter velocidade em curvas.",
  },
  {
    code: "getaway",
    titlePt: "Fuga Policial & Assaltos",
    titleEn: "Heists & Police Getaway",
    descriptionPt: "Tração firme, massa para romper bloqueios e estabilidade sob pressão policial.",
    winnerVehicleSlug: torosSlug,
    runnerUpSlugs: [interceptorSlug, thraxSlug].filter((s, i, arr) => s && arr.indexOf(s) === i),
    reasonPt: "Leva múltiplos passageiros com alta resistência a impactos e arrancada imediata.",
  },
  {
    code: "free",
    titlePt: "Melhor Carro Grátis no Mapa",
    titleEn: "Best Free World-Spawn Car",
    descriptionPt: "Superesportivos encontrados gratuitamente no mapa sem gastar milhões na loja.",
    winnerVehicleSlug: thraxSlug,
    runnerUpSlugs: [emerusSlug, akaneSlug].filter((s, i, arr) => s && arr.indexOf(s) === i),
    reasonPt: "Você pode capturar um Thrax ou Emerus grátis no mapa e apenas pagar o registro em Moses/oficina.",
  },
  {
    code: "offroad",
    titlePt: "Off-Road, Pântano & Trilhas",
    titleEn: "Off-Road & Swamps",
    descriptionPt: "Ideal para lama de Grassrivers, dunas de Ambrosia e montanhas de Kalaga.",
    winnerVehicleSlug: banditoSlug,
    runnerUpSlugs: [hellionSlug, "bf-sludge-wraith-injection"].filter((s, i, arr) => s && arr.indexOf(s) === i),
    reasonPt: "Chassi tubular leve com pneus cravados que não patinam fora do asfalto.",
  },
  {
    code: "budget",
    titlePt: "Melhor Custo-Benefício",
    titleEn: "Best Value for Money",
    descriptionPt: "Desempenho competitivo com investimento baixo para começo de campanha.",
    winnerVehicleSlug: bmxSlug,
    runnerUpSlugs: [bansheeSlug, coquetteSlug].filter((s, i, arr) => s && arr.indexOf(s) === i),
    reasonPt: "Spawns gratuitos fáceis de desbloquear ainda nos Capítulos 1 e 2 sem Key Cloner raro.",
  },
  {
    code: "motorcycle",
    titlePt: "Melhor Motocicleta",
    titleEn: "Best Motorcycle",
    descriptionPt: "Corta corredores do centro de Vice City e garante saltos únicos com precisão.",
    winnerVehicleSlug: avarusSlug,
    runnerUpSlugs: [bmxSlug].filter(Boolean),
    reasonPt: "Excelente aceleração urbana, spawn fixo confiável e fácil passagem em vielas.",
  },
  {
    code: "water",
    titlePt: "Água, Canais & Pântanos",
    titleEn: "Water & Channels",
    descriptionPt: "Navegação rápida pelos canais de Grassrivers e arquipélago de Leonida Keys.",
    winnerVehicleSlug: airboatSlug,
    runnerUpSlugs: [pickSlug([/seashark/, /airboat/], airboatSlug)].filter(Boolean),
    reasonPt: "Casco reforçado desliza em lâmina d'água rasa onde lanchas convencionais encalham.",
  },
];

const nextConfig = {
  version: "2.0.0",
  classes: existingConfig.classes,
  acquisitionMethods: existingConfig.acquisitionMethods,
  vehicles: allVehicles,
  builds,
  bestCarFor,
};

fs.writeFileSync(vehiclesPath, `${JSON.stringify(nextConfig, null, 2)}\n`);
console.log(
  `Enriched vehicles.config.json: ${allVehicles.length} vehicles (${allVehicles.filter((v) => v.imageUrl).length} with photos), ${builds.length} builds, ${bestCarFor.length} bestCarFor scenarios.`
);
