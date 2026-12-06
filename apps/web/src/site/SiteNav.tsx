"use client";

import { useAccount, useIsAdmin } from "@gagufit/api";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LoginModal } from "@/auth/LoginModal";
import { Container } from "./Container";
import { SiteLogo } from "./SiteLogo";

const LINKS = [
  { href: "/rooms", label: "마이룸" },
  { href: "/community", label: "쇼룸" },
  { href: "/model-rooms", label: "모델룸" },
  { href: "/settings", label: "설정" },
];

/** 로그인은 익명일 때만 보임 - 로그인 뒤 계정은 설정에서 */
export function SiteNav() {
  const pathname = usePathname();
  const account = useAccount();
  const links = useIsAdmin().data
    ? [...LINKS, { href: "/admin", label: "관리자" }]
    : LINKS;
  const [loginOpen, setLoginOpen] = useState(false);
  return (
    <header className="border-b border-border bg-canvas">
      <Container className="flex h-14 items-center justify-between">
        <SiteLogo />
        <nav aria-label="주 메뉴" className="flex items-center">
          {links.map((link, i) => {
            const current =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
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
          })}
          {account.data?.isAnonymous && (
            <span className="flex items-center">
              <span aria-hidden className="h-3.5 w-px bg-border" />
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="flex h-11 items-center px-2 text-sm font-semibold text-primary hover:text-ink min-[420px]:px-3 md:px-4"
              >
                로그인
              </button>
            </span>
          )}
        </nav>
      </Container>
      {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} />}
    </header>
  );
}
