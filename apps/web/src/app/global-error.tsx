"use client";

import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { ErrorView } from "@/site/ErrorView";

// 루트 레이아웃 대신 그려져 문서·스타일을 직접 둠
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="ko">
      <body className="font-sans">
        <title>문제가 생겼어요</title>
        <div className="flex min-h-dvh flex-col">
          <ErrorView retry={retry} />
        </div>
      </body>
    </html>
  );
}
