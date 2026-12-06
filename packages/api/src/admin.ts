import { createClient } from "@supabase/supabase-js";
import { migrate, type Room } from "@gagufit/core";
import type { ProductRow } from "@gagufit/data";
import type { ApiClient } from "./client";

// 서버가 관리자 여부를 확인할 때 읽는 쿠키 - 값은 세션 access token
export const ACCESS_TOKEN_COOKIE = "gf-at";

/** 로그인·갱신·로그아웃 때마다 access token(없으면 null)을 알려줌 - 돌려주는 함수로 해제 */
export function watchAccessToken(
  client: ApiClient,
  onToken: (token: string | null) => void,
): () => void {
  const { data } = client.auth.onAuthStateChange((_event, session) =>
    onToken(session?.access_token ?? null),
  );
  return () => data.subscription.unsubscribe();
}

/** 관리자 여부 - 화면에서 관리 기능을 보일지만 정함, 실제 권한은 DB가 확인 */
export async function isAdmin(client: ApiClient): Promise<boolean> {
  const { data, error } = await client.rpc("is_admin");
  return !error && data === true;
}

/**
 * 토큰의 주인이 관리자인지 - 서버 컴포넌트용
 * - 토큰 검증과 관리자 확인은 DB 몫(is_admin), 실패하면 모두 false
 */
