import type { Metadata } from "next";
import { NotFoundView } from "@/site/NotFoundView";

export const metadata: Metadata = {
  title: "페이지를 찾을 수 없어요",
  robots: { index: false },
};

// 셸은 (site) 레이아웃이 감쌈
export default function NotFound() {
  return <NotFoundView />;
}
