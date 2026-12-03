"use client";

import type { InquiryKind } from "@gagufit/api";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLoginGate } from "@/community/shared";
import { InquiryModal } from "./InquiryModal";

/** 문의 모달을 여는 버튼 - 익명이면 로그인 모달 먼저, 로그인하고 돌아오면 원래 화면 */
export function InquiryTrigger({
  kind,
  onSent,
  className,
  children,
}: {
  /** 미리 고를 종류 */
  kind?: InquiryKind;
  /** 보낸 뒤 */
  onSent?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const gate = useLoginGate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          if (gate.pass()) setOpen(true);
        }}
      >
        {children}
      </button>
      {/* 시트·스크롤 영역 안에서도 화면 전체를 덮도록 body로 */}
      {(gate.modal || open) &&
        createPortal(
          <>
            {gate.modal}
            {open && (
              <InquiryModal
                initialKind={kind}
                onSent={onSent}
                onClose={() => setOpen(false)}
              />
            )}
          </>,
          document.body,
        )}
    </>
  );
}
