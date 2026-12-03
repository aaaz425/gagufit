import { ACCESS_TOKEN_COOKIE, isAdminToken } from "@gagufit/api/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

// 관리자가 아니면 있는 페이지라는 것도 알리지 않음 - 판정은 서버에서, 실제 권한은 DB가 다시 확인
export async function requireAdmin(): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  if (!url || !key || !token || !(await isAdminToken(url, key, token)))
    notFound();
}
