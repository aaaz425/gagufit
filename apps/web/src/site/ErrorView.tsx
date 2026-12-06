"use client";

import Link from "next/link";
import { STATUS_PRIMARY, STATUS_SECONDARY, StatusView } from "./StatusView";

export function ErrorView({ retry }: { retry: () => void }) {
  return (
    <StatusView
      title="문제가 생겼어요"
      description="잠시 뒤 다시 시도해 주세요"
    >
      <button type="button" onClick={retry} className={STATUS_PRIMARY}>
        다시 시도
      </button>
      <Link href="/rooms" className={STATUS_SECONDARY}>
        마이룸
      </Link>
    </StatusView>
  );
}
