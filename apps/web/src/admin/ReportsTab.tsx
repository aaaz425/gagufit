"use client";

import {
  useAdminReports,
  useDeleteReported,
  useDismissReported,
  type AdminReport,
  type ReportKind,
} from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import { useState } from "react";
import { ConfirmDeleteModal } from "@/community/shared";
import { CELL, NUM, Table, TEXT_BUTTON } from "./table";

const KIND_LABEL = { post: "글", comment: "댓글" } as const;

const HEAD = {
  post: ["제목", "작성자", "신고", "상태", "작성일", ""],
  comment: ["내용", "글 제목", "작성자", "신고", "상태", "작성일", ""],
} as const;

/** 신고된 글·댓글 표 - 신고 수 순은 DB가 정렬해 내려 줌 */
export function ReportsTab({ kind }: { kind: ReportKind }) {
  const reports = useAdminReports();
  const dismiss = useDismissReported();
  const remove = useDeleteReported();
  const [deleting, setDeleting] = useState<AdminReport | null>(null);

  if (reports.isPending)
    return <p className="text-sm text-ink-muted">불러오는 중</p>;
  if (reports.isError)
    return (
      <p role="alert" className="text-sm text-danger">
        불러오지 못했어요
      </p>
    );
  const rows = reports.data.filter((r) => r.kind === kind);
  if (rows.length === 0)
    return <p className="text-sm text-ink-muted">신고된 항목이 없어요</p>;

  return (
    <>
      {dismiss.isError && (
        <p role="alert" className="text-sm text-danger">
          처리하지 못했어요
        </p>
      )}
      <Table head={[...HEAD[kind]]}>
        {rows.map((r) => (
          <tr key={r.id}>
            {kind === "comment" && (
              <td className={`${CELL} max-w-[240px]`}>
                <span className="block truncate" title={r.body ?? ""}>
                  {r.body}
                </span>
              </td>
            )}
            <td className={`${CELL} max-w-[240px]`}>
              <span className="block truncate" title={r.title}>
                {r.title}
              </span>
            </td>
            <td className={`${CELL} whitespace-nowrap`}>{r.nickname ?? "-"}</td>
            <td className={`${NUM} font-semibold text-danger`}>
              {r.reportCount}
            </td>
            <td className={CELL}>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${
                  r.hidden
                    ? "bg-caution-soft text-caution"
                    : "bg-surface text-ink-muted"
                }`}
              >
                {r.hidden ? "숨김" : "노출"}
              </span>
            </td>
            <td className={`${NUM} text-ink-muted`}>
              {formatTimestamp(r.createdAt)}
            </td>
            <td className={`${CELL} text-right whitespace-nowrap`}>
              <button
                type="button"
                disabled={dismiss.isPending}
                onClick={() => dismiss.mutate({ kind: r.kind, id: r.id })}
                className={`${TEXT_BUTTON} bg-primary-soft text-primary enabled:hover:bg-primary enabled:hover:text-white disabled:bg-surface disabled:text-ink-subtle`}
              >
                기각
              </button>
              <button
                type="button"
                onClick={() => setDeleting(r)}
                className={`${TEXT_BUTTON} ml-1 text-danger hover:bg-danger-soft`}
              >
                삭제
              </button>
            </td>
          </tr>
        ))}
      </Table>
      {deleting && (
        <ConfirmDeleteModal
          title={`${KIND_LABEL[deleting.kind]} 삭제`}
          message={
            deleting.kind === "post"
              ? "글과 댓글이 모두 지워져요"
              : "댓글이 지워져요"
          }
          pending={remove.isPending}
          error={remove.isError}
          onConfirm={() =>
            remove.mutate(
              { kind: deleting.kind, id: deleting.id },
              { onSuccess: () => setDeleting(null) },
            )
          }
          onClose={() => {
            remove.reset();
            setDeleting(null);
          }}
        />
      )}
    </>
  );
}
