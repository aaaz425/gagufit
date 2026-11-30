import { FURNITURE_COLORS } from "@gagufit/data";
import { ImageResponse } from "next/og";
import DefaultImage from "@/app/opengraph-image";
import { SITE_NAME } from "@/site/constants";
import { Brand, C, ogFonts } from "@/site/og";
import { loadSharedRoom } from "@/share/server";

export const alt = `${SITE_NAME} 공유 방`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const STAGE = { width: 480, height: 440 };
const WALL = 10;

export default async function Image({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const room = await loadSharedRoom(token);
  if (!room) return DefaultImage();

  // 방 평면(cm)을 무대에 맞춰 줄임
  const scale = Math.min(
    (STAGE.width - WALL * 2) / room.width,
    (STAGE.height - WALL * 2) / room.depth,
  );
  const w = room.width * scale;
  const d = room.depth * scale;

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
            fontSize: 64,
            fontWeight: 700,
            letterSpacing: -1.6,
            lineHeight: 1.25,
            color: C.ink,
          }}
        >
          {room.name}
        </div>
        <div style={{ display: "flex", fontSize: 24, color: C.inkMuted }}>
          {`가구 ${room.furniture.length}개 · ${room.width} × ${room.depth} cm`}
        </div>
        <div style={{ display: "flex", fontSize: 24, color: C.inkMuted }}>
          gagufit으로 배치한 방이에요
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: STAGE.width,
          height: STAGE.height,
        }}
      >
        <div
          style={{
            display: "flex",
            position: "relative",
            width: w,
            height: d,
            background: C.floor,
            boxShadow: `0 0 0 ${WALL}px ${C.wall}`,
          }}
        >
          {room.furniture.map((f) => (
            <div
              key={f.id}
              style={{
                position: "absolute",
                left: f.position.x * scale - (f.size.width * scale) / 2,
                top: f.position.y * scale - (f.size.depth * scale) / 2,
                width: f.size.width * scale,
                height: f.size.depth * scale,
                borderRadius: 4,
                background: FURNITURE_COLORS[f.color].hex,
                transform: `rotate(${-f.rotation}deg)`,
              }}
            />
          ))}
        </div>
      </div>
    </div>,
    { ...size, fonts: await ogFonts() },
  );
}
