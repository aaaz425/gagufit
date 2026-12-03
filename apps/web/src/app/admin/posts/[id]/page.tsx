import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPostView } from "@/admin/AdminPostView";
import { requireAdmin } from "@/admin/server";
import { SiteShell } from "@/site/SiteShell";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminPostPage({
  params,
}: PageProps<"/admin/posts/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return (
    <SiteShell>
      <AdminPostView key={id} id={id} />
    </SiteShell>
  );
}
