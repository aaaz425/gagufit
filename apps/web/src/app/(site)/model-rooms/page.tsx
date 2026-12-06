import { Suspense } from "react";
import type { Metadata } from "next";
import { ModelRoomList } from "@/rooms/ModelRoomList";

export const metadata: Metadata = {
  title: "모델룸",
  description: "평형별 추천 배치를 골라 바로 시작해요",
};

export default function ModelRoomsPage() {
  // useSearchParams는 Suspense 안에서 써야 정적 빌드가 됨
  return (
    <Suspense>
      <ModelRoomList />
    </Suspense>
  );
}
