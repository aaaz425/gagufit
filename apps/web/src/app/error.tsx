"use client";

import { ErrorView } from "@/site/ErrorView";
import { SiteShell } from "@/site/SiteShell";

// (site) 밖(편집기·공유)과 레이아웃 오류용 - 셸을 직접 감쌈
export default function Error({ retry }: { retry: () => void }) {
  return (
    <SiteShell>
      <title>문제가 생겼어요</title>
      <ErrorView retry={retry} />
    </SiteShell>
  );
}
