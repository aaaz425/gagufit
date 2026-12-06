import type { Metadata } from "next";
import { AdminShell } from "@/admin/AdminShell";
import { requireAdmin } from "@/admin/server";
import { PageToast } from "@/community/shared";

// 제목을 두지 않음 - 404일 때도 탭 제목으로 페이지 존재가 드러나지 않게
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// 셸을 그리기 전에 확인 - 레이아웃의 notFound()는 루트 not-found가 받아 비관리자에게 관리자 헤더가 안 보임
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <AdminShell>
      {children}
      <PageToast />
    </AdminShell>
  );
}
