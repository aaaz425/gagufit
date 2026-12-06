"use client";

import { useAccount, useIsAdmin } from "@gagufit/api";
import { useState } from "react";
import { LoginModal } from "@/auth/LoginModal";
import { Container } from "./Container";
import { NavLinks, type NavLink } from "./NavLinks";
import { SiteLogo } from "./SiteLogo";

const LINKS: NavLink[] = [
  { href: "/rooms", label: "마이룸" },
  { href: "/community", label: "쇼룸" },
  { href: "/model-rooms", label: "모델룸" },
  { href: "/settings", label: "설정" },
];

/** 로그인은 익명일 때만 보임 - 로그인 뒤 계정은 설정에서 */
export function SiteNav() {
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
          <NavLinks links={links} />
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
