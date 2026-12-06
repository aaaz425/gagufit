import { describe, expect, it } from "vitest";
import {
  floorAreaCm2,
  SIZE_RANGES,
  sizeRangeOf,
  sizeRangeOfRoom,
} from "./size-ranges";

describe("평형 구간", () => {
  it("정수 평은 6 이하 / 7~8 / 9~10 / 11 이상", () => {
    expect([6, 7, 8, 9, 10, 11].map(sizeRangeOf)).toEqual([
      "to-6",
      "7-8",
      "7-8",
      "9-10",
      "9-10",
      "from-11",
    ]);
  });

  it("경계는 소수 평으로 갈림", () => {
    expect(sizeRangeOf(6.5)).toBe("to-6");
    expect(sizeRangeOf(6.6)).toBe("7-8");
    expect(sizeRangeOf(10.5)).toBe("9-10");
  });

  it("대표 치수 방은 자기 구간에 속함", () => {
    for (const [id, { width, depth }] of Object.entries(SIZE_RANGES)) {
      const pyeong = (width * depth + 50000) / 33058;
      expect(sizeRangeOf(pyeong)).toBe(id);
    }
  });

  it("방 치수는 바닥 넓이 경계에서 구간이 갈림", () => {
    const edge = floorAreaCm2(6.5);
    expect(sizeRangeOfRoom(edge, 1)).toBe("to-6");
    expect(sizeRangeOfRoom(edge + 1, 1)).toBe("7-8");
  });

  it("바닥 넓이는 전용면적에서 5㎡를 뺌", () => {
    expect(floorAreaCm2(10)).toBe(330580 - 50000);
  });
});
