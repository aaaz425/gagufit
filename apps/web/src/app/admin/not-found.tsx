import type { Metadata } from "next";
import Link from "next/link";
import { STATUS_PRIMARY, StatusView } from "@/site/StatusView";

export const metadata: Metadata = {
  title: "페이지를 찾을 수 없어요",
};

export default function AdminNotFound() {
  return (
    <StatusView
      title="페이지를 찾을 수 없어요"
      description="주소가 바뀌었거나 없는 페이지예요"
    >
      <Link href="/admin" className={STATUS_PRIMARY}>
        관리자 홈
      </Link>
    </StatusView>
  );
}
