"use client";

import { CommunityError, useAccount } from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { useState, type ReactNode } from "react";
import { LoginModal } from "@/auth/LoginModal";
import { Toast } from "@/editor/Toast";
import { BUTTON_DANGER, Modal, ModalActions, ModalCancel } from "@/rooms/Modal";

/** 쓰기 오류 문구 - 도배 제한·로그인 필요는 이유를 알려 줌 */
export function errorMessage(
  error: unknown,
  fallback: string,
  unavailable = "숨겨졌거나 지워진 글이에요",
): string {
  if (error instanceof CommunityError) {
    if (error.kind === "rate-limited")
      return "너무 자주 하고 있어요. 잠시 뒤 다시 시도해 주세요";
    if (error.kind === "login-required") return "로그인한 뒤 이용할 수 있어요";
    if (error.kind === "unavailable") return unavailable;
    if (error.kind === "profile-unavailable")
      return "프로필을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요";
  }
  return fallback;
}

/** 로그인이 필요한 동작 앞에서 쓰는 관문 - 익명이면 로그인 모달을 띄우고 돌아오면 같은 화면 */
export function useLoginGate() {
  const account = useAccount();
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState<string>();
  return {
    /** 확인 전에는 익명으로 봄 */
    anonymous: account.data?.isAnonymous ?? true,
    /** 통과하면 true - 익명이면 로그인 모달을 열고 false, to를 주면 로그인 뒤 거기로(없으면 지금 화면) */
    pass: (to?: string) => {
      if (account.data && !account.data.isAnonymous) return true;
      setNext(to);
      setOpen(true);
      return false;
    },
    modal: open ? (
      <LoginModal next={next} onClose={() => setOpen(false)} />
    ) : null,
  };
}

export const FIELD =
  "w-full rounded-sm border border-border bg-canvas px-3 text-base text-ink placeholder:text-ink-subtle";

/** 글자 수 안내 - 입력창 아래 오른쪽 */
export function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span
      className={`text-xs tabular-nums ${
        value.trim().length > max ? "text-danger" : "text-ink-muted"
      }`}
    >
      {value.trim().length}/{max}
    </span>
  );
}

/** 지우기 확인 - 제목에 대상 이름, 결과 한 줄 */
export function ConfirmDeleteModal({
  title,
  message,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  title: string;
  message: ReactNode;
  pending: boolean;
  error: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose} locked={pending}>
      <p className="px-6 pt-2 text-sm text-ink-muted">{message}</p>
      {error && (
        <p role="alert" className="px-6 pt-2 text-sm text-danger">
          지우지 못했어요. 다시 시도해 주세요
        </p>
      )}
      <ModalActions>
        <ModalCancel disabled={pending} />
        <button
          type="button"
          disabled={pending}
          onClick={onConfirm}
          className={`${BUTTON_DANGER} gap-2`}
        >
          {pending && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          {pending ? "지우는 중" : "지우기"}
        </button>
      </ModalActions>
    </Modal>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
      {children}
    </span>
  );
}

/** 쇼룸 화면 토스트 - 모달(z-50) 위에 보임, 편집기 토스트를 화면 아래 가운데에 고정해 재사용, showToast는 편집기 스토어 */
export function PageToast() {
  return (
    <div className="pointer-events-none fixed inset-0 z-60">
      <Toast bottom={24} />
    </div>
  );
}

// 목록에서 연 글이면 상세의 뒤로 링크가 브라우저 뒤로 가기와 같게 - 불러온 페이지 수와 스크롤이 그대로
const FROM_LIST_KEY = "gagufit:post-from-list";

export function markFromList(id: string): void {
  try {
    sessionStorage.setItem(FROM_LIST_KEY, id);
  } catch {
    // 못 저장하면 뒤로 링크가 목록을 새로 엶
  }
}

// 읽으면 지움 - 남아 있으면 다른 경로로 같은 글에 들어와도 엉뚱한 곳으로 돌아감
export function takeFromList(id: string): boolean {
  try {
    const fromList = sessionStorage.getItem(FROM_LIST_KEY) === id;
    sessionStorage.removeItem(FROM_LIST_KEY);
    return fromList;
  } catch {
    return false;
  }
}

/** 필터 칩 - 쇼룸·모델룸 공용 */
export function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`h-10 shrink-0 rounded-full border px-4 text-sm whitespace-nowrap transition-colors duration-(--duration-fast) active:scale-[0.97] ${
        on
          ? "border-transparent bg-primary-soft font-semibold text-primary"
          : "border-border bg-canvas font-medium text-ink hover:bg-surface"
      }`}
    >
      {children}
    </button>
  );
}
