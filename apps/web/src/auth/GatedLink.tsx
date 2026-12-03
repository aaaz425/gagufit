"use client";

import { useAccount } from "@gagufit/api";
import Link from "next/link";
import type { ComponentProps } from "react";
import { createPortal } from "react-dom";
import { useLoginGate } from "@/community/shared";

/**
 * 로그인이 필요한 곳으로 가는 링크 - 익명이면 이동 대신 로그인 모달, 로그인하고 돌아오면 이 링크의 목적지
 * 계정을 아직 모르면 그냥 이동 - 로그인한 사용자에게 모달이 뜨지 않게, 익명이면 도착한 화면이 로그인을 안내함
 */
export function GatedLink({
  href,
  onClick,
  ...props
}: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const account = useAccount();
  const gate = useLoginGate();
  return (
    <>
      <Link
        href={href}
        {...props}
        onClick={(e) => {
          onClick?.(e);
          if (e.defaultPrevented) return;
          if (account.data && !gate.pass(href)) e.preventDefault();
        }}
      />
      {/* 시트·스크롤 영역 안에서도 화면 전체를 덮도록 body로 */}
      {gate.modal && createPortal(gate.modal, document.body)}
    </>
  );
}
