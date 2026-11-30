import { ImageResponse } from "next/og";
import { HEADLINE, SITE_NAME, SITE_TAGLINE } from "@/site/constants";
import { Brand, C, ogFonts, Piece } from "@/site/og";

export const alt = `${SITE_NAME} - ${HEADLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 80px",
        gap: 48,
        background: C.surface,
        fontFamily: "Pretendard",
      }}
    >
      <div
        style={{ display: "flex", flexDirection: "column", flex: 1, gap: 36 }}
      >
        <Brand />
        <div
          style={{
            display: "flex",
            whiteSpace: "pre-line",
            fontSize: 64,
            fontWeight: 700,
            letterSpacing: -1.6,
            lineHeight: 1.25,
            color: C.ink,
          }}
        >
          {HEADLINE.replace(", ", ",\n")}
        </div>
        <div style={{ fontSize: 24, color: C.inkMuted }}>{SITE_TAGLINE}</div>
      </div>

      <div
        style={{
          display: "flex",
          position: "relative",
          width: 380,
          height: 440,
          background: C.floor,
          boxShadow: `0 0 0 10px ${C.wall}`,
        }}
      >
        <Piece
          box={{ x: 28, y: 428, w: 100, h: 12 }}
          style={{ background: C.canvas }}
        />
        <Piece
          box={{ x: 28, y: 28, w: 120, h: 170 }}
          style={{
            background: C.furniture,
            borderRadius: 10,
            boxShadow: `0 0 0 4px ${C.primary}, 0 0 0 10px ${C.primarySelection}`,
          }}
        />
        <Piece
          box={{ x: 272, y: 28, w: 80, h: 150 }}
          style={{ background: C.furniture, borderRadius: 10 }}
        />
        <Piece
          box={{ x: 172, y: 306, w: 180, h: 84 }}
          style={{ background: C.furniture, borderRadius: 10 }}
        />
        <Piece
          box={{ x: 232, y: 364, w: 60, h: 60 }}
          style={{
            background: C.dangerSoft,
            borderRadius: 10,
            boxShadow: `0 0 0 3px ${C.danger}`,
          }}
        />
      </div>
    </div>,
    {
      ...size,
      fonts: await ogFonts(),
    },
  );
}
