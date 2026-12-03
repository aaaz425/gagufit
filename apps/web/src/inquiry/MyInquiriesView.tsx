"use client";

import {
  MY_INQUIRIES_PAGE_SIZE,
  useAccount,
  useMyInquiries,
  type Inquiry,
} from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import { ChevronLeft, CloudOff, LogIn, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useLoginGate } from "@/community/shared";
import { Pagination, parsePage } from "@/site/Pagination";
import { InquiryTrigger } from "./InquiryTrigger";
import { InquiryKindBadge, InquiryLink, InquiryStatusBadge } from "./shared";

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
            onSent={() => router.replace("/inquiries")}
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
  if (list.data.rows.length === 0)
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <MessageSquare size={28} className="text-ink-muted" aria-hidden />
        <p className="text-sm text-ink-muted">보낸 문의가 없어요</p>
      </div>
    );
  return (
    <>
      <ul className="flex flex-col gap-3">
        {list.data.rows.map((i) => (
          <Item key={i.id} inquiry={i} />
        ))}
      </ul>
      <Pagination
        page={page}
        total={list.data.total}
        pageSize={MY_INQUIRIES_PAGE_SIZE}
        hrefFor={(n) => (n === 1 ? "/inquiries" : `/inquiries?page=${n}`)}
      />
    </>
  );
}

function Item({ inquiry: i }: { inquiry: Inquiry }) {
  return (
    <li className="flex flex-col gap-3 rounded-md bg-canvas p-4 shadow-raised md:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <InquiryKindBadge kind={i.kind} />
        <InquiryStatusBadge status={i.status} />
        <span className="text-xs text-ink-muted tabular-nums">
          {formatTimestamp(i.createdAt)}
        </span>
      </div>
      <p className="text-base break-words whitespace-pre-wrap">{i.body}</p>
      {i.url && <InquiryLink url={i.url} />}
      {i.answer && (
        <div className="flex flex-col gap-1 rounded-sm bg-primary-soft p-3">
          <span className="text-xs font-semibold text-primary">
            답변
            {i.answeredAt && (
              <span className="ml-2 font-normal text-ink-muted tabular-nums">
                {formatTimestamp(i.answeredAt)}
              </span>
            )}
          </span>
          <p className="text-base break-words whitespace-pre-wrap">
            {i.answer}
          </p>
        </div>
      )}
    </li>
  );
}
