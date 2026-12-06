import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModelRoomDetail } from "@/rooms/ModelRoomDetail";
import { loadModelRoom } from "@/rooms/server";

// 비공개 전환·수정이 바로 반영되게 요청마다 조회
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/model-rooms/[id]">): Promise<Metadata> {
  const { id } = await params;
  const model = await loadModelRoom(id);
  return { title: model ? `${model.pyeong}평 ${model.name}` : "모델룸" };
}

export default async function ModelRoomPage({
  params,
}: PageProps<"/model-rooms/[id]">) {
  const { id } = await params;
  const model = await loadModelRoom(id);
  if (!model) notFound();
  return <ModelRoomDetail model={model} />;
}
