import { NextRequest, NextResponse } from "next/server";
import { redis, getUtcDateKey } from "@/lib/redis";
import { validateAlias } from "@/lib/profanity";
import { verifyGameSessionToken } from "@/lib/sessionToken";

export interface StoredScoreEntry {
  id: string;
  name: string;
  points: number;
  hmu: number;
}

const SCOREBOARD_TTL_SECONDS = 60 * 60 * 48; // 48 hours

function getBoardKey(): string {
  return `tf2illion:scoreboard:${getUtcDateKey()}`;
}

function getClientIp(req: NextRequest): string {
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
    const points = Number(body?.points);
    const hmu = Number(body?.hmu);

    // 1. Verify signed game session & minimum playtime
    const sessionCheck = verifyGameSessionToken(sessionToken);
    if (!sessionCheck.valid) {
      return NextResponse.json(
        { ok: false, error: sessionCheck.error },
        { status: 403 }
      );
    }

    // 2. Validate alias (profanity + 16-char limit)
    const check = validateAlias(rawName);
    if (!check.valid) {
      return NextResponse.json(
        { ok: false, error: check.error || "Invalid alias." },
        { status: 400 }
      );
    }

    // 3. Validate score & exact hmu ratio
    if (
      !Number.isFinite(points) ||
      points < 1 ||
      points > 7000 ||
      !Number.isFinite(hmu) ||
      hmu < 0 ||
      hmu > 9000 ||
      Math.round(hmu) !== Math.round((Math.round(points) / 7000) * 9000)
    ) {
      return NextResponse.json(
        { ok: false, error: "Invalid score payload." },
        { status: 400 }
      );
    }

    const newEntry: StoredScoreEntry = {
      id: `player-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: check.cleaned,
      points: Math.round(points),
      hmu: Math.round(hmu),
    };

    if (!redis) {
      return NextResponse.json({
        ok: true,
        entries: [newEntry],
        persisted: false,
      });
    }

    // 4. Burn the single-use session nonce so this game cannot submit twice
    const nonceKey = `tf2illion:used_session:${sessionCheck.payload.sid}`;
    const claimed = await redis.set(nonceKey, "1", {
      nx: true,
      ex: SCOREBOARD_TTL_SECONDS,
    });
    if (!claimed) {
      return NextResponse.json(
        { ok: false, error: "This game session has already submitted a score." },
        { status: 409 }
      );
    }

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

    // 6. Save to Top 30 leaderboard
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