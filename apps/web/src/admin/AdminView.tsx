"use client";

import { useState } from "react";
import { ProductsTab } from "./ProductsTab";
import { ReportsTab } from "./ReportsTab";

const TABS = [
  { id: "reports", label: "신고" },
  { id: "products", label: "상품" },
] as const;

export function AdminView() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("reports");
  return (
    <main className="mx-auto flex w-full max-w-[960px] flex-col gap-6 px-4 pt-6 pb-10 md:pt-14 md:pb-20">
      <h1 className="text-2xl font-extrabold">관리</h1>
      <div role="tablist" className="flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`h-10 rounded-full border px-4 text-sm transition-colors duration-(--duration-fast) active:scale-[0.97] ${
              tab === t.id
                ? "border-transparent bg-primary-soft font-semibold text-primary"
                : "border-border bg-canvas font-medium text-ink hover:bg-surface"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "reports" ? <ReportsTab /> : <ProductsTab />}
    </main>
  );
}
