"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { FIELD } from "@/community/shared";

export type Option = { value: string; label: string };

/**
 * 목록 상자 - 버튼 + 아래로 뜨는 목록
 * - 키보드: 위·아래로 이동, Enter·Space 선택, Esc 닫기 (모달 안에서는 Esc가 모달까지 닫지 않음)
 * - label이 있으면 버튼 왼쪽에 함께 보여 줌, 없으면 ariaLabel 필수
 */
export function Select({
  label,
  ariaLabel,
  value,
  options,
  placeholder = "선택",
  fullWidth,
  onChange,
}: {
  label?: string;
  ariaLabel?: string;
  value: string;
  options: readonly Option[];
  placeholder?: string;
  fullWidth?: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selectedIndex = options.findIndex((o) => o.value === value);
  const [active, setActive] = useState(0);

  const openList = () => {
    setActive(Math.max(0, selectedIndex));
    setOpen(true);
  };

  // 바깥을 누르면 닫힘
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    // 포커스가 어디 있든 Esc는 목록만 닫고 바깥 모달까지 닫지 않게 먼저 가로챔
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc, true);
    };
  }, [open]);

  // 키보드로 옮긴 항목이 보이게
  useEffect(() => {
    if (open)
      document.getElementById(`${id}-${active}`)?.scrollIntoView({
        block: "nearest",
      });
  }, [open, active, id]);

  const pick = (i: number) => {
    onChange(options[i].value);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      // 열린 목록은 위의 문서 수준 처리가 닫음
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openList();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + options.length) % options.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open) pick(active);
      else openList();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  const selected = options[selectedIndex];
  return (
    <div
      className={`flex items-center gap-2 text-sm font-semibold text-ink-muted ${
        fullWidth ? "w-full" : "shrink-0"
      }`}
    >
      {label && <span className="whitespace-nowrap">{label}</span>}
      <div
        ref={root}
        className={`relative ${fullWidth ? "flex-1" : "min-w-32"}`}
      >
        <button
          type="button"
          role="combobox"
          aria-label={ariaLabel ?? label}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={open ? `${id}-${active}` : undefined}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={onKeyDown}
          className={`${FIELD} flex h-11 w-full items-center justify-between gap-2 text-left font-normal hover:bg-surface`}
        >
          <span className={`truncate ${selected ? "" : "text-ink-subtle"}`}>
            {selected?.label ?? placeholder}
          </span>
          <ChevronDown
            size={16}
            aria-hidden
            className={`shrink-0 text-ink-muted transition-transform duration-(--duration-fast) ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
        {open && (
          <ul
            id={`${id}-list`}
            role="listbox"
            aria-label={ariaLabel ?? label}
            className="absolute top-full left-0 z-30 mt-1 max-h-64 min-w-full overflow-y-auto rounded-md border border-border bg-canvas py-1 shadow-floating"
          >
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={o.value === value}
                onPointerEnter={() => setActive(i)}
                onClick={() => pick(i)}
                className={`flex h-10 cursor-pointer items-center justify-between gap-3 px-3 text-sm font-normal whitespace-nowrap text-ink ${
                  i === active ? "bg-surface" : ""
                }`}
              >
                {o.label}
                {o.value === value && (
                  <Check
                    size={16}
                    aria-hidden
                    className="shrink-0 text-primary"
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
