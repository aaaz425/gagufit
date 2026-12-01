"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { usePresence } from "@/motion";

/** 정렬 선택 - 현재 값 버튼을 누르면 작은 메뉴, 바깥 클릭·Esc로 닫힘 */
export function SortMenu<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const { mounted, exiting } = usePresence(open);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    // 열면 선택된 항목에 포커스
    ref.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, mounted]);

  const move = (e: React.KeyboardEvent, step: number) => {
    e.preventDefault();
    const items = [
      ...e.currentTarget.parentElement!.querySelectorAll<HTMLElement>(
        '[role="menuitemradio"]',
      ),
    ];
    const next = items.indexOf(e.currentTarget as HTMLElement) + step;
    items[(next + items.length) % items.length].focus();
  };

  return (
    <div
      ref={ref}
      className="relative shrink-0"
      onBlur={(e) => {
        // Tab으로 메뉴 밖에 나가면 닫음
        if (open && !e.currentTarget.contains(e.relatedTarget as Node | null))
          setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`정렬: ${options[value]}`}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 items-center gap-1 rounded-sm px-2 text-sm font-semibold text-ink hover:bg-canvas"
      >
        {options[value]}
        <ChevronDown size={16} aria-hidden />
      </button>
      {mounted && (
        <div
          role="menu"
          aria-label="정렬"
          data-exiting={exiting || undefined}
          style={{ "--motion-y": "-4px" } as CSSProperties}
          className="motion-menu absolute top-full right-0 z-20 mt-1 w-40 rounded-md border border-border bg-canvas p-1 shadow-floating"
        >
          {(Object.keys(options) as T[]).map((key) => (
            <button
              key={key}
              type="button"
              role="menuitemradio"
              aria-checked={key === value}
              onClick={() => {
                setOpen(false);
                onChange(key);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") move(e, 1);
                else if (e.key === "ArrowUp") move(e, -1);
              }}
              className={`flex h-10 w-full items-center justify-between gap-2 rounded-sm px-3 text-sm hover:bg-surface ${
                key === value ? "font-semibold text-primary" : "text-ink"
              }`}
            >
              {options[key]}
              {key === value && <Check size={16} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
