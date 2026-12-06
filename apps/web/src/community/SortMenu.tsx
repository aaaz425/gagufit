"use client";

import { Check, ChevronDown } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { usePresence } from "@/motion";
import { menuKeyDown, usePopup } from "@/popup";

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
  const popupRef = usePopup<HTMLDivElement>(
    open,
    mounted,
    () => setOpen(false),
    '[aria-checked="true"]',
  );

  return (
    <div className="relative shrink-0">
      <button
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
          ref={popupRef}
          onKeyDown={menuKeyDown}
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
