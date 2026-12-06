import { CURRENT_SCHEMA_VERSION, type Room } from "@gagufit/core";
import { describe, expect, it } from "vitest";
import type { ApiClient } from "./client";
import {
  getModelRoom,
  parsePyeong,
  knownTags,
  createModelRoom,
} from "./model-rooms";

const room: Room = {
  name: "내 방",
  width: 300,
  depth: 440,
  height: 240,
  floorMaterial: "floor-light-oak",
  wallMaterial: "wall-white-paint",
  openings: [],
  furniture: [
    {
      id: "f1",
      presetId: "bed",
      position: { x: 55, y: 100 },
      rotation: 0,
      size: { width: 110, depth: 200, height: 40 },
      color: "white",
      price: 99000,
    },
  ],
};

type Inserted = {
  published: boolean;
  data: { schemaVersion: number; room: Room };
};

describe("createModelRoom", () => {
  it("비공개로 만들고 사용자 입력가를 빼 최신 구조로 저장", async () => {
    let inserted: Inserted | undefined;
    const client = {
      from: () => ({
        insert: (row: Inserted) => {
          inserted = row;
          return {
            select: () => ({
              single: async () => ({ data: { id: "x" }, error: null }),
            }),
          };
        },
      }),
    } as unknown as ApiClient;
    await createModelRoom(
      client,
      { name: "이름", pyeong: 4, tags: [], description: "" },
      room,
    );
    expect(inserted?.published).toBe(false);
    expect(inserted?.data.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(inserted?.data.room.furniture[0]).not.toHaveProperty("price");
  });
});

describe("getModelRoom", () => {
  it("방 이름은 평형과 모델룸 이름으로 만듦", async () => {
    const chain: Record<string, unknown> = {
      maybeSingle: async () => ({
        error: null,
        data: {
          id: "a",
          name: "침대 위쪽",
          pyeong: 4,
          tags: [],
          description: "",
          sort_order: 1,
          published: true,
          data: { schemaVersion: CURRENT_SCHEMA_VERSION, room },
        },
      }),
    };
    for (const m of ["select", "eq"]) chain[m] = () => chain;
    const client = { from: () => chain } as unknown as ApiClient;
    expect((await getModelRoom(client, "a"))?.room.name).toBe("4평 침대 위쪽");
  });
});

describe("knownTags", () => {
  it("목록 밖 값과 중복을 빼고 목록 순서로", () => {
    expect(knownTags(["수납", "기타", "재택", "수납"])).toEqual([
      "재택",
      "수납",
    ]);
  });
});

describe("parsePyeong", () => {
  it("1~100 정수만 받음", () => {
    expect(parsePyeong("5")).toBe(5);
    for (const v of ["", "0", "101", "4.5", "a"])
      expect(parsePyeong(v)).toBeNull();
  });
});
