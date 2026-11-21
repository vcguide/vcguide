import { NextResponse } from "next/server";
import { pingPostgres } from "@/server/db";
import { pingRedis } from "@/server/cache/redis";

export async function GET(request: Request) {
  /* Reading request.url stops Cache Components prerendering on health checks. */
  const url = new URL(request.url);
  const strict = url.searchParams.get("strict") === "1";

  const [postgres, redis] = await Promise.all([pingPostgres(), pingRedis()]);
  const allHealthy = postgres.ok && redis.ok;
  const statusCode = strict && !allHealthy ? 503 : 200;

  return NextResponse.json(
    {
      status: allHealthy ? "ok" : "degraded",
      service: "gta6maps",
      timestamp: Date.now(),
      checks: {
        postgres,
        redis,
      },
    },
    {
      status: statusCode,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
