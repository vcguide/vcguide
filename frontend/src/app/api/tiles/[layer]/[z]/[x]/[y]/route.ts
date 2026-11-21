import fs from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";

/* 68-byte 1x1 transparent PNG returned for ocean coordinates outside tileSetRanges */
const TRANSPARENT_1X1_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
);

const LAYER_MAP: Record<string, { vpsDir: string; localDir: string }> = {
  satellite: { vpsDir: "day", localDir: "day" },
  day: { vpsDir: "day", localDir: "day" },
  atlas: { vpsDir: "dupzor,51", localDir: "dupzor" },
  dupzor: { vpsDir: "dupzor,51", localDir: "dupzor" },
  roads: { vpsDir: "yanis,18", localDir: "yanis" },
  yanis: { vpsDir: "yanis,18", localDir: "yanis" },
};

export async function GET(
  request: NextRequest,
  context: {
    params: Promise<{ layer: string; z: string; x: string; y: string }>;
  }
) {
  void request.url;
  const { layer, z, x, y } = await context.params;
  const spec = LAYER_MAP[layer] ?? LAYER_MAP.satellite!;

  const zMl = Number(z);
  const tx = Number(x);
  const ty = Number(y);

  /* MapLibre identity zoom 2 corresponds to GTADB zoom 0 (4x4 grid of 256px tiles = 1024px) */
  const zGtadb = zMl - 2;
  if (
    !Number.isInteger(zGtadb) ||
    zGtadb < 0 ||
    zGtadb > 6 ||
    !Number.isInteger(tx) ||
    !Number.isInteger(ty) ||
    tx < 0 ||
    ty < 0
  ) {
    return new NextResponse(TRANSPARENT_1X1_PNG, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  const filename = `${zGtadb},${ty},${tx}.jpg`;
  const vpsAssetsRoot =
    process.env.GTADB_ASSETS_DIR ?? "/app/gtadb-assets";

  const candidates = [
    path.join(
      vpsAssetsRoot,
      "maps",
      "tiles",
      "6",
      spec.vpsDir,
      String(zGtadb),
      filename
    ),
    path.join(
      process.cwd(),
      "public",
      "tiles-gtadb",
      spec.localDir,
      String(zGtadb),
      filename
    ),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(/*turbopackIgnore: true*/ candidate)) {
      const buf = fs.readFileSync(/*turbopackIgnore: true*/ candidate);
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "public, max-age=604800, immutable",
        },
      });
    }
  }

  return new NextResponse(TRANSPARENT_1X1_PNG, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
