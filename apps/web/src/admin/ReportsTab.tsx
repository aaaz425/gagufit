"use client";

import {
  ADMIN_PAGE_SIZE,
  useAdminReports,
  type ReportKind,
  type ReportStatus,
} from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CHIP_OFF, CHIP_ON } from "./chips";
import { Pagination } from "./Pagination";
import { KindBadge, StatusBadges } from "./ReportBadges";
import { ResolveActions } from "./ResolveActions";
import { CELL, NUM, Table } from "./table";
import { adminHref, oneOf, parsePage } from "./url";

const KINDS = ["post", "comment"] as const;
const STATUSES = ["pending", "hidden", "done"] as const;

const KIND_OPTIONS = [
  { value: null, label: "전체" },
  { value: "post", label: "글" },
  { value: "comment", label: "댓글" },
] as const;
const STATUS_OPTIONS = [
  { value: null, label: "전체" },
  { value: "pending", label: "대기" },
  { value: "hidden", label: "숨김" },
  { value: "done", label: "완료" },
] as const;

/** 신고된 글·댓글 한 표 - 유형·상태 필터와 쪽은 URL 쿼리 */
export function ReportsTab() {
  const router = useRouter();
  const params = useSearchParams();
  const kind: ReportKind | undefined = oneOf(params.get("kind"), KINDS);
  const status: Exclude<ReportStatus, "none"> | undefined = oneOf(
    params.get("status"),
    STATUSES,
  );
  const page = parsePage(params.get("page"));
  const reports = useAdminReports({ kind, status, page });

  return (
    <>
      <div className="flex flex-col gap-3">
        <FilterRow
          label="유형"
          options={KIND_OPTIONS}
          current={kind ?? null}
          hrefFor={(v) => adminHref(params, { kind: v, page: null })}
        />
        <FilterRow
          label="상태"
          options={STATUS_OPTIONS}
          current={status ?? null}
          hrefFor={(v) => adminHref(params, { status: v, page: null })}
        />
      </div>
      {reports.isPending ? (
        <p className="text-sm text-ink-muted">불러오는 중</p>
      ) : reports.isError ? (
        <p role="alert" className="text-sm text-danger">
          불러오지 못했어요
        </p>
      ) : reports.data.rows.length === 0 ? (
        <p className="text-sm text-ink-muted">신고된 항목이 없어요</p>
      ) : (
        <Table
          head={[
            "유형",
            "내용",
            "작성자",
            "신고",
            "상태",
            "작성일",
            <span key="a" className="sr-only">
              처리
            </span>,
          ]}
        >
          {reports.data.rows.map((r) => {
            const href = `/admin/posts/${r.postId}${
              r.kind === "comment" ? `?comment=${r.id}` : ""
            }`;
            return (
              <tr
                key={`${r.kind}-${r.id}`}
                onClick={() => router.push(href)}
                className="cursor-pointer hover:bg-surface"
              >
                <td className={CELL}>
                  <KindBadge kind={r.kind} />
                </td>
                <td className={`${CELL} max-w-[320px]`}>
                  <Link
                    href={href}
                    onClick={(e) => e.stopPropagation()}
                    className="block truncate font-medium"
                    title={r.body ?? r.title}
                  >
                    {r.body ?? r.title}
                  </Link>
                  {r.body !== null && (
                    <span
                      className="block truncate text-xs text-ink-muted"
                      title={r.title}
                    >
                      {r.title}
                    </span>
                  )}
                </td>
                <td className={`${CELL} whitespace-nowrap`}>
                  {r.nickname ?? "-"}
                </td>
                <td className={`${NUM} font-semibold text-danger`}>
                  {r.reportCount}
                </td>
                <td className={CELL}>
                  <StatusBadges status={r.status} resolution={r.resolution} />
                </td>
                <td className={`${NUM} text-ink-muted`}>
                  {formatTimestamp(r.createdAt)}
                </td>
                <td
                  className={`${CELL} text-right whitespace-nowrap`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <ResolveActions
                    kind={r.kind}
                    id={r.id}
                    resolution={r.resolution}
                  />
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {reports.data && (
        <Pagination
          page={page}
          total={reports.data.total}
          pageSize={ADMIN_PAGE_SIZE}
          hrefFor={(n) =>
            adminHref(params, { page: n === 1 ? null : String(n) })
          }
        />
      )}
    </>
  );
}

function FilterRow<T extends string>({
  label,
  options,
  current,
  hrefFor,
}: {
  label: string;
  options: readonly { value: T | null; label: string }[];
  current: T | null;
  hrefFor: (value: T | null) => string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-10 shrink-0 text-sm font-semibold text-ink-muted">
        {label}
      </span>
      <div className="flex gap-2 overflow-x-auto">
        {options.map((o) => (
          <Link
            key={o.label}
            href={hrefFor(o.value)}
            scroll={false}
            aria-current={o.value === current ? "true" : undefined}
            className={o.value === current ? CHIP_ON : CHIP_OFF}
          >
            {o.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
