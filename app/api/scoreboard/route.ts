import { NextRequest, NextResponse } from "next/server";
import { redis, getUtcDateKey } from "@/Lib/redis";

export interface StoredScoreEntry {
  id: string;
  name: string;
  hmu: number;
  points: number;
}

const TTL_SECONDS = 60 * 60 * 24 * 7; // Keep daily boards for 7 days

export async function GET() {
  const dateKey = getUtcDateKey();

  if (!redis) {
    return NextResponse.json({ dateKey, entries: [], persisted: false });
  }

  try {
    const key = `tf2k:scoreboard:${dateKey}`;
    const entries = (await redis.get<StoredScoreEntry[]>(key)) ?? [];
    return NextResponse.json({ dateKey, entries, persisted: true });
  } catch {
    return NextResponse.json({ dateKey, entries: [], persisted: false });
  }
}

export async function POST(req: NextRequest) {
  const dateKey = getUtcDateKey();

  try {
    const body = await req.json();
    const rawName = typeof body.name === "string" ? body.name.trim() : "";
    const points = Number(body.points);
    const hmu = Number(body.hmu);

    // Basic anti-tamper validation
    if (!rawName || rawName.length > 20) {
      return NextResponse.json(
        { error: "Alias must be 1–20 characters." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(points) || points < 1 || points > 7000) {
      return NextResponse.json(
        { error: "Invalid score range." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(hmu) || hmu < 0 || hmu > 9000) {
      return NextResponse.json(
        { error: "Invalid hmu value." },
        { status: 400 }
      );
    }

    const newEntry: StoredScoreEntry = {
      id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: rawName,
      points: Math.round(points),
      hmu: Math.round(hmu),
    };

    if (!redis) {
      return NextResponse.json({
        dateKey,
        entries: [newEntry],
        persisted: false,
      });
    }

    const key = `tf2k:scoreboard:${dateKey}`;
    const existing = (await redis.get<StoredScoreEntry[]>(key)) ?? [];

    const nameTaken = existing.some(
      (entry) => entry.name.trim().toLowerCase() === rawName.toLowerCase()
    );
    if (nameTaken) {
      return NextResponse.json(
        { error: `"${rawName}" is already on today's scoreboard. Choose a different alias!` },
        { status: 409 }
      );
    }

    const updated = [...existing, newEntry]
      .sort((a, b) => b.points - a.points)
      .slice(0, 30);

    await redis.set(key, updated, { ex: TTL_SECONDS });

    return NextResponse.json({
      dateKey,
      entries: updated,
      persisted: true,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to save score." },
      { status: 500 }
    );
  }
}