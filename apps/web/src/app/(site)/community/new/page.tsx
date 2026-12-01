import type { Metadata } from "next";
import { Suspense } from "react";
import { ComposeView } from "@/community/ComposeView";

export const metadata: Metadata = { title: "집들이에 올리기" };

// useSearchParams는 정적 렌더를 막아서 Suspense로 감쌈
export default function ComposePage() {
  return (
    <Suspense>
      <ComposeView />
    </Suspense>
  );
}
