import type { InquiryKind, InquiryStatus } from "@gagufit/api";

const BADGE =
  "inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap";

export const INQUIRY_KIND_LABEL: Record<InquiryKind, string> = {
  furniture: "가구 요청",
  other: "기타",
};

const STATUS: Record<InquiryStatus, { label: string; className: string }> = {
  pending: { label: "대기", className: "bg-caution-soft text-caution" },
  answered: { label: "답변 완료", className: "bg-primary-soft text-primary" },
};

export function InquiryKindBadge({ kind }: { kind: InquiryKind }) {
  return (
    <span className={`${BADGE} bg-surface text-ink-muted`}>
      {INQUIRY_KIND_LABEL[kind]}
    </span>
  );
}

export function InquiryStatusBadge({ status }: { status: InquiryStatus }) {
  return (
    <span className={`${BADGE} ${STATUS[status].className}`}>
      {STATUS[status].label}
    </span>
  );
}

/** 사용자가 적은 상품 링크 - 저장 때 http(s)만 통과시키지만 새 탭·referrer 차단은 여기서 */
export function InquiryLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="block truncate text-sm text-primary underline"
    >
      {url}
    </a>
  );
}
