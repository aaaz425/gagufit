import type { Metadata } from "next";
import { AdminView } from "@/admin/AdminView";
import { requireAdmin } from "@/admin/server";

// 제목을 두지 않음 - 404일 때도 탭 제목으로 페이지 존재가 드러나지 않게
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  await requireAdmin();
  return <AdminView />;
}
