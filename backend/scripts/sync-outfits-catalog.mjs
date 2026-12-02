import fs from "node:fs";
import path from "node:path";

const repoDir = path.resolve(import.meta.dirname, "../..");
const configDir = path.join(repoDir, "config");
const outfitsImgDir = path.join(repoDir, "frontend", "public", "assets", "outfits");

const BROWSER_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "accept-language": "en-US,en;q=0.9,pt-BR;q=0.8",
};

function decodeEntities(raw) {
  return String(raw || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function normStr(raw) {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function inferSlotCode(name) {
  const n = name.toLowerCase();
  if (/(hat|cap|beanie|helmet|mask|balaclava|bandana|boonie|beret|visor)/.test(n)) return "head";
  if (/(glasses|shades|aviator|goggles|sunglasses)/.test(n)) return "eyewear";
  if (/(jacket|coat|blazer|hoodie|flannel|vest|cardigan|windbreaker|bomber|parka|carrier|armor|poncho)/.test(n)) return "outerwear";
  if (/(pants|jeans|shorts|cargos|skirt|trousers|leggings|joggers|sweatpants|chinos|bikini bottom|board shorts)/.test(n)) return "bottom";
  if (/(shoes|boots|sneakers|heels|loafers|sandals|slides|flip|oxfords|slippers|cleats)/.test(n)) return "footwear";
  if (/(watch|chain|necklace|earring|bracelet|ring|gloves|belt|bag|backpack|holster|tie|scarf)/.test(n)) return "accessory";
  if (/(hair|fade|braid|mullet|beard|mohawk|bun|ponytail)/.test(n)) return "hair";
  if (/(tattoo|ink|sleeve)/.test(n)) return "tattoo";
  return "top";
}

function normalizeStyleTag(vibeRaw) {
  const first = String(vibeRaw || "casual").trim().split(/\s+/)[0]?.toLowerCase() || "casual";
  const map = {
    beach: "beachwear",
    street: "streetwear",
    sport: "sportswear",
    formal: "luxury",
    western: "outback",
    night: "nightlife",
    tactical: "tactical",
    heist: "heist",
    casual: "casual",
    biker: "biker",
    thrift: "thrift",
  };
  return map[first] ?? first.slice(0, 32);
}

function matchStorePinSlug(storeHints, storePins) {
  for (const hint of storeHints) {
    const hNorm = normStr(hint);
    if (!hNorm) continue;
    for (const sp of storePins) {
      if (sp.titleNorm.includes(hNorm) || hNorm.includes(sp.titleNorm)) {
        return sp.slug;
      }
    }
    const tokens = hNorm.split(" ").filter((t) => t.length >= 3);
    if (tokens.length > 0) {
      for (const sp of storePins) {
        if (tokens.every((tok) => sp.titleNorm.includes(tok))) {
          return sp.slug;
        }
      }
    }
  }
  return null;
}

async function downloadInBatches(tasks, concurrency = 12) {
  let idx = 0;
  let downloaded = 0;
  let failed = 0;

  async function worker() {
    while (idx < tasks.length) {
      const current = idx++;
      const task = tasks[current];
      if (!task) break;
      if (fs.existsSync(task.dest) && fs.statSync(task.dest).size > 500) {
        downloaded += 1;
        continue;
      }
      try {
        const res = await fetch(task.url, { headers: BROWSER_HEADERS });
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > 500) {
            fs.writeFileSync(task.dest, buf);
            downloaded += 1;
            continue;
          }
        }
        failed += 1;
      } catch {
        failed += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return { downloaded, failed };
}

async function main() {
  fs.mkdirSync(outfitsImgDir, { recursive: true });

  const fashionPath = path.join(configDir, "fashion.config.json");
  const fashionCfg = JSON.parse(fs.readFileSync(fashionPath, "utf8"));
  const pinsCfg = JSON.parse(
    fs.readFileSync(path.join(configDir, "pins.seed.json"), "utf8")
  );

  const validStoreCategories = new Set([
    "clothing",
    "footwear",
    "salons",
    "tattoos",
    "ammu-nation",
  ]);
  const storePins = pinsCfg.pins
    .filter((p) => validStoreCategories.has(p.categorySlug))
    .map((p) => ({
      slug: p.slug,
      categorySlug: p.categorySlug,
      titleNorm: normStr(p.titleEn || p.titlePt),
    }));

  const defaultStoreByCat = {
    clothing:
      storePins.find((s) => s.categorySlug === "clothing")?.slug ?? "gps-clothing-1",
    footwear:
      storePins.find((s) => s.categorySlug === "footwear")?.slug ?? "gps-footwear-1",
    salons:
      storePins.find((s) => s.categorySlug === "salons")?.slug ?? "gps-salons-1",
    tattoos:
      storePins.find((s) => s.categorySlug === "tattoos")?.slug ?? "gps-tattoos-1",
    tactical:
      storePins.find((s) => s.categorySlug === "ammu-nation")?.slug ??
      storePins.find((s) => s.categorySlug === "clothing")?.slug ??
      "gps-clothing-1",
  };

  console.log("Fetching outfits lookbook from gtatown.com...");
  const [pageHtml, looksJson] = await Promise.all([
    fetch("https://gtatown.com/pt-br/style", { headers: BROWSER_HEADERS }).then((r) =>
      r.text()
    ),
    fetch("https://gtatown.com/data/style-looks/all.json", {
      headers: { ...BROWSER_HEADERS, accept: "application/json" },
    }).then((r) => r.json()),
  ]);

  const combinedHtml = `${pageHtml}\n${looksJson.html || ""}`;
  const liMatches = combinedHtml.match(/<li\s+data-o[\s\S]*?<\/li>/g) || [];
  console.log(`Found ${liMatches.length} raw <li data-o> elements across SSR + JSON.`);

  const existingItemsBySlug = new Map(fashionCfg.items.map((it) => [it.slug, it]));
  const existingOutfitsBySlug = new Map(fashionCfg.outfits.map((o) => [o.slug, o]));

  const parsedBySlug = new Map();
  for (const li of liMatches) {
    const slugMatch = li.match(/data-slug="([^"]+)"/);
    if (!slugMatch) continue;
    const slug = slugMatch[1].trim();
    if (!slug || existingOutfitsBySlug.has(slug) || parsedBySlug.has(slug)) continue;

    const whoRaw = li.match(/data-who="([^"]*)"/)?.[1] ?? "unisex";
    const characterCode =
      whoRaw === "lucia" || whoRaw === "jason" ? whoRaw : "unisex";
    const vibeRaw = li.match(/data-vibe="([^"]*)"/)?.[1] ?? "casual";
    const styleTag = normalizeStyleTag(vibeRaw);
    const totalRaw = Number(li.match(/data-total="(\d+)"/)?.[1] ?? "0");
    const atRaw = li.match(/data-at="([^"]*)"/)?.[1] ?? "";
    const qRaw = li.match(/data-q="([^"]*)"/)?.[1] ?? "";

    const imgMatch = li.match(/<img[^>]+src="([^"]+)"[^>]*alt="([^"]*)"/);
    const srcRel = imgMatch?.[1] ?? `/img/style/o/${slug}-400.webp`;
    const altDesc = decodeEntities(imgMatch?.[2] ?? "");

    const nameMatch = li.match(/<a class="sty-name"[^>]*>([\s\S]*?)<\/a>/);
    const title = decodeEntities(
      nameMatch?.[1]?.replace(/<[^>]+>/g, "") ?? slug.replace(/-/g, " ")
    );
    const creatorMatch = li.match(/class="person-n"[^>]*>([\s\S]*?)<\/a>/);
    const creatorName = decodeEntities(
      creatorMatch?.[1]?.replace(/<[^>]+>/g, "") ?? ""
    );

    const storeHints = atRaw.split(/\s+/).filter(Boolean);
    const matchedPinSlug =
      matchStorePinSlug(storeHints, storePins) ??
      (styleTag === "tactical" || styleTag === "heist"
        ? defaultStoreByCat.tactical
        : defaultStoreByCat.clothing);

    parsedBySlug.set(slug, {
      slug,
      characterCode,
      styleTag,
      totalPriceUsd: Number.isFinite(totalRaw) ? totalRaw : 0,
      title,
      altDesc,
      creatorName,
      qRaw,
      storeHints,
      matchedPinSlug,
      remoteImgUrl: srcRel.startsWith("http")
        ? srcRel
        : `https://gtatown.com${srcRel}`,
    });
  }

  const looksList = [...parsedBySlug.values()];
  console.log(`Unique new looks to download & index: ${looksList.length}`);

  const downloadTasks = looksList.map((look) => ({
    url: look.remoteImgUrl,
    dest: path.join(outfitsImgDir, `${look.slug}.webp`),
  }));
  const dlResult = await downloadInBatches(downloadTasks, 12);
  console.log(
    `Outfit images cached locally: ${dlResult.downloaded} ok, ${dlResult.failed} failed`
  );

  // Assign real matching covers to the 4 curated VC Guide outfits if they had null
  const firstLuciaBeach = looksList.find(
    (l) => l.characterCode === "lucia" && l.styleTag === "beachwear"
  );
  const firstLuciaLuxury = looksList.find(
    (l) => l.characterCode === "lucia" && (l.styleTag === "luxury" || l.styleTag === "nightlife")
  );
  const firstJasonOutback = looksList.find(
    (l) => l.characterCode === "jason" && (l.styleTag === "outback" || l.styleTag === "casual")
  );
  const firstJasonSmart = looksList.find(
    (l) => l.characterCode === "jason" && l.styleTag === "luxury"
  ) ?? looksList.find((l) => l.characterCode === "jason");

  const coverOverrides = new Map([
    ["lucia-vice-beach-sunset", firstLuciaBeach],
    ["lucia-capri-gala", firstLuciaLuxury],
    ["jason-grassrivers-ranger", firstJasonOutback],
    ["jason-vice-undercover", firstJasonSmart],
  ]);

  const curatedOutfits = fashionCfg.outfits.map((o) => {
    if (o.coverImageUrl) return o;
    const matchLook = coverOverrides.get(o.slug);
    const localFile = matchLook
      ? path.join(outfitsImgDir, `${matchLook.slug}.webp`)
      : null;
    return {
      ...o,
      coverImageUrl:
        matchLook && localFile && fs.existsSync(localFile)
          ? `/assets/outfits/${matchLook.slug}.webp`
          : null,
    };
  });

  const newItems = [];
  const newOutfits = [];

  for (let i = 0; i < looksList.length; i += 1) {
    const look = looksList[i];
    const localImgPath = path.join(outfitsImgDir, `${look.slug}.webp`);
    const coverImageUrl = fs.existsSync(localImgPath)
      ? `/assets/outfits/${look.slug}.webp`
      : null;

    // Extract clean piece names from title chunks ("Olive boonie, plate carrier, camo cargos")
    const rawPieces = look.title
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length >= 2)
      .slice(0, 5);
    if (rawPieces.length === 0) {
      rawPieces.push(look.title);
    }

    const avgPrice =
      look.totalPriceUsd > 0
        ? Math.max(5, Math.round(look.totalPriceUsd / rawPieces.length))
        : 45;

    const outfitPieceRefs = [];
    for (let pIdx = 0; pIdx < rawPieces.length; pIdx += 1) {
      const pieceName = rawPieces[pIdx];
      const slotCode = inferSlotCode(pieceName);
      const itemSlug = `gt-${look.slug}-${pIdx + 1}`.slice(0, 140);
      const pinSlugForSlot =
        slotCode === "footwear"
          ? defaultStoreByCat.footwear
          : slotCode === "hair"
            ? defaultStoreByCat.salons
            : slotCode === "tattoo"
              ? defaultStoreByCat.tattoos
              : look.matchedPinSlug;

      if (!existingItemsBySlug.has(itemSlug)) {
        const storeLabel = look.storeHints[pIdx] ?? look.storeHints[0] ?? "Leonida Boutique";
        const newItem = {
          slug: itemSlug,
          storePinSlug: pinSlugForSlot,
          characterCode: look.characterCode,
          slotCode,
          namePt: pieceName.charAt(0).toUpperCase() + pieceName.slice(1),
          nameEn: pieceName.charAt(0).toUpperCase() + pieceName.slice(1),
          brandName: storeLabel
            .replace(/-/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase())
            .slice(0, 80),
          priceUsd: pIdx === rawPieces.length - 1
            ? Math.max(0, look.totalPriceUsd - avgPrice * (rawPieces.length - 1))
            : avgPrice,
          colorNamePt: null,
          colorNameEn: null,
          imageUrl: null,
          unlockRequirementPt: null,
          unlockRequirementEn: null,
          verified: true,
        };
        existingItemsBySlug.set(itemSlug, newItem);
        newItems.push(newItem);
      }

      outfitPieceRefs.push({
        itemSlug,
        slotCode,
        sortOrder: pIdx + 1,
        notesPt: look.creatorName ? `Look por ${look.creatorName}` : null,
        notesEn: look.creatorName ? `Look by ${look.creatorName}` : null,
      });
    }

    const descText =
      look.altDesc ||
      `Visual ${look.styleTag} para ${look.characterCode === "lucia" ? "Lucia" : "Jason"} inspirado no catálogo da comunidade.`;

    newOutfits.push({
      slug: look.slug,
      characterCode: look.characterCode,
      titlePt: look.title.slice(0, 138),
      titleEn: look.title.slice(0, 138),
      descriptionPt: descText.slice(0, 580),
      descriptionEn: descText.slice(0, 580),
      styleTag: look.styleTag,
      totalPriceUsd: look.totalPriceUsd,
      coverImageUrl,
      featured: i < 16,
      verified: true,
      status: "approved",
      items: outfitPieceRefs,
    });
  }

  const nextConfig = {
    ...fashionCfg,
    version: "2.0.0",
    items: [...fashionCfg.items, ...newItems],
    outfits: [...curatedOutfits, ...newOutfits],
  };

  fs.writeFileSync(fashionPath, JSON.stringify(nextConfig, null, 2) + "\n", "utf8");
  console.log(
    `Updated config/fashion.config.json: ${nextConfig.outfits.length} outfits (${newOutfits.length} newly synced), ${nextConfig.items.length} store items.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
