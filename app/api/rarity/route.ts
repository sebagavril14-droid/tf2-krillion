import { NextRequest, NextResponse } from "next/server";
import { redis, getUtcDateKey } from "@/lib/redis";
import { getDailyPrompts } from "@/data/tf2Prompts";
import { ServerGameSession } from "@/app/api/game/start/route";

function calculatePoints(pickPercent: number): number {
  if (pickPercent <= 0.4) {
    const t = Math.max(0, pickPercent) / 0.4;
    return Math.round(1000 - t * 40);
  }
  if (pickPercent <= 1.5) {
    const t = (pickPercent - 0.4) / (1.5 - 0.4);
    return Math.round(959 - t * 79);
  }
  if (pickPercent <= 5) {
    const t = (pickPercent - 1.5) / (5 - 1.5);
    return Math.round(879 - t * 139);
  }
  if (pickPercent <= 12) {
    const t = (pickPercent - 5) / (12 - 5);
    return Math.round(739 - t * 179);
  }
  if (pickPercent <= 25) {
    const t = (pickPercent - 12) / (25 - 12);
    return Math.round(559 - t * 199);
  }
  const t = Math.min(1, (pickPercent - 25) / 45);
  return Math.max(100, Math.round(359 - t * 259));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const promptId = Number(body?.promptId);
    const canonical = typeof body?.canonical === "string" ? body.canonical : "";
    const sessionToken = typeof body?.sessionToken === "string" ? body.sessionToken : "";

    const daily = getDailyPrompts();
    const prompt = daily.prompts.find((p) => p.id === promptId);
    if (!prompt) {
      return NextResponse.json({ error: "Invalid prompt for today." }, { status: 400 });
    }

    const answer = prompt.answers.find(
      (a) => a.canonical.toLowerCase() === canonical.trim().toLowerCase()
    );
    if (!answer) {
      return NextResponse.json({ error: "Invalid answer." }, { status: 400 });
    }

    let livePickPercent = answer.pickPercent;

    if (redis) {
      const dateKey = getUtcDateKey();
      const rarityKey = `tf2illion:rarity:${dateKey}:${prompt.id}`;

      await redis.hincrby(rarityKey, answer.canonical, 1);
      await redis.expire(rarityKey, 60 * 60 * 48);

      const counts = (await redis.hgetall<Record<string, number>>(rarityKey)) || {};
      const realTotal = Object.values(counts).reduce((sum, n) => sum + Number(n || 0), 0);

      if (realTotal > 0) {
        const baselineWeight = 40;
        const seededPickCount = (answer.pickPercent / 100) * baselineWeight;
        const realPickCount = Number(counts[answer.canonical] || 0);
        const blended = ((seededPickCount + realPickCount) / (baselineWeight + realTotal)) * 100;
        livePickPercent = Math.max(0.1, Number(blended.toFixed(1)));
      }

      // Record verified round points on the server session
      if (sessionToken && sessionToken.includes(".")) {
        try {
          const parsed = JSON.parse(
            Buffer.from(sessionToken.split(".")[0], "base64url").toString("utf8")
          );
          if (parsed?.sid) {
            const sessionKey = `tf2illion:session:${parsed.sid}`;
            const session = await redis.get<ServerGameSession>(sessionKey);
            if (
              session &&
              session.dateKey === dateKey &&
              !session.answeredPromptIds.includes(prompt.id) &&
              session.answeredPromptIds.length < 7
            ) {
              const roundPoints = calculatePoints(livePickPercent);
              const updatedSession: ServerGameSession = {
                ...session,
                answeredPromptIds: [...session.answeredPromptIds, prompt.id],
                verifiedPoints: session.verifiedPoints + roundPoints,
              };
              await redis.set(sessionKey, updatedSession, { ex: 60 * 60 * 6 });
            }
          }
        } catch {
          // Ignore malformed token here; /api/scoreboard enforces signature
        }
      }
    }

    return NextResponse.json({ pickPercent: livePickPercent });
  } catch {
    return NextResponse.json({ error: "Failed to record answer." }, { status: 500 });
  }
}