import { NextRequest, NextResponse } from "next/server";
import { redis, getUtcDateKey } from "@/lib/redis";
import { createGameSessionToken, verifyGameSessionToken } from "@/lib/sessionToken";

export interface ServerGameSession {
  dateKey: string;
  startedAt: number;
  answeredPromptIds: number[];
  verifiedPoints: number;
}

function getClientIp(req: NextRequest): string {
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: NextRequest) {
  if (redis) {
    const ip = getClientIp(req);
    const startKey = `tf2illion:ratelimit:start:${getUtcDateKey()}:${ip}`;
    const count = await redis.incr(startKey);
    if (count === 1) {
      await redis.expire(startKey, 60 * 60 * 24);
    }
    if (count > 10) {
      return NextResponse.json(
        { ok: false, error: "Too many games started today. Try again tomorrow." },
        { status: 429 }
      );
    }
  }

  const token = createGameSessionToken();

  if (redis) {
    const decoded = verifyGameSessionToken(token);
    const sid = decoded.valid
      ? decoded.payload.sid
      : JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString("utf8")).sid;

    const sessionData: ServerGameSession = {
      dateKey: getUtcDateKey(),
      startedAt: Date.now(),
      answeredPromptIds: [],
      verifiedPoints: 0,
    };

    await redis.set(`tf2illion:session:${sid}`, sessionData, {
      ex: 60 * 60 * 6, // 6 hours
    });
  }

  return NextResponse.json({ ok: true, token });
}