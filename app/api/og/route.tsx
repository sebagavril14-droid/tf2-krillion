import { ImageResponse } from "next/og";

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#14110f",
          backgroundImage:
            "radial-gradient(circle at 80% 25%, rgba(207, 115, 54, 0.25), transparent 55%), radial-gradient(circle at 15% 85%, rgba(88, 133, 162, 0.2), transparent 50%)",
          border: "12px solid #3c352e",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Badge */}
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "68px",
              height: "68px",
              borderRadius: "9999px",
              border: "4px solid #cf7336",
              backgroundColor: "#2a231d",
              color: "#cf7336",
              fontSize: "28px",
              fontWeight: 900,
            }}
          >
            TF2
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: "8px",
              border: "2px solid rgba(207, 115, 54, 0.5)",
              backgroundColor: "rgba(207, 115, 54, 0.14)",
              color: "#cf7336",
              fontSize: "20px",
              fontWeight: 800,
              letterSpacing: "0.14em",
            }}
          >
            PL_BADWATER • 7 DAILY ROUNDS
          </div>
        </div>

        {/* Center Title */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              display: "flex",
              fontSize: "84px",
              fontWeight: 900,
              letterSpacing: "-0.03em",
              color: "#ece5d8",
              lineHeight: 1,
            }}
          >
            TF2 <span style={{ color: "#cf7336", marginLeft: "20px" }}>KRILLION</span>
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              fontSize: "30px",
              color: "#b8afa2",
              maxWidth: "920px",
              lineHeight: 1.35,
            }}
          >
            Dig for obscure TF2 deep cuts to push the BLU Payload cart all{" "}
            <span style={{ color: "#ffd700", fontWeight: 800, margin: "0 8px" }}>
              9,000 hmu
            </span>{" "}
            into the Final Pit.
          </div>
        </div>

        {/* Bottom Rarity Bar */}
        <div style={{ display: "flex", gap: "14px" }}>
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
                display: "flex",
                padding: "10px 18px",
                borderRadius: "8px",
                border: `2px solid ${tier.color}`,
                backgroundColor: "#1c1815",
                color: tier.color,
                fontSize: "18px",
                fontWeight: 900,
                letterSpacing: "0.06em",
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