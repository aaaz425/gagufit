import { Fragment, type ReactNode } from "react";

/** 메타·부제 항목을 세로 구분선으로 이음 - p 안에 씀 */
export function Meta({ items }: { items: ReactNode[] }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      {items.map((item, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <span aria-hidden className="h-3 w-px shrink-0 bg-border" />
          )}
          <span>{item}</span>
        </Fragment>
      ))}
    </span>
  );
}
