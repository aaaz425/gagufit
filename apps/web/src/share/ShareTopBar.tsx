"use client";

import { Armchair } from "lucide-react";
import Link from "next/link";
import { QuoteButton } from "@/editor/QuotePanel";
import { useRoom } from "@/editor/store";
import { SettingsButton, ViewSwitch } from "@/editor/TopBar";

/** 공유 보기 상단 바 - 이름·견적·2D/3D 전환·서비스 진입 */
export function ShareTopBar({ compact }: { compact: boolean }) {
  const room = useRoom();
  return (
    <header
      className={`flex shrink-0 items-center border-b border-border bg-canvas ${
        compact ? "h-13 gap-1 px-1" : "h-15 gap-3 px-4"
      }`}
    >
      <Link
        href="/"
        aria-label="gagufit 처음으로"
        title="gagufit 처음으로"
        className="flex size-11 shrink-0 items-center justify-center"
      >
        <span className="flex size-8 items-center justify-center rounded-sm bg-primary text-white">
          <Armchair size={20} aria-hidden />
        </span>
      </Link>
      <h1 className="min-w-0 flex-1 truncate text-base font-bold text-ink">
        {room.name}
      </h1>
      <QuoteButton compact={compact} warnings={[]} />
      {!compact && <ViewSwitch />}
      <Link
        href="/rooms?new=1"
        className={`flex shrink-0 items-center rounded-sm bg-primary text-sm font-semibold whitespace-nowrap text-white hover:bg-primary-hover ${
          compact ? "h-11 px-3" : "h-10 px-4"
        }`}
      >
        나도 방 만들기
      </Link>
      <SettingsButton compact={compact} />
    </header>
  );
}
