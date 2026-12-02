import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SEED_PATH = path.join(ROOT, "config", "pins.seed.json");
const CATS_PATH = path.join(ROOT, "config", "categories.config.json");
const NBH_PATH = path.join(ROOT, "config", "neighborhoods.config.json");
const REGIONS_PATH = path.join(ROOT, "config", "regions.config.json");

const seed = JSON.parse(fs.readFileSync(SEED_PATH, "utf8"));
const categories = JSON.parse(fs.readFileSync(CATS_PATH, "utf8")).categories;
const neighborhoods = JSON.parse(fs.readFileSync(NBH_PATH, "utf8")).neighborhoods;
const regions = JSON.parse(fs.readFileSync(REGIONS_PATH, "utf8")).regions;

const catBySlug = new Map(categories.map((c) => [c.slug, c]));
const nbhBySlug = new Map(neighborhoods.map((n) => [n.slug, n]));
const regionBySlug = new Map(regions.map((r) => [r.slug, r]));

const GENERIC_TITLES_SET = new Set([
  "randy’s wish list vehicle",
  "randy's wish list vehicle",
  "veículo único",
  "unique vehicle",
  "variante de arma única",
  "unique weapon variant",
  "missão principal",
  "main mission",
  "missão opcional",
  "optional mission",
  "operação de gangue",
  "gang operation",
  "evento aleatório",
  "random event",
  "referência do mundo real",
  "real-world reference",
  "real world reference",
  "nota do mapa",
  "map note",
  "source map note",
  "ponto de meditação",
  "meditation spot",
  "fliperama",
  "arcade game",
  "corrida",
  "race",
  "easter egg",
  "esconderijo",
  "safehouse",
  "garage",
  "garagem",
  "landmark",
  "liquor store",
  "train station",
  "bar",
  "cafe",
  "café",
  "safe",
  "cofre",
  "livro",
  "book",
  "revista",
  "magazine",
  "towable atm",
  "street food vendor",
  "scoop container",
  "scoop containers",
  "yellow loot box",
  "yellow loot boxes",
  "parking lot",
  "flamingo",
  "meteorito",
  "meteorite",
  "bus stop",
  "collectible card",
  "carta colecionável",
  "ahol street art",
  "atm",
  "caixa eletrônico",
  "ev charger",
  "carregador elétrico",
  "sem nome",
  "untitled",
  "unknown",
  "desconhecido",
  "ponto de interesse",
  "local",
  "pin",
  "marker",
]);

