"use client";

import {
  INQUIRY_LIMITS,
  useAdminInquiry,
  useAnswerInquiry,
  type AdminInquiry,
} from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import { ChevronLeft, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Counter, FIELD } from "@/community/shared";
import {
  InquiryKindBadge,
  InquiryLink,
  InquiryStatusBadge,
} from "@/inquiry/shared";
import { useEditor } from "@/editor/store";
import { BUTTON_PRIMARY } from "@/rooms/Modal";
import { Spinner } from "@/site/Spinner";
import { Meta } from "@/site/Meta";

/** /admin/inquiries/[id] - 문의 전문과 답변 작성·수정 */
export function InquiryDetailView({ id }: { id: string }) {
  const query = useAdminInquiry(id);
  // 목록에서 넘어온 필터·쪽 - 쿼리 문자열로만 다시 만들어 /admin 밖으로 못 나가게 함
  const from = new URLSearchParams(
    useSearchParams().get("from") ?? "",
  ).toString();
  const back = from ? `/admin?${from}` : "/admin?tab=inquiries";

  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-4 pt-6 pb-10 md:pt-14 md:pb-20">
      <Link
        href={back}
        className="-ml-3 flex h-11 w-fit items-center gap-1 rounded-sm px-3 text-sm font-semibold text-ink-muted hover:text-ink"
      >
        <ChevronLeft size={16} aria-hidden />
        문의 목록
      </Link>
      {query.isPending ? (
        <Spinner />
      ) : query.isError ? (
        <p role="alert" className="text-sm text-danger">
          불러오지 못했어요
        </p>
      ) : !query.data ? (
        <p className="text-sm text-ink-muted">없는 문의예요</p>
      ) : (
        <Detail inquiry={query.data} back={back} />
      )}
    </main>
  );
}

function Detail({ inquiry: i, back }: { inquiry: AdminInquiry; back: string }) {
  const router = useRouter();
  const answer = useAnswerInquiry(i.id);
  const showToast = useEditor((s) => s.showToast);
  const [text, setText] = useState(i.answer ?? "");
  const length = text.trim().length;
  // 저장된 답변과 같으면 바꿀 것이 없음
  const valid =
    length >= INQUIRY_LIMITS.answer.min &&
    length <= INQUIRY_LIMITS.answer.max &&
    text.trim() !== i.answer;

  return (
    <>
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <InquiryKindBadge kind={i.kind} />
          <InquiryStatusBadge status={i.status} />
        </div>
        <p className="text-sm text-ink-muted">
          <Meta items={[i.nickname ?? "-", formatTimestamp(i.createdAt)]} />
        </p>
      </header>
      <p className="text-base break-words whitespace-pre-wrap">{i.body}</p>
      {i.url && <InquiryLink url={i.url} />}
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !answer.isPending)
            answer.mutate(text, {
              onSuccess: () => {
                router.push(back);
                showToast({ message: "답변을 저장했어요" });
              },
            });
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-bold text-ink-muted">
            답변
            {i.answeredAt && (
              <span className="ml-2 font-normal tabular-nums">
                {formatTimestamp(i.answeredAt)}
              </span>
            )}
          </span>
          <textarea
            value={text}
            rows={6}
            onChange={(e) => setText(e.target.value)}
            className={`${FIELD} resize-y py-2`}
          />
          <span className="self-end">
            <Counter value={text} max={INQUIRY_LIMITS.answer.max} />
          </span>
        </label>
        {answer.isError && (
          <p role="alert" className="text-sm text-danger">
            저장하지 못했어요
          </p>
        )}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!valid || answer.isPending}
            className={`${BUTTON_PRIMARY} gap-2`}
          >
            {answer.isPending && (
              <LoaderCircle size={16} className="animate-spin" aria-hidden />
            )}
            {i.status === "answered" ? "답변 수정" : "답변 저장"}
          </button>
        </div>
      </form>
    </>
  );
}
