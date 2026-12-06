"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";

const MENU_ITEM = '[role^="menuitem"]:not([aria-disabled="true"])';

/**
 * 팝업(메뉴·팝오버) 공통 - 반환한 ref를 팝업 요소에 붙임
 * 팝업의 부모가 여는 버튼(aria-expanded)을 품고 있어야 함
 * open이 켜지면 focus 대상에 포커스, 바깥 누름·포커스 이탈·Esc로 닫고 Esc면 버튼으로 복귀
 * mounted는 퇴장 효과 동안 요소가 남아 있는지 - 메뉴 항목을 누르면 먼저 버튼으로 포커스를 옮겨 둠
 * 항목이 퇴장 뒤 사라져도 거기서 연 모달이 버튼을 복귀 대상으로 잡음
 */
export function usePopup<T extends HTMLElement>(
  open: boolean,
  mounted: boolean,
  onClose: () => void,
  focus = MENU_ITEM,
) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (open) ref.current?.querySelector<HTMLElement>(focus)?.focus();
  }, [open, mounted, focus]);

  useEffect(() => {
    const popup = ref.current;
    if (!open || !popup) return;
    const area = popup.parentElement;
    const outside = (t: EventTarget | null) =>
      area && !area.contains(t as Node | null);
    const onPointer = (e: PointerEvent) => {
      if (outside(e.target)) close.current();
    };
    const onFocusIn = (e: FocusEvent) => {
      if (outside(e.target)) close.current();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close.current();
      focusOpener(popup);
    };
    const onItem = (e: MouseEvent) => {
      if ((e.target as Element).closest(MENU_ITEM)) focusOpener(popup);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("keydown", onKey);
    popup.addEventListener("click", onItem, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("keydown", onKey);
      popup.removeEventListener("click", onItem, true);
    };
  }, [open, mounted]);

  return ref;
}

/** 팝업을 여는 버튼(부모 안 aria-expanded)으로 포커스 */
export function focusOpener(popup: HTMLElement | null) {
  popup?.parentElement?.querySelector<HTMLElement>("[aria-expanded]")?.focus();
}

/** 메뉴 요소의 onKeyDown - 위아래·Home·End로 항목 이동 */
export function menuKeyDown(e: KeyboardEvent) {
  const key = e.key;
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(MENU_ITEM)];
  if (items.length === 0) return;
  e.preventDefault();
  const at = items.indexOf(document.activeElement as HTMLElement);
  const last = items.length - 1;
  const down = key === "ArrowDown";
  const next =
    key === "Home"
      ? 0
      : key === "End"
        ? last
        : at < 0
          ? down
            ? 0
            : last
          : (at + (down ? 1 : -1) + items.length) % items.length;
  items[next].focus();
}
