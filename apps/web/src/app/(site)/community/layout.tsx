import type { Metadata } from "next";

// 사용자가 올린 글 - 검색 결과에 올리지 않음
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function CommunityLayout({
  children,
}: LayoutProps<"/community">) {
  return children;
}
