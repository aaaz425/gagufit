import type { ApiClient } from "./client";
import { ensureSession } from "./session";
import { browserStorage } from "./storage";

// 소셜 로그인에 다녀오는 동안 토큰을 들고 있는 자리 - 이 탭에서만 유효하게 sessionStorage
const KEY = "gagufit:room-handoff";

// 이 기기 익명 계정의 방 개수
export async function countAnonymousRooms(client: ApiClient): Promise<number> {
  await ensureSession(client);
  const { count, error } = await client
    .from("rooms")
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  return count ?? 0;
}

// 익명 세션에서 일회용 토큰을 발급해 보관 - 만료는 서버가 검사
export async function stashRoomHandoff(client: ApiClient): Promise<boolean> {
  const { data, error } = await client.rpc("issue_room_handoff");
  if (error) throw error;
  const s = browserStorage("session");
  if (!data || !s) return false;
  s.setItem(KEY, data);
  return true;
}

// 보관한 토큰이 있으면 한 번 쓰고 지움 - 옮긴 방 개수, 없으면 0
export async function claimStoredRoomHandoff(
  client: ApiClient,
): Promise<number> {
  const s = browserStorage("session");
  const token = s?.getItem(KEY);
  if (!s || !token) return 0;
  s.removeItem(KEY);
  const { data, error } = await client.rpc("claim_room_handoff", {
    p_token: token,
  });
  if (error) throw error;
  return data ?? 0;
}

// 버리기를 고른 경우 남은 토큰 정리
export function dropStoredRoomHandoff(): void {
  browserStorage("session")?.removeItem(KEY);
}
