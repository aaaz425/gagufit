import type { Metadata } from "next";
import { requireAdmin } from "@/admin/server";
import { Editor } from "@/editor/Editor";

// 제목을 두지 않음 - 404일 때도 탭 제목으로 페이지 존재가 드러나지 않게
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// 사이트 셸 없는 전체 화면 - (site)·app/admin 밖에 둠, 주소는 /admin 아래라야 관리자 쿠키가 따라옴
export default async function ModelRoomEditPage({
  params,
}: PageProps<"/admin/model-rooms/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  return <Editor key={id} roomId={id} source="model" />;
}
