"use client";

import {
  ADMIN_PAGE_SIZE,
  useAdminInquiries,
  type InquiryFilter,
  type InquiryKind,
  type InquiryStatus,
} from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { InquiryKindBadge, InquiryStatusBadge } from "@/inquiry/shared";
import { Select } from "./Select";
import { CELL, NUM, Table } from "./table";
import { Pagination, parsePage } from "@/site/Pagination";
import { adminHref, oneOf } from "./url";
import { Spinner } from "@/site/Spinner";

const KINDS = ["furniture", "other"] as const satisfies InquiryKind[];
// 주소에 없으면 pending(대기), all은 필터 없음
const STATUSES = ["pending", "answered", "all"] as const satisfies (
  InquiryStatus | "all"
)[];

const STATUS_OPTIONS = [
  { value: "pending", label: "대기" },
  { value: "answered", label: "답변 완료" },
  { value: "all", label: "전체" },
];
const KIND_OPTIONS = [
  { value: "", label: "전체" },
  { value: "furniture", label: "가구 요청" },
  { value: "other", label: "기타" },
];

/** 문의 한 표 - 상태·유형 필터와 쪽은 URL 쿼리 */
export function InquiriesTab() {
  const router = useRouter();
  const params = useSearchParams();
  const kind = oneOf(params.get("kind"), KINDS);
  const statusParam = oneOf(params.get("status"), STATUSES) ?? "pending";
  const status: InquiryFilter["status"] =
    statusParam === "all" ? undefined : statusParam;
  const page = parsePage(params.get("page"));
  const inquiries = useAdminInquiries({ kind, status, page });

  // 쪽이 비면(답변해서 줄어든 경우) 1쪽으로
  const emptyPage = inquiries.data?.rows.length === 0 && page > 1;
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
        <Select
          label="상태"
          value={statusParam}
          options={STATUS_OPTIONS}
          onChange={(v) => go({ status: v === "pending" ? null : v })}
        />
        <Select
          label="유형"
          value={kind ?? ""}
          options={KIND_OPTIONS}
          onChange={(v) => go({ kind: v })}
        />
      </div>
      {inquiries.isPending ? (
        <Spinner />
      ) : inquiries.isError ? (
        <p role="alert" className="text-sm text-danger">
          불러오지 못했어요
        </p>
      ) : inquiries.data.rows.length === 0 ? (
        <p className="text-sm text-ink-muted">문의가 없어요</p>
      ) : (
        <Table head={["유형", "내용", "작성자", "상태", "작성일"]}>
          {inquiries.data.rows.map((r) => {
            // 상세에서 돌아올 때 필터·쪽을 되살리려 현재 쿼리를 함께 넘김
            const qs =
              params.size > 0
                ? `?from=${encodeURIComponent(params.toString())}`
                : "";
            const href = `/admin/inquiries/${r.id}${qs}`;
            return (
              <tr
                key={r.id}
                onClick={() => router.push(href)}
                className="cursor-pointer hover:bg-surface"
              >
                <td className={CELL}>
                  <InquiryKindBadge kind={r.kind} />
                </td>
                <td className={`${CELL} max-w-[360px]`}>
                  <Link
                    href={href}
                    onClick={(e) => e.stopPropagation()}
                    className="block truncate font-medium"
                    title={r.body}
                  >
                    {r.body}
                  </Link>
                </td>
                <td className={`${CELL} whitespace-nowrap`}>
                  {r.nickname ?? "-"}
                </td>
                <td className={CELL}>
                  <InquiryStatusBadge status={r.status} />
                </td>
                <td className={`${NUM} text-ink-muted`}>
                  {formatTimestamp(r.createdAt)}
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {inquiries.data && (
        <Pagination
          page={page}
          total={inquiries.data.total}
          pageSize={ADMIN_PAGE_SIZE}
          hrefFor={(n) =>
            adminHref(params, { page: n === 1 ? null : String(n) })
          }
        />
      )}
    </>
  );
}
