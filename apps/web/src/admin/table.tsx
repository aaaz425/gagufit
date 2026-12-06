import type { ReactNode } from "react";

/** 관리자 표 공통 - 좁은 화면에서는 가로 스크롤 */
export function Table({
  head,
  children,
}: {
  head: ReactNode[];
  children: ReactNode;
}) {
  return (
    <div className="relative overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <thead className="bg-surface text-xs font-semibold text-ink-muted">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="h-10 px-3 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export const CELL = "h-14 border-t border-border px-3 align-middle";
export const NUM = `${CELL} tabular-nums whitespace-nowrap`;
export const TEXT_BUTTON =
  "h-9 rounded-sm px-3 text-sm font-semibold whitespace-nowrap";
