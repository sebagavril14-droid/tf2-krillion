"use client";

import { useState, useEffect, useRef, FormEvent } from "react";
import { TF2Answer, TF2Prompt, getDailyPrompts } from "@/data/tf2Prompts";
import { MAX_ALIAS_LENGTH, validateAlias } from "@/lib/profanity";
import PayloadTrack from "./PayloadTrack";

const ROUND_SECONDS = 25;
const MAX_POSSIBLE_SCORE = 7000;
const MAX_HMU = 9000;
const RANKED_PLAYED_KEY = "tf2_krillion_ranked_date_v1";

const GENERIC_WORDS = new Set([
  "the",
  "and",
  "for",
  "gun",
  "guns",
  "hat",
  "hats",
  "map",
  "maps",
  "item",
  "items",
  "weapon",
  "weapons",
  "class",
  "classes",
  "team",
  "teams",
  "red",
  "blu",
  "blue",
  "mann",
  "co",
  "box",
  "bag",
  "can",
  "jar",
  "cap",
  "point",
  "payload",
  "cart",
  "bomb",
  "sword",
  "knife",
  "blade",
  "launcher",
  "rifle",
  "pistol",
  "shotgun",
  "cannon",
  "wrench",
  "watch",
  "badge",
  "medal",
  "coat",
  "shirt",
  "boots",
  "mask",
  "helm",
  "helmet",
  "glasses",
  "australium",
  "unusual",
  "strange",
  "vintage",
  "genuine",
  "festive",
  "botkiller",
  "collectors",
  "update",
  "operation",
  "giant",
  "chief",
  "major",
]);

