import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { GatedLink } from "@/inquiry/GatedLink";
import { AccountSection } from "@/settings/AccountSection";
import { QualitySection } from "@/settings/QualitySection";
import { LEGAL_LINKS } from "@/site/constants";
import pkg from "../../../../package.json";

export const metadata: Metadata = {
  title: "설정",
  description: "계정, 화면 품질, 서비스 정보를 확인해요",
};

const LINKS = [{ href: "/", label: "서비스 소개" }, ...LEGAL_LINKS];
const INQUIRY_LINKS = [
  { href: "/inquiries/new", label: "문의하기" },
  { href: "/inquiries", label: "내 문의" },
];

const ROW = "flex min-h-14 items-center justify-between border-b border-border";

function LinkRows({
  links,
  gated,
}: {
  links: { href: string; label: string }[];
  /** 로그인이 필요한 링크 - 익명이면 로그인 모달 */
  gated?: boolean;
}) {
  const Row = gated ? GatedLink : Link;
  return links.map((l) => (
    <li key={l.href}>
      <Row href={l.href} className={ROW}>
        <span className="text-base font-medium">{l.label}</span>
        <ChevronRight size={20} className="text-ink-muted" aria-hidden />
      </Row>
    </li>
  ));
}

export default function SettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-8 px-4 pt-6 pb-10 md:px-0 md:pt-14 md:pb-20">
      <h1 className="text-2xl font-extrabold">설정</h1>

      <section className="flex flex-col gap-1">
        <h2 className="text-sm font-bold text-ink-muted">계정</h2>
        <AccountSection />
      </section>

      <section className="flex flex-col gap-1">
        <h2 className="text-sm font-bold text-ink-muted">화면 품질</h2>
        <QualitySection />
      </section>

      <section className="flex flex-col gap-1">
        <h2 className="text-sm font-bold text-ink-muted">문의</h2>
        <ul>
          <LinkRows links={INQUIRY_LINKS} gated />
        </ul>
      </section>

      <section className="flex flex-col gap-1">
        <h2 className="text-sm font-bold text-ink-muted">정보</h2>
        <ul>
          <LinkRows links={LINKS} />
          <li className={ROW}>
            <span className="text-base font-medium">버전</span>
            <span className="text-sm text-ink-muted tabular-nums">
              {pkg.version}
            </span>
          </li>
        </ul>
      </section>
    </main>
  );
}
