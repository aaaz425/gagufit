// 로컬 Supabase에 카카오·구글 커스텀 OIDC 제공자 등록 - config.toml로는 설정 불가
// supabase start 뒤 한 번, db reset 뒤 다시 실행 - 이미 있으면 갱신, 키가 없는 제공자는 건너뜀
// 사용: node supabase/oidc-providers.mjs (supabase/.env에 KAKAO_·GOOGLE_ CLIENT_ID, CLIENT_SECRET)
import { execFileSync } from "node:child_process";

process.loadEnvFile(new URL(".env", import.meta.url));
const env = process.env;

// openid만 요청 - 이메일·이름·사진 없이 식별자(sub)만 받음
const providers = [
  {
    id: "custom:kakao",
    name: "Kakao",
    issuer: "https://kauth.kakao.com",
    client_id: env.KAKAO_CLIENT_ID,
    client_secret: env.KAKAO_CLIENT_SECRET,
  },
  {
    id: "custom:google",
    name: "Google",
    issuer: "https://accounts.google.com",
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
  },
];

const status = JSON.parse(
  execFileSync("supabase", ["status", "-o", "json"], { encoding: "utf8" }),
);
const base = `${status.API_URL}/auth/v1/admin/custom-providers`;
const headers = {
  apikey: status.SECRET_KEY,
  Authorization: `Bearer ${status.SECRET_KEY}`,
  "Content-Type": "application/json",
};

for (const { id, ...p } of providers) {
  if (!p.client_id || !p.client_secret) {
    console.log(`${id} 건너뜀 - 키 없음`);
    continue;
  }
  const body = {
    ...p,
    scopes: ["openid"],
    email_optional: true,
    enabled: true,
  };
  const exists = (await fetch(`${base}/${id}`, { headers })).ok;
  const res = exists
    ? await fetch(`${base}/${id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(body),
      })
    : await fetch(base, {
        method: "POST",
        headers,
        body: JSON.stringify({
          ...body,
          provider_type: "oidc",
          identifier: id,
        }),
      });
  if (!res.ok)
    throw new Error(`${id} 등록 실패 ${res.status} ${await res.text()}`);
  console.log(`${id} ${exists ? "갱신" : "등록"} 완료`);
}
