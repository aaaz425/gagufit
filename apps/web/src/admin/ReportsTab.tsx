"use client";

import {
  useAdminReports,
  useDeleteReported,
  useUnhideReported,
  type AdminReport,
} from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import { useState } from "react";
import { ConfirmDeleteModal } from "@/community/shared";

const KIND_LABEL = { post: "글", comment: "댓글" } as const;

export function ReportsTab() {
  const reports = useAdminReports();
  const unhide = useUnhideReported();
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
  if (reports.data.length === 0)
    return <p className="text-sm text-ink-muted">신고된 글이 없어요</p>;

  return (
    <>
      {unhide.isError && (
        <p role="alert" className="text-sm text-danger">
          처리하지 못했어요
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {reports.data.map((r) => (
          <li
            key={`${r.kind}-${r.id}`}
            className="flex flex-col gap-3 rounded-md bg-canvas p-4 shadow-raised md:flex-row md:items-center"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-surface px-2 py-0.5 font-semibold text-ink-muted">
                  {KIND_LABEL[r.kind]}
                </span>
                <span className="font-semibold text-danger tabular-nums">
                  신고 {r.reportCount}건
                </span>
                {r.hidden && (
                  <span className="rounded-full bg-caution-soft px-2 py-0.5 font-semibold text-caution">
                    숨김
                  </span>
                )}
                <span className="text-ink-muted tabular-nums">
                  {formatTimestamp(r.lastReportedAt)}
                </span>
              </div>
              <p className="text-base break-words text-ink">{r.excerpt}</p>
            </div>
            <div className="flex gap-2">
              {r.hidden && (
                <button
                  type="button"
                  disabled={unhide.isPending}
                  onClick={() => unhide.mutate({ kind: r.kind, id: r.id })}
                  className="h-11 rounded-sm bg-primary-soft px-4 text-sm font-semibold text-primary enabled:hover:bg-primary enabled:hover:text-white disabled:bg-surface disabled:text-ink-subtle"
                >
                  숨김 해제
                </button>
              )}
              <button
                type="button"
                onClick={() => setDeleting(r)}
                className="h-11 rounded-sm px-4 text-sm font-semibold text-danger hover:bg-danger-soft"
              >
                삭제
              </button>
            </div>
          </li>
        ))}
      </ul>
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
