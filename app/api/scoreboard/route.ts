import { NextRequest, NextResponse } from "next/server";
import { redis, getUtcDateKey } from "@/lib/redis";
import { validateAlias } from "@/lib/profanity";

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
    const points = Number(body?.points);
    const hmu = Number(body?.hmu);

    const check = validateAlias(rawName);
    if (!check.valid) {
      return NextResponse.json(
        { ok: false, error: check.error || "Invalid alias." },
        { status: 400 }
      );
    }

    if (
      !Number.isFinite(points) ||
      points < 1 ||
      points > 7000 ||
      !Number.isFinite(hmu) ||
      hmu < 0 ||
      hmu > 9000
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