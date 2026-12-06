import { ACCESS_TOKEN_COOKIE, isAdminToken } from "@gagufit/api/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";

// 관리자가 아니면 있는 페이지라는 것도 알리지 않음 - 판정은 서버에서, 실제 권한은 DB가 다시 확인
// cache - 레이아웃·페이지가 함께 불러도 한 요청에 is_admin 한 번
export const requireAdmin = cache(async (): Promise<void> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  if (!url || !key || !token || !(await isAdminToken(url, key, token)))
    notFound();
});
