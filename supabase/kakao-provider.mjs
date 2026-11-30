// 로컬 Supabase에 카카오 커스텀 OIDC 제공자 등록 - config.toml로는 설정 불가
// supabase start 뒤 한 번, db reset 뒤 다시 실행 - 이미 있으면 갱신
// 사용: node supabase/kakao-provider.mjs (supabase/.env에 KAKAO_CLIENT_ID, KAKAO_CLIENT_SECRET)
import { execFileSync } from "node:child_process";

process.loadEnvFile(new URL(".env", import.meta.url));
const { KAKAO_CLIENT_ID, KAKAO_CLIENT_SECRET } = process.env;
if (!KAKAO_CLIENT_ID || !KAKAO_CLIENT_SECRET) {
  throw new Error("supabase/.env에 KAKAO_CLIENT_ID, KAKAO_CLIENT_SECRET 필요");
}

const status = JSON.parse(
  execFileSync("supabase", ["status", "-o", "json"], { encoding: "utf8" }),
);
const base = `${status.API_URL}/auth/v1/admin/custom-providers`;
const headers = {
  apikey: status.SECRET_KEY,
  Authorization: `Bearer ${status.SECRET_KEY}`,
  "Content-Type": "application/json",
};

const id = "custom:kakao";
// openid만 요청 - 동의 화면 없이 식별자(sub)만 받음
const provider = {
  name: "Kakao",
  client_id: KAKAO_CLIENT_ID,
  client_secret: KAKAO_CLIENT_SECRET,
  issuer: "https://kauth.kakao.com",
  scopes: ["openid"],
  email_optional: true,
  enabled: true,
};

const exists = (await fetch(`${base}/${id}`, { headers })).ok;
const res = exists
  ? await fetch(`${base}/${id}`, {
      method: "PUT",
      headers,
      body: JSON.stringify(provider),
    })
  : await fetch(base, {
      method: "POST",
      headers,
      body: JSON.stringify({
        ...provider,
        provider_type: "oidc",
        identifier: id,
      }),
    });
if (!res.ok) throw new Error(`등록 실패 ${res.status} ${await res.text()}`);
console.log(`${id} ${exists ? "갱신" : "등록"} 완료`);
