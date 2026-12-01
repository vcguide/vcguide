import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const rootDir = path.resolve(import.meta.dirname, "..");
const publicDir = path.join(rootDir, "public");
const brandDir = path.join(publicDir, "assets", "brand");
const appDir = path.join(rootDir, "src", "app");

const faviconSvgPath = path.join(brandDir, "favicon.svg");
const ogSvgPath = path.join(brandDir, "og-default.svg");

if (!fs.existsSync(faviconSvgPath) || !fs.existsSync(ogSvgPath)) {
  console.error("Missing source SVG assets in frontend/public/assets/brand/");
  process.exit(1);
}

const faviconSvgBuffer = fs.readFileSync(faviconSvgPath);
const ogSvgBuffer = fs.readFileSync(ogSvgPath);

/**
 * Builds a valid multi-size ICO file wrapping embedded PNG buffers
 * (supported by all modern browsers, Googlebot, Bingbot, and Windows/macOS).
 */
function buildPngIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(entries.length, 4);

  const dirSize = 16 * entries.length;
  let offset = 6 + dirSize;
  const dirEntries = [];

  for (const { size, buffer } of entries) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // Width
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // Height
    entry.writeUInt8(0, 2); // Color palette count
    entry.writeUInt8(0, 3); // Reserved
    entry.writeUInt16LE(1, 4); // Color planes
    entry.writeUInt16LE(32, 6); // Bits per pixel
    entry.writeUInt32LE(buffer.length, 8); // Size in bytes
    entry.writeUInt32LE(offset, 12); // Offset
    dirEntries.push(entry);
    offset += buffer.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.buffer)]);
}

async function renderSquarePng(size, outPath) {
  const buffer = await sharp(faviconSvgBuffer, { density: 384 })
    .resize(size, size, { fit: "contain" })
    .png({ compressionLevel: 9 })
    .toBuffer();
  fs.writeFileSync(outPath, buffer);
  return buffer;
}

async function main() {
  const png16 = await renderSquarePng(16, path.join(brandDir, "favicon-16x16.png"));
  const png32 = await renderSquarePng(32, path.join(brandDir, "favicon-32x32.png"));
  const png48 = await renderSquarePng(48, path.join(brandDir, "favicon-48x48.png"));
  await renderSquarePng(180, path.join(brandDir, "apple-touch-icon.png"));
  await renderSquarePng(192, path.join(brandDir, "icon-192.png"));
  await renderSquarePng(512, path.join(brandDir, "icon-512.png"));

  // Maskable 512x512 icon with safe 80% center zone on Vice dark canvas (#120D24)
  const innerLogo = await sharp(faviconSvgBuffer, { density: 384 })
    .resize(410, 410, { fit: "contain" })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: "#120D24",
    },
  })
    .composite([{ input: innerLogo, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(brandDir, "icon-maskable-512.png"));

  // Regenerate high-res 1200x630 Open Graph PNG from og-default.svg
  await sharp(ogSvgBuffer, { density: 144 })
    .resize(1200, 630, { fit: "cover" })
    .png({ compressionLevel: 9 })
    .toFile(path.join(brandDir, "og-default.png"));

  // Write multi-size favicon.ico (16x16 + 32x32 + 48x48)
  const icoBuffer = buildPngIco([
    { size: 16, buffer: png16 },
    { size: 32, buffer: png32 },
    { size: 48, buffer: png48 },
  ]);
  fs.writeFileSync(path.join(publicDir, "favicon.ico"), icoBuffer);
  fs.writeFileSync(path.join(appDir, "favicon.ico"), icoBuffer);

  console.log("Generated all VC Guide SEO & cross-browser favicon assets.");
}

main().catch((err) => {
  console.error("Failed to generate SEO assets:", err);
  process.exit(1);
});
