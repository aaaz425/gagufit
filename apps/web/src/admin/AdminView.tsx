"use client";

import { useState, type ReactNode } from "react";
import { ProductsTab } from "./ProductsTab";
import { ReportsTab } from "./ReportsTab";

// 탭을 늘릴 때는 여기에 한 줄 추가
const TABS = [
  { id: "posts", label: "신고된 글", content: <ReportsTab kind="post" /> },
  {
    id: "comments",
    label: "신고된 댓글",
    content: <ReportsTab kind="comment" />,
  },
  { id: "products", label: "상품", content: <ProductsTab /> },
] satisfies { id: string; label: string; content: ReactNode }[];

export function AdminView() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("posts");
  return (
    <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-4 pt-6 pb-10 md:pt-14 md:pb-20">
      <h1 className="text-2xl font-extrabold">관리</h1>
      <div role="tablist" className="flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`h-10 shrink-0 rounded-full border px-4 text-sm whitespace-nowrap transition-colors duration-(--duration-fast) active:scale-[0.97] ${
              tab === t.id
                ? "border-transparent bg-primary-soft font-semibold text-primary"
                : "border-border bg-canvas font-medium text-ink hover:bg-surface"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {TABS.find((t) => t.id === tab)?.content}
    </main>
  );
}
