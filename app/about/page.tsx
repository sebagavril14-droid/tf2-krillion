import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#14110f] text-[#ece5d8] flex flex-col">
      {/* Header */}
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
            <Link href="/" className="transition-colors hover:text-[#cf7336]">
              Play
            </Link>
            <Link href="/about" className="text-[#cf7336]">
              About
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-[#cf7336]">
              Privacy
            </Link>
          </nav>
        </div>
      </header>

      {/* About Content */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <div className="space-y-8 rounded-xl border-2 border-[#3c352e] bg-[#221e1a] p-6 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.75)]">
          {/* Chapter 1: About Game */}
          <section>
            <p className="mb-1 text-xs font-bold uppercase tracking-widest text-[#cf7336]">
              Briefing
            </p>
            <h2 className="mb-4 text-2xl font-black uppercase tracking-tight text-[#ece5d8]">
              About Game
            </h2>
            <div className="space-y-4 text-sm leading-relaxed text-[#b8afa2]">
              <p>
                This is a trivia game inspired by the new popular KRILLION game. Answer with your
                most obscure information and knowledge of the game. The rarer the answer, the more
                points. Answers have their score calculated based on other players&apos; answers.
                Make it to the top 30 and claim your spot on the scoreboard! Are you a fresh install
                or a 4000 Hour Veteran? Let&apos;s find out.
              </p>
              <p>
                Test your TF2 Knowledge everyday with these 7 exciting questions. The questions are
                made out of 4 tiered style questions: 2 Easy, 2 Medium, 2 Hard and 1 Veteran. Have
                fun figuring out which question is each tier.
              </p>
              <p className="font-semibold text-[#ece5d8]">
                Have fun and enjoy the game.
              </p>
            </div>
          </section>

          <hr className="border-[#3c352e]" />

          {/* Chapter 2: About Me */}
          <section>
            <p className="mb-1 text-xs font-bold uppercase tracking-widest text-[#cf7336]">
              Creator Note
            </p>
            <h2 className="mb-4 text-2xl font-black uppercase tracking-tight text-[#ece5d8]">
              About Me
            </h2>
            <p className="text-sm leading-relaxed text-[#b8afa2]">
              Welcome to the small side project of a poor college student just tryna make a living,
              not much to say. Here to give you some small TF2 content until the next major update
              comes out &lt;3
            </p>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#2e2924] py-6 text-center text-xs text-zinc-500">
        Not affiliated with Valve Corporation. Team Fortress 2 is a registered trademark of Valve Corporation.
      </footer>
    </div>
  );
}