"use client";

import Link from "next/link";
import {
  STATUS_PRIMARY,
  STATUS_SECONDARY,
  StatusView,
} from "@/site/StatusView";

export default function AdminError({ retry }: { retry: () => void }) {
  return (
    <>
      <title>문제가 생겼어요</title>
      <StatusView
        title="문제가 생겼어요"
        description="잠시 뒤 다시 시도해 주세요"
      >
        <button type="button" onClick={retry} className={STATUS_PRIMARY}>
          다시 시도
        </button>
        <Link href="/admin" className={STATUS_SECONDARY}>
          관리자 홈
        </Link>
      </StatusView>
    </>
  );
}
