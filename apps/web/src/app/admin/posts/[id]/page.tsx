import type { Metadata } from "next";
import { AdminPostView } from "@/admin/AdminPostView";
import { requireAdmin } from "@/admin/server";
import { SiteShell } from "@/site/SiteShell";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminPostPage({
  params,
}: PageProps<"/admin/posts/[id]">) {
  await requireAdmin();
  const { id } = await params;
  return (
    <SiteShell>
      <AdminPostView key={id} id={id} />
    </SiteShell>
  );
}
