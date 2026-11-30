import type { Metadata } from "next";
import { ShareView } from "@/share/ShareView";
import { loadSharedRoom } from "@/share/server";

export async function generateMetadata({
  params,
}: PageProps<"/share/[token]">): Promise<Metadata> {
  const { token } = await params;
  const room = await loadSharedRoom(token);
  return {
    title: room?.name ?? "공유 링크",
    description: room ? "gagufit으로 배치한 방이에요" : undefined,
    robots: { index: false, follow: false },
  };
}

export default async function SharePage({
  params,
}: PageProps<"/share/[token]">) {
  const { token } = await params;
  return <ShareView key={token} token={token} />;
}
