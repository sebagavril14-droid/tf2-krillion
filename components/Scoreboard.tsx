"use client";

export interface ScoreEntry {
  id: string;
  name: string;
  hmu: number;
  points: number;
  isPlayer?: boolean;
}

interface ScoreboardProps {
  entries: ScoreEntry[];
  destroyed: boolean;
  onRepair?: () => void;
}

export default function Scoreboard({
  entries,
  destroyed,
  onRepair,
}: ScoreboardProps) {
  return (
    <aside
      id="tf2-scoreboard"
      className={`relative w-full lg:w-80 xl:w-96 shrink-0 rounded-xl border-2 p-4 transition-all duration-500 ${
        destroyed
          ? "border-red-900/80 bg-[#120d0b] shadow-[0_0_45px_rgba(220,38,38,0.35)] rotate-[1.5deg] translate-y-2"
          : "border-[#3c352e] bg-[#221e1a] shadow-[0_12px_40px_rgba(0,0,0,0.75)]"
      }`}
    >
      {/* Scorched Overlay & Shattered Wreckage Banner when Detonated */}
      {destroyed && (
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-xl">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(234,88,12,0.35),rgba(10,7,6,0.82)_70%)]" />
          <svg
            className="absolute inset-0 h-full w-full opacity-75"
            viewBox="0 0 300 600"
            fill="none"
          >
            <path
              d="M15 580 L85 470 L60 390 L145 300 L120 210 L210 120 L270 30"
              stroke="#090706"
              strokeWidth="5"
            />
            <path
              d="M85 470 L175 440 L250 510"
              stroke="#090706"
              strokeWidth="4"
            />
            <path
              d="M145 300 L235 275 L285 330"
              stroke="#ef4444"
              strokeOpacity="0.45"
              strokeWidth="2"
            />
          </svg>

          <div className="absolute inset-x-4 top-1/3 -rotate-6 rounded-lg border-2 border-red-500/80 bg-black/90 p-4 text-center shadow-2xl">
            <p className="text-xs font-black uppercase tracking-widest text-red-400">
              💥 Critical Hit!
            </p>
            <h3 className="mt-1 text-lg font-black uppercase tracking-tight text-white">
              Scoreboard Destroyed
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Obliterated by the BLU Payload cart.
            </p>
            {onRepair && (
              <button
                type="button"
                onClick={onRepair}
                className="pointer-events-auto mt-3 rounded border border-[#cf7336] bg-[#cf7336]/20 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-[#cf7336] transition hover:bg-[#cf7336] hover:text-white"
              >
                🔧 Rebuild Scoreboard
              </button>
            )}
          </div>
        </div>
      )}

      {/* Header */}
      <div
        className={`mb-3 flex items-center justify-between border-b border-[#3c352e] pb-2.5 transition-transform duration-500 ${
          destroyed ? "-rotate-2 opacity-40" : ""
        }`}
      >
        <div>
          <h2 className="text-sm font-black uppercase tracking-wider text-[#ece5d8]">
            Top 30 Pushers
          </h2>
          <p className="text-[11px] text-[#a69d90]">
            Top 10 Highlighted • Daily Standings
          </p>
        </div>
        <span className="rounded border border-[#ffd700]/40 bg-[#ffd700]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#ffd700]">
          TOP 30
        </span>
      </div>

      {/* Empty State or 30-Player Leaderboard */}
      {entries.length === 0 ? (
        <div
          className={`flex min-h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-[#3c352e] bg-[#181512]/60 px-4 py-8 text-center transition-opacity duration-500 ${
            destroyed ? "opacity-30" : ""
          }`}
        >
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            No Pushers Yet
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Complete a 7-round run to claim the #1 spot on the board.
          </p>
        </div>
      ) : (
        <div
          className={`max-h-[540px] space-y-1 overflow-y-auto pr-1 transition-all duration-500 ${
            destroyed ? "opacity-35 blur-[0.6px] select-none" : ""
          }`}
        >
          {entries.slice(0, 30).map((entry, idx) => {
            const rank = idx + 1;
            const isTop10 = rank <= 10;

            const brokenTransform = destroyed
              ? idx % 3 === 0
                ? "translate-x-2 rotate-1"
                : idx % 3 === 1
                ? "-translate-x-2 -rotate-1"
                : "translate-y-1 rotate-[0.5deg]"
              : "";

            let rowStyle = "border-transparent bg-[#181512]/70 text-zinc-400";
            let badgeStyle = "bg-[#26221e] text-zinc-500";

            if (isTop10) {
              if (rank === 1) {
                rowStyle =
                  "border-[#ffd700]/70 bg-gradient-to-r from-[#ffd700]/20 via-[#2a2318] to-[#181512] text-[#ece5d8] shadow-[0_0_12px_rgba(255,215,0,0.12)]";
                badgeStyle = "bg-[#ffd700] text-black";
              } else if (rank === 2) {
                rowStyle =
                  "border-zinc-300/60 bg-gradient-to-r from-zinc-300/15 via-[#252220] to-[#181512] text-[#ece5d8]";
                badgeStyle = "bg-zinc-300 text-black";
              } else if (rank === 3) {
                rowStyle =
                  "border-[#cd7f32]/60 bg-gradient-to-r from-[#cd7f32]/20 via-[#261f1a] to-[#181512] text-[#ece5d8]";
                badgeStyle = "bg-[#cd7f32] text-black";
              } else {
                rowStyle =
                  "border-[#cf7336]/45 bg-gradient-to-r from-[#cf7336]/12 to-[#181512] text-[#ece5d8]";
                badgeStyle = "bg-[#cf7336]/30 text-[#ff9b63]";
              }
            }

            if (entry.isPlayer) {
              rowStyle += " ring-1 ring-emerald-400/80";
            }

            return (
              <div
                key={entry.id}
                className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs transition-transform duration-500 ${rowStyle} ${brokenTransform}`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[10px] font-black ${badgeStyle}`}
                  >
                    {rank}
                  </span>
                  <span
                    className={`truncate ${
                      isTop10 ? "font-extrabold" : "font-medium text-zinc-300"
                    }`}
                  >
                    {entry.name}
                  </span>
                  {entry.isPlayer && (
                    <span className="shrink-0 rounded bg-emerald-500/20 px-1 py-0.2 font-mono text-[9px] font-bold text-emerald-300">
                      YOU
                    </span>
                  )}
                </div>

                <div className="ml-2 shrink-0 text-right font-mono">
                  <span
                    className={`text-[11px] font-bold ${
                      isTop10 ? "text-[#ffd700]" : "text-zinc-400"
                    }`}
                  >
                    {entry.points.toLocaleString()}
                  </span>
                  <span className="ml-1 text-[10px] text-zinc-500">pts</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}