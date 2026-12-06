import { checkRoom } from "@gagufit/core";
import { describe, expect, it } from "vitest";
import { MODEL_ROOMS } from "./model-rooms";
import { FURNITURE_PRESETS } from "./presets";

describe("모델룸", () => {
  it("모든 배치에 경고 없음 - 벽·문·가구 겹침 없음", () => {
    for (const m of Object.values(MODEL_ROOMS)) {
      expect(checkRoom(m.room, FURNITURE_PRESETS), m.id).toEqual([]);
    }
  });
});
