"use client";

import {
  MY_INQUIRIES_PAGE_SIZE,
  useAccount,
  useMyInquiries,
  type Inquiry,
} from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import {
  ChevronDown,
  ChevronLeft,
  CloudOff,
  LogIn,
  MessageSquare,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useLoginGate } from "@/community/shared";
import { Pagination, parsePage } from "@/site/Pagination";
import { InquiryTrigger } from "./InquiryTrigger";
import {
  INQUIRY_KIND_LABEL,
  InquiryKindBadge,
  InquiryLink,
  InquiryStatusBadge,
} from "./shared";
import { Meta } from "@/site/Meta";

/** /inquiries - 내가 쓴 문의와 답변 */
export function MyInquiriesView() {
  const account = useAccount();
  const gate = useLoginGate();
  const router = useRouter();

  return (
    <div className="flex flex-1 flex-col bg-surface">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 md:px-10 md:py-10">
        <Link
          href="/settings"
          className="-ml-2 flex h-11 w-fit items-center gap-1 rounded-sm px-2 text-sm font-medium text-ink-muted hover:text-ink"
        >
          <ChevronLeft size={20} aria-hidden />
          설정
        </Link>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold">내 문의</h1>
          <InquiryTrigger
            onSent={() => router.push("/inquiries")}
            className="flex h-11 items-center rounded-sm bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            문의하기
          </InquiryTrigger>
        </div>
        {!account.data ? (
          <div aria-hidden className="h-40 rounded-md bg-canvas" />
        ) : account.data.isAnonymous ? (
          <div className="flex flex-col items-start gap-3 rounded-md bg-canvas p-6 shadow-raised">
            <p className="text-base font-bold text-ink">
              로그인하면 문의 내역을 볼 수 있어요
            </p>
            <button
              type="button"
              onClick={() => gate.pass()}
              className="flex h-11 items-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              <LogIn size={20} aria-hidden />
              로그인
            </button>
          </div>
        ) : (
          <List />
        )}
      </main>
      {gate.modal}
    </div>
  );
}

function List() {
  const router = useRouter();
  const page = parsePage(useSearchParams().get("page"));
  const list = useMyInquiries(page);
  // 마지막 쪽이 비면 1쪽으로
  const emptyPage = list.data?.rows.length === 0 && page > 1;
  useEffect(() => {
    if (emptyPage) router.replace("/inquiries");
  }, [emptyPage, router]);
  if (list.isError)
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <CloudOff size={28} className="text-ink-muted" aria-hidden />
        <p className="text-sm text-ink-muted">문의를 불러오지 못했어요</p>
        <button
          type="button"
          onClick={() => list.refetch()}
          className="h-11 rounded-sm border border-border bg-canvas px-5 text-sm font-semibold text-ink hover:bg-surface"
        >
          다시 시도
        </button>
      </div>
    );
  if (!list.data)
    return <div aria-hidden className="h-40 rounded-md bg-canvas" />;
  // 이동 전에 "문의가 없어요"가 번쩍이지 않게 빈 자리만
  if (emptyPage)
    return <div aria-hidden className="h-40 rounded-md bg-canvas" />;
  if (list.data.rows.length === 0)
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <MessageSquare size={28} className="text-ink-muted" aria-hidden />
        <p className="text-sm text-ink-muted">보낸 문의가 없어요</p>
      </div>
    );
  return (
    <>
      <InquiryTable rows={list.data.rows} />
      <Pagination
        page={page}
        total={list.data.total}
        pageSize={MY_INQUIRIES_PAGE_SIZE}
        hrefFor={(n) => (n === 1 ? "/inquiries" : `/inquiries?page=${n}`)}
      />
    </>
  );
}

const TH = "h-10 px-3 whitespace-nowrap";
const TD = "px-3 py-3 align-middle";
// 좁은 화면에서는 유형·작성일·답변일 열을 숨기고 내용 아래 한 줄로
const WIDE = "hidden md:table-cell";

/** 행을 누르면 바로 아래에 전문·답변이 펼쳐지는 표 - 여러 개 동시에 펼칠 수 있음 */
function InquiryTable({ rows }: { rows: Inquiry[] }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="overflow-hidden rounded-md border border-border bg-canvas">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-surface text-xs font-semibold text-ink-muted">
          <tr>
            <th className={TH}>상태</th>
            <th className={`${TH} ${WIDE}`}>유형</th>
            <th className={`${TH} w-full`}>내용</th>
            <th className={`${TH} ${WIDE}`}>작성일</th>
            <th className={`${TH} ${WIDE}`}>답변일</th>
          </tr>
        </thead>
        {rows.map((i, n) => (
          <Row
            key={i.id}
            inquiry={i}
            first={n === 0}
            open={open.has(i.id)}
            onToggle={() => toggle(i.id)}
          />
        ))}
      </table>
    </div>
  );
}

function Row({
  inquiry: i,
  first,
  open,
  onToggle,
}: {
  inquiry: Inquiry;
  first: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const panel = `inquiry-${i.id}`;
  // 글자를 드래그해 고르는 중에는 접히지 않게
  const toggleUnlessSelecting = () => {
    if (window.getSelection()?.toString()) return;
    onToggle();
  };
  const bg = open ? "bg-surface" : "hover:bg-surface";
  // 첫 행은 머리글 선이 이미 있음
  const border = first ? "" : "border-t border-border";
  return (
    <tbody>
      <tr onClick={toggleUnlessSelecting} className={`${bg} ${border}`}>
        <td className={`${TD} whitespace-nowrap`}>
          <InquiryStatusBadge status={i.status} />
        </td>
        <td className={`${TD} ${WIDE}`}>
          <InquiryKindBadge kind={i.kind} />
        </td>
        <td className={`${TD} w-full max-w-0`}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? panel : undefined}
            className="flex w-full items-center gap-2 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{i.body}</span>
              <span className="block text-xs text-ink-muted md:hidden">
                <Meta
                  items={[
                    INQUIRY_KIND_LABEL[i.kind],
                    formatTimestamp(i.createdAt),
                  ]}
                />
              </span>
            </span>
            <ChevronDown
              size={16}
              aria-hidden
              className={`shrink-0 text-ink-muted transition-transform duration-(--duration-fast) ${open ? "rotate-180" : ""}`}
            />
          </button>
        </td>
        <td
          className={`${TD} ${WIDE} whitespace-nowrap text-ink-muted tabular-nums`}
        >
          {formatTimestamp(i.createdAt)}
        </td>
        <td
          className={`${TD} ${WIDE} whitespace-nowrap text-ink-muted tabular-nums`}
        >
          {i.answeredAt ? formatTimestamp(i.answeredAt) : "-"}
        </td>
      </tr>
      {open && (
        <tr id={panel} className={bg}>
          <td colSpan={5} className="px-3 pb-4">
            <div className="flex flex-col gap-3">
              <p className="text-sm break-words whitespace-pre-wrap text-ink-muted">
                {i.body}
              </p>
              {i.url && <InquiryLink url={i.url} />}
              {i.answer && (
                <div className="flex flex-col gap-0.5 border-l-[3px] border-primary pl-3">
                  <span className="text-xs font-semibold text-primary">
                    답변
                  </span>
                  <p className="text-sm break-words whitespace-pre-wrap">
                    {i.answer}
                  </p>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </tbody>
  );
}
