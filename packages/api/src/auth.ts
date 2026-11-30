import type { ApiClient } from "./client";
import { pendingHandoffCount, stashRoomHandoff } from "./handoff";
import { ensureSession } from "./session";
import { browserStorage } from "./storage";

// 수단 추가는 한 줄 추가로 끝나게 - 앱의 signInWithIdToken도 오른쪽 Supabase 이름을 씀
// 기본 제공자는 이메일·이름·사진을 늘 요청해서 openid만 요청하는 커스텀 OIDC로 등록
const SUPABASE_PROVIDERS = {
  kakao: "custom:kakao",
  google: "custom:google",
} as const;

export type AuthProvider = keyof typeof SUPABASE_PROVIDERS;

// 구글은 브라우저에 계정이 하나면 확인 없이 넘어가서 매번 계정을 고르게 함
const AUTH_QUERY: Partial<Record<AuthProvider, Record<string, string>>> = {
  google: { prompt: "select_account" },
};

function oauthOptions(provider: AuthProvider, redirectTo: string) {
  return {
    provider: SUPABASE_PROVIDERS[provider],
    options: { redirectTo, queryParams: AUTH_QUERY[provider] },
  };
}

export function isAuthProvider(value: unknown): value is AuthProvider {
  return typeof value === "string" && Object.hasOwn(SUPABASE_PROVIDERS, value);
}

function toAuthProvider(supabaseName: string): AuthProvider | undefined {
  return (Object.keys(SUPABASE_PROVIDERS) as AuthProvider[]).find(
    (p) => SUPABASE_PROVIDERS[p] === supabaseName,
  );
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
    .map((i) => toAuthProvider(i.provider))
    .filter((p) => p !== undefined);
  return { isAnonymous: false, providers };
}

export type SignInOptions = { redirectTo: string };

// 익명 세션이면 이 기기 방을 넘길 토큰을 먼저 보관 - 브라우저가 소셜 로그인 화면으로 이동
// 익명 계정에 linkIdentity로 붙이지 않음 - Supabase Auth가 이메일 없는 수단(카카오) 연결 때 빈 주소로 확인 메일을 보내다 실패
export async function signInWithProvider(
  client: ApiClient,
  provider: AuthProvider,
  { redirectTo }: SignInOptions,
): Promise<void> {
  const { data } = await client.auth.getSession();
  if (data.session?.user.is_anonymous) await stashRoomHandoff(client);
  const { error } = await client.auth.signInWithOAuth(
    oauthOptions(provider, redirectTo),
  );
  if (error) throw error;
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

// 소셜 로그인에서 돌아온 코드를 세션으로 교환 - 연동·폐기를 물을 이 기기 방 개수를 돌려줌 (없으면 0)
export async function completeSignIn(
  client: ApiClient,
  code: string,
): Promise<number> {
  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) throw error;
  return pendingHandoffCount();
}

// 탈퇴 전 재인증 - 연결 끊기에 쓸 소셜 액세스 토큰은 로그인 직후에만 받을 수 있음
// 재인증 결과가 지금 계정과 같은지 확인하려고 계정 번호를 세션 동안만 들고 있음
const WITHDRAW_KEY = "gagufit:withdraw-user";

export async function startWithdrawReauth(
  client: ApiClient,
  provider: AuthProvider,
  redirectTo: string,
): Promise<void> {
  const { data } = await client.auth.getSession();
  const id = data.session?.user.id;
  const s = browserStorage("session");
  if (!id || !s) throw new Error("no-session");
  s.setItem(WITHDRAW_KEY, id);
  const { error } = await client.auth.signInWithOAuth(
    oauthOptions(provider, redirectTo),
  );
  if (error) throw error;
}

// 재인증에서 다른 소셜 계정을 고른 경우 - 그 계정이 이번에 새로 생겼으면 지웠고 연결 끊기용 토큰을 담음
export class WithdrawMismatchError extends Error {
  constructor(readonly strayProviderToken: string | null) {
    super("account-mismatch");
  }
}

// 방금 만들어진 빈 계정 - 재인증 실수로 생긴 계정만 지우고 기존 다른 계정은 건드리지 않음
const FRESH_MS = 60_000;

async function isFreshEmptyAccount(
  client: ApiClient,
  createdAt: string,
): Promise<boolean> {
  if (Date.now() - Date.parse(createdAt) > FRESH_MS) return false;
  const { count, error } = await client
    .from("rooms")
    .select("id", { count: "exact", head: true });
  return !error && count === 0;
}

// 다른 소셜 계정으로 돌아오면(또는 기록이 없으면) 막음 - 엉뚱한 계정을 지우지 않게
// 이 기기에서 로그아웃해 새 익명 세션으로 돌아감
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
    const fresh = await isFreshEmptyAccount(client, data.user.created_at);
    // 지우지 못해도 탈퇴 중단 안내는 그대로 - 빈 계정이 남을 뿐
    const deleted = fresh && !(await client.rpc("delete_account")).error;
    await client.auth.signOut({ scope: "local" });
    await ensureSession(client);
    throw new WithdrawMismatchError(
      deleted ? (data.session.provider_token ?? null) : null,
    );
  }
  return { providerToken: data.session.provider_token ?? null };
}
