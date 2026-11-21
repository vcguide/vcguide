import { NextResponse } from "next/server";

export async function GET(request: Request) {
  /* Reading request.url stops Cache Components prerendering on container healthchecks. */
  void request.url;

  return NextResponse.json(
    {
      status: "ok",
      service: "gta6maps-frontend",
      timestamp: Date.now(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
