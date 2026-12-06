import type { ReactNode } from "react";

// plain - 안에 눌러서 여는 목록이 있어 label로 감싸지 않음(감싸면 목록 항목을 눌러도 버튼이 다시 눌림)
export function Field({
  label,
  plain,
  children,
}: {
  label: string;
  plain?: boolean;
  children: ReactNode;
}) {
  const Wrapper = plain ? "div" : "label";
  return (
    <Wrapper className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-ink">{label}</span>
      {children}
    </Wrapper>
  );
}
