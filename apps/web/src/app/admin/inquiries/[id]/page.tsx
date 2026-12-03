import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InquiryDetailView } from "@/admin/InquiryDetailView";
import { requireAdmin } from "@/admin/server";
import { SiteShell } from "@/site/SiteShell";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminInquiryPage({
  params,
}: PageProps<"/admin/inquiries/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return (
    <SiteShell>
      <InquiryDetailView key={id} id={id} />
    </SiteShell>
  );
}
