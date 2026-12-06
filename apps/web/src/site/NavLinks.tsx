"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** except - 이 경로 아래는 다른 메뉴 몫이라 현재로 치지 않음 */
export type NavLink = { href: string; label: string; except?: string };

const under = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

/** 구분선으로 이어진 메뉴 링크, 현재 페이지는 굵게 - 사이트·관리자 헤더 공용 */
export function NavLinks({ links }: { links: NavLink[] }) {
  const pathname = usePathname();
  return links.map((link, i) => {
    const current =
      under(pathname, link.href) &&
      !(link.except && under(pathname, link.except));
    return (
      <span key={link.href} className="flex items-center">
        {i > 0 && <span aria-hidden className="h-3.5 w-px bg-border" />}
        <Link
          href={link.href}
          aria-current={current ? "page" : undefined}
          className={`flex h-11 items-center px-2 text-sm min-[420px]:px-3 md:px-4 ${
            current
              ? "font-bold text-ink"
              : "font-medium text-ink-muted hover:text-ink"
          }`}
        >
          {link.label}
        </Link>
      </span>
    );
  });
}
