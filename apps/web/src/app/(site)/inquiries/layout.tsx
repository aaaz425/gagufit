import type { Metadata } from "next";

// 개인 문의 - 검색 결과에 올리지 않음
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function InquiriesLayout({
  children,
}: LayoutProps<"/inquiries">) {
  return children;
}
