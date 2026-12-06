import { AdminView } from "@/admin/AdminView";
import { requireAdmin } from "@/admin/server";

// 레이아웃은 클라이언트 이동 때 다시 안 돌아 페이지에서도 확인
export default async function AdminPage() {
  await requireAdmin();
  return <AdminView />;
}
