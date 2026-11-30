import type { ApiClient } from "./client";
import { browserStorage } from "./storage";

// 로그인 뒤 이 기기 익명 방을 어떻게 할지 고를 때까지 토큰과 방 개수를 보관
// "다음에 선택"이 탭을 닫아도 남게 localStorage
const KEY = "gagufit:room-handoff";

type Stored = { token: string; count: number };

function read(): Stored | null {
  try {
    const raw = browserStorage("local")?.getItem(KEY);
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

function drop(): void {
  browserStorage("local")?.removeItem(KEY);
}

// 익명 세션의 방을 넘길 일회용 토큰 발급·보관 - 방이 없으면 아직 고르지 않은 이전 토큰을 그대로 둠
// 보관 못 하면 방이 사라진 것처럼 보이므로 로그인을 멈추도록 throw
export async function stashRoomHandoff(client: ApiClient): Promise<void> {
  const { count, error } = await client
    .from("rooms")
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  if (!count) return;
  const { data, error: rpcError } = await client.rpc("issue_room_handoff");
  if (rpcError) throw rpcError;
  const s = browserStorage("local");
  if (!data || !s) throw new Error("handoff-unavailable");
  s.setItem(KEY, JSON.stringify({ token: data, count } satisfies Stored));
}

// 아직 고르지 않은 이 기기 방 개수 - 없으면 0
export function pendingHandoffCount(): number {
  return read()?.count ?? 0;
}

// 연동 - 로그인한 계정으로 방을 옮기고 옮긴 개수를 돌려줌
export async function claimRoomHandoff(client: ApiClient): Promise<number> {
  const stored = read();
  if (!stored) return 0;
  const { data, error } = await client.rpc("claim_room_handoff", {
    p_token: stored.token,
  });
  if (error) throw error;
  drop();
  return data ?? 0;
}

// 폐기 - 이 기기 익명 계정을 방과 함께 삭제
export async function discardRoomHandoff(client: ApiClient): Promise<void> {
  const stored = read();
  if (!stored) return;
  const { error } = await client.rpc("discard_room_handoff", {
    p_token: stored.token,
  });
  if (error) throw error;
  drop();
}
