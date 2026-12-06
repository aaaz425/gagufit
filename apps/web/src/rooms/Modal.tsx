"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useExit } from "@/motion";

// 퇴장 효과를 거쳐 닫는 함수
const CloseContext = createContext<() => void>(() => {});
export const useModalClose = () => useContext(CloseContext);

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** 딤 + 가운데 창 - Esc·딤 누르면 닫힘, fullOnMobile이면 모바일에서 전체 화면
 *  열면 첫 입력칸(없으면 창)에 포커스, Tab은 창 안에서만, 닫히면 연 요소로 복귀 */
export function Modal({
  title,
  onClose,
  fullOnMobile,
  locked,
  children,
}: {
  title: string;
  onClose: () => void;
  fullOnMobile?: boolean;
  /** 작업 중 - 닫기 막음 */
  locked?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const [exiting, exitNow] = useExit(onClose);
  const close = useCallback(() => {
    if (!locked) exitNow();
  }, [locked, exitNow]);
  const exit = exiting || undefined;
  const dialog = useRef<HTMLDivElement>(null);
  // 자식 autoFocus보다 먼저 읽어야 해서 렌더 중에 잡음
  const [opener] = useState(() =>
    typeof document === "undefined" ? null : document.activeElement,
  );

  useEffect(() => {
    const box = dialog.current;
    if (box && !box.contains(document.activeElement)) {
      (box.querySelector<HTMLElement>("input,textarea,select") ?? box).focus();
    }
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [opener]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key !== "Tab" || !dialog.current) return;
      const items = [
        ...dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ];
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (
        !first ||
        active === dialog.current ||
        !dialog.current.contains(active)
      ) {
        // 창 자체(또는 밖)에 있으면 안쪽 끝으로
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);

  return (
    <CloseContext value={close}>
      <div
        data-exiting={exit}
        className={`motion-fade fixed inset-0 z-50 flex items-center justify-center bg-ink/40 ${
          fullOnMobile ? "" : "p-4"
        } md:p-4`}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div
          ref={dialog}
          tabIndex={-1}
          role="dialog"
          aria-modal
          aria-labelledby={titleId}
          data-exiting={exit}
          className={`motion-pop flex flex-col bg-canvas shadow-floating outline-none ${
            fullOnMobile
              ? "h-dvh w-full md:h-auto md:max-h-[90dvh] md:max-w-[560px] md:rounded-lg"
              : "w-full max-w-[400px] rounded-lg"
          }`}
        >
          <h2
            id={titleId}
            className="px-6 pt-6 text-lg font-bold break-words text-ink"
          >
            {title}
          </h2>
          {children}
        </div>
      </div>
    </CloseContext>
  );
}

export function ModalActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex justify-end gap-2 px-6 pt-4 pb-6">{children}</div>
  );
}

const BUTTON_BASE =
  "flex h-11 items-center justify-center rounded-sm px-5 text-sm font-semibold disabled:bg-surface disabled:text-ink-subtle";
export const BUTTON_SECONDARY = `${BUTTON_BASE} border border-border bg-canvas text-ink enabled:hover:bg-surface`;
export const BUTTON_PRIMARY = `${BUTTON_BASE} bg-primary text-white enabled:hover:bg-primary-hover`;
export const BUTTON_DANGER = `${BUTTON_BASE} bg-danger text-white enabled:hover:bg-danger-soft enabled:hover:text-danger`;

/** 퇴장 효과를 거쳐 닫는 취소 버튼 - Modal 안에서만 */
export function ModalCancel({ disabled }: { disabled?: boolean }) {
  const close = useModalClose();
  return (
    <button
      type="button"
      onClick={close}
      disabled={disabled}
      className={BUTTON_SECONDARY}
    >
      취소
    </button>
  );
}
