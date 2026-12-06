import type { ReactNode } from "react";

export const STATUS_PRIMARY =
  "flex h-11 items-center rounded-sm bg-primary px-6 text-base font-semibold text-white hover:bg-primary-hover";
export const STATUS_SECONDARY =
  "flex h-11 items-center rounded-sm border border-border bg-canvas px-6 text-base font-semibold text-ink hover:bg-surface";

/** 404·오류 공통 화면 - 제목·설명·버튼 */
export function StatusView({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold md:text-[28px]">{title}</h1>
        <p className="text-base text-ink-muted">{description}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">{children}</div>
    </main>
  );
}
