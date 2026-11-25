import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";

/* 68-byte 1x1 transparent PNG returned for ocean coordinates outside tileSetRanges */
const TRANSPARENT_1X1_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
);

export async function GET(
  request: NextRequest,
  context: {
    params: Promise<{ layer: string; z: string; x: string; y: string }>;
  }
) {
  void request.url;
  const { z, x, y } = await context.params;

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
  const vpsAssetsRoot = process.env.GTADB_ASSETS_DIR ?? "/app/gtadb-assets";

  const candidates = [
    path.join(
      /*turbopackIgnore: true*/ vpsAssetsRoot,
      "maps",
      "tiles",
      "6",
      "day",
      String(zGtadb),
      filename
    ),
    path.join(
      /*turbopackIgnore: true*/ process.cwd(),
      "public",
      "tiles-gtadb",
      "day",
      String(zGtadb),
      filename
    ),
  ];

  for (const candidate of candidates) {
    try {
      const buf = await fs.readFile(/*turbopackIgnore: true*/ candidate);
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "public, max-age=604800, immutable",
        },
      });
    } catch {
      /* Try next candidate */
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
