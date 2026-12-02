import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");
const configPath = path.resolve(rootDir, "../config/assets.config.json");
const publicDir = path.join(rootDir, "public");

const assetsConfig = JSON.parse(fs.readFileSync(configPath, "utf-8"));

const requiredPaths = [
  assetsConfig.sprites.atlasJson,
  assetsConfig.sprites.atlasImage,
  ...(assetsConfig.sprites.atlas1xJson ? [assetsConfig.sprites.atlas1xJson] : []),
  ...(assetsConfig.sprites.atlas1xImage ? [assetsConfig.sprites.atlas1xImage] : []),
  assetsConfig.branding.logoLight,
  assetsConfig.branding.logoDark,
  assetsConfig.branding.ogFallbackImage,
  assetsConfig.branding.favicon,
  "/favicon.ico",
  "/assets/brand/favicon-16x16.png",
  "/assets/brand/favicon-32x32.png",
  "/assets/brand/favicon-48x48.png",
  "/assets/brand/apple-touch-icon.png",
  "/assets/brand/icon-192.png",
  "/assets/brand/icon-512.png",
  "/assets/brand/icon-maskable-512.png",
  assetsConfig.placeholders.videoThumbnail,
  assetsConfig.placeholders.pinScreenshot,
  ...Object.values(assetsConfig.icons).map((icon) => icon.path),
];

const missing = [];
for (const assetPath of requiredPaths) {
  const cleanRel = String(assetPath).replace(/^\/+/, "");
  const fullPath = path.join(publicDir, cleanRel);
  if (!fs.existsSync(fullPath)) {
    missing.push(assetPath);
  }
}

const nonUniformIcons = [];
for (const [key, icon] of Object.entries(assetsConfig.icons)) {
  const cleanRel = String(icon.path).replace(/^\/+/, "");
  const fullPath = path.join(publicDir, cleanRel);
  if (fs.existsSync(fullPath) && fullPath.endsWith(".svg")) {
    const svg = fs.readFileSync(fullPath, "utf-8");
    if (!svg.includes('viewBox="0 0 96 96"') || !svg.includes('rx="22"')) {
      nonUniformIcons.push(key);
    }
  }
}

if (missing.length > 0 || nonUniformIcons.length > 0) {
  if (missing.length > 0) {
    console.error("Missing physical asset files referenced in config/assets.config.json:");
    for (const m of missing) {
      console.error(` - ${m}`);
    }
  }
  if (nonUniformIcons.length > 0) {
    console.error("Icons outside VC Guide 96x96 squircle standard (viewBox 0 0 96 96 + rx=22):");
    for (const k of nonUniformIcons) {
      console.error(` - ${k}`);
    }
  }
  process.exit(1);
}

console.log(`Assets validation passed (${requiredPaths.length} referenced assets & ${Object.keys(assetsConfig.icons).length} uniform icons verified).`);
