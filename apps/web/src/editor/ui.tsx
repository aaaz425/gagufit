"use client";

import { useState, type ReactNode } from "react";

export function IconButton({
  label,
  onClick,
  disabled,
  expanded,
  size = 44,
  children,
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  /** 여닫는 창을 여는 버튼 */
  expanded?: boolean;
  size?: 40 | 44;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      aria-expanded={expanded}
      className={`flex shrink-0 items-center justify-center rounded-sm text-ink hover:bg-surface disabled:text-ink-subtle disabled:hover:bg-transparent ${
        size === 40 ? "size-10" : "size-11"
      }`}
    >
      {children}
    </button>
  );
}

/** 정수 입력 - 마칠 때(Enter·포커스 이동) 한 번 반영, Esc·잘못된 값은 되돌림 */
export function NumberField({
  label,
  unit,
  value,
  min = 0,
  max,
  onCommit,
  onClampMin,
  onClear,
  placeholder,
  thousands,
  rejectBelowMin,
}: {
  label: string;
  unit: string;
  /** undefined는 비어 있음 - onClear가 있을 때만 */
  value: number | undefined;
  min?: number;
  max?: number;
  onCommit: (value: number) => void;
  /** 입력이 min보다 작아 min으로 고쳐질 때 */
  onClampMin?: () => void;
  /** 비우고 마치면 호출 - 없으면 빈 입력은 되돌림 */
  onClear?: () => void;
  placeholder?: string;
  /** 쓰지 않는 동안 천 단위 쉼표로 보여줌 */
  thousands?: boolean;
  /** min보다 작은 입력은 min으로 고치지 않고 버림 - 0으로 바뀌면 안 되는 값 */
  rejectBelowMin?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const plain = value === undefined ? "" : String(value);

  const finish = () => {
    if (draft === null) return;
    // 안 바꾸고 나가면 저장된 값을 min으로 올리지 않음
    if (draft === plain) {
      setDraft(null);
      return;
    }
    const text = draft.replace(/[,\s]/g, "");
    const n = Number(text);
    setDraft(null);
    if (text === "") {
      onClear?.();
      return;
    }
    if (!Number.isFinite(n)) return;
    let v = Math.round(n);
    if (v < min && rejectBelowMin) return;
    if (v < min) onClampMin?.();
    v = Math.max(v, min);
    if (max !== undefined) v = Math.min(v, max);
    if (v !== value) onCommit(v);
  };

  return (
    <label className="flex min-w-0 flex-1 flex-col gap-2">
      <span className="text-xs font-semibold text-ink-muted">{label}</span>
      <span className="flex h-11 items-center rounded-sm border border-border bg-canvas px-2 focus-within:border-primary focus-within:outline focus-within:outline-1 focus-within:outline-primary">
        <input
          inputMode="numeric"
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent text-base font-medium text-ink tabular-nums outline-none placeholder:font-normal placeholder:text-ink-subtle"
          value={
            draft ??
            (thousands && value !== undefined
              ? value.toLocaleString("ko-KR")
              : plain)
          }
          onFocus={(e) => {
            setDraft(plain);
            e.currentTarget.select();
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={finish}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              const el = e.currentTarget;
              setDraft(null);
              // 다시 그린 뒤 blur - finish가 draft null을 보고 무시
              requestAnimationFrame(() => el.blur());
            }
          }}
        />
        <span className="ml-1 shrink-0 text-sm text-ink-muted">{unit}</span>
      </span>
    </label>
  );
}

/** 32px 높이 버튼의 누르는 영역을 위아래로 넓혀 44px - 부모에 겹치지 않을 여유 필요 */
export const TOUCH_44 =
  "relative after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-['']";

/** 2D·3D, 문 종류 같은 둘 중 하나 고르기 - 선택 표시가 옮겨 가며 미끄러짐, 칸 너비는 모두 같음 */
export function Segment<T extends string>({
  options,
  value,
  onChange,
  label,
  full,
  toggle,
}: {
  /** unavailable - 흐리게 보이지만 눌러서 이유 안내 가능 */
  options: { value: T; label: string; unavailable?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  full?: boolean;
  /** 어느 쪽을 눌러도 다음 항목으로 - 전체가 버튼 하나, label은 다음 동작 */
  toggle?: boolean;
}) {
  const index = options.findIndex((o) => o.value === value);
  const cls = `relative grid auto-cols-fr grid-flow-col rounded-full bg-surface p-1 ${full ? "w-full" : ""}`;
  const slider = (
    <span
      aria-hidden
      className="absolute inset-y-1 left-1 rounded-full bg-primary-soft transition-transform duration-(--duration-base) ease-(--ease-enter)"
      style={{
        width: `calc((100% - 0.5rem) / ${options.length})`,
        transform: `translateX(${index * 100}%)`,
      }}
    />
  );
  const itemCls = (on: boolean, unavailable?: boolean) =>
    `relative z-10 flex items-center justify-center rounded-full px-4 text-sm ${
      on
        ? "font-bold text-primary"
        : `font-medium ${unavailable ? "text-ink-subtle" : "text-ink-muted"}`
    }`;
  if (toggle) {
    const next = options[(index + 1) % options.length];
    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => onChange(next.value)}
        className={`${cls} ${TOUCH_44} group`}
      >
        {slider}
        {options.map((o, i) => (
          <span
            key={o.value}
            className={`min-h-8 ${itemCls(i === index, o.unavailable)} ${
              i !== index && !o.unavailable ? "group-hover:text-ink" : ""
            }`}
          >
            {o.label}
          </span>
        ))}
      </button>
    );
  }
  return (
    <div role="radiogroup" aria-label={label} className={cls}>
      {slider}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-disabled={o.unavailable || undefined}
            onClick={() => !on && onChange(o.value)}
            className={`${itemCls(on, o.unavailable)} ${full ? "min-h-11" : `min-h-8 ${TOUCH_44}`} ${
              on ? "" : `${o.unavailable ? "cursor-pointer" : "hover:text-ink"}`
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="text-sm font-bold text-ink">{children}</h3>;
}

/** 켜고 끄는 스위치 - 라벨은 감싸는 label이 맡음 */
export function Switch({
  on,
  onChange,
  label,
  disabled,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  /** 감싸는 label이 없을 때 */
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`group flex h-[26px] w-11 shrink-0 items-center rounded-full p-[3px] disabled:cursor-not-allowed disabled:bg-surface disabled:hover:bg-surface ${
        on
          ? "bg-primary hover:bg-primary-hover"
          : "bg-border hover:bg-primary-soft"
      }`}
    >
      <span
        className={`size-5 rounded-full bg-canvas transition-transform duration-(--duration-fast) ease-enter group-disabled:bg-ink-subtle ${
          on ? "translate-x-[18px]" : ""
        }`}
      />
    </button>
  );
}
