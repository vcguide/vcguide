import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");
const repoDir = path.resolve(rootDir, "..");
const assetsConfigPath = path.join(repoDir, "config", "assets.config.json");
const iconsDir = path.join(rootDir, "public", "assets", "icons");
const officialDir = path.join(iconsDir, "official");

const CUSTOM_RADAR_KEYS = new Set(["parking", "shopping-mall", "qr-code"]);

const assetsConfig = JSON.parse(fs.readFileSync(assetsConfigPath, "utf-8"));

/* 1. Preserve the 3 bespoke radar SVGs by moving them out of official/ */
if (fs.existsSync(officialDir)) {
  for (const key of CUSTOM_RADAR_KEYS) {
    const src = path.join(officialDir, `${key}.svg`);
    const dest = path.join(iconsDir, `${key}.svg`);
    if (fs.existsSync(src)) {
      fs.renameSync(src, dest);
    }
  }
}

/* 2. Upgrade the 98 original Lucide-inspired SVGs into uniform 96x96 radar-blip badges */
for (const [key, entry] of Object.entries(assetsConfig.icons)) {
  const svgPath = path.join(iconsDir, `${key}.svg`);
  if (!fs.existsSync(svgPath)) {
    throw new Error(`Missing original SVG icon for key "${key}": ${svgPath}`);
  }

  if (!CUSTOM_RADAR_KEYS.has(key)) {
    const raw = fs.readFileSync(svgPath, "utf-8");
    if (!raw.includes('viewBox="0 0 96 96"')) {
      const rectFillMatch = raw.match(/<rect[^>]*fill="([^"]+)"/i);
      const fillHex = rectFillMatch?.[1] || entry.colorHex || "#6366f1";
      const groupMatch = raw.match(/<g[^>]*>([\s\S]*?)<\/g>/i);
      let innerSvgBlock = "";
      if (groupMatch) {
        innerSvgBlock = [
          `  <g transform="translate(22, 22) scale(2.1667)">`,
          `    ${groupMatch[1].trim()}`,
          `  </g>`,
        ].join("\n");
      } else {
        const stripped = raw
          .replace(/<svg[^>]*>/i, "")
          .replace(/<\/svg>/i, "")
          .replace(/<rect\b[^>]*\/?>/gi, "")
          .trim();
        if (!stripped) {
          throw new Error(`Could not extract inner vector geometry from ${svgPath}`);
        }
        innerSvgBlock = [
          `  <g transform="scale(2)">`,
          `    ${stripped}`,
          `  </g>`,
        ].join("\n");
      }
      const upgradedSvg = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" fill="none">`,
        `  <rect x="10" y="10" width="76" height="76" rx="22" fill="${fillHex}" stroke="#0b0914" stroke-width="6"/>`,
        `  <rect x="14" y="14" width="68" height="68" rx="18" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>`,
        innerSvgBlock,
        `</svg>\n`,
      ].join("\n");
      fs.writeFileSync(svgPath, upgradedSvg, "utf-8");
    }
  }

  entry.path = `/assets/icons/${key}.svg`;
}

/* 3. Remove third-party PNG directory completely */
if (fs.existsSync(officialDir)) {
  fs.rmSync(officialDir, { recursive: true, force: true });
}

fs.writeFileSync(assetsConfigPath, JSON.stringify(assetsConfig, null, 2) + "\n", "utf-8");
console.log(`Migrated ${Object.keys(assetsConfig.icons).length} icons to 100% original vector SVGs.`);
