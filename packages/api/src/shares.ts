import { migrate } from "@gagufit/core";
import type { ApiClient } from "./client";
import type { RoomRecord } from "./rooms";

// enable_room_share가 만드는 base64url 24바이트
const TOKEN = /^[A-Za-z0-9_-]{32}$/;

// 링크를 켬 - 이미 켜져 있으면 같은 토큰, 마이룸이 아니거나 가구가 없는 빈 방을 새로 켜면 null
export async function enableShare(
  client: ApiClient,
  roomId: string,
): Promise<string | null> {
  const { data, error } = await client.rpc("enable_room_share", {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data;
}

// 끄면 기존 링크는 열리지 않고, 다시 켜면 새 토큰
export async function disableShare(
  client: ApiClient,
  roomId: string,
): Promise<void> {
  const { error } = await client.rpc("disable_room_share", {
    p_room_id: roomId,
  });
  if (error) throw error;
}

// 꺼져 있으면 null
export async function getShare(
  client: ApiClient,
  roomId: string,
): Promise<string | null> {
  const { data, error } = await client.rpc("get_room_share", {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data;
}

// 로그인 없이 호출 가능 - 없거나 꺼진 토큰, 형식이 다른 토큰은 null
export async function getSharedRoom(
  client: ApiClient,
  token: string,
): Promise<RoomRecord | null> {
  if (!TOKEN.test(token)) return null;
  const { data, error } = await client.rpc("get_shared_room", {
    p_token: token,
  });
  if (error) throw error;
  const row = data?.[0];
  if (!row) return null;
  return { room: migrate(row.data).room, updatedAt: row.updated_at };
}
