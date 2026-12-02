import { readFile } from "node:fs/promises";
import { join } from "node:path";

// 링크 미리보기 이미지 공통 - 기본 이미지와 공유 방 이미지가 함께 씀

// satori는 가변 글꼴을 못 읽어 정적 파일 사용, 색은 globals.css 토큰과 같은 값
export const C = {
  primary: "#0b7d61",
  ink: "#1f2328",
  inkMuted: "#5b616e",
  canvas: "#ffffff",
  surface: "#f8f6f2",
  primarySelection: "#0b7d6133",
  danger: "#c8343a",
  dangerSoft: "#fcebec",
  floor: "#f1e8da",
  wall: "#3d3a36",
  furniture: "#d4c3aa",
};

// 글꼴은 생성 때만 읽기 - 동적 페이지 메타데이터가 이 모듈을 런타임에 불러옴
// 파일마다 경로를 통째로 적어야 trace가 이 3개만 담음 - 폴더+변수 파일명이면 글꼴 폴더 전체가 함수에 들어감
export async function ogFonts() {
  const [regular, bold, extraBold] = await Promise.all([
    readFile(
      join(
        process.cwd(),
        "node_modules/pretendard/dist/public/static/Pretendard-Regular.otf",
      ),
    ),
    readFile(
      join(
        process.cwd(),
        "node_modules/pretendard/dist/public/static/Pretendard-Bold.otf",
      ),
    ),
    readFile(
      join(
        process.cwd(),
        "node_modules/pretendard/dist/public/static/Pretendard-ExtraBold.otf",
      ),
    ),
  ]);
  return [
    {
      name: "Pretendard",
      data: regular,
      weight: 400 as const,
      style: "normal" as const,
    },
    {
      name: "Pretendard",
      data: bold,
      weight: 700 as const,
      style: "normal" as const,
    },
    {
      name: "Pretendard",
      data: extraBold,
      weight: 800 as const,
      style: "normal" as const,
    },
  ];
}

export type Box = { x: number; y: number; w: number; h: number };

export function Piece({
  box,
  style,
}: {
  box: Box;
  style: Record<string, string | number>;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: box.x,
        top: box.y,
        width: box.w,
        height: box.h,
        ...style,
      }}
    />
  );
}

export function Brand() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 56,
          height: 56,
          borderRadius: 14,
          background: C.primary,
        }}
      >
        {/* lucide armchair - 서버 코드에서 lucide 컴포넌트를 못 써서 경로를 직접 둠 */}
        <svg
          width={32}
          height={32}
          viewBox="0 0 24 24"
          fill="none"
          stroke={C.canvas}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3" />
          <path d="M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z" />
          <path d="M5 18v2" />
          <path d="M19 18v2" />
        </svg>
      </div>
      <div
        style={{
          fontSize: 40,
          fontWeight: 800,
          letterSpacing: -0.8,
          color: C.ink,
        }}
      >
        gagufit
      </div>
    </div>
  );
}
