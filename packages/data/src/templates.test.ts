import { checkRoom } from "@gagufit/core";
import { describe, expect, it } from "vitest";
import { FURNITURE_PRESETS } from "./presets";
import {
  customRoom,
  ROOM_TEMPLATES,
  roomFromTemplate,
  sizeFromPyeong,
} from "./templates";

describe("방 템플릿", () => {
  it("판정 경고 없음 - 빈 상태·문 반대쪽에 침대", () => {
    for (const t of Object.values(ROOM_TEMPLATES)) {
      const room = roomFromTemplate(t);
      expect(checkRoom(room, FURNITURE_PRESETS)).toEqual([]);

      // 문은 아래 벽 - 침대는 위 벽 쪽 가운데
      room.furniture.push({
        id: "f1",
        presetId: "bed",
        position: { x: room.width / 2, y: 110 },
        rotation: 0,
        size: FURNITURE_PRESETS.bed.size,
        color: "beige-fabric",
      });
      expect(checkRoom(room, FURNITURE_PRESETS)).toEqual([]);
    }
  });
});

describe("가구 프리셋", () => {
  it("기본 크기는 최소 크기 이상", () => {
    for (const p of Object.values(FURNITURE_PRESETS)) {
      expect(p.size.width).toBeGreaterThanOrEqual(p.minSize.width);
      expect(p.size.depth).toBeGreaterThanOrEqual(p.minSize.depth);
      expect(p.size.height).toBeGreaterThanOrEqual(p.minSize.height);
    }
  });
});

describe("평수 변환", () => {
  it("3:4 비율, 10cm 단위", () => {
    expect(sizeFromPyeong(5)).toEqual({ width: 350, depth: 470 });
  });

  it("0 이하·숫자 아님·범위 밖은 null", () => {
    expect(sizeFromPyeong(0)).toBeNull();
    expect(sizeFromPyeong(NaN)).toBeNull();
    expect(sizeFromPyeong(0.1)).toBeNull();
    expect(sizeFromPyeong(1000)).toBeNull();
  });
});

describe("직접 입력 방", () => {
  it("문 없이 제한 안으로 맞춤", () => {
    const room = customRoom({ width: 50, depth: 5000, height: 240 });
    expect(room).toMatchObject({ width: 100, depth: 2000, height: 240 });
    expect(room.openings).toEqual([]);
  });
});
