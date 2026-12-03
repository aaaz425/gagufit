"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { CHIP_OFF, CHIP_ON } from "./chips";
import { ProductsTab } from "./ProductsTab";
import { ReportsTab } from "./ReportsTab";

// 탭을 늘릴 때는 여기에 한 줄 추가 - 첫 탭이 기본
const TABS = [
  { id: "reports", label: "신고", content: <ReportsTab /> },
  { id: "products", label: "상품 관리", content: <ProductsTab /> },
] satisfies { id: string; label: string; content: ReactNode }[];

export function AdminView() {
  const current = useSearchParams().get("tab");
  const tab = TABS.find((t) => t.id === current) ?? TABS[0];
  return (
    <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-4 pt-6 pb-10 md:pt-14 md:pb-20">
      <h1 className="text-2xl font-extrabold">관리</h1>
      <div role="tablist" className="flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === TABS[0].id ? "/admin" : `/admin?tab=${t.id}`}
            role="tab"
            aria-selected={tab.id === t.id}
            className={tab.id === t.id ? CHIP_ON : CHIP_OFF}
          >
            {t.label}
          </Link>
        ))}
      </div>
      {tab.content}
    </main>
  );
}