const CURATED_OVERRIDES = {
  // Exact Randy's Wish List pin reported by user at Gellhorn International Raceway
  "gps-gamersky-918126": {
    titlePt: "Grotti Itali RSX",
    titleEn: "Grotti Itali RSX",
    descriptionPt:
      "Em um reboque neste ponto (Lista de Desejos do Randy). • Localizado em Port Gellhorn.",
  },
  // Safehouses
  "gps-gamersky-915670": {
    titlePt: "Casa Segura de Jason & Lucia — Key Lento",
    titleEn: "Jason & Lucia's Safehouse — Key Lento",
  },
  "gps-gamersky-918050": {
    titlePt: "Motel de Port Gellhorn (Cap. 2)",
    titleEn: "Port Gellhorn Motel Safehouse (Ch. 2)",
  },
  // Garage
  "gps-gamersky-918127": {
    titlePt: "Garagem da Vanessa (Del Rio Blvd)",
    titleEn: "Vanessa's Garage (Del Rio Blvd)",
  },
  // Unique Vehicles
  "gps-gamersky-917821": {
    titlePt: "Nagasaki Sea Sparrow (Mariana County)",
    titleEn: "Nagasaki Sea Sparrow (Mariana County)",
  },
  "gps-gamersky-917837": {
    titlePt: "Veículo no Depósito do Brian (Key Lento)",
    titleEn: "Vehicle by Brian's Lockup (Key Lento)",
  },
  "gps-gamersky-917900": {
    titlePt: "Maibatsu Penumbra FF (Rialto Islands)",
    titleEn: "Maibatsu Penumbra FF (Rialto Islands)",
  },
  "gps-gamersky-918063": {
    titlePt: "Carrinho de Golfe — Sarena's Bargain Store",
    titleEn: "Golf Cart — Sarena's Bargain Store",
  },
  "gps-gamersky-918070": {
    titlePt: "2º Carro do Wyman — '67 Transgressor (Port Gellhorn)",
    titleEn: "Wyman's 2nd Car — '67 Transgressor (Port Gellhorn)",
  },
  "gps-gamersky-918071": {
    titlePt: "1º Carro do Wyman — '67 Transgressor (Prairie Court)",
    titleEn: "Wyman's 1st Car — '67 Transgressor (Prairie Court)",
  },
  "gps-gamersky-918077": {
    titlePt: "Veículo de Garagem — Vice Beach (SW 4th St)",
    titleEn: "Garage Vehicle — Vice Beach (SW 4th St)",
  },
  "gps-gamersky-918078": {
    titlePt: "Veículo Estacionado — Washington Beach",
    titleEn: "Parked Vehicle — Washington Beach",
  },
  "gps-gamersky-918079": {
    titlePt: "Veículo da Mansão Vercetti (Vice Beach)",
    titleEn: "Vercetti Estate Vehicle (Vice Beach)",
  },
  "gps-gamersky-918081": {
    titlePt: "Patinete Elétrico 'Darth Vader' (Mount Kalaga)",
    titleEn: "Darth Vader Mobility Scooter (Mount Kalaga)",
  },
  "gps-gamersky-918111": {
    titlePt: "Carro do Sal (Gellhorn International Raceway)",
    titleEn: "Sal's Car (Gellhorn International Raceway)",
  },
  "gps-gamersky-918151": {
    titlePt: "Aerobarco de Emerald Springs",
    titleEn: "Airboat — Emerald Springs",
  },
  "gps-gamersky-918153": {
    titlePt: "3º Carro do Wyman — '67 Transgressor (Gellhorn Raceway)",
    titleEn: "Wyman's 3rd Car — '67 Transgressor (Gellhorn Raceway)",
  },
  "gps-gamersky-918154": {
    titlePt: "Veículo da Casa do Jogador de VR (Key Lento)",
    titleEn: "VR Gamer's House Vehicle (Key Lento)",
  },
  "gps-gamersky-918155": {
    titlePt: "Carro Rosa da Vanessa (Del Rio Blvd)",
    titleEn: "Vanessa's Pink Car (Del Rio Blvd)",
  },
  // Weapon Variants
  "gps-gamersky-915738": {
    titlePt: "SMS-01 — Gun Nut House (Key Lento)",
    titleEn: "SMS-01 — Gun Nut House (Key Lento)",
  },
  "gps-gamersky-917794": {
    titlePt: "Variante de Arma — Gun Nut House (Key Lento)",
    titleEn: "Unique Weapon — Gun Nut House (Key Lento)",
  },
  "gps-gamersky-917797": {
    titlePt: "Hobo Shotgun (Galpão Marabunta Grande)",
    titleEn: "Hobo Shotgun (Marabunta Grande Warehouse)",
  },
  "gps-gamersky-917801": {
    titlePt: "Revólver Dourado (Gold Revolver — Hamlet)",
    titleEn: "Gold Revolver (Hamlet)",
  },
  "gps-gamersky-917816": {
    titlePt: "Pistola Assassin (Mariana County)",
    titleEn: "Assassin Pistol (Mariana County)",
  },
  "gps-gamersky-917817": {
    titlePt: "Escopeta Lendária (Legendary Shotgun)",
    titleEn: "Legendary Shotgun (Mariana County)",
  },
  "gps-gamersky-917835": {
    titlePt: "Kingfishers Laird 350 (Sniper Lendário)",
    titleEn: "Kingfishers Laird 350 (Legendary Sniper)",
  },
  "gps-gamersky-917855": {
    titlePt: "Fuzil KZ-59 Drug Mule (Naufrágio)",
    titleEn: "Drug Mule KZ-59 (Shipwreck)",
  },
  "gps-gamersky-917856": {
    titlePt: "Fuzil de Assalto KZ-59 (Passarela — Hamlet)",
    titleEn: "KZ-59 Assault Rifle (Hamlet Catwalk)",
  },
  "gps-gamersky-917859": {
    titlePt: "Revólver do Trailer (Sunrise RV Park)",
    titleEn: "Trailer Revolver (Sunrise RV Park)",
  },
  "gps-gamersky-917874": {
    titlePt: "SMG VF5 Crabshack (Experimento Caranguejos)",
    titleEn: "Crabshack VF5 SMG (Unique Variant)",
  },
  "gps-gamersky-917942": {
    titlePt: "Rifle 556 — Stash House (Port Gellhorn)",
    titleEn: "556 Rifle — Stash House (Port Gellhorn)",
  },
  "gps-gamersky-918020": {
    titlePt: "Escopeta 425 — Parlor Apartments (Rockridge)",
    titleEn: "425 Shotgun — Parlor Apartments (Rockridge)",
  },
  "gps-gamersky-918021": {
    titlePt: "Revólver .357 (Sofá Suspenso — Port Gellhorn)",
    titleEn: ".357 Revolver (Hanging Sofa — Port Gellhorn)",
  },
  "gps-gamersky-918022": {
    titlePt: "Revólver .38 (Planador na Árvore — Capri)",
    titleEn: ".38 Revolver (Hanging Glider — Capri)",
  },
  "gps-gamersky-918023": {
    titlePt: "Taco de Beisebol — Bat Batesaurio (Ambrosia)",
    titleEn: "Bat Batesaurio (Ambrosia)",
  },
  "gps-gamersky-918024": {
    titlePt: "Metralhadora da Casa-Arsenal (Watson Bay)",
    titleEn: "Arsenal House LMG (Watson Bay)",
  },
  "gps-gamersky-918025": {
    titlePt: "Rifle 556 Shortcut (Port Gellhorn)",
    titleEn: "556 Shortcut Rifle (Port Gellhorn)",
  },
  "gps-gamersky-918026": {
    titlePt: "Submetralhadora W-10 (Tequesta Guns & Ammo)",
    titleEn: "W-10 SMG (Tequesta Guns & Ammo)",
  },
  "gps-gamersky-918040": {
    titlePt: "SMG Tipo 9 do Conspiracionista (Bunker)",
    titleEn: "Conspiracist Type 9 SMG (Bunker)",
  },
  "gps-gamersky-918041": {
    titlePt: "Lançador H-AT (Bunker Subterrâneo — Vice City)",
    titleEn: "H-AT Launcher (Underground Bunker)",
  },
  "gps-gamersky-918043": {
    titlePt: "Pistola .50 (Casa Trancada — Emerald Springs)",
    titleEn: ".50 Pistol (Locked Door — Emerald Springs)",
  },
  "gps-gamersky-918051": {
    titlePt: "Rifle M306 TMR (Black Eagle Import)",
    titleEn: "M306 TMR Rifle (Black Eagle Import)",
  },
  "gps-gamersky-918066": {
    titlePt: "Revólver do Donnie (Badger R&D Tower)",
    titleEn: "Donnie's Revolver (Badger R&D Tower)",
  },
  "gps-gamersky-918116": {
    titlePt: "Rifle Tático (Barrage Gun Supply)",
    titleEn: "Tactical Rifle (Barrage Gun Supply)",
  },
  // Races
  "gps-gamersky-917913": {
    titlePt: "Corrida — Pista do Pântano (Mariana County)",
    titleEn: "Race — Wetland Track (Mariana County)",
  },
  "gps-gamersky-917914": {
    titlePt: "Corrida — Pista do Aterro (Mariana County)",
    titleEn: "Race — Landfill Track (Mariana County)",
  },
  "gps-gamersky-917915": {
    titlePt: "Corrida Livre — Salton (Vice City)",
    titleEn: "Free Race — Salton (Vice City)",
  },
  "gps-gamersky-917916": {
    titlePt: "Corrida — Circuito do Aeroporto (Salton)",
    titleEn: "Race — Airport Circuit (Salton)",
  },
  "gps-gamersky-917926": {
    titlePt: "Corrida — Circuito de Golfe (Millport)",
    titleEn: "Race — Golf Course Circuit (Millport)",
  },
  // Arcade Games
  "gps-gamersky-915799": {
    titlePt: "Fliperama — Podium Sports (El Joven Blvd)",
    titleEn: "Arcade Cabinet — Podium Sports (El Joven Blvd)",
  },
  "gps-gamersky-915800": {
    titlePt: "Fliperama — Coquina Box (Catalan Blvd)",
    titleEn: "Arcade Cabinet — Coquina Box (Catalan Blvd)",
  },
  "gps-gamersky-915803": {
    titlePt: "Fliperama — The Thirsty Wolf (Ambrosia)",
    titleEn: "Arcade Cabinet — The Thirsty Wolf (Ambrosia)",
  },
  "gps-gamersky-915804": {
    titlePt: "Fliperama — Game Horde (Port Gellhorn)",
    titleEn: "Arcade Cabinet — Game Horde (Port Gellhorn)",
  },
  "gps-gamersky-915806": {
    titlePt: "Fliperama — Downtown (Vice City)",
    titleEn: "Arcade Cabinet — Downtown (Vice City)",
  },
  "gps-gamersky-915807": {
    titlePt: "Fliperama — Ocean Beach (Vice Beach)",
    titleEn: "Arcade Cabinet — Ocean Beach (Vice Beach)",
  },
  "gps-gamersky-915817": {
    titlePt: "Fliperama — The Thirsty Wolf #2 (Ambrosia)",
    titleEn: "Arcade Cabinet — The Thirsty Wolf #2 (Ambrosia)",
  },
  // Landmarks, Clothing, Liquor, Train Station, Short/Numeric Places
  "gps-gamersky-917005": {
    titlePt: "Farol & Cais de Capri",
    titleEn: "Capri Lighthouse & Dock",
  },
  "gps-liquor-stores-6": {
    titlePt: "Loja de Bebidas — Salton (Vice City)",
    titleEn: "Liquor Store — Salton (Vice City)",
  },
  "place-l1916-4785": {
    titlePt: "Estação Ferroviária — Millport",
    titleEn: "Train Station — Millport",
  },
  "place-l2517-4876": {
    titlePt: "Boutique R — Vice Decor District",
    titleEn: "Boutique R — Vice Decor District",
  },
  "place-l1373-4664": {
    titlePt: "Referência Urbana 'P' (SW 4th St)",
    titleEn: "Urban Landmark 'P' (SW 4th St)",
  },
  "place-l1668-4737": {
    titlePt: "Referência Urbana '84' (Stockyard)",
    titleEn: "Urban Landmark '84' (Stockyard)",
  },
};

