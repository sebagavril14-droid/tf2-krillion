import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#14110f",
          border: "12px solid #3c352e",
          padding: "56px 64px",
          color: "#ece5d8",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Badge */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "18px",
            }}
          >
            <div
              style={{
                width: "64px",
                height: "64px",
                borderRadius: "9999px",
                border: "4px solid #cf7336",
                backgroundColor: "#2a231d",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 900,
                color: "#cf7336",
              }}
            >
              TF2
            </div>
            <span
              style={{
                fontSize: "24px",
                fontWeight: 800,
                letterSpacing: "3px",
                textTransform: "uppercase",
                color: "#cf7336",
              }}
            >
              pl_badwater • 7 Daily Rounds
            </span>
          </div>

          <div
            style={{
              backgroundColor: "#221e1a",
              border: "2px solid #3c352e",
              borderRadius: "10px",
              padding: "10px 20px",
              fontSize: "20px",
              fontWeight: 800,
              color: "#ffd700",
            }}
          >
            0 / 9,000 HMU
          </div>
        </div>

        {/* Center Title */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              display: "flex",
              fontSize: "96px",
              fontWeight: 900,
              letterSpacing: "-2px",
              lineHeight: 1,
            }}
          >
            <span>TF2</span>
            <span style={{ color: "#cf7336" }}>illion</span>
          </div>
          <div
            style={{
              fontSize: "34px",
              fontWeight: 700,
              color: "#b8afa2",
              maxWidth: "960px",
              lineHeight: 1.3,
            }}
          >
            Daily Payload Rarity Trivia — Dig for obscure TF2 deep cuts to push the cart into the Final Pit.
          </div>
        </div>

        {/* Bottom Rarity Bar */}
        <div
          style={{
            display: "flex",
            gap: "14px",
          }}
        >
          {[
            { label: "UNIQUE", color: "#FFD700" },
            { label: "VINTAGE", color: "#8cb3f5" },
            { label: "GENUINE", color: "#86d196" },
            { label: "STRANGE", color: "#ff9b63" },
            { label: "UNUSUAL", color: "#d39bf7" },
            { label: "COLLECTOR'S", color: "#ff6b6b" },
          ].map((tier) => (
            <div
              key={tier.label}
              style={{
                flex: 1,
                backgroundColor: "#1c1815",
                border: "2px solid #3c352e",
                borderRadius: "10px",
                padding: "12px 8px",
                display: "flex",
                justifyContent: "center",
                fontSize: "17px",
                fontWeight: 900,
                color: tier.color,
              }}
            >
              {tier.label}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}