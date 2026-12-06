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

async function signIn(client: ApiClient): Promise<void> {
  const { data } = await client.auth.getSession();
  if (data.session) return;
  const { error } = await client.auth.signInAnonymously();
  if (error) throw error;
}

type ErrorLike = { code?: string; name?: string } | null;

// auth-js는 session_not_found를 AuthSessionMissingError로 바꾸고 로컬 세션을 지움
function isAccountGone(error: ErrorLike): boolean {
  return (
    error?.code === "user_not_found" ||
    error?.name === "AuthSessionMissingError"
  );
}

// 계정이 지워진 세션의 JWT로 읽으면 빈 결과로 성공해 감지할 수 없고, 쓰기는 소유자 외래키(23503)로 실패함
// 외래키 오류는 다른 이유로도 나므로 서버에 확인한 뒤에만 복구
const FOREIGN_KEY_VIOLATION = "23503";

const recovering = new WeakMap<ApiClient, Promise<boolean>>();

async function accessToken(client: ApiClient): Promise<string | undefined> {
  const { data } = await client.auth.getSession();
  return data.session?.access_token;
}

// 동시에 실패한 요청은 복구 한 번을 공유 - 이미 새 세션이면(토큰이 바뀜) 바로 재시도
function recoverIfStale(client: ApiClient, failedToken?: string) {
  let p = recovering.get(client);
  if (!p) {
    p = recover(client, failedToken).finally(() => recovering.delete(client));
    recovering.set(client, p);
  }
  return p;
}

async function recover(client: ApiClient, failedToken?: string) {
  if ((await accessToken(client)) !== failedToken) return true;
  const { error } = await client.auth.getUser();
  if (!isAccountGone(error)) return false;
  await client.auth.signOut({ scope: "local" });
  await ensureSession(client);
  return true;
}

// 의심 오류로 실패하면 복구 후 한 번만 다시 보냄
export async function withSession<T>(
  client: ApiClient,
  run: () => Promise<T>,
): Promise<T> {
  await ensureSession(client);
  const token = await accessToken(client);
  try {
    return await run();
  } catch (error) {
    const suspect = (error as ErrorLike)?.code === FOREIGN_KEY_VIOLATION;
    if (!suspect || !(await recoverIfStale(client, token))) throw error;
    return run();
  }
}