const SINGULAR_PT_MAP = {
  "bars": "Bar",
  "cafes": "Café",
  "safes": "Cofre",
  "atms": "Caixa Eletrônico",
  "towable-atms": "Caixa Eletrônico Rebocável",
  "ev-chargers": "Carregador Elétrico",
  "street-food": "Comida de Rua",
  "scoop-containers": "Contêiner SCOOP",
  "yellow-loot-boxes": "Caixa Amarela",
  "parking-lots": "Estacionamento",
  "flamingos": "Flamingo",
  "meteorites": "Meteorito",
  "bus-stops": "Ponto de Ônibus",
  "collectible-cards": "Carta Colecionável",
  "street-art": "Arte de Rua (Ahol)",
  "gang-operations": "Operação de Gangue",
  "random-events": "Evento Aleatório",
  "real-world-references": "Referência do Mundo Real",
  "main-missions": "Missão Principal",
  "optional-missions": "Missão Opcional",
  "map-notes": "Nota do Mapa",
  "meditation-spots": "Ponto de Meditação",
  "unique-vehicles": "Veículo Único",
  "easter-eggs": "Easter Egg",
  "books": "Livro",
  "magazines": "Revista",
};

const SINGULAR_EN_MAP = {
  "bars": "Bar",
  "cafes": "Cafe",
  "safes": "Safe",
  "atms": "ATM",
  "towable-atms": "Towable ATM",
  "ev-chargers": "EV Charger",
  "street-food": "Street Food Vendor",
  "scoop-containers": "SCOOP Container",
  "yellow-loot-boxes": "Yellow Loot Box",
  "parking-lots": "Parking Lot",
  "flamingos": "Flamingo",
  "meteorites": "Meteorite Fragment",
  "bus-stops": "Bus Stop",
  "collectible-cards": "Collectible Card",
  "street-art": "Ahol Street Art",
  "gang-operations": "Gang Operation",
  "random-events": "Random Event",
  "real-world-references": "Real-World Reference",
  "main-missions": "Main Mission",
  "optional-missions": "Optional Mission",
  "map-notes": "Map Note",
  "meditation-spots": "Meditation Spot",
  "unique-vehicles": "Unique Vehicle",
  "easter-eggs": "Easter Egg",
  "books": "Book",
  "magazines": "Magazine",
};

