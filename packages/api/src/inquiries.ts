import type { ApiClient } from "./client";
import { ADMIN_PAGE_SIZE, isPastLastPage, type Page } from "./admin";
import { checked, CommunityError, fail } from "./community";

export type InquiryKind = "furniture" | "other";
export type InquiryStatus = "pending" | "answered";

// DB check 제약과 같은 값 - 앞뒤 공백 제거 기준
export const INQUIRY_LIMITS = {
  body: { min: 1, max: 1000 },
  answer: { min: 1, max: 2000 },
  url: { max: 500 },
} as const;

// 스킴 뒤에 점이 있는 호스트 하나 - 공백 없음
const HTTP_URL = /^https?:\/\/[^\s/.]+\.[^\s/]+\S*$/i;
// "host:8080"을 스킴으로 오인하지 않게 "://"가 있을 때만 스킴으로 봄
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;

/** 입력 칸 길이 - 자동으로 붙는 https:// 만큼 뺌 */
export const INQUIRY_URL_INPUT_MAX = INQUIRY_LIMITS.url.max - "https://".length;

/** 상품 링크 정리 - https://가 빠졌으면 붙이고, 주소가 아니면 null */
export function normalizeInquiryUrl(raw: string): string | null {
  const t = raw.trim();
  const url = HAS_SCHEME.test(t) ? t : `https://${t}`;
  return url.length <= INQUIRY_LIMITS.url.max && HTTP_URL.test(url)
    ? url
    : null;
}

export type InquiryInput = {
  kind: InquiryKind;
  body: string;
  /** 가구 요청일 때만 보냄, 비우면 없음 */
  url?: string;
};

export type Inquiry = {
  id: string;
  kind: InquiryKind;
  body: string;
  url: string | null;
  status: InquiryStatus;
  answer: string | null;
  answeredAt: string | null;
  createdAt: string;
};

/** 관리자 화면용 - 작성자 닉네임이 붙음(프로필이 없으면 null) */
export type AdminInquiry = Inquiry & { nickname: string | null };

type Row = {
  id: string;
  kind: InquiryKind;
  body: string;
  url: string | null;
  answer: string | null;
  answered_at: string | null;
  created_at: string;
};

const toInquiry = (r: Row): Inquiry => ({
  id: r.id,
  kind: r.kind,
  body: r.body,
  url: r.url,
  status: r.answered_at ? "answered" : "pending",
  answer: r.answer,
  answeredAt: r.answered_at,
  createdAt: r.created_at,
});

export async function createInquiry(
  client: ApiClient,
  input: InquiryInput,
): Promise<void> {
  const body = checked(input.body, INQUIRY_LIMITS.body);
  const raw = input.kind === "furniture" ? input.url?.trim() : "";
  const url = raw ? normalizeInquiryUrl(raw) : null;
  if (raw && !url) throw new CommunityError("invalid");
  // author_id는 DB 기본값(auth.uid()) - 익명은 RLS가 거부해 login-required
  const { error } = await client
    .from("inquiries")
    .insert({ kind: input.kind, body, url });
  if (error) fail(error);
}

export const MY_INQUIRIES_PAGE_SIZE = 10;

/** 내가 쓴 문의 한 쪽(1부터), 최근 순 - 남의 것은 RLS가 막음 */
export async function listMyInquiries(
  client: ApiClient,
  page: number,
): Promise<Page<Inquiry>> {
  const from = (page - 1) * MY_INQUIRIES_PAGE_SIZE;
  const { data, error, count } = await client
    .from("inquiries")
    .select("id, kind, body, url, answer, answered_at, created_at", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .range(from, from + MY_INQUIRIES_PAGE_SIZE - 1);
  if (isPastLastPage(error)) return { rows: [], total: 0 };
  if (error) throw error;
  return { rows: data.map(toInquiry), total: count ?? 0 };
}

export type InquiryFilter = {
  kind?: InquiryKind;
  status?: InquiryStatus;
  /** 1부터 */
  page: number;
};

type AdminRow = Row & {
  nickname: string | null;
  total_count?: number | string;
};

const toAdmin = (r: AdminRow): AdminInquiry => ({
  ...toInquiry(r),
  nickname: r.nickname,
});

// 대기는 오래된 순, 답변 완료는 뒤에 최근 순 - 정렬·필터·쪽 나누기는 DB 몫
export async function listAdminInquiries(
  client: ApiClient,
  { kind, status, page }: InquiryFilter,
): Promise<Page<AdminInquiry>> {
  const { data, error } = await client.rpc("admin_inquiries", {
    p_kind: kind ?? null,
    p_status: status ?? null,
    p_limit: ADMIN_PAGE_SIZE,
    p_offset: (page - 1) * ADMIN_PAGE_SIZE,
  });
  if (error) throw error;
  const rows = data as AdminRow[];
  return {
    total: rows.length > 0 ? Number(rows[0].total_count) : 0,
    rows: rows.map(toAdmin),
  };
}

export async function getAdminInquiry(
  client: ApiClient,
  id: string,
): Promise<AdminInquiry | null> {
  const { data, error } = await client.rpc("admin_inquiry", { p_id: id });
  if (error) throw error;
  const row = (data as AdminRow[])[0];
  return row ? toAdmin(row) : null;
}

/** 답변 저장·수정 - 저장하면 답변 완료 */
export async function answerInquiry(
  client: ApiClient,
  id: string,
  answer: string,
): Promise<void> {
  const { error } = await client.rpc("admin_answer_inquiry", {
    p_id: id,
    p_answer: checked(answer, INQUIRY_LIMITS.answer),
  });
  if (error) throw error;
}
