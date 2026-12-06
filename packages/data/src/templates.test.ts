import { checkRoom } from "@gagufit/core";
import { describe, expect, it } from "vitest";
import { FURNITURE_PRESETS } from "./presets";
import { customRoom } from "./templates";

describe("방 만들기", () => {
  it("현관문 있는 빈 방과 침대를 두어도 판정 경고 없음", () => {
    const room = customRoom({ width: 330, depth: 450, height: 240 }, true);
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

describe("방 크기 제한", () => {
  it("문 없이 제한 안으로 맞춤", () => {
    const room = customRoom({ width: 50, depth: 5000, height: 240 });
    expect(room).toMatchObject({ width: 100, depth: 2000, height: 240 });
    expect(room.openings).toEqual([]);
  });
});
