"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { createPortal } from "react-dom";
import { useLoginGate } from "@/community/shared";

/** 로그인이 필요한 곳으로 가는 링크 - 익명이면 이동 대신 로그인 모달, 로그인하고 돌아오면 이 링크의 목적지 */
export function GatedLink({ href, ...props }: ComponentProps<typeof Link>) {
  const gate = useLoginGate();
  return (
    <>
      <Link
        href={href}
        {...props}
        onClick={(e) => {
          if (!gate.pass(String(href))) e.preventDefault();
        }}
      />
      {/* 시트·스크롤 영역 안에서도 화면 전체를 덮도록 body로 */}
      {gate.modal && createPortal(gate.modal, document.body)}
    </>
  );
}
