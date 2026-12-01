import { NextRequest, NextResponse } from "next/server";
import { redis, getUtcDateKey } from "@/lib/redis";
import { validateAlias } from "@/lib/profanity";
import { verifyGameSessionToken } from "@/lib/sessionToken";
import { ServerGameSession } from "@/app/api/game/start/route";

export interface StoredScoreEntry {
  id: string;
  name: string;
  points: number;
  hmu: number;
}

const SCOREBOARD_TTL_SECONDS = 60 * 60 * 48;

function getBoardKey(): string {
  return `tf2illion:scoreboard:${getUtcDateKey()}`;
}

function getClientIp(req: NextRequest): string {
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

export async function GET() {
  if (!redis) {
    return NextResponse.json({ entries: [], persisted: false });
  }

  try {
    const raw = await redis.get<StoredScoreEntry[]>(getBoardKey());
    const entries = Array.isArray(raw) ? raw : [];
    return NextResponse.json({ entries, persisted: true });
  } catch {
    return NextResponse.json({ entries: [], persisted: false });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawName = typeof body?.name === "string" ? body.name : "";
    const sessionToken = typeof body?.sessionToken === "string" ? body.sessionToken : "";

    // 1. Verify HMAC signature & minimum 15s elapsed playtime
    const sessionCheck = verifyGameSessionToken(sessionToken);
    if (!sessionCheck.valid) {
      return NextResponse.json(
        { ok: false, error: sessionCheck.error },
        { status: 403 }
      );
    }

    // 2. Validate alias (blocks profanity, >16 chars, and numbers-only bot names)
    const check = validateAlias(rawName);
    if (!check.valid) {
      return NextResponse.json(
        { ok: false, error: check.error || "Invalid alias." },
        { status: 400 }
      );
    }

    if (!redis) {
      return NextResponse.json(
        { ok: false, error: "Scoreboard storage unavailable." },
        { status: 503 }
      );
    }

    // 3. Read the SERVER-VERIFIED score from Redis (never trust client points)
    const sessionKey = `tf2illion:session:${sessionCheck.payload.sid}`;
    const serverSession = await redis.get<ServerGameSession>(sessionKey);

    if (
      !serverSession ||
      serverSession.dateKey !== getUtcDateKey() ||
      serverSession.answeredPromptIds.length === 0 ||
      serverSession.verifiedPoints < 1 ||
      serverSession.verifiedPoints > 7000
    ) {
      return NextResponse.json(
        { ok: false, error: "No verified game rounds found for this session." },
        { status: 403 }
      );
    }

    // 4. Burn the session so it cannot be reused
    await redis.del(sessionKey);

    // 5. Rate-limit by IP (max 2 scoreboard posts per IP per 24 hours)
    const ip = getClientIp(req);
    const ipKey = `tf2illion:ratelimit:score:${getUtcDateKey()}:${ip}`;
    const ipSubmissions = await redis.incr(ipKey);
    if (ipSubmissions === 1) {
      await redis.expire(ipKey, 60 * 60 * 24);
    }
    if (ipSubmissions > 2) {
      return NextResponse.json(
        { ok: false, error: "Daily submission limit reached for this network." },
        { status: 429 }
      );
    }

    const verifiedPoints = Math.round(serverSession.verifiedPoints);
    const verifiedHmu = Math.round((verifiedPoints / 7000) * 9000);

    const newEntry: StoredScoreEntry = {
      id: `player-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: check.cleaned,
      points: verifiedPoints,
      hmu: verifiedHmu,
    };

    const key = getBoardKey();
    const existing = (await redis.get<StoredScoreEntry[]>(key)) ?? [];

    const duplicate = existing.some(
      (entry) => entry.name.trim().toLowerCase() === check.cleaned.toLowerCase()
    );
    if (duplicate) {
      return NextResponse.json(
        {
          ok: false,
          error: `"${check.cleaned}" is already on the scoreboard. Choose a different alias!`,
        },
        { status: 409 }
      );
    }

    const updated = [...existing, newEntry]
      .sort((a, b) => b.points - a.points)
      .slice(0, 30);

    await redis.set(key, updated, { ex: SCOREBOARD_TTL_SECONDS });

    return NextResponse.json({
      ok: true,
      entries: updated,
      persisted: true,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Server error while saving score." },
      { status: 500 }
    );
  }
}