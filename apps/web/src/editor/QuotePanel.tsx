"use client";

import { useProducts } from "@gagufit/api";
import {
  formatDay,
  quoteRoom,
  type Quote,
  type QuoteItem,
  type Warning,
} from "@gagufit/core";
import { FURNITURE_COLORS, presetOf } from "@gagufit/data";
import { ChevronDown, LoaderCircle, Receipt } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePresence } from "@/motion";
import { placedName, strongestTone, warningBadgeLabel } from "./labels";
import { FurnitureThumb } from "./plan/FurnitureSymbol";
import { useEditor, useRoom } from "./store";

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 좁은 상단 바용 - 1만원 이상은 만 단위 소수 한 자리 */
const shortWon = (n: number) =>
  n < 10000 ? won(n) : `${Math.round(n / 1000) / 10}만원`;

/** 방 견적 - 상품 참고가는 방과 따로 불러오므로 도착하면 다시 계산 */
export function useQuote(): {
  quote: Quote;
  loading: boolean;
  failed: boolean;
} {
  const room = useRoom();
  const { data, isPending, isError } = useProducts();
  const products = useMemo(
    () => Object.fromEntries((data ?? []).map((p) => [p.id, p])),
    [data],
  );
  const quote = useMemo(() => quoteRoom(room, products), [room, products]);
  return { quote, loading: isPending, failed: isError };
}

/** 상단 바 견적 알약 - 데스크톱은 아래 팝오버, 모바일은 바텀시트 */
export function QuoteButton({
  compact,
  warnings,
}: {
  compact: boolean;
  /** 모바일은 경고 수를 알약 모서리에 합쳐 보여 줌 */
  warnings: Warning[];
}) {
  const room = useRoom();
  const { quote } = useQuote();
  const setSheet = useEditor((s) => s.setSheet);
  const sheetOpen = useEditor((s) => s.sheet === "quote");
  const [popover, setPopover] = useState(false);
  const { mounted, exiting } = usePresence(popover);
  const open = compact ? sheetOpen : popover;

  if (room.furniture.length === 0) return null;
  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`견적 ${won(quote.total)}${
          compact && warnings.length > 0
            ? `, ${warningBadgeLabel(warnings)}`
            : ""
        }`}
        onClick={() =>
          compact ? setSheet(sheetOpen ? null : "quote") : setPopover((v) => !v)
        }
        className={`flex shrink-0 items-center gap-1.5 rounded-full text-sm font-bold whitespace-nowrap tabular-nums ${
          compact ? "relative h-11 px-3" : "h-9 px-3"
        } ${
          open
            ? "bg-primary-soft text-primary"
            : "border border-border bg-canvas text-ink hover:bg-surface"
        }`}
      >
        <Receipt size={16} aria-hidden />
        {compact ? shortWon(quote.total) : `견적 ${won(quote.total)}`}
        {!compact && <ChevronDown size={16} aria-hidden />}
        {compact && warnings.length > 0 && (
          <span
            aria-hidden
            className={`absolute -top-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full text-xs font-bold ${
              strongestTone(warnings) === "danger"
                ? "bg-danger text-white"
                : "bg-caution text-white"
            }`}
          >
            {warnings.length}
          </span>
        )}
      </button>
      {!compact && mounted && (
        <QuotePopover exiting={exiting} onClose={() => setPopover(false)} />
      )}
    </div>
  );
}

