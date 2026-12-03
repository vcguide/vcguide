import { NextResponse } from "next/server";

export async function GET(request: Request): Promise<NextResponse> {
  /* Reading request.url stops Cache Components prerendering so runtime INDEXNOW_KEY works in Docker. */
  void request.url;
  const key = process.env.INDEXNOW_KEY?.trim();
  if (!key) {
    return new NextResponse("IndexNow key not configured.", { status: 404 });
  }
  return new NextResponse(key, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
