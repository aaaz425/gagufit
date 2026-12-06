"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { InquiriesTab } from "./InquiriesTab";
import { ModelRoomsTab } from "./ModelRoomsTab";
import { ProductsTab } from "./ProductsTab";
import { ReportsTab } from "./ReportsTab";

// 탭을 늘릴 때는 여기에 한 줄 추가 - 첫 탭이 기본
const TABS = [
  { id: "reports", label: "신고", content: <ReportsTab /> },
  { id: "inquiries", label: "문의", content: <InquiriesTab /> },
  { id: "products", label: "상품 관리", content: <ProductsTab /> },
  { id: "model-rooms", label: "모델룸", content: <ModelRoomsTab /> },
] satisfies { id: string; label: string; content: ReactNode }[];

export function AdminView() {
  const current = useSearchParams().get("tab");
  const tab = TABS.find((t) => t.id === current) ?? TABS[0];
  return (
    <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-4 pt-6 pb-10 md:pt-14 md:pb-20">
      <div
        role="tablist"
        className="flex gap-1 border-b border-border md:gap-2"
      >
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === TABS[0].id ? "/admin" : `/admin?tab=${t.id}`}
            role="tab"
            aria-selected={tab.id === t.id}
            className={`-mb-px flex h-11 items-center border-b-2 px-3 text-base whitespace-nowrap transition-colors duration-(--duration-fast) md:px-4 ${
              tab.id === t.id
                ? "border-primary font-bold text-ink"
                : "border-transparent font-medium text-ink-muted hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>
      {tab.content}
    </main>
  );
}
