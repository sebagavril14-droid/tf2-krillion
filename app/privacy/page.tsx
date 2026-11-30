import Link from "next/link";

export default function PrivacyPage() {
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
            <Link href="/about" className="transition-colors hover:text-[#cf7336]">
              About
            </Link>
            <Link href="/privacy" className="text-[#cf7336]">
              Privacy
            </Link>
          </nav>
        </div>
      </header>

      {/* Privacy Policy Content */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <div className="rounded-xl border-2 border-[#3c352e] bg-[#221e1a] p-6 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.75)]">
          <p className="mb-1 text-xs font-bold uppercase tracking-widest text-[#cf7336]">
            Mann Co. Legal Notice
          </p>
          <h2 className="mb-2 text-2xl font-black uppercase tracking-tight text-[#ece5d8]">
            Privacy Policy
          </h2>
          <p className="mb-6 text-xs text-zinc-500">
            Last Updated: November 2026
          </p>

          <div className="space-y-6 text-sm leading-relaxed text-[#b8afa2]">
            <section>
              <h3 className="mb-1.5 text-base font-extrabold text-[#ece5d8]">
                1. No Personal Information Collected or Sold
              </h3>
              <p>
                TF2 Krillion does not require an account, login, email address, password, or Steam
                credentials to play. We do not collect, harvest, sell, rent, or trade your personal
                information to anyone. Any display name or alias you type for the scoreboard is
                strictly optional and should never include your real name or private details.
              </p>
            </section>

            <section>
              <h3 className="mb-1.5 text-base font-extrabold text-[#ece5d8]">
                2. Browser Storage (LocalStorage)
              </h3>
              <p>
                To calculate live answer rarity percentages and keep track of your current trivia
                session, TF2 Krillion stores basic gameplay counters directly inside your own web
                browser&apos;s <code className="rounded bg-[#14110f] px-1.5 py-0.5 text-xs text-[#cf7336]">localStorage</code>.
                This data stays on your device and can be cleared at any time through your browser
                settings.
              </p>
            </section>

            <section>
              <h3 className="mb-1.5 text-base font-extrabold text-[#ece5d8]">
                3. Cookies &amp; Third-Party Advertising
              </h3>
              <p>
                TF2 Krillion may display third-party advertisements (such as Google AdSense) to keep
                the site free to play. Third-party ad vendors may use cookies or similar web
                technologies to serve ads based on your prior visits to this or other websites. You
                can opt out of personalized advertising by visiting{" "}
                <a
                  href="https://adssettings.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#cf7336] underline hover:text-[#e08244]"
                >
                  Google Ads Settings
                </a>
                .
              </p>
            </section>

            <section>
              <h3 className="mb-1.5 text-base font-extrabold text-[#ece5d8]">
                4. External Links &amp; Valve Disclaimer
              </h3>
              <p>
                Our site may contain links to external websites whose content and privacy practices
                we do not control. TF2 Krillion is an independent fan-made trivia project and is not
                affiliated with, endorsed, or sponsored by Valve Corporation. Team Fortress 2 is a
                registered trademark of Valve Corporation.
              </p>
            </section>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#2e2924] py-6 text-center text-xs text-zinc-500">
        Not affiliated with Valve Corporation. Team Fortress 2 is a registered trademark of Valve Corporation.
      </footer>
    </div>
  );
}