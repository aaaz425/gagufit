import { checkRoom, CURRENT_SCHEMA_VERSION, migrate } from "@gagufit/core";
import { describe, expect, it } from "vitest";
import { MODEL_ROOMS } from "./model-rooms";
import { FURNITURE_PRESETS } from "./presets";
import { roomFromTemplate } from "./templates";

describe("모델룸", () => {
  it("모든 배치에 경고 없음 - 벽·문·가구 겹침 없음", () => {
    for (const m of Object.values(MODEL_ROOMS)) {
      expect(checkRoom(m.room, FURNITURE_PRESETS), m.id).toEqual([]);
    }
  });

  it("저장 형식 검증을 통과 - 정수 cm", () => {
    for (const m of Object.values(MODEL_ROOMS)) {
      const room = roomFromTemplate(m);
      const saved = { schemaVersion: CURRENT_SCHEMA_VERSION, room };
      expect(migrate(saved).room, m.id).toEqual(room);
    }
  });
});
