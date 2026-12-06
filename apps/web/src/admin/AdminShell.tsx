import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "@/site/Container";
import { SiteLogo } from "@/site/SiteLogo";

/** 사이트 메뉴·푸터 없이 관리자 홈 로고와 서비스 링크만 - 관리자 전용 화면 */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-canvas">
        <Container className="flex h-14 items-center justify-between">
          <SiteLogo href="/admin" />
          <Link
            href="/"
            className="flex h-11 items-center px-3 text-sm font-medium text-ink-muted hover:text-ink md:px-4"
          >
            서비스
          </Link>
        </Container>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
