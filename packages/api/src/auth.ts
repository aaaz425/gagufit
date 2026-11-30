import type { ApiClient } from "./client";
import { claimStoredRoomHandoff } from "./handoff";
import { ensureSession } from "./session";
import { browserStorage } from "./storage";

// 수단 추가는 이름 추가로 끝나게 - 앱의 signInWithIdToken도 같은 이름을 씀
export type AuthProvider = "kakao" | "google";

const PROVIDERS: Record<AuthProvider, true> = { kakao: true, google: true };

export function isAuthProvider(value: unknown): value is AuthProvider {
  return typeof value === "string" && Object.hasOwn(PROVIDERS, value);
}

export type Account = {
  /** 세션이 없는 경우도 익명 */
  isAnonymous: boolean;
  /** 연결된 소셜 수단 이름만 - 계정 식별자·이메일은 읽지 않음 */
  providers: AuthProvider[];
};

// 세션을 만들지 않음 - 로그인 전 화면이 익명 계정을 늘리지 않게
export async function getAccount(client: ApiClient): Promise<Account> {
  const { data } = await client.auth.getSession();
  const user = data.session?.user;
  if (!user || user.is_anonymous) return { isAnonymous: true, providers: [] };
  const { data: ids, error } = await client.auth.getUserIdentities();
  if (error) throw error;
  const providers = (ids?.identities ?? [])
    .map((i) => i.provider)
    .filter(isAuthProvider);
  return { isAnonymous: false, providers };
}

// 익명 연결이 "이미 다른 계정에 연결된 수단" 오류로 돌아올 때 콜백 주소에 실리는 코드
export const IDENTITY_EXISTS = "identity_already_exists";

export type SignInOptions = {
  redirectTo: string;
  /** 이미 가입된 계정으로 전환 - 익명 연결이 IDENTITY_EXISTS로 막힌 뒤 */
  existing?: boolean;
};

// 익명 세션이면 그 계정에 연결(방 유지), 아니면 새 로그인 - 브라우저가 소셜 로그인 화면으로 이동
export async function signInWithProvider(
  client: ApiClient,
  provider: AuthProvider,
  { redirectTo, existing }: SignInOptions,
): Promise<void> {
  const { data } = await client.auth.getSession();
  const anonymous = !existing && data.session?.user.is_anonymous;
  const options = { redirectTo };
  const { error } = anonymous
    ? await client.auth.linkIdentity({ provider, options })
    : await client.auth.signInWithOAuth({ provider, options });
  if (error) throw error;
}

// 로그인 상태에서 다른 수단 추가
export async function linkProvider(
  client: ApiClient,
  provider: AuthProvider,
  redirectTo: string,
): Promise<void> {
  const { error } = await client.auth.linkIdentity({
    provider,
    options: { redirectTo },
  });
  if (error) throw error;
}

// 마지막 수단은 서버(GoTrue)가 막음
export async function unlinkProvider(
  client: ApiClient,
  provider: AuthProvider,
): Promise<void> {
  const { data, error } = await client.auth.getUserIdentities();
  if (error) throw error;
  const target = data.identities.find((i) => i.provider === provider);
  if (!target) throw new Error("not-linked");
  const { error: unlinkError } = await client.auth.unlinkIdentity(target);
  if (unlinkError) throw unlinkError;
}

// 로그아웃 후 새 익명 세션 - 로그인 전 방은 다시 로그인해야 보임
// 이 기기 세션만 끝냄 - 다른 기기는 로그인 유지
export async function signOut(client: ApiClient): Promise<void> {
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) throw error;
  await ensureSession(client);
}

// 계정과 방을 모두 삭제 - 소셜 연결 끊기는 호출 쪽 몫
export async function deleteAccount(client: ApiClient): Promise<void> {
  const { error } = await client.rpc("delete_account");
  if (error) throw error;
  // 서버 세션은 이미 사라짐 - 로컬만 정리하고 새 익명 세션
  await client.auth.signOut({ scope: "local" });
  await ensureSession(client);
}

// 소셜 로그인에서 돌아온 코드를 세션으로 교환 - 넘기기 토큰이 있으면 이 기기 익명 방을 가져옴
// 가져온 방 개수를 돌려줌 (없으면 0)
export async function completeSignIn(
  client: ApiClient,
  code: string,
): Promise<number> {
  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) throw error;
  // 방 옮기기 실패가 로그인을 막지 않게
  return claimStoredRoomHandoff(client).catch(() => 0);
}

// 탈퇴 전 카카오 재인증 - 연결 끊기에 쓸 액세스 토큰은 로그인 직후에만 받을 수 있음
// 재인증 결과가 지금 계정과 같은지 확인하려고 계정 번호를 세션 동안만 들고 있음
const WITHDRAW_KEY = "gagufit:withdraw-user";

export async function startWithdrawReauth(
  client: ApiClient,
  redirectTo: string,
): Promise<void> {
  const { data } = await client.auth.getSession();
  const id = data.session?.user.id;
  const s = browserStorage("session");
  if (!id || !s) throw new Error("no-session");
  s.setItem(WITHDRAW_KEY, id);
  const { error } = await client.auth.signInWithOAuth({
    provider: "kakao",
    options: { redirectTo },
  });
  if (error) throw error;
}

// 다른 카카오 계정으로 돌아오면(또는 기록이 없으면) "account-mismatch"로 막음 - 엉뚱한 계정을 지우지 않게
// 이때 새로 생긴 다른 계정은 지우지 않고 이 기기에서만 로그아웃해 새 익명 세션으로 돌아감
export async function finishWithdrawReauth(
  client: ApiClient,
  code: string,
): Promise<{ providerToken: string | null }> {
  const s = browserStorage("session");
  const expected = s?.getItem(WITHDRAW_KEY);
  s?.removeItem(WITHDRAW_KEY);
  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error) throw error;
  if (!expected || data.user.id !== expected) {
    await client.auth.signOut({ scope: "local" });
    await ensureSession(client);
    throw new Error("account-mismatch");
  }
  return { providerToken: data.session.provider_token ?? null };
}
