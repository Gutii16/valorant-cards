import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "VALORANT COLLECTION | GUTACREW — Álbum de 4.897 cartas HD";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "radial-gradient(circle at 80% 20%, rgba(255,46,76,0.28), transparent 45%), linear-gradient(135deg, #090A0F 0%, #141720 55%, #0B0C11 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
          border: "2px solid rgba(255,46,76,0.35)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "64px",
                height: "64px",
                background: "#FF2E4C",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "26px",
                fontWeight: 900,
                borderRadius: "10px",
              }}
            >
              VC
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "16px", letterSpacing: "4px", color: "#FF6B81", fontWeight: 700 }}>
                GUTACREW · @GUTAARDO16_
              </span>
              <span style={{ fontSize: "22px", fontWeight: 800, color: "#E2E8F0" }}>
                gutacrew.valorantcards.com
              </span>
            </div>
          </div>
          <div
            style={{
              padding: "10px 20px",
              borderRadius: "999px",
              background: "rgba(16,185,129,0.16)",
              border: "1px solid rgba(16,185,129,0.45)",
              color: "#6EE7B7",
              fontSize: "18px",
              fontWeight: 800,
            }}
          >
            100% GRATIS CON TWITCH
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ fontSize: "68px", fontWeight: 900, lineHeight: 1.05, letterSpacing: "1px" }}>
            VALORANT COLLECTION
          </div>
          <div style={{ fontSize: "26px", color: "#CBD5E1", maxWidth: "960px", lineHeight: 1.35 }}>
            Abre packs gratis cada 15 min en la web o con !pack en Twitch. Colecciona 4.897 cartas HD: agentes, skins, mapas, tarjetas, sprays, amuletos, títulos y flex.
          </div>
        </div>

        <div style={{ display: "flex", gap: "20px" }}>
          {[
            "4.897 CARTAS HD",
            "!pack GRATIS C/15 MIN",
            "500 GC + SOBRE BIENVENIDA",
            "INTERCAMBIOS Y RANKING",
          ].map((pill) => (
            <div
              key={pill}
              style={{
                padding: "12px 18px",
                borderRadius: "10px",
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.14)",
                fontSize: "15px",
                fontWeight: 800,
                letterSpacing: "1px",
                color: "#F8FAFC",
              }}
            >
              {pill}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
