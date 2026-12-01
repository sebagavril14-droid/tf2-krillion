import crypto from "crypto";
import { getUtcDateKey } from "./redis";

const SECRET =
  process.env.SCOREBOARD_SECRET ||
  process.env.UPSTASH_REDIS_REST_TOKEN ||
  "tf2illion-fallback-secret-change-me";

export interface GameSessionPayload {
  sid: string;
  dateKey: string;
  iat: number; // issued-at timestamp in ms
}

function signString(data: string): string {
  return crypto.createHmac("sha256", SECRET).update(data).digest("base64url");
}

export function createGameSessionToken(): string {
  const payload: GameSessionPayload = {
    sid: crypto.randomUUID(),
    dateKey: getUtcDateKey(),
    iat: Date.now(),
  };

  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = signString(encoded);
  return `${encoded}.${sig}`;
}

export function verifyGameSessionToken(
  token: string
): { valid: true; payload: GameSessionPayload } | { valid: false; error: string } {
  if (!token || typeof token !== "string") {
    return { valid: false, error: "Missing game session token." };
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false, error: "Malformed game session token." };
  }

  const [encoded, sig] = parts;
  const expectedSig = signString(encoded);

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return { valid: false, error: "Invalid game session signature." };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as GameSessionPayload;

    if (!parsed.sid || !parsed.dateKey || typeof parsed.iat !== "number") {
      return { valid: false, error: "Corrupted session payload." };
    }

    if (parsed.dateKey !== getUtcDateKey()) {
      return { valid: false, error: "Game session expired (new UTC day)." };
    }

    const elapsedMs = Date.now() - parsed.iat;
    if (elapsedMs < 15_000) {
      return { valid: false, error: "Game completed too quickly." };
    }

    if (elapsedMs > 1000 * 60 * 60 * 3) {
      return { valid: false, error: "Game session timed out." };
    }

    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, error: "Could not decode game session." };
  }
}