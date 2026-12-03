import type { Metadata } from "next";
import { Suspense } from "react";
import { MyInquiriesView } from "@/inquiry/MyInquiriesView";

export const metadata: Metadata = { title: "내 문의" };

// useSearchParams는 정적 렌더를 막아서 Suspense로 감쌈
export default function InquiriesPage() {
  return (
    <Suspense>
      <MyInquiriesView />
    </Suspense>
  );
}
