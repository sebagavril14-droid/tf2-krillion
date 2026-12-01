import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/redis";
import { createGameSessionToken } from "@/lib/sessionToken";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: NextRequest) {
  if (redis) {
    const ip = getClientIp(req);
    const startKey = `tf2illion:ratelimit:start:${ip}`;
    const count = await redis.incr(startKey);
    if (count === 1) {
      await redis.expire(startKey, 60 * 60); // 1 hour window
    }
    if (count > 25) {
      return NextResponse.json(
        { ok: false, error: "Too many games started. Try again later." },
        { status: 429 }
      );
    }
  }

  const token = createGameSessionToken();
  return NextResponse.json({ ok: true, token });
}