import type { Metadata } from "next";
import { PostView } from "@/community/PostView";

export const metadata: Metadata = { title: "집들이 글" };

export default async function PostPage({
  params,
}: PageProps<"/community/[id]">) {
  const { id } = await params;
  return <PostView key={id} id={id} />;
}
