import { notFound } from "next/navigation";
import { AdminPostView } from "@/admin/AdminPostView";
import { requireAdmin } from "@/admin/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminPostPage({
  params,
}: PageProps<"/admin/posts/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <AdminPostView key={id} id={id} />;
}
