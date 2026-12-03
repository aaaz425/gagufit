import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

/** 1 이상 정수만, 아니면 1 - 터무니없이 큰 값도 1 */
export function parsePage(value: string | null): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 100000 ? n : 1;
}

// 현재 쪽 앞뒤로 보여 줄 번호 수
const SPAN = 2;

/** 1 … 4 5 [6] 7 8 … 20 - 쪽이 하나뿐이면 그리지 않음 */
function pageItems(page: number, last: number): (number | "gap")[] {
  const items: (number | "gap")[] = [];
  let prev = 0;
  for (let n = 1; n <= last; n++) {
    if (n !== 1 && n !== last && Math.abs(n - page) > SPAN) continue;
    if (n - prev > 1) items.push("gap");
    items.push(n);
    prev = n;
  }
  return items;
}

const ITEM =
  "flex size-10 items-center justify-center rounded-sm text-sm tabular-nums transition-colors duration-(--duration-fast)";

/** 번호 쪽 나누기 - 주소는 호출 쪽이 만들어 새로고침·뒤로 가기에도 유지됨 */
export function Pagination({
  page,
  total,
  pageSize,
  hrefFor,
}: {
  page: number;
  total: number;
  pageSize: number;
  hrefFor: (page: number) => string;
}) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last === 1) return null;
  return (
    <nav
      aria-label="쪽"
      className="flex flex-wrap items-center justify-center gap-1"
    >
      {page > 1 ? (
        <Link
          href={hrefFor(page - 1)}
          scroll={false}
          aria-label="이전 쪽"
          className={`${ITEM} text-ink hover:bg-surface`}
        >
          <ChevronLeft size={16} aria-hidden />
        </Link>
      ) : null}
      {pageItems(page, last).map((item, i) =>
        item === "gap" ? (
          <span key={`gap-${i}`} aria-hidden className="px-1 text-ink-subtle">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={hrefFor(item)}
            scroll={false}
            aria-current={item === page ? "page" : undefined}
            className={`${ITEM} ${
              item === page
                ? "bg-primary-soft font-semibold text-primary"
                : "text-ink hover:bg-surface"
            }`}
          >
            {item}
          </Link>
        ),
      )}
      {page < last ? (
        <Link
          href={hrefFor(page + 1)}
          scroll={false}
          aria-label="다음 쪽"
          className={`${ITEM} text-ink hover:bg-surface`}
        >
          <ChevronRight size={16} aria-hidden />
        </Link>
      ) : null}
    </nav>
  );
}
