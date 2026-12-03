"use client";

import {
  INQUIRY_LIMITS,
  isInquiryUrl,
  useAccount,
  useCreateInquiry,
  type InquiryKind,
} from "@gagufit/api";
import { ChevronLeft, LoaderCircle, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Counter, FIELD, errorMessage, useLoginGate } from "@/community/shared";
import { Segment } from "@/editor/ui";
import { BUTTON_PRIMARY } from "@/rooms/Modal";
import { INQUIRY_KIND_LABEL } from "./shared";

const KIND_OPTIONS = (["furniture", "other"] as const).map((value) => ({
  value,
  label: INQUIRY_KIND_LABEL[value],
}));

// "/"로 시작하고 "//"·역슬래시가 없는 사이트 안 경로
const INTERNAL_PATH = /^\/(?![/\\])[^\\]*$/;

/** /inquiries/new?kind=furniture&from=<돌아갈 경로> - 종류는 주소로 미리 고름, 로그인한 사용자만 씀 */
export function InquiryComposeView() {
  const account = useAccount();
  const gate = useLoginGate();
  const params = useSearchParams();
  const initialKind: InquiryKind =
    params.get("kind") === "furniture" ? "furniture" : "other";
  // 편집기에서 들어오면 거기로 돌아감 - 내부 경로만 허용
  const fromParam = params.get("from");
  const back = fromParam && INTERNAL_PATH.test(fromParam) ? fromParam : null;

  return (
    <div className="flex flex-1 flex-col bg-surface">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 md:px-10 md:py-10">
        <Link
          href={back ?? "/inquiries"}
          className="-ml-2 flex h-11 w-fit items-center gap-1 rounded-sm px-2 text-sm font-medium text-ink-muted hover:text-ink"
        >
          <ChevronLeft size={20} aria-hidden />
          {back ? "편집기" : "내 문의"}
        </Link>
        <h1 className="sr-only">문의하기</h1>
        {!account.data ? (
          <div aria-hidden className="h-40 rounded-md bg-canvas" />
        ) : account.data.isAnonymous ? (
          <div className="flex flex-col items-start gap-3 rounded-md bg-canvas p-6 shadow-raised">
            <p className="text-base font-bold text-ink">
              로그인하면 문의할 수 있어요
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
          <Form initialKind={initialKind} done={back ?? "/inquiries"} />
        )}
      </main>
      {gate.modal}
    </div>
  );
}

function Form({
  initialKind,
  done,
}: {
  initialKind: InquiryKind;
  done: string;
}) {
  const router = useRouter();
  const create = useCreateInquiry();
  const [kind, setKind] = useState(initialKind);
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("");
  const length = body.trim().length;
  const badUrl =
    kind === "furniture" && url.trim() !== "" && !isInquiryUrl(url);
  const valid =
    length >= INQUIRY_LIMITS.body.min &&
    length <= INQUIRY_LIMITS.body.max &&
    !badUrl;
  const pending = create.isPending || create.isSuccess;

  return (
    <form
      className="flex flex-col gap-4 rounded-md bg-canvas p-4 shadow-raised md:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || pending) return;
        create.mutate(
          { kind, body, url },
          { onSuccess: () => router.replace(done) },
        );
      }}
    >
      <Segment
        full
        label="문의 종류"
        value={kind}
        onChange={setKind}
        options={KIND_OPTIONS}
      />
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-ink">내용</span>
        <textarea
          value={body}
          rows={6}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            kind === "furniture"
              ? "찾는 가구의 이름, 크기, 색상을 적어 주세요"
              : "궁금한 점을 적어 주세요"
          }
          className={`${FIELD} resize-y py-2`}
        />
        <span className="self-end">
          <Counter value={body} max={INQUIRY_LIMITS.body.max} />
        </span>
      </label>
      {kind === "furniture" && (
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-ink">
            상품 링크 <span className="font-normal text-ink-muted">(선택)</span>
          </span>
          <input
            type="url"
            value={url}
            maxLength={INQUIRY_LIMITS.url.max}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://"
            className={`${FIELD} h-11`}
          />
          {badUrl && (
            <span role="alert" className="text-xs text-danger">
              링크는 http로 시작해야 해요
            </span>
          )}
        </label>
      )}
      {create.isError && (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(create.error, "보내지 못했어요. 다시 시도해 주세요")}
        </p>
      )}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!valid || pending}
          className={`${BUTTON_PRIMARY} gap-2`}
        >
          {pending && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          보내기
        </button>
      </div>
    </form>
  );
}
