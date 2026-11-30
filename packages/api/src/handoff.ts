import type { ApiClient } from "./client";
import { browserStorage } from "./storage";

// 소셜 로그인에 다녀오는 동안 토큰과 방 개수를 들고 있는 자리 - 이 탭에서만 유효하게 sessionStorage
const KEY = "gagufit:room-handoff";

type Stored = { token: string; count: number };

function read(): Stored | null {
  try {
    const raw = browserStorage("session")?.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Stored>;
    if (typeof v.token !== "string" || typeof v.count !== "number") {
      return null;
    }
    return { token: v.token, count: v.count };
  } catch {
    return null;
  }
}

// 지금 세션 계정의 방 개수 - RLS로 본인 방만 셈
export async function countOwnRooms(client: ApiClient): Promise<number> {
  const { count, error } = await client
    .from("rooms")
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  return count ?? 0;
}

// 익명 세션의 방을 로그인 뒤 계정으로 옮길 일회용 토큰 발급·보관 - 방이 없으면 건너뜀
// 보관 못 하면 방이 사라진 것처럼 보이므로 로그인을 멈추도록 throw
export async function stashRoomHandoff(client: ApiClient): Promise<void> {
  dropStoredRoomHandoff();
  const count = await countOwnRooms(client);
  if (count === 0) return;
  const { data, error } = await client.rpc("issue_room_handoff");
  if (error) throw error;
  const s = browserStorage("session");
  if (!data || !s) throw new Error("handoff-unavailable");
  s.setItem(KEY, JSON.stringify({ token: data, count } satisfies Stored));
}

// 가져올지 물어야 하는 이 기기 방 개수 - 없으면 0
export function storedHandoffCount(): number {
  return read()?.count ?? 0;
}

// 보관한 토큰이 있으면 한 번 쓰고 지움 - 옮긴 방 개수, 없으면 0
export async function claimStoredRoomHandoff(
  client: ApiClient,
): Promise<number> {
  const stored = read();
  if (!stored) return 0;
  dropStoredRoomHandoff();
  const { data, error } = await client.rpc("claim_room_handoff", {
    p_token: stored.token,
  });
  if (error) throw error;
  return data ?? 0;
}

// 버리기를 고른 경우 남은 토큰 정리
export function dropStoredRoomHandoff(): void {
  browserStorage("session")?.removeItem(KEY);
}
