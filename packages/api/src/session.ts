import { isAuthSessionMissingError } from "@supabase/supabase-js";
import type { ApiClient } from "./client";

const pending = new WeakMap<ApiClient, Promise<void>>();

// 동시 호출은 로그인 한 번만 공유
export function ensureSession(client: ApiClient): Promise<void> {
  let p = pending.get(client);
  if (!p) {
    p = signIn(client).finally(() => pending.delete(client));
    pending.set(client, p);
  }
  return p;
}

// 서버 확인은 클라이언트마다 한 번 - 호출마다 네트워크를 타지 않게
const checked = new WeakSet<ApiClient>();

// 계정이 서버에서 지워진 세션인지 - 다른 오류(네트워크 등)는 세션을 그대로 둠
async function isStaleSession(client: ApiClient): Promise<boolean> {
  if (checked.has(client)) return false;
  const { error } = await client.auth.getUser();
  // session_not_found는 auth-js가 로컬 세션을 지우고 AuthSessionMissingError로 돌려줌
  if (error?.code === "user_not_found" || isAuthSessionMissingError(error))
    return true;
  if (!error) checked.add(client);
  return false;
}

async function signIn(client: ApiClient): Promise<void> {
  const { data } = await client.auth.getSession();
  if (data.session) {
    if (!(await isStaleSession(client))) return;
    await client.auth.signOut({ scope: "local" });
  }
  const { error } = await client.auth.signInAnonymously();
  if (error) throw error;
  checked.add(client);
}
