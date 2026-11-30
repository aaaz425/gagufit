import { CURRENT_SCHEMA_VERSION, type Room } from "@gagufit/core";
import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "./client";
import { getSharedRoom } from "./shares";

const room: Room = {
  name: "내 방",
  width: 300,
  depth: 300,
  height: 240,
  floorMaterial: "floor-light-oak",
  wallMaterial: "wall-white-paint",
  openings: [],
  furniture: [],
};
const TOKEN = "a".repeat(32);

const clientWith = (data: unknown) => {
  const rpc = vi.fn(() => Promise.resolve({ data, error: null }));
  return { client: { rpc } as unknown as ApiClient, rpc };
};

describe("getSharedRoom", () => {
  it("공유된 방을 Room으로 돌려줌", async () => {
    const { client } = clientWith([
      {
        name: "내 방",
        data: { schemaVersion: CURRENT_SCHEMA_VERSION, room },
        updated_at: "t",
      },
    ]);
    expect(await getSharedRoom(client, TOKEN)).toEqual({
      room,
      updatedAt: "t",
    });
  });

  it("없거나 꺼진 토큰은 null", async () => {
    const { client } = clientWith([]);
    expect(await getSharedRoom(client, TOKEN)).toBeNull();
  });

  it("형식이 다른 토큰은 서버에 묻지 않고 null", async () => {
    const { client, rpc } = clientWith([]);
    expect(await getSharedRoom(client, "short")).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
});
