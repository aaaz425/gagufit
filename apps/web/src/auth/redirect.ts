import type { AuthProvider } from "@gagufit/api";

export const AUTH_CALLBACK_PATH = "/auth/callback";

// 앱 안 경로만 허용 - 바깥 주소로 보내는 로그인 주소 악용 방지
// 탭·줄바꿈은 브라우저가 지워서 `/\t/host`가 `//host`가 되므로 제어 문자와 `\`가 있으면 거부
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return "/";
  return next;
}

// 쿼리를 붙이면 Supabase 허용 주소와 안 맞을 수 있어 고정 주소만 씀
export function callbackUrl(): string {
  return `${location.origin}${AUTH_CALLBACK_PATH}`;
}

export type AuthIntent = "login" | "link" | "withdraw";

export type PendingAuth = {
  next: string;
  provider: AuthProvider | null;
  intent: AuthIntent;
};

// 소셜 로그인에 다녀오는 동안 돌아갈 곳을 탭 안에만 보관 - 계정 정보는 담지 않음
const KEY = "gagufit:auth-pending";

export function savePending(pending: PendingAuth): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(pending));
  } catch {
    // 못 저장하면 로그인 뒤 홈으로 돌아감
  }
}

export function readPending(): PendingAuth | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<PendingAuth>;
    const intent =
      p.intent === "link" || p.intent === "withdraw" ? p.intent : "login";
    const provider =
      p.provider === "kakao" || p.provider === "google" ? p.provider : null;
    return { next: safeNext(p.next), provider, intent };
  } catch {
    return null;
  }
}

export function clearPending(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // 무시
  }
}
