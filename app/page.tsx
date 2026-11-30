"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import KrillionGame from "@/components/KrillionGame";
import Scoreboard, { ScoreEntry } from "@/components/Scoreboard";

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export default function HomePage() {
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [scoreboardDestroyed, setScoreboardDestroyed] = useState(false);
  const [rulesHighlighted, setRulesHighlighted] = useState(false);
  const [playerSubmittedName, setPlayerSubmittedName] = useState<string | null>(null);
  const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchGlobalScoreboard = useCallback(async () => {
    try {
      const res = await fetch("/api/scoreboard", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.entries)) {
        setScores(
          data.entries.map((e: ScoreEntry) => ({
            ...e,
            isPlayer:
              playerSubmittedName !== null &&
              e.name.toLowerCase() === playerSubmittedName.toLowerCase(),
          }))
        );
      }
    } catch {
      // Ignore network errors
    }
  }, [playerSubmittedName]);

  useEffect(() => {
    fetchGlobalScoreboard();
  }, [fetchGlobalScoreboard]);

  async function handleAddScore(
    playerName: string,
    points: number,
    hmu: number
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch("/api/scoreboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: playerName, points, hmu }),
      });

      const data = await res.json();

      if (!res.ok) {
        return { ok: false, error: data.error || "Could not post score." };
      }

      setPlayerSubmittedName(playerName);

      if (data.persisted && Array.isArray(data.entries)) {
        setScores(
          data.entries.map((e: ScoreEntry) => ({
            ...e,
            isPlayer: e.name.toLowerCase() === playerName.toLowerCase(),
          }))
        );
      } else {
        // Local fallback when Redis env vars aren't set yet
        setScores((prev) =>
          [
            ...prev.map((entry) => ({ ...entry, isPlayer: false })),
            {
              id: `player-${Date.now()}`,
              name: playerName,
              points,
              hmu,
              isPlayer: true,
            },
          ]
            .sort((a, b) => b.points - a.points)
            .slice(0, 30)
        );
      }

      return { ok: true };
    } catch {
      return { ok: false, error: "Network error while posting score." };
    }
  }

  function handleNewGame() {
    setScoreboardDestroyed(false);
    fetchGlobalScoreboard();
  }

  function handleScrollToRules(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    const target = document.getElementById("rules");
    if (!target) return;

    const startY = window.scrollY;
    const targetY = target.getBoundingClientRect().top + window.scrollY - 24;
    const distance = targetY - startY;
    const duration = 750;
    const startTime = performance.now();

    function step(now: number) {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / duration);
      const easedT = easeInOutCubic(rawT);

      window.scrollTo(0, startY + distance * easedT);

      if (rawT < 1) {
        requestAnimationFrame(step);
      } else {
        setRulesHighlighted(true);
        if (highlightTimeoutRef.current) {
          clearTimeout(highlightTimeoutRef.current);
        }
        highlightTimeoutRef.current = setTimeout(() => {
          setRulesHighlighted(false);
        }, 2000);
      }
    }

    requestAnimationFrame(step);
  }

  const minTop30Score =
    scores.length < 30 ? 1 : scores[scores.length - 1]?.points ?? 1;

  return (
    <div className="min-h-screen bg-[#14110f] text-[#ece5d8] flex flex-col">
      {/* TF2 Industrial Header */}
      <header className="border-b-2 border-[#3c352e] bg-[#1c1815] px-4 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#cf7336] bg-[#2a231d] font-black text-[#cf7336]">
              TF2
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-[#ece5d8]">
                TF2 <span className="text-[#cf7336]">KRILLION</span>
              </h1>
              <p className="text-xs text-[#a69d90]">Daily Payload Rarity Trivia</p>
            </div>
          </Link>

          <nav className="flex gap-4 text-xs font-bold uppercase tracking-wider text-[#a69d90]">
            <a
              href="#rules"
              onClick={handleScrollToRules}
              className="transition-colors hover:text-[#cf7336]"
            >
              Rules
            </a>
            <Link href="/about" className="transition-colors hover:text-[#cf7336]">
              About
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-[#cf7336]">
              Privacy
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content + Right-Side Top 30 Scoreboard */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center px-4 py-8">
        {/* Two-Column Arena: Game on Left, Top 30 Scoreboard on Right */}
        <div className="flex w-full flex-col items-start gap-6 lg:flex-row">
          <KrillionGame
            minTop30Score={minTop30Score}
            existingScoreboardNames={scores.map((s) => s.name)}
            onAddScore={handleAddScore}
            onDetonate={() => setScoreboardDestroyed(true)}
            onNewGame={handleNewGame}
          />

          <Scoreboard
            entries={scores}
            destroyed={scoreboardDestroyed}
            onRepair={() => setScoreboardDestroyed(false)}
          />
        </div>

        {/* Rules & Rarity Breakdown Section (Helps SEO & AdSense Content Review) */}
        <section
          id="rules"
          className={`mt-12 w-full rounded-xl border-2 p-6 text-sm transition-all duration-500 ${
            rulesHighlighted
              ? "border-[#cf7336] bg-[#2a2119] text-[#ece5d8] shadow-[0_0_30px_rgba(207,115,54,0.35)] ring-2 ring-[#ffd700]/60"
              : "border-[#3c352e] bg-[#1c1815] text-[#a69d90]"
          }`}
        >
          <h2 className="mb-2 text-base font-black uppercase tracking-wide text-[#ece5d8]">
            How Payload Rarity Works
          </h2>
          <p className="mb-5 leading-relaxed">
            Every day at <strong className="text-[#ece5d8]">00:00 UTC</strong>, 7 new Team Fortress 2
            prompts go live across four hidden difficulty tiers (2 Easy, 2 Medium, 2 Hard, and 1
            Veteran). Every valid answer is scored by how rarely other players pick it:
          </p>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { name: "Unique", range: "> 25% picked", pts: "100–359 pts", color: "#FFD700" },
              { name: "Vintage", range: "12–25% picked", pts: "360–559 pts", color: "#8cb3f5" },
              { name: "Genuine", range: "5–12% picked", pts: "560–739 pts", color: "#86d196" },
              { name: "Strange", range: "1.5–5% picked", pts: "740–879 pts", color: "#ff9b63" },
              { name: "Unusual", range: "0.4–1.5% picked", pts: "880–959 pts", color: "#d39bf7" },
              { name: "Collector's", range: "≤ 0.4% picked", pts: "960–1,000 pts", color: "#ff6b6b" },
            ].map((tier) => (
              <div
                key={tier.name}
                className="rounded-lg border border-[#3c352e] bg-[#14110f] p-3"
              >
                <p style={{ color: tier.color }} className="text-xs font-black uppercase">
                  {tier.name}
                </p>
                <p className="mt-1 font-mono text-[11px] text-[#ece5d8]">{tier.pts}</p>
                <p className="text-[11px] text-zinc-500">{tier.range}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#2e2924] py-6 text-center text-xs text-zinc-500">
        Not affiliated with Valve Corporation. Team Fortress 2 is a registered trademark of Valve Corporation.
      </footer>
    </div>
  );
}