"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";

const MENU_ITEM = '[role^="menuitem"]:not([aria-disabled="true"])';

/**
 * 팝업(메뉴·팝오버) 공통 - 반환한 ref를 팝업 요소에 붙임
 * 팝업의 부모가 여는 버튼(aria-expanded)을 품고 있어야 함
 * 열면 focus 대상에 포커스, 바깥 누름·포커스 이탈·Esc로 닫고 Esc면 버튼으로 복귀
 */
export function usePopup<T extends HTMLElement>(
  active: boolean,
  onClose: () => void,
  focus = MENU_ITEM,
) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (active) ref.current?.querySelector<HTMLElement>(focus)?.focus();
  }, [active, focus]);

  useEffect(() => {
    if (!active) return;
    const area = ref.current?.parentElement;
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
      area?.querySelector<HTMLElement>("[aria-expanded]")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("keydown", onKey);
    };
  }, [active]);

  return ref;
}

/** 메뉴 요소의 onKeyDown - 위아래·Home·End로 항목 이동 */
export function menuKeyDown(e: KeyboardEvent) {
  const key = e.key;
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(MENU_ITEM)];
  if (items.length === 0) return;
  e.preventDefault();
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next =
    key === "Home"
      ? 0
      : key === "End"
        ? items.length - 1
        : (at + (key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  items[next].focus();
}
