import fs from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";

const SAFE_PHOTO_REGEX = /^L\d+,(ig|rl)\.jpg$/;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ file: string }> }
) {
  void request.url;
  const { file } = await context.params;

  if (!SAFE_PHOTO_REGEX.test(file)) {
    return NextResponse.json({ error: "Invalid photo file" }, { status: 400 });
  }

  const vpsAssetsRoot =
    process.env.GTADB_ASSETS_DIR ?? "/app/gtadb-assets";
  const candidates = [
    path.join(vpsAssetsRoot, "map", "photos", "6", file),
    path.join("/tmp/gtadb-sparse", "map", "photos", "6", file),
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

  const fallbackSvg = path.join(
    process.cwd(),
    "public",
    "assets",
    "placeholders",
    "pin-preview.svg"
  );
  if (fs.existsSync(fallbackSvg)) {
    const svg = fs.readFileSync(fallbackSvg);
    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  return new NextResponse(null, { status: 404 });
}
