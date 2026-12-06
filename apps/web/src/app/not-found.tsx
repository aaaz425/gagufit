import type { Metadata } from "next";
import { NotFoundView } from "@/site/NotFoundView";
import { SiteShell } from "@/site/SiteShell";

export const metadata: Metadata = {
  title: "페이지를 찾을 수 없어요",
  robots: { index: false },
};

// 없는 경로는 (site) 레이아웃을 거치지 않아 셸을 직접 감쌈
export default function NotFound() {
  return (
    <SiteShell>
      <NotFoundView />
    </SiteShell>
  );
}