function QuotePopover({
  exiting,
  onClose,
}: {
  exiting: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // 알약까지 포함한 부모 기준 - 알약 누름은 알약이 처리
    const area = ref.current?.parentElement;
    const onPointer = (e: PointerEvent) => {
      if (area && !area.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="견적"
      data-exiting={exiting || undefined}
      className="motion-menu absolute top-full right-0 z-30 mt-1 flex max-h-[min(560px,calc(100dvh-80px))] w-[min(380px,calc(100vw-16px))] flex-col gap-3 rounded-md border border-border bg-canvas p-4 shadow-floating"
    >
      <QuoteBody onPick={onClose} />
    </div>
  );
}

const SOURCE_TAG: Record<QuoteItem["source"], { text: string; cls: string }> = {
  own: { text: "내 가격", cls: "bg-primary-soft text-primary" },
  ref: {
    text: "참고가",
    cls: "border border-border bg-surface text-ink-muted",
  },
  none: {
    text: "가격 없음",
    cls: "border border-dashed border-border text-ink-subtle",
  },
};

/** 합계·구성·가구별 읽기 전용 목록 - 행을 누르면 그 가구 선택 */
export function QuoteBody({ onPick }: { onPick?: () => void }) {
  const room = useRoom();
  const select = useEditor((s) => s.select);
  const selection = useEditor((s) => s.selection);
  const { quote, loading, failed } = useQuote();
  const { counts } = quote;

  return (
    <>
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold text-ink">견적 합계</h2>
        <p className="text-xl font-bold text-ink tabular-nums">
          {won(quote.total)}
        </p>
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted tabular-nums">
        {counts.own > 0 && (
          <span className="flex items-center gap-1">
            <span aria-hidden className="size-2 rounded-full bg-primary" />내
            가격 {counts.own}
          </span>
        )}
        {counts.ref > 0 && (
          <span className="flex items-center gap-1">
            <span
              aria-hidden
              className="size-2 rounded-full bg-scene-furniture-line"
            />
            참고가 {counts.ref}
          </span>
        )}
        {counts.none > 0 && (
          <span className="flex items-center gap-1">
            <span
              aria-hidden
              className="size-2 rounded-full border-[1.5px] border-ink-subtle"
            />
            가격 없음 {counts.none}
          </span>
        )}
      </p>
      <ul className="-mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1">
        {quote.items.map((item, i) => {
          const f = room.furniture[i];
          const on = selection?.kind === "furniture" && selection.id === f.id;
          const tag = SOURCE_TAG[item.source];
          return (
            <li key={f.id} className="border-t border-border first:border-t-0">
              <button
                type="button"
                aria-current={on || undefined}
                onClick={() => {
                  select({ kind: "furniture", id: f.id });
                  onPick?.();
                }}
                className={`flex min-h-12 w-full items-center gap-2 rounded-sm px-1 py-1 text-left ${
                  on ? "bg-primary-soft" : "hover:bg-surface"
                }`}
              >
                <FurnitureThumb
                  category={presetOf(f.presetId)?.category}
                  size={f.size}
                  color={FURNITURE_COLORS[f.color].hex}
                  px={32}
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-1">
                    <span className="truncate text-sm font-semibold text-ink">
                      {placedName(f)}
                    </span>
                    {item.source !== "none" && (
                      <span
                        className={`shrink-0 rounded-full px-1.5 text-xs font-bold ${tag.cls}`}
                      >
                        {tag.text}
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {f.size.width} × {f.size.depth} cm
                  </span>
                </span>
                <span
                  className={`shrink-0 text-sm tabular-nums ${
                    item.source === "none"
                      ? "font-medium text-ink-subtle"
                      : "font-bold text-ink"
                  }`}
                >
                  {item.source === "none" ? "가격 없음" : won(item.price)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {loading && counts.none > 0 && (
        <p role="status" className="flex justify-center">
          <LoaderCircle
            size={16}
            className="animate-spin text-primary"
            aria-hidden
          />
          <span className="sr-only">참고가를 불러오는 중</span>
        </p>
      )}
      {failed &&
        room.furniture.some((f) => f.product && f.price === undefined) && (
          <p role="status" className="text-xs text-ink-muted">
            참고가를 불러오지 못해 견적에서 빠졌어요
          </p>
        )}
      {quote.refCheckedAt && (
        <p className="shrink-0 rounded-sm bg-surface px-3 py-2 text-xs leading-[1.4] text-ink-muted">
          참고가 {counts.ref}건은{" "}
          <span className="tabular-nums">{formatDay(quote.refCheckedAt)}</span>{" "}
          기준
          <br />
          실제 가격은 쿠팡에서 확인
        </p>
      )}
    </>
  );
}
