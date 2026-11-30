import { NextRequest, NextResponse } from "next/server";
import { redis, getUtcDateKey } from "@/Lib/redis";
import { TF2_ALL_PROMPTS } from "@/data/tf2Prompts";

const BASELINE_POOL_SIZE = 1000;
const TTL_SECONDS = 60 * 60 * 24 * 14;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const promptId = Number(body.promptId);
    const canonical = typeof body.canonical === "string" ? body.canonical : "";

    const prompt = TF2_ALL_PROMPTS.find((p) => p.id === promptId);
    const answer = prompt?.answers.find((ans) => ans.canonical === canonical);

    if (!prompt || !answer) {
      return NextResponse.json({ error: "Invalid prompt or answer." }, { status: 400 });
    }

    const baselineAnswerCount = (answer.pickPercent / 100) * BASELINE_POOL_SIZE;

    if (!redis) {
      const fallbackPercent = Number(
        (((baselineAnswerCount + 1) / (BASELINE_POOL_SIZE + 1)) * 100).toFixed(2)
      );
      return NextResponse.json({ pickPercent: fallbackPercent, persisted: false });
    }

    const dateKey = getUtcDateKey();
    const totalKey = `tf2k:picks:${dateKey}:p${promptId}:total`;
    const ansKey = `tf2k:picks:${dateKey}:p${promptId}:ans:${canonical}`;

    const [addedTotal, addedAns] = await Promise.all([
      redis.incr(totalKey),
      redis.incr(ansKey),
    ]);

    await Promise.all([
      redis.expire(totalKey, TTL_SECONDS),
      redis.expire(ansKey, TTL_SECONDS),
    ]);

    const totalPicks = BASELINE_POOL_SIZE + addedTotal;
    const answerPicks = baselineAnswerCount + addedAns;
    const livePercent = Number(((answerPicks / totalPicks) * 100).toFixed(2));

    return NextResponse.json({ pickPercent: livePercent, persisted: true });
  } catch {
    return NextResponse.json({ error: "Failed to record pick." }, { status: 500 });
  }
}