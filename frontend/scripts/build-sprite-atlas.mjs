import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");
const repoDir = path.resolve(rootDir, "..");
const require = createRequire(import.meta.url);
const sharp = require(path.join(rootDir, "node_modules", "sharp"));
const assetsConfigPath = path.join(repoDir, "config", "assets.config.json");
const publicDir = path.join(rootDir, "public");
const spritesDir = path.join(publicDir, "assets", "sprites");

const assetsConfig = JSON.parse(fs.readFileSync(assetsConfigPath, "utf-8"));
const iconEntries = Object.entries(assetsConfig.icons);

const TILE_SIZE = 56;
const INNER_PADDING = 4;
const ICON_BOX = TILE_SIZE - INNER_PADDING * 2;
const COLUMNS = 12;
const PIXEL_RATIO = Number(assetsConfig.sprites?.pixelRatio || 2);

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "gta6maps-atlas-"));

try {
  const resolvedIcons = [];

  for (const [key, icon] of iconEntries) {
    const srcRel = String(icon.path).replace(/^\/+/, "");
    const srcPath = path.join(publicDir, srcRel);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing icon file: ${srcPath}`);
    }

    let pngPath = srcPath;
    if (srcPath.toLowerCase().endsWith(".svg")) {
      const svgOutDir = path.join(tmpDir, "svgs");
      fs.mkdirSync(svgOutDir, { recursive: true });
      const candidate = path.join(svgOutDir, `${key}.png`);
      await sharp(srcPath, { density: 300 })
        .resize(ICON_BOX, ICON_BOX, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .ensureAlpha()
        .png()
        .toFile(candidate);
      pngPath = candidate;
    }

    resolvedIcons.push({ key, pngPath });
  }

  const manifestInputPath = path.join(tmpDir, "icons.json");
  const outPngPath = path.join(spritesDir, "leonida-v1@2x.png");
  const outJsonPath = path.join(spritesDir, "leonida-v1@2x.json");
  const out1xPngPath = path.join(spritesDir, "leonida-v1.png");
  const out1xJsonPath = path.join(spritesDir, "leonida-v1.json");
  fs.writeFileSync(manifestInputPath, JSON.stringify(resolvedIcons));

  const pythonScript = `
import json, math
from PIL import Image, ImageFilter

items = json.load(open(${JSON.stringify(manifestInputPath)}))
tile = ${TILE_SIZE}
tile_1x = tile // 2
pad = ${INNER_PADDING}
box = ${ICON_BOX}
cols = ${COLUMNS}
ratio = ${PIXEL_RATIO}
rows = math.ceil(len(items) / cols)

atlas = Image.new("RGBA", (cols * tile, rows * tile), (0, 0, 0, 0))
metadata_2x = {}
metadata_1x = {}

for idx, item in enumerate(items):
    col = idx % cols
    row = idx // cols
    x0 = col * tile
    y0 = row * tile

    src = Image.open(item["pngPath"]).convert("RGBA")
    if src.getpixel((0, 0))[3] != 0:
        raise RuntimeError(f"Non-transparent corner detected in rasterized icon {item['key']}: {src.getpixel((0, 0))}")
    src.thumbnail((box, box), Image.Resampling.LANCZOS)

    tile_img = Image.new("RGBA", (tile, tile), (0, 0, 0, 0))
    px = pad + (box - src.width) // 2
    py = pad + (box - src.height) // 2

    # Crisp dark drop shadow matching AssetRegistry canvas styling
    alpha = src.getchannel("A")
    shadow = Image.new("RGBA", src.size, (0, 0, 0, 128))
    shadow.putalpha(alpha.point(lambda a: int(a * 0.5)))
    shadow_layer = Image.new("RGBA", (tile, tile), (0, 0, 0, 0))
    shadow_layer.paste(shadow, (px, min(tile - src.height, py + 2)))
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=1.6))

    tile_img = Image.alpha_composite(tile_img, shadow_layer)
    tile_img.paste(src, (px, py), src)

    atlas.paste(tile_img, (x0, y0), tile_img)
    metadata_2x[f"pin-{item['key']}"] = {
        "x": x0,
        "y": y0,
        "width": tile,
        "height": tile,
        "pixelRatio": ratio
    }
    metadata_1x[f"pin-{item['key']}"] = {
        "x": col * tile_1x,
        "y": row * tile_1x,
        "width": tile_1x,
        "height": tile_1x,
        "pixelRatio": 1
    }

atlas.save(${JSON.stringify(outPngPath)}, "PNG", optimize=True)
with open(${JSON.stringify(outJsonPath)}, "w", encoding="utf-8") as f:
    json.dump(metadata_2x, f, indent=2)

atlas_1x = atlas.resize((cols * tile_1x, rows * tile_1x), Image.Resampling.LANCZOS)
atlas_1x.save(${JSON.stringify(out1xPngPath)}, "PNG", optimize=True)
with open(${JSON.stringify(out1xJsonPath)}, "w", encoding="utf-8") as f:
    json.dump(metadata_1x, f, indent=2)

print(f"Built sprite atlas 2x & 1x: {len(items)} icons -> {cols*tile}x{rows*tile} & {cols*tile_1x}x{rows*tile_1x}")
`;

  execFileSync("python3", ["-c", pythonScript], { stdio: "inherit" });
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
