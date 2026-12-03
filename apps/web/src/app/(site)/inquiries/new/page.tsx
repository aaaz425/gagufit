import type { Metadata } from "next";
import { Suspense } from "react";
import { InquiryComposeView } from "@/inquiry/InquiryComposeView";

export const metadata: Metadata = { title: "문의하기" };

// useSearchParams는 정적 렌더를 막아서 Suspense로 감쌈
export default function InquiryNewPage() {
  return (
    <Suspense>
      <InquiryComposeView />
    </Suspense>
  );
}
