import type { AuthProvider } from "@gagufit/api";
import { unlinkKakao } from "@/share/kakao";

const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";

// 구글 로그인 허락 기록 지우기 - 다시 로그인하면 동의 화면부터
async function revokeGoogle(accessToken: string): Promise<boolean> {
  try {
    const res = await fetch(GOOGLE_REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: accessToken }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** 탈퇴 때 소셜 연결 끊기 - 실패하면 false, 계정 삭제는 그대로 진행 */
export function unlinkProvider(
  provider: AuthProvider,
  accessToken: string,
): Promise<boolean> {
  return provider === "kakao"
    ? unlinkKakao(accessToken)
    : revokeGoogle(accessToken);
}
