import { createClient } from "@supabase/supabase-js";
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

export type AdminReport = {
  kind: ReportKind;
  id: string;
  /** 댓글이 달린 글, 글이면 자기 id */
  postId: string;
  /** 글 제목 또는 댓글 본문 */
  excerpt: string;
  hidden: boolean;
  reportCount: number;
  lastReportedAt: string;
};

// 신고 수 많은 순 - 정렬은 DB 몫
export async function listReports(client: ApiClient): Promise<AdminReport[]> {
  const { data, error } = await client.rpc("admin_reports");
  if (error) throw error;
  const rows = data as {
    kind: string;
    id: string;
    post_id: string;
    excerpt: string;
    hidden: boolean;
    report_count: number | string;
    last_reported_at: string;
  }[];
  return rows.map((r) => ({
    kind: r.kind as ReportKind,
    id: r.id,
    postId: r.post_id,
    excerpt: r.excerpt,
    hidden: r.hidden,
    reportCount: Number(r.report_count),
    lastReportedAt: r.last_reported_at,
  }));
}

// 숨김을 풀면 그 대상의 신고도 함께 사라짐
export async function unhideReported(
  client: ApiClient,
  kind: ReportKind,
  id: string,
): Promise<void> {
  const { error } = await client.rpc("admin_unhide", {
    p_kind: kind,
    p_id: id,
  });
  if (error) throw error;
}

export async function deleteReported(
  client: ApiClient,
  kind: ReportKind,
  id: string,
): Promise<void> {
  const { error } = await client.rpc("admin_delete", {
    p_kind: kind,
    p_id: id,
  });
  if (error) throw error;
}

/** 관리자용 상품 목록 - 변환 없이 표 그대로 */
export async function listProductRows(
  client: ApiClient,
): Promise<ProductRow[]> {
  const { data, error } = await client
    .from("products")
    .select(
      "id, base, name, width, depth, height, color, url, price, checked_at, image_url",
    )
    .order("id");
  if (error) throw error;
  return data;
}

// 상품 추가 - id가 이미 있으면 거부
export async function addProduct(
  client: ApiClient,
  row: ProductRow,
): Promise<void> {
  const { error } = await client.from("products").insert(row);
  if (error) throw error;
}

// 가격이 바뀌면 기준일은 DB가 오늘로 갱신 - 같이 보낸 기준일이 있으면 그 값
export async function updateProduct(
  client: ApiClient,
  id: string,
  fields: Omit<ProductRow, "id">,
): Promise<void> {
  const { error } = await client.from("products").update(fields).eq("id", id);
  if (error) throw error;
}