export async function isAdminToken(
  url: string,
  key: string,
  token: string,
): Promise<boolean> {
  try {
    const client = createClient(url, key, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.rpc("is_admin");
    return !error && data === true;
  } catch {
    return false;
  }
}

export type ReportKind = "post" | "comment";
/** 대기 - 미처리 신고, 숨김 - 자동 숨김된 채 미처리, 완료 - 관리자가 처리, 없음 - 신고·처리 모두 없음 */
export type ReportStatus = "pending" | "hidden" | "done" | "none";
export type Resolution = "keep" | "remove";

export const ADMIN_PAGE_SIZE = 20;

/** range가 전체 개수를 넘으면 PostgREST가 416(PGRST103) - 오류가 아니라 빈 쪽 */
export const isPastLastPage = (error: { code?: string } | null) =>
  error?.code === "PGRST103";

/** 표 한 쪽 - total은 필터를 거친 전체 개수 */
export type Page<T> = { rows: T[]; total: number };

export type AdminReport = {
  kind: ReportKind;
  id: string;
  /** 댓글이 달린 글, 글이면 자기 id */
  postId: string;
  /** 글 제목, 댓글이면 달린 글의 제목 */
  title: string;
  /** 댓글 본문, 글이면 null */
  body: string | null;
  /** 프로필이 없으면 null */
  nickname: string | null;
  status: ReportStatus;
  /** 완료일 때 결과 */
  resolution: Resolution | null;
  reportCount: number;
  createdAt: string;
};

export type ReportFilter = {
  kind?: ReportKind;
  /** open은 대기+숨김 */
  status?: "open" | Exclude<ReportStatus, "none">;
  /** 1부터 */
  page: number;
};

// 미처리를 앞에, 신고 수 많은 순 - 정렬·필터·쪽 나누기는 DB 몫
export async function listReports(
  client: ApiClient,
  { kind, status, page }: ReportFilter,
): Promise<Page<AdminReport>> {
  const { data, error } = await client.rpc("admin_reports", {
    p_kind: kind ?? null,
    p_status: status ?? null,
    p_limit: ADMIN_PAGE_SIZE,
    p_offset: (page - 1) * ADMIN_PAGE_SIZE,
  });
  if (error) throw error;
  const rows = data as {
    kind: ReportKind;
    id: string;
    post_id: string;
    title: string;
    body: string | null;
    nickname: string | null;
    status: ReportStatus;
    resolution: Resolution | null;
    report_count: number | string;
    created_at: string;
    total_count: number | string;
  }[];
  return {
    total: rows.length > 0 ? Number(rows[0].total_count) : 0,
    rows: rows.map((r) => ({
      kind: r.kind,
      id: r.id,
      postId: r.post_id,
      title: r.title,
      body: r.body,
      nickname: r.nickname,
      status: r.status,
      resolution: r.resolution,
      reportCount: Number(r.report_count),
      createdAt: r.created_at,
    })),
  };
}

export type AdminPost = {
  id: string;
  title: string;
  description: string;
  nickname: string | null;
  createdAt: string;
  status: ReportStatus;
  resolution: Resolution | null;
  reportCount: number;
  room: Room;
};

export type AdminComment = {
  id: string;
  body: string;
  nickname: string | null;
  createdAt: string;
  status: ReportStatus;
  resolution: Resolution | null;
  reportCount: number;
};

// 숨김·삭제 처리된 글도 읽음 - 없으면 null
export async function getAdminPost(
  client: ApiClient,
  id: string,
): Promise<{ post: AdminPost; comments: AdminComment[] } | null> {
  const [postRes, commentRes] = await Promise.all([
    client.rpc("admin_post", { p_id: id }),
    client.rpc("admin_post_comments", { p_post: id }),
  ]);
  if (postRes.error) throw postRes.error;
  if (commentRes.error) throw commentRes.error;
  const p = (
    postRes.data as {
      id: string;
      title: string;
      description: string;
      data: unknown;
      nickname: string | null;
      created_at: string;
      status: ReportStatus;
      resolution: Resolution | null;
      report_count: number | string;
    }[]
  )[0];
  if (!p) return null;
  const comments = commentRes.data as {
    id: string;
    body: string;
    nickname: string | null;
    created_at: string;
    status: ReportStatus;
    resolution: Resolution | null;
    report_count: number | string;
  }[];
  return {
    post: {
      id: p.id,
      title: p.title,
      description: p.description,
      nickname: p.nickname,
      createdAt: p.created_at,
      status: p.status,
      resolution: p.resolution,
      reportCount: Number(p.report_count),
      room: migrate(p.data).room,
    },
    comments: comments.map((c) => ({
      id: c.id,
      body: c.body,
      nickname: c.nickname,
      createdAt: c.created_at,
      status: c.status,
      resolution: c.resolution,
      reportCount: Number(c.report_count),
    })),
  };
}

// 유지 - 숨김을 풀고 완료, 삭제 - 사용자에게 안 보이게 함(행은 남음), 다시 처리하면 바뀜
export async function resolveReported(
  client: ApiClient,
  kind: ReportKind,
  id: string,
  resolution: Resolution,
): Promise<void> {
  const { error } = await client.rpc("admin_resolve", {
    p_kind: kind,
    p_id: id,
    p_resolution: resolution,
  });
  if (error) throw error;
}

export type ProductFilter = {
  /** 이 base 프리셋 id들 중 하나인 상품만 */
  bases?: string[];
  /** 이름에 포함된 글자 */
  q?: string;
  /** 1부터 */
  page: number;
};

// like의 와일드카드를 글자 그대로 찾도록
const escapeLike = (q: string) => q.replace(/[\\%_]/g, "\\$&");

/** 관리자용 상품 목록 - 변환 없이 표 그대로, id순 */
export async function listProductRows(
  client: ApiClient,
  { bases, q, page }: ProductFilter,
): Promise<Page<ProductRow>> {
  let query = client
    .from("products")
    .select(
      "id, base, name, width, depth, height, color, url, price, checked_at, image_url",
      { count: "exact" },
    );
  if (bases) query = query.in("base", bases);
  if (q?.trim()) query = query.ilike("name", `%${escapeLike(q.trim())}%`);
  const from = (page - 1) * ADMIN_PAGE_SIZE;
  const { data, error, count } = await query
    .order("id")
    .range(from, from + ADMIN_PAGE_SIZE - 1);
  if (isPastLastPage(error)) return { rows: [], total: 0 };
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}

// 상품 추가 - id가 이미 있으면 거부
export async function addProduct(
  client: ApiClient,
  row: ProductRow,
): Promise<void> {
  const { error } = await client.from("products").insert(row);
  if (error) throw error;
}

// 가격을 바꾸면 기준일(checked_at)도 호출 쪽에서 함께 보냄
export async function updateProduct(
  client: ApiClient,
  id: string,
  fields: Omit<ProductRow, "id">,
): Promise<void> {
  const { error } = await client.from("products").update(fields).eq("id", id);
  if (error) throw error;
}
