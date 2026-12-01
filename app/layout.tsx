import type { Metadata, Viewport } from "next";
import "./globals.css";

const SITE_TITLE = "TF2illion — Daily Payload Rarity Trivia";
const SITE_DESCRIPTION =
  "Test your Team Fortress 2 knowledge across 7 daily prompts. Dig for Collector's-grade deep cuts to push the BLU Payload cart all 9,000 hmu into Badwater's Final Pit!";

export const viewport: Viewport = {
  themeColor: "#cf7336",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://tf2-krillion.vercel.app"
  ),
  title: {
    default: SITE_TITLE,
    template: "%s | TF2illion",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "TF2",
    "Team Fortress 2",
    "TF2illion",
    "TF2 Trivia",
    "TF2 Daily Game",
    "Badwater",
    "Payload",
  ],
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    siteName: "TF2illion",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/api/og",
        width: 1200,
        height: 630,
        alt: SITE_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/api/og"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9536028856183292"
          crossOrigin="anonymous"
        />
      </head>
      <body className="bg-[#14110f] text-[#ece5d8] antialiased">
        {children}
      </body>
    </html>
  );
}