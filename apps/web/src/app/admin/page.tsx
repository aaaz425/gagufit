import { ACCESS_TOKEN_COOKIE, isAdminToken } from "@gagufit/api/server";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AdminView } from "@/admin/AdminView";
import { SiteShell } from "@/site/SiteShell";

// 제목을 두지 않음 - 404일 때도 탭 제목으로 페이지 존재가 드러나지 않게
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// (site) 밖에 둠 - 그룹 레이아웃 안에서 notFound()면 셸이 두 번 감싸짐
// 관리자가 아니면 있는 페이지라는 것도 알리지 않음 - 판정은 서버에서, 실제 권한은 DB가 다시 확인
export default async function AdminPage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  if (!url || !key || !token || !(await isAdminToken(url, key, token)))
    notFound();
  return (
    <SiteShell>
      <AdminView />
    </SiteShell>
  );
}
