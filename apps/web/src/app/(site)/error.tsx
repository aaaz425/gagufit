"use client";

import { ErrorView } from "@/site/ErrorView";

// 셸은 (site) 레이아웃이 감쌈
export default function SiteError({ retry }: { retry: () => void }) {
  return (
    <>
      <title>문제가 생겼어요</title>
      <ErrorView retry={retry} />
    </>
  );
}
