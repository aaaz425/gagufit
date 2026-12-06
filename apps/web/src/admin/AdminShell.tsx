import type { ReactNode } from "react";
import { Container } from "@/site/Container";
import { NavLinks, type NavLink } from "@/site/NavLinks";
import { SiteFooter } from "@/site/SiteFooter";
import { SiteLogo } from "@/site/SiteLogo";

const LINKS: NavLink[] = [
  { href: "/admin", label: "관리자", except: "/admin/settings" },
  { href: "/admin/settings", label: "설정" },
  { href: "/", label: "서비스" },
];

/** 사이트 메뉴 대신 관리자·설정·서비스만, 푸터는 사이트와 같음 */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-canvas">
        <Container className="flex h-14 items-center justify-between">
          <SiteLogo href="/admin" />
          <nav aria-label="주 메뉴" className="flex items-center">
            <NavLinks links={LINKS} />
          </nav>
        </Container>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
      <SiteFooter />
    </div>
  );
}
