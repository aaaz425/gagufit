import type { Metadata } from "next";
import { AdminView } from "@/admin/AdminView";
import { requireAdmin } from "@/admin/server";
import { SiteShell } from "@/site/SiteShell";

// 제목을 두지 않음 - 404일 때도 탭 제목으로 페이지 존재가 드러나지 않게
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// (site) 밖에 둠 - 그룹 레이아웃 안에서 notFound()면 셸이 두 번 감싸짐
export default async function AdminPage() {
  await requireAdmin();
  return (
    <SiteShell>
      <AdminView />
    </SiteShell>
  );
}
