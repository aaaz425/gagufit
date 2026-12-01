import { isAuthProvider, type AuthProvider } from "@gagufit/api";

// 탈퇴 직후에만 완료 화면을 보이려고 탭 안에 한 번 남기는 표시
const KEY = "gagufit:withdrawn";

export type Withdrawn = { unlinkFailed: AuthProvider | null };

export function markWithdrawn(unlinkFailed: AuthProvider | null = null): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ unlinkFailed }));
  } catch {
    // 못 남기면 완료 화면 대신 홈으로 감
  }
}

// 읽으면 지움 - 새로고침·직접 접근에는 null
export function takeWithdrawn(): Withdrawn | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw === null) return null;
    sessionStorage.removeItem(KEY);
    const p = JSON.parse(raw) as { unlinkFailed?: unknown };
    return {
      unlinkFailed: isAuthProvider(p.unlinkFailed) ? p.unlinkFailed : null,
    };
  } catch {
    return null;
  }
}
