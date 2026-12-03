"use client";

import { ACCESS_TOKEN_COOKIE, watchAccessToken } from "@gagufit/api";
import type { ApiClient } from "@gagufit/api";
import { useEffect } from "react";

// 세션은 localStorage에만 있어 서버가 모름 - /admin에서만 서버가 읽도록 경로를 좁혀 access token을 쿠키로 둠
// 토큰 검증과 관리자 확인은 서버가 DB에 물어서 하므로 이 쿠키는 신원 주장일 뿐
export function TokenCookie({ client }: { client: ApiClient }) {
  useEffect(
    () =>
      watchAccessToken(client, (token) => {
        const secure = location.protocol === "https:" ? "; Secure" : "";
        const value = token ? `${token}; Max-Age=3600` : "; Max-Age=0";
        document.cookie = `${ACCESS_TOKEN_COOKIE}=${value}; Path=/admin; SameSite=Lax${secure}`;
      }),
    [client],
  );
  return null;
}