function isWeakTitle(title) {
  const t = (title || "").trim();
  if (!t || t.length <= 2) return true;
  if (/^[\d\s#\-_.]+$/.test(t)) return true;
  return GENERIC_TITLES_SET.has(t.toLowerCase());
}

function extractAreaLabel(pin, lang = "pt") {
  const nbh = pin.neighborhoodSlug ? nbhBySlug.get(pin.neighborhoodSlug) : null;
  if (nbh) {
    return lang === "en" && nbh.nameEn ? nbh.nameEn : nbh.namePt;
  }
  const desc = pin.descriptionPt || "";
  const locMatch = /Localizado em ([^.]+)\.|em ([A-Z][^.,•]+) no mapa do GTA 6/i.exec(desc);
  if (locMatch) {
    return (locMatch[1] || locMatch[2]).trim();
  }
  const areaMatch = /Área:\s*([^.•]+)/i.exec(desc);
  if (areaMatch) {
    return areaMatch[1].trim();
  }
  const reg = pin.regionSlug ? regionBySlug.get(pin.regionSlug) : null;
  if (reg) {
    return lang === "en" && reg.nameEn ? reg.nameEn : reg.namePt;
  }
  return "Leonida";
}

function extractDescriptionHint(pin) {
  const d = (pin.descriptionPt || "").trim();
  if (pin.categorySlug === "gang-operations") {
    if (/galpão de cargas/i.test(d)) return "Galpão de Cargas";
    if (/contrabando de charutos/i.test(d)) return "Depósito de Charutos";
    if (/venda de tênis/i.test(d)) return "Esquema de Tênis";
    if (/esconderijo em la perle/i.test(d)) return "Esconderijo La Perle";
    if (/apartamento/i.test(d)) return "Apartamento de Gangue";
  }
  if (pin.categorySlug === "meditation-spots") {
    if (/varanda/i.test(d) || /capítulo 1/i.test(d)) return "Varanda (Cap. 1 — Perdível)";
    if (/banco de areia/i.test(d)) return "Banco de Areia (Capri)";
    if (/torre de vigia/i.test(d)) return "Píer do Pântano";
    if (/acampamento/i.test(d)) return "Acampamento do Rio";
    if (/ferrovia/i.test(d)) return "Morro da Ferrovia";
    if (/fábrica de papel/i.test(d)) return "Fábrica de Papel Abandonada";
    if (/mina no mount kalaga/i.test(d)) return "Mirante da Mina (Mount Kalaga)";
    if (/ring of small stones/i.test(d)) return "Plataforma de Pedras";
  }
  if (pin.categorySlug === "books") {
    if (/recepção do motel/i.test(d)) return "Recepção do Motel";
    if (/balcão do bar/i.test(d)) return "Balcão do Bar";
    if (/brian's office/i.test(d)) return "Escritório do Brian";
  }
  if (pin.categorySlug === "magazines") {
    if (/pequeno pavilhão/i.test(d)) return "Pavilhão (Hostil)";
    if (/mesa de pedra/i.test(d)) return "Revista de Tatuagem (Mesa de Pedra)";
  }
  return null;
}

// Track duplicates among updated generic pins so same area + category gets clean #2, #3 numbering
const generatedCounts = new Map();
let updatedCount = 0;

for (const pin of seed.pins) {
  const curated = CURATED_OVERRIDES[pin.slug];
  if (curated) {
    pin.titlePt = curated.titlePt;
    pin.titleEn = curated.titleEn;
    if (curated.descriptionPt) {
      pin.descriptionPt = curated.descriptionPt;
    }
    updatedCount += 1;
    continue;
  }

  const weakPt = isWeakTitle(pin.titlePt);
  const weakEn = isWeakTitle(pin.titleEn || "");
  if (!weakPt && !weakEn) continue;

  const cat = catBySlug.get(pin.categorySlug);
  const basePt =
    SINGULAR_PT_MAP[pin.categorySlug] ??
    cat?.namePt ??
    pin.categorySlug;
  const baseEn =
    SINGULAR_EN_MAP[pin.categorySlug] ??
    cat?.nameEn ??
    basePt;

  const areaPt = extractAreaLabel(pin, "pt");
  const areaEn = extractAreaLabel(pin, "en");
  const hint = extractDescriptionHint(pin);

  const labelPt = hint
    ? `${basePt} — ${hint}`
    : `${basePt} — ${areaPt}`;
  const labelEn = hint
    ? `${baseEn} — ${hint}`
    : `${baseEn} — ${areaEn}`;

  const dedupeKey = `${pin.categorySlug}::${labelPt}`;
  const nextIndex = (generatedCounts.get(dedupeKey) || 0) + 1;
  generatedCounts.set(dedupeKey, nextIndex);

  const suffix = nextIndex > 1 ? ` #${nextIndex}` : "";
  if (weakPt) {
    pin.titlePt = `${labelPt}${suffix}`;
  }
  if (weakEn) {
    pin.titleEn = `${labelEn}${suffix}`;
  }
  updatedCount += 1;
}

fs.writeFileSync(SEED_PATH, JSON.stringify(seed, null, 2) + "\n", "utf8");
console.log(`Updated ${updatedCount} generic/unnamed pins in config/pins.seed.json.`);
