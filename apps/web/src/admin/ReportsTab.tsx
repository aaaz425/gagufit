"use client";

import {
  ADMIN_PAGE_SIZE,
  useAdminReports,
  type ReportFilter,
  type ReportKind,
} from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { FilterSelect } from "./FilterSelect";
import { Pagination } from "./Pagination";
import { KindBadge, StatusBadges } from "./ReportBadges";
import { ResolveActions } from "./ResolveActions";
import { CELL, NUM, Table } from "./table";
import { adminHref, oneOf, parsePage } from "./url";

const KINDS = ["post", "comment"] as const;
// 주소에 없으면 open(미처리), all은 필터 없음
const STATUSES = ["open", "pending", "hidden", "done", "all"] as const;

const STATUS_OPTIONS = [
  { value: "open", label: "미처리" },
  { value: "pending", label: "대기" },
  { value: "hidden", label: "숨김" },
  { value: "done", label: "완료" },
  { value: "all", label: "전체" },
];
const KIND_OPTIONS = [
  { value: "", label: "전체" },
  { value: "post", label: "글" },
  { value: "comment", label: "댓글" },
];

/** 신고된 글·댓글 한 표 - 상태·유형 필터와 쪽은 URL 쿼리 */
export function ReportsTab() {
  const router = useRouter();
  const params = useSearchParams();
  const kind: ReportKind | undefined = oneOf(params.get("kind"), KINDS);
  const statusParam = oneOf(params.get("status"), STATUSES) ?? "open";
  const status: ReportFilter["status"] =
    statusParam === "all" ? undefined : statusParam;
  const page = parsePage(params.get("page"));
  const reports = useAdminReports({ kind, status, page });

  // 처리하다 보면 마지막 쪽이 비므로 1쪽으로
  const emptyPage = reports.data?.rows.length === 0 && page > 1;
  useEffect(() => {
    if (emptyPage)
      router.replace(adminHref(params, { page: null }), { scroll: false });
  }, [emptyPage, params, router]);

  const go = (updates: Record<string, string | null>) =>
    router.push(adminHref(params, { ...updates, page: null }), {
      scroll: false,
    });

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <FilterSelect
          label="상태"
          value={statusParam}
          options={STATUS_OPTIONS}
          onChange={(v) => go({ status: v === "open" ? null : v })}
        />
        <FilterSelect
          label="유형"
          value={kind ?? ""}
          options={KIND_OPTIONS}
          onChange={(v) => go({ kind: v })}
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
            // 상세에서 돌아올 때 필터·쪽을 되살리려 현재 쿼리를 함께 넘김
            const link = new URLSearchParams();
            if (r.kind === "comment") link.set("comment", r.id);
            if (params.size > 0) link.set("from", params.toString());
            const qs = link.toString();
            const href = `/admin/posts/${r.postId}${qs ? `?${qs}` : ""}`;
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
                    status={r.status}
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
