import type { ReportKind, ReportStatus, Resolution } from "@gagufit/api";

const BADGE =
  "inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap";

export const KIND_LABEL: Record<ReportKind, string> = {
  post: "글",
  comment: "댓글",
};

const STATUS: Record<
  Exclude<ReportStatus, "none">,
  { label: string; className: string }
> = {
  pending: { label: "대기", className: "bg-caution-soft text-caution" },
  hidden: { label: "숨김", className: "bg-danger-soft text-danger" },
  done: { label: "완료", className: "bg-primary-soft text-primary" },
};

const RESULT: Record<Resolution, { label: string; className: string }> = {
  keep: { label: "유지", className: "bg-surface text-ink-muted" },
  remove: { label: "삭제", className: "bg-danger-soft text-danger" },
};

export function KindBadge({ kind }: { kind: ReportKind }) {
  return (
    <span className={`${BADGE} bg-surface text-ink-muted`}>
      {KIND_LABEL[kind]}
    </span>
  );
}

/** 상태 배지, 완료면 결과 배지가 이어짐 - 신고·처리가 없으면 아무것도 안 그림 */
export function StatusBadges({
  status,
  resolution,
}: {
  status: ReportStatus;
  resolution: Resolution | null;
}) {
  if (status === "none") return null;
  const s = STATUS[status];
  return (
    <span className="inline-flex gap-1">
      <span className={`${BADGE} ${s.className}`}>{s.label}</span>
      {status === "done" && resolution && (
        <span className={`${BADGE} ${RESULT[resolution].className}`}>
          {RESULT[resolution].label}
        </span>
      )}
    </span>
  );
}