interface KrillionGameProps {
  minTop30Score: number;
  existingScoreboardNames: string[];
  onAddScore: (
    playerName: string,
    points: number,
    hmu: number,
    sessionToken: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onDetonate: () => void;
  onNewGame: () => void;
}

interface RarityTier {
  label: string;
  hex: string;
  badgeBg: string;
  emoji: string;
  tagline: string;
}

interface RoundResult {
  promptId: number;
  question: string;
  userAnswer: string | null;
  pickPercent: number | null;
  points: number;
  tier: RarityTier;
}

function getTimeUntilNextUtcMidnight(): string {
  const now = new Date();
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextMidnight - now.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(
    2,
    "0"
  )}m ${String(seconds).padStart(2, "0")}s`;
}

function getRarityTier(pickPercent: number | null): RarityTier {
  if (pickPercent === null) {
    return {
      label: "Missed",
      hex: "#71717a",
      badgeBg: "border-zinc-700 bg-zinc-900 text-zinc-400",
      emoji: "⬛",
      tagline: "Is someone gonna push this thing or what?",
    };
  }
  if (pickPercent <= 0.4) {
    return {
      label: "Collector's",
      hex: "#e53935",
      badgeBg: "border-[#aa0000] bg-[#aa0000]/25 text-[#ff6b6b]",
      emoji: "🟥",
      tagline: "Collector's grade deep cut! Sentries Down!",
    };
  }
  if (pickPercent <= 1.5) {
    return {
      label: "Unusual",
      hex: "#8650AC",
      badgeBg: "border-[#8650AC] bg-[#8650AC]/20 text-[#d39bf7]",
      emoji: "🟪",
      tagline: "Unusual unbox! Huge push down Badwater!",
    };
  }
  if (pickPercent <= 5) {
    return {
      label: "Strange",
      hex: "#CF6A32",
      badgeBg: "border-[#CF6A32] bg-[#CF6A32]/20 text-[#ff9b63]",
      emoji: "🟧",
      tagline: "Hale's Own deep cut!",
    };
  }
  if (pickPercent <= 12) {
    return {
      label: "Genuine",
      hex: "#4D7455",
      badgeBg: "border-[#4D7455] bg-[#4D7455]/20 text-[#86d196]",
      emoji: "🟩",
      tagline: "Solid veteran knowledge.",
    };
  }
  if (pickPercent <= 25) {
    return {
      label: "Vintage",
      hex: "#476291",
      badgeBg: "border-[#476291] bg-[#476291]/20 text-[#8cb3f5]",
      emoji: "🟦",
      tagline: "Classic pick, keeps the cart rolling.",
    };
  }
  return {
    label: "Unique",
    hex: "#FFD700",
    badgeBg: "border-[#FFD700]/70 bg-[#FFD700]/15 text-[#FFD700]",
    emoji: "🟨",
    tagline: "Everyone knows that one, barely budged the cart.",
  };
}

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

function normalizeCompact(str: string): string {
  return str
    .toLowerCase()
    .replace(/^the\s+/i, "")
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function tokenizeWords(str: string): string[] {
  return str
    .toLowerCase()
    .replace(/^the\s+/i, "")
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
}

function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

function isCloseAnswerMatch(rawGuess: string, targetPhrase: string): boolean {
  const compactGuess = normalizeCompact(rawGuess);
  const compactTarget = normalizeCompact(targetPhrase);

  if (!compactGuess || !compactTarget) return false;
  if (compactGuess === compactTarget) return true;
  if (compactGuess.length < 5) return false;

  const guessWords = tokenizeWords(rawGuess);
  const targetWords = tokenizeWords(targetPhrase);

  if (guessWords.length === 1 && GENERIC_WORDS.has(guessWords[0])) {
    return false;
  }

  const maxWholeEdits = compactTarget.length >= 8 ? 2 : 1;
  if (editDistance(compactGuess, compactTarget) <= maxWholeEdits) {
    return true;
  }

  if (guessWords.length === 1) {
    const gWord = guessWords[0];
    for (const tWord of targetWords) {
      if (GENERIC_WORDS.has(tWord)) continue;

      if (
        tWord.startsWith(gWord) &&
        gWord.length >= 5 &&
        gWord.length / tWord.length >= 0.55
      ) {
        return true;
      }

      if (tWord.length >= 6) {
        const allowedWordEdits = tWord.length >= 8 ? 2 : 1;
        if (editDistance(gWord, tWord) <= allowedWordEdits) {
          return true;
        }
      }
    }
  }

  if (guessWords.length >= 2 && guessWords.length <= targetWords.length) {
    let hasDistinctiveWord = false;
    const allWordsMatch = guessWords.every((gWord) => {
      return targetWords.some((tWord) => {
        const matched =
          gWord === tWord ||
          (tWord.startsWith(gWord) && gWord.length >= 4 && gWord.length / tWord.length >= 0.6) ||
          (tWord.length >= 5 && editDistance(gWord, tWord) <= 1);
        if (matched && !GENERIC_WORDS.has(tWord)) {
          hasDistinctiveWord = true;
        }
        return matched;
      });
    });

    if (allWordsMatch && hasDistinctiveWord) {
      return true;
    }
  }

  return false;
}

function findMatchingAnswer(rawGuess: string, prompt: TF2Prompt): TF2Answer | undefined {
  const compactGuess = normalizeCompact(rawGuess);
  const exactHit = prompt.answers.find(
    (ans) =>
      normalizeCompact(ans.canonical) === compactGuess ||
      ans.aliases.some((alias) => normalizeCompact(alias) === compactGuess)
  );
  if (exactHit) return exactHit;

  return prompt.answers.find(
    (ans) =>
      isCloseAnswerMatch(rawGuess, ans.canonical) ||
      ans.aliases.some((alias) => isCloseAnswerMatch(rawGuess, alias))
  );
}

export default function KrillionGame({
  minTop30Score,
  existingScoreboardNames,
  onAddScore,
  onDetonate,
  onNewGame,
}: KrillionGameProps) {
  const [dailyBoard, setDailyBoard] = useState(() =>
    getDailyPrompts(new Date(Date.UTC(2026, 0, 1)))
  );
  const { dateKey, dayNumber, prompts: dailyPrompts } = dailyBoard;

  const [phase, setPhase] = useState<"intro" | "playing" | "reveal" | "summary">("intro");
  const [roundIndex, setRoundIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [guess, setGuess] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [latestResult, setLatestResult] = useState<RoundResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [startingGame, setStartingGame] = useState(false);

  const [isRankedRun, setIsRankedRun] = useState(true);
  const [sessionToken, setSessionToken] = useState<string>("");
  const [nextResetCountdown, setNextResetCountdown] = useState<string>("");

  const [playerName, setPlayerName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [scoreSubmitted, setScoreSubmitted] = useState(false);
  const [postingScore, setPostingScore] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const nextBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const todayBoard = getDailyPrompts(new Date());
    setDailyBoard(todayBoard);
    setNextResetCountdown(getTimeUntilNextUtcMidnight());

    try {
      const playedDate = localStorage.getItem(RANKED_PLAYED_KEY);
      setIsRankedRun(playedDate !== todayBoard.dateKey);
    } catch {
      // Ignore storage errors
    }

    const countdownInterval = setInterval(() => {
      setNextResetCountdown(getTimeUntilNextUtcMidnight());
      const freshBoard = getDailyPrompts(new Date());
      setDailyBoard((prev) => {
        if (prev.dateKey !== freshBoard.dateKey) {
          setIsRankedRun(true);
          return freshBoard;
        }
        return prev;
      });
    }, 1000);

    return () => clearInterval(countdownInterval);
  }, []);

  const currentPrompt = dailyPrompts[roundIndex];
  const totalScore = results.reduce((sum, r) => sum + r.points, 0);
  const finalHmu = Math.round((totalScore / MAX_POSSIBLE_SCORE) * MAX_HMU);
  const qualifiesForTop30 =
    isRankedRun && sessionToken !== "" && totalScore > 0 && totalScore >= minTop30Score;

  useEffect(() => {
    if (phase !== "playing" || submittingAnswer) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.1) {
          clearInterval(timer);
          handleTimeout();
          return 0;
        }
        return Number((prev - 0.1).toFixed(1));
      });
    }, 100);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundIndex, submittingAnswer]);

  useEffect(() => {
    if (phase === "playing") {
      inputRef.current?.focus();
    } else if (phase === "reveal") {
      const t = setTimeout(() => nextBtnRef.current?.focus(), 150);
      return () => clearTimeout(t);
    }
  }, [phase, roundIndex]);

  async function startGame() {
    if (startingGame) return;
    setStartingGame(true);

    const freshBoard = getDailyPrompts();
    setDailyBoard(freshBoard);

    let alreadyPlayedToday = false;
    try {
      alreadyPlayedToday = localStorage.getItem(RANKED_PLAYED_KEY) === freshBoard.dateKey;
    } catch {
      // Ignore storage errors
    }
    const ranked = !alreadyPlayedToday;
    setIsRankedRun(ranked);

    let fetchedToken = "";
    if (ranked) {
      try {
        const res = await fetch("/api/game/start", { method: "POST" });
        if (res.ok) {
          const data = await res.json();
          if (typeof data.token === "string") {
            fetchedToken = data.token;
          }
        }
      } catch {
        // Ignore network errors
      }
    }
    setSessionToken(fetchedToken);

    setResults([]);
    setLatestResult(null);
    setRoundIndex(0);
    setTimeLeft(ROUND_SECONDS);
    setGuess("");
    setFeedback(null);
    setCopied(false);
    setNameError(null);
    setScoreSubmitted(false);
    setStartingGame(false);
    onNewGame();
    setPhase("playing");
  }

  function recordRoundAndReveal(result: RoundResult) {
    const isLastRound = roundIndex + 1 >= dailyPrompts.length;
    if (isLastRound && isRankedRun) {
      try {
        localStorage.setItem(RANKED_PLAYED_KEY, dateKey);
      } catch {
        // Ignore storage errors
      }
    }

    setResults((prev) => [...prev, result]);
    setLatestResult(result);
    setGuess("");
    setFeedback(null);
    setPhase("reveal");
  }

  function handleNextRound() {
    setLatestResult(null);
    if (roundIndex + 1 < dailyPrompts.length) {
      setRoundIndex(roundIndex + 1);
      setTimeLeft(ROUND_SECONDS);
      setPhase("playing");
    } else {
      setPhase("summary");
    }
  }

  function handleTimeout() {
    recordRoundAndReveal({
      promptId: currentPrompt.id,
      question: currentPrompt.question,
      userAnswer: null,
      pickPercent: null,
      points: 0,
      tier: getRarityTier(null),
    });
  }

  async function recordGlobalPickAndGetPercent(
    prompt: TF2Prompt,
    matchedAnswer: TF2Answer
  ): Promise<number> {
    if (!isRankedRun) {
      return matchedAnswer.pickPercent;
    }

    try {
      const res = await fetch("/api/rarity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promptId: prompt.id,
          canonical: matchedAnswer.canonical,
          sessionToken,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.pickPercent === "number") {
          return data.pickPercent;
        }
      }
    } catch {
      // Fall back to base percentage on network hiccup
    }

    return matchedAnswer.pickPercent;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!guess.trim() || submittingAnswer) return;

    const match = findMatchingAnswer(guess, currentPrompt);

    if (!match) {
      setFeedback(`"${guess}" wasn't recognized or is too vague. Be more specific!`);
      setGuess("");
      return;
    }

    setSubmittingAnswer(true);
    const livePickPercent = await recordGlobalPickAndGetPercent(currentPrompt, match);
    setSubmittingAnswer(false);

    const points = calculatePoints(livePickPercent);

    recordRoundAndReveal({
      promptId: currentPrompt.id,
      question: currentPrompt.question,
      userAnswer: match.canonical,
      pickPercent: livePickPercent,
      points,
      tier: getRarityTier(livePickPercent),
    });
  }

  async function handleScoreboardSubmit(e: FormEvent) {
    e.preventDefault();
    if (scoreSubmitted || postingScore) return;

    const check = validateAlias(playerName);
    if (!check.valid) {
      setNameError(check.error || "Invalid alias.");
      return;
    }

    const isNameTaken = existingScoreboardNames.some(
      (existing) => existing.trim().toLowerCase() === check.cleaned.toLowerCase()
    );

    if (isNameTaken) {
      setNameError(`"${check.cleaned}" is already on the scoreboard. Choose a different alias!`);
      return;
    }

    setPostingScore(true);
    setNameError(null);
    const res = await onAddScore(check.cleaned, totalScore, finalHmu, sessionToken);
    setPostingScore(false);

    if (!res.ok) {
      setNameError(res.error || "Failed to post score.");
      return;
    }

    setScoreSubmitted(true);
  }

  function handleShare() {
    const grid = results.map((r) => r.tier.emoji).join("");
    const modeTag = isRankedRun ? "" : " (Practice)";
    const text = `TF2illion #${dayNumber}${modeTag} — ${finalHmu.toLocaleString()} / ${MAX_HMU.toLocaleString()} hmu (${totalScore.toLocaleString()} pts)\n${grid}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="w-full flex-1 rounded-xl border-2 border-[#3c352e] bg-[#221e1a] p-6 shadow-[0_12px_40px_rgba(0,0,0,0.75)]">
      {/* Camera-Centered Badwater Payload Track */}
      <PayloadTrack
        totalScore={totalScore}
        maxScore={MAX_POSSIBLE_SCORE}
        lastPointsEarned={phase === "reveal" ? latestResult?.points : null}
        onDetonate={onDetonate}
      />

      {/* INTRO SCREEN */}
      {phase === "intro" && (
        <div className="py-6 text-center">
          <div className="mb-2 inline-flex items-center gap-2 rounded border border-[#cf7336]/40 bg-[#cf7336]/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-[#cf7336]">
            <span>pl_badwater • Daily #{dayNumber} • 7 Rounds</span>
            {!isRankedRun && (
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                Practice Mode
              </span>
            )}
          </div>
          <h2 className="mb-3 text-2xl font-black uppercase tracking-tight text-[#ece5d8]">
            Push the Payload Across Badwater Basin
          </h2>
          <p className="mx-auto mb-6 max-w-lg text-sm leading-relaxed text-[#b8afa2]">
            You have <strong className="text-white">25 seconds</strong> per prompt. Popular answers
            barely move the cart—dig for obscure TF2 deep cuts to reach{" "}
            <span className="font-bold text-[#ff6b6b]">Collector&apos;s</span> rarity and push all{" "}
            <strong className="text-[#ffd700]">9,000 hmu</strong> into the Final Pit.
          </p>
          <button
            onClick={startGame}
            disabled={startingGame}
            className="rounded-lg border-b-4 border-[#8f4819] bg-[#cf7336] px-8 py-3.5 font-black uppercase tracking-wider text-white transition hover:bg-[#e08244] active:translate-y-0.5 disabled:opacity-60"
          >
            {startingGame
              ? "Preparing Cart..."
              : isRankedRun
                ? "Push the Cart"
                : "Play Practice Run"}
          </button>

          {!isRankedRun && nextResetCountdown && (
            <p className="mt-4 font-mono text-xs text-zinc-400">
              Next Ranked Payload unlocks in{" "}
              <span className="font-bold text-[#ffd700]">{nextResetCountdown}</span>
            </p>
          )}
        </div>
      )}

      {/* ACTIVE GAMEPLAY */}
      {phase === "playing" && (
        <div className="mx-auto max-w-2xl">
          <div className="mb-3 flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <span className="rounded border border-[#3c352e] bg-[#181512] px-2.5 py-1 font-mono text-xs font-bold text-[#ece5d8]">
                ROUND {roundIndex + 1} / {dailyPrompts.length} •{" "}
                <span className="text-[#cf7336]">{currentPrompt.category}</span>
              </span>
              {!isRankedRun && (
                <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-zinc-400">
                  Practice
                </span>
              )}
            </div>
            <span
              className={`font-mono text-lg font-black ${
                timeLeft <= 5 ? "text-[#b8383b] animate-pulse" : "text-[#ffd700]"
              }`}
            >
              {timeLeft.toFixed(1)}s
            </span>
          </div>

          <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-[#14110f] p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-100 ${
                timeLeft <= 5 ? "bg-[#b8383b]" : "bg-[#cf7336]"
              }`}
              style={{ width: `${(timeLeft / ROUND_SECONDS) * 100}%` }}
            />
          </div>

          <h2 className="mb-6 text-xl font-extrabold text-[#ece5d8]">{currentPrompt.question}</h2>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              disabled={submittingAnswer}
              placeholder="Type your TF2 answer..."
              className="flex-1 rounded-lg border-2 border-[#3c352e] bg-[#14110f] px-4 py-3 font-medium text-[#ece5d8] placeholder-zinc-600 focus:border-[#cf7336] focus:outline-none disabled:opacity-60"
              autoComplete="off"
            />
            <button
              type="submit"
              disabled={submittingAnswer}
              className="rounded-lg border-b-4 border-[#8f4819] bg-[#cf7336] px-6 py-3 font-black uppercase tracking-wide text-white transition hover:bg-[#e08244] disabled:opacity-60"
            >
              {submittingAnswer ? "..." : "Fire"}
            </button>
          </form>

          {feedback && (
            <p className="mt-3 rounded border border-[#b8383b]/40 bg-[#b8383b]/10 px-3 py-2 text-sm text-[#f2797c]">
              {feedback}
            </p>
          )}
        </div>
      )}

      {/* ROUND REVEAL SCREEN */}
      {phase === "reveal" && latestResult && (
        <div className="mx-auto max-w-2xl rounded-lg border border-[#3c352e] bg-[#181512] p-5 text-center">
          <p className="mb-1 text-xs uppercase tracking-widest text-zinc-500">
            Round {roundIndex + 1} Result
          </p>

          <div
            className={`my-3 inline-block rounded-lg border-2 px-4 py-1.5 text-sm font-black uppercase tracking-wider ${latestResult.tier.badgeBg}`}
          >
            {latestResult.tier.label}
          </div>

          {latestResult.userAnswer ? (
            <div className="mb-5">
              <h3 className="text-2xl font-black text-[#ece5d8]">{latestResult.userAnswer}</h3>
              <p className="mt-1 text-sm text-[#b8afa2]">
                Picked by <strong className="text-white">{latestResult.pickPercent}%</strong> of
                players •{" "}
                <strong className="text-emerald-400">+{latestResult.points} pts</strong>
              </p>
              <p className="mt-1 text-xs italic text-zinc-400">{latestResult.tier.tagline}</p>
            </div>
          ) : (
            <div className="mb-5">
              <h3 className="text-2xl font-black text-[#b8383b]">Time Expired!</h3>
              <p className="mt-1 text-xs text-zinc-400">{latestResult.tier.tagline}</p>
            </div>
          )}

          <button
            ref={nextBtnRef}
            onClick={handleNextRound}
            className="rounded-lg border-b-4 border-[#355366] bg-[#5885a2] px-7 py-3 font-black uppercase tracking-wider text-white transition hover:bg-[#6999b8]"
          >
            {roundIndex + 1 < dailyPrompts.length
              ? "Next Checkpoint →"
              : "See Final Score →"}
          </button>
        </div>
      )}

      {/* SUMMARY SCREEN */}
      {phase === "summary" && (
        <div className="mx-auto max-w-2xl">
          <div className="mb-5 text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-[#cf7336]">
              {isRankedRun ? "Mission Complete" : "Practice Run Complete"}
            </p>
            <h2 className="text-4xl font-black text-[#ffd700]">
              {finalHmu.toLocaleString()}{" "}
              <span className="text-lg font-normal text-zinc-500">
                / {MAX_HMU.toLocaleString()} hmu
              </span>
            </h2>
            <p className="mt-1 font-mono text-xs text-zinc-400">
              Total Score: {totalScore.toLocaleString()} / {MAX_POSSIBLE_SCORE.toLocaleString()} PTS
            </p>
          </div>

          {/* Live Next Ranked Rounds Countdown */}
          <div className="mb-6 rounded-lg border border-[#3c352e] bg-[#181512] px-4 py-3 text-center">
            <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
              Next Ranked Rounds (00:00 UTC)
            </p>
            <p className="mt-0.5 font-mono text-lg font-black text-[#ffd700]">
              {nextResetCountdown || "--h --m --s"}
            </p>
            {!isRankedRun && (
              <p className="mt-1 text-xs text-zinc-400">
                Practice runs don&apos;t post to the Top 30 Scoreboard.
              </p>
            )}
          </div>

          {qualifiesForTop30 && !scoreSubmitted && (
            <form
              onSubmit={handleScoreboardSubmit}
              className="mb-6 rounded-lg border-2 border-[#ffd700]/60 bg-gradient-to-r from-[#ffd700]/15 via-[#262018] to-[#181512] p-4"
            >
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-black uppercase tracking-wider text-[#ffd700]">
                  🏆 Top 30 Score! Enter a Unique Alias for Today&apos;s Global Scoreboard:
                </p>
                <span className="font-mono text-[11px] text-zinc-400">
                  {playerName.length}/{MAX_ALIAS_LENGTH}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={MAX_ALIAS_LENGTH}
                  value={playerName}
                  onChange={(e) => {
                    setPlayerName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  disabled={postingScore}
                  placeholder="Steam / TF2 Alias..."
                  className="flex-1 rounded border border-[#3c352e] bg-[#14110f] px-3 py-2 text-sm font-bold text-[#ece5d8] placeholder-zinc-600 focus:border-[#ffd700] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={postingScore}
                  className="rounded border-b-2 border-[#a88600] bg-[#ffd700] px-4 py-2 text-xs font-black uppercase tracking-wider text-black transition hover:bg-[#ffe033] disabled:opacity-60"
                >
                  {postingScore ? "Saving..." : "Post Score"}
                </button>
              </div>
              {nameError && (
                <p className="mt-2 text-xs font-bold text-[#f2797c]">{nameError}</p>
              )}
            </form>
          )}

          {scoreSubmitted && (
            <div className="mb-6 rounded-lg border border-emerald-500/50 bg-emerald-950/40 px-4 py-2.5 text-center text-xs font-bold text-emerald-300">
              ✅ Posted to Today&apos;s Global Top 30 Scoreboard!
            </div>
          )}

          <div className="mb-6 space-y-2.5">
            {results.map((r, idx) => (
              <div
                key={r.promptId}
                className="flex flex-col justify-between gap-1 rounded-lg border border-[#3c352e] bg-[#181512] p-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-xs text-zinc-500">
                    {idx + 1}. {r.question}
                  </p>
                  <p className="font-bold text-[#ece5d8]">
                    {r.userAnswer ? (
                      <>
                        {r.userAnswer}{" "}
                        <span className="text-xs font-normal text-zinc-400">
                          ({r.pickPercent}% picked)
                        </span>
                      </>
                    ) : (
                      <span className="text-[#b8383b]">Time Expired</span>
                    )}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <span
                    style={{ color: r.tier.hex }}
                    className="block text-xs font-black uppercase"
                  >
                    {r.tier.label}
                  </span>
                  <span className="font-mono text-sm font-bold text-[#ece5d8]">
                    +{r.points} pts
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={handleShare}
              className="rounded-lg border-b-4 border-emerald-900 bg-emerald-600 px-6 py-2.5 font-black uppercase tracking-wide text-white transition hover:bg-emerald-500"
            >
              {copied ? "Copied to Clipboard!" : "Share Results"}
            </button>
            <button
              onClick={startGame}
              className="rounded-lg border-2 border-[#3c352e] bg-[#181512] px-6 py-2.5 font-bold uppercase text-[#ece5d8] transition hover:bg-[#2b2621]"
            >
              Practice Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}