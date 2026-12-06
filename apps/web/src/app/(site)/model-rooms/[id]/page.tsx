import { MODEL_ROOMS } from "@gagufit/data";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModelRoomDetail } from "@/rooms/ModelRoomDetail";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(MODEL_ROOMS).map((id) => ({ id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/model-rooms/[id]">): Promise<Metadata> {
  const { id } = await params;
  const model = Object.hasOwn(MODEL_ROOMS, id) ? MODEL_ROOMS[id] : null;
  return { title: model ? `${model.pyeong}평 ${model.name}` : "모델룸" };
}

export default async function ModelRoomPage({
  params,
}: PageProps<"/model-rooms/[id]">) {
  const { id } = await params;
  if (!Object.hasOwn(MODEL_ROOMS, id)) notFound();
  return <ModelRoomDetail model={MODEL_ROOMS[id]} />;
}
