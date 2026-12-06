"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePresence } from "@/motion";
import { QuoteBody } from "../QuotePanel";
import { ShareBody } from "../ShareControl";
import { useEditor } from "../store";
import { FurniturePanel } from "./FurniturePanel";
import { PropertiesPanel } from "./PropertiesPanel";
import { RoomPanel } from "./RoomPanel";
import { SheetHandle } from "./SheetHandle";

export function MobileSheet({ roomId }: { roomId: string | null }) {
  const current = useEditor((s) => s.sheet);
  const setSheet = useEditor((s) => s.setSheet);
  const selection = useEditor((s) => s.selection);
  // 닫히는 동안 마지막 시트 유지
  const [kept, setKept] = useState(current);
  if (current && current !== kept) setKept(current);
  const { mounted, exiting } = usePresence(current !== null);
  const section = useRef<HTMLElement>(null);
  const isOpen = current !== null;
  const opener = useRef<Element | null>(null);

  // 열면 시트로 포커스, Esc·닫힘이면 연 버튼으로 복귀
  useEffect(() => {
    if (!isOpen) return;
    opener.current = document.activeElement;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSheet(null);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      // 시트 안이나 body에 포커스가 있을 때만 - 속성 시트 등에서 순회를 끊지 않게
      const at = document.activeElement;
      const from = opener.current;
      if (
        from instanceof HTMLElement &&
        from.isConnected &&
        (!at || at === document.body || at.closest("[data-sheet]"))
      )
        from.focus();
    };
  }, [isOpen, setSheet]);
  useEffect(() => {
    // 속성 시트는 캔버스 조작 중에 열리므로 포커스를 뺏지 않음
    if (
      isOpen &&
      current !== "props" &&
      !section.current?.contains(document.activeElement)
    )
      section.current?.focus();
  }, [isOpen, current, mounted]);
  const sheet = current ?? kept;
  // 속성 시트는 선택이 풀리며 내용이 비므로 퇴장 없이 닫음
  if (!mounted || !sheet || (!current && sheet === "props")) return null;
  const exit = exiting || undefined;
  const close = () => {
    // 닫으며 모달을 여는 경우(쇼룸 올리기)에 모달이 여는 버튼을 복귀 대상으로 잡도록
    if (opener.current instanceof HTMLElement) opener.current.focus();
    setSheet(null);
  };

  let body: ReactNode;
  if (sheet === "furniture") {
    body = <FurniturePanel onAdded={close} />;
  } else if (sheet === "quote") {
    body = <QuoteBody onPick={close} />;
  } else if (sheet === "share") {
    body = roomId && <ShareBody roomId={roomId} onDone={close} />;
  } else if (sheet === "room") {
    body = (
      <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4">
        <h2 className="mb-4 text-xl font-bold text-ink">방</h2>
        <RoomPanel onPick={close} />
      </div>
    );
  } else {
    body = (
      <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 pb-1">
        {selection && <PropertiesPanel selection={selection} showActions />}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-end">
      <button
        type="button"
        data-no-press
        data-exiting={exit}
        aria-label={sheet === "props" ? "접기" : "닫기"}
        className="motion-fade absolute inset-0 bg-ink/30"
        onClick={close}
      />
      <section
        ref={section}
        data-sheet
        tabIndex={-1}
        role="dialog"
        aria-modal
        aria-label={
          sheet === "furniture"
            ? "가구 추가"
            : sheet === "share"
              ? "방 공유"
              : undefined
        }
        data-exiting={exit}
        className={`motion-sheet relative flex max-h-[72dvh] flex-col gap-4 rounded-t-lg bg-canvas px-4 pb-[max(24px,env(safe-area-inset-bottom))] outline-none ${
          // 검색 결과 수에 따라 시트 높이가 흔들리지 않게
          sheet === "furniture" ? "h-[64dvh]" : ""
        }`}
      >
        <SheetHandle onClose={close} />
        {body}
      </section>
    </div>
  );
}
