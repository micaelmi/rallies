import { ImageResponse } from "next/og";

export const alt = "Rallies — Table Tennis Scoreboard, Tournaments & Clubs";
export const size = {
  width: 1200,
  height: 630
};
export const contentType = "image/png";

type OpenGraphImageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export default async function OpenGraphImage({ params }: OpenGraphImageProps) {
  const { locale } = await params;
  const isPt = locale === "pt-BR";

  const eyebrow = isPt
    ? "PLACAR AO VIVO • TORNEIOS • LIGAS • CLUBES"
    : "LIVE SCOREBOARD • TOURNAMENTS • LEAGUES • CLUBS";
  const headline = isPt
    ? "Seu tênis de mesa conectado na beira da mesa."
    : "Every point, club, and tournament—connected.";
  const subtitle = isPt
    ? "Marque pontos grátis pelo celular, crie chaves de torneio e monte seu cartão oficial de atleta."
    : "Score matches live from your phone, run automated brackets, and build your collectible athlete card.";
  const chips = isPt
    ? ["Placar Tátil Grátis", "Chaves & Pódio", "Clubes", "Cartão 3D"]
    : ["Free Touch Scoreboard", "Brackets & Podium", "Clubs", "3D Athlete Card"];
  const sideALabel = isPt ? "LADO A" : "SIDE A";
  const sideBLabel = isPt ? "LADO B" : "SIDE B";
  const liveLabel = isPt ? "AO VIVO" : "LIVE";
  const serveLabel = isPt ? "SAQUE" : "SERVE";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "linear-gradient(135deg, #070D19 0%, #0F1E36 55%, #070D19 100%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
          position: "relative"
        }}
      >
        {/* Subtle Blue / Crimson corner glows */}
        <div
          style={{
            position: "absolute",
            top: "-120px",
            left: "-100px",
            width: "460px",
            height: "460px",
            borderRadius: "9999px",
            background: "rgba(37, 99, 235, 0.24)",
            display: "flex"
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-140px",
            right: "-80px",
            width: "420px",
            height: "420px",
            borderRadius: "9999px",
            background: "rgba(230, 57, 70, 0.20)",
            display: "flex"
          }}
        />

        {/* Left: Copy & Brand */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "62%",
            gap: "22px",
            position: "relative"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                borderBottom: "4px solid #1E3A8A",
                fontSize: "24px",
                fontWeight: 800,
                color: "#FFFFFF"
              }}
            >
              R
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "30px",
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "#FFFFFF"
              }}
            >
              Rallies
            </div>
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "16px",
              fontWeight: 700,
              letterSpacing: "0.14em",
              color: "#FF9F1C"
            }}
          >
            {eyebrow}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "52px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.02em",
              color: "#FFFFFF"
            }}
          >
            {headline}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "22px",
              lineHeight: 1.4,
              color: "#94A3B8"
            }}
          >
            {subtitle}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "4px" }}>
            {chips.map((chip) => (
              <div
                key={chip}
                style={{
                  display: "flex",
                  padding: "8px 16px",
                  borderRadius: "9999px",
                  background: "rgba(15, 30, 54, 0.9)",
                  border: "1px solid #1E3354",
                  color: "#E2E8F0",
                  fontSize: "16px",
                  fontWeight: 600
                }}
              >
                {chip}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Stylized Court Scoreboard Widget */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "33%",
            padding: "24px",
            borderRadius: "28px",
            background: "#0F1E36",
            border: "2px solid #1E3354",
            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
            gap: "18px",
            position: "relative"
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between"
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "5px 12px",
                borderRadius: "9999px",
                background: "rgba(16, 185, 129, 0.16)",
                border: "1px solid rgba(16, 185, 129, 0.45)",
                color: "#6EE7B7",
                fontSize: "13px",
                fontWeight: 700
              }}
            >
              ● {liveLabel}
            </div>
            <div
              style={{
                display: "flex",
                color: "#FF9F1C",
                fontSize: "14px",
                fontWeight: 700
              }}
            >
              BO5 · SET 3
            </div>
          </div>

          <div style={{ display: "flex", gap: "12px", alignItems: "stretch" }}>
            {/* Side A */}
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "24px 12px",
                borderRadius: "20px",
                background: "linear-gradient(180deg, #0B3B60 0%, #072540 100%)",
                border: "1px solid rgba(56, 189, 248, 0.35)",
                gap: "8px"
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "14px",
                  fontWeight: 700,
                  color: "#7DD3FC",
                  letterSpacing: "0.08em"
                }}
              >
                {sideALabel}
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: "84px",
                  fontWeight: 800,
                  lineHeight: 1,
                  color: "#FFFFFF"
                }}
              >
                11
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "3px 10px",
                  borderRadius: "9999px",
                  background: "rgba(16, 185, 129, 0.2)",
                  color: "#6EE7B7",
                  fontSize: "12px",
                  fontWeight: 700
                }}
              >
                {serveLabel}
              </div>
            </div>

            {/* Side B */}
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "24px 12px",
                borderRadius: "20px",
                background: "linear-gradient(180deg, #6B1420 0%, #3D0A11 100%)",
                border: "1px solid rgba(230, 57, 70, 0.4)",
                gap: "8px"
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "14px",
                  fontWeight: 700,
                  color: "#FDA4AF",
                  letterSpacing: "0.08em"
                }}
              >
                {sideBLabel}
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: "84px",
                  fontWeight: 800,
                  lineHeight: 1,
                  color: "#FFFFFF"
                }}
              >
                9
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#FECDD3"
                }}
              >
                2 SETS
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              padding: "10px 14px",
              borderRadius: "14px",
              background: "rgba(255, 159, 28, 0.12)",
              border: "1px solid rgba(255, 159, 28, 0.35)",
              color: "#FCD34D",
              fontSize: "15px",
              fontWeight: 700
            }}
          >
            rallies.app
          </div>
        </div>
      </div>
    ),
    {
      ...size
    }
  );
}
