import { CURRENT_SCHEMA_VERSION, migrate, type Room } from "@gagufit/core";
import type { ApiClient } from "./client";

// DB check 제약과 같은 값 - 앞뒤 공백 제거 기준
export const LIMITS = {
  title: { min: 1, max: 40 },
  description: { min: 0, max: 500 },
  comment: { min: 1, max: 300 },
  nickname: { min: 2, max: 12 },
} as const;

// 한글·영문·숫자, 단어 사이 일반 공백 하나만 - DB check와 같은 규칙
export const NICKNAME_PATTERN = /^[가-힣A-Za-z0-9]+( [가-힣A-Za-z0-9]+)*$/;

export const POSTS_PAGE_SIZE = 20;

// 서버가 주는 timestamptz 문자열 - 커서가 or 필터에 들어가므로 이 모양만 허용
const TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}(:?\d{2})?)$/;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 로그인 필요 - 익명 계정은 쓰기 불가, 사용 불가 - 숨겨졌거나 지워진 글
export type CommunityErrorKind =
  | "invalid"
  | "rate-limited"
  | "login-required"
  | "unavailable"
  | "profile-unavailable";

export class CommunityError extends Error {
  constructor(readonly kind: CommunityErrorKind) {
    super(kind);
  }
}

type DbError = { code?: string; message?: string };

function fail(error: DbError): never {
  if (error.message?.includes("rate_limited"))
    throw new CommunityError("rate-limited");
  if (error.message?.includes("post_unavailable"))
    throw new CommunityError("unavailable");
  if (error.message?.includes("profile_unavailable"))
    throw new CommunityError("profile-unavailable");
  // RLS 거부 - 익명 계정
  if (error.code === "42501") throw new CommunityError("login-required");
  if (error.code === "23514") throw new CommunityError("invalid");
  throw error;
}

/** 앞뒤 공백을 지우고 길이를 확인 - 범위 밖이면 invalid */
function checked(text: string, { min, max }: { min: number; max: number }) {
  const t = text.trim();
  if (t.length < min || t.length > max) throw new CommunityError("invalid");
  return t;
}

export type PostSummary = {
  id: string;
  title: string;
  nickname: string;
  commentCount: number;
  likeCount: number;
  /** 내가 추천함 */
  liked: boolean;
  createdAt: string;
  /** 내가 쓴 글 */
  mine: boolean;
  /** 신고로 숨겨짐 - 작성자에게만 보임 */
  hidden: boolean;
  /** 내가 이미 신고함 */
  reported: boolean;
  room: Room;
};

export type PostDetail = PostSummary & { description: string };

export type PostPage = { posts: PostSummary[]; nextCursor: string | null };

type PostRow = {
  id: string;
  title: string;
  description?: string;
  data: unknown;
  created_at: string;
  hidden: boolean;
  nickname: string;
  mine: boolean;
  comment_count: number;
  like_count: number;
  liked: boolean;
  reported: boolean;
};

const LIST_COLUMNS =
  "id, title, data, created_at, hidden, nickname, mine, comment_count, like_count, liked, reported";

function toSummary(r: PostRow): PostSummary {
  return {
    id: r.id,
    title: r.title,
    nickname: r.nickname,
    commentCount: r.comment_count,
    likeCount: r.like_count,
    liked: r.liked,
    createdAt: r.created_at,
    mine: r.mine,
    hidden: r.hidden,
    reported: r.reported,
    room: migrate(r.data).room,
  };
}

export type PostSort = "latest" | "likes" | "comments";

const SORT_COLUMN = { likes: "like_count", comments: "comment_count" } as const;

/** 방 면적 구간(평) - 경계값은 아래 구간에 포함, 3평은 "3평 이하" */
export const AREA_FILTERS = {
  all: { label: "전체" },
  "to-3": { label: "3평 이하", max: 3 },
  "3-5": { label: "3~5평", min: 3, max: 5 },
  "5-8": { label: "5~8평", min: 5, max: 8 },
  "from-8": { label: "8평 이상", min: 8 },
} as const satisfies Record<
  string,
  { label: string; min?: number; max?: number }
>;

export type AreaFilter = keyof typeof AREA_FILTERS;

// 1평 = 3.3058㎡
const CM2_PER_PYEONG = 33058;

export type PostListOptions = {
  sort?: PostSort;
  area?: AreaFilter;
  cursor?: string | null;
};

// 커서 - 마지막 글의 "정렬값|만든 시각|id", 최신순은 정렬값 없이 "만든 시각|id", 시각은 서버가 준 문자열 그대로
function decodeCursor(
  cursor: string,
  sorted: boolean,
): { value: string; at: string; id: string } {
  const parts = cursor.split("|");
  const [value, at, id] = sorted ? parts : ["", ...parts];
  if (
    parts.length !== (sorted ? 3 : 2) ||
    !TIMESTAMP.test(at ?? "") ||
    !UUID.test(id ?? "") ||
    (sorted && !/^\d+$/.test(value))
  )
    throw new CommunityError("invalid");
  return { value, at, id };
}

// 20개 - 정렬값이 같으면 최신 먼저, 커서가 있으면 그 글 다음부터
export async function listPosts(
  client: ApiClient,
  { sort = "latest", area = "all", cursor }: PostListOptions = {},
): Promise<PostPage> {
  const column = sort === "latest" ? null : SORT_COLUMN[sort];
  let query = client.from("posts_public").select(LIST_COLUMNS);
  const { min, max } = AREA_FILTERS[area] as { min?: number; max?: number };
  if (min !== undefined) query = query.gt("area_cm2", min * CM2_PER_PYEONG);
  if (max !== undefined) query = query.lte("area_cm2", max * CM2_PER_PYEONG);
  if (column) query = query.order(column, { ascending: false });
  query = query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(POSTS_PAGE_SIZE + 1);
  if (cursor) {
    const { value, at, id } = decodeCursor(cursor, column !== null);
    const older = `created_at.lt."${at}",and(created_at.eq."${at}",id.lt.${id})`;
    query = query.or(
      column
        ? `${column}.lt.${value},and(${column}.eq.${value},created_at.lt."${at}"),and(${column}.eq.${value},created_at.eq."${at}",id.lt.${id})`
        : older,
    );
  }
  const { data, error } = await query;
  if (error) fail(error);
  const rows = data as unknown as PostRow[];
  const page = rows.slice(0, POSTS_PAGE_SIZE);
  // 못 여는 글 하나가 목록 전체를 막지 않게 뺌
  const posts = page.flatMap((r) => {
    try {
      return [toSummary(r)];
    } catch {
      return [];
    }
  });
  if (rows.length <= POSTS_PAGE_SIZE) return { posts, nextCursor: null };
  const last = page[page.length - 1];
  const value = column ? `${last[column]}|` : "";
  return { posts, nextCursor: `${value}${last.created_at}|${last.id}` };
}

// 없거나 숨겨졌거나 uuid 형식이 아니거나 못 여는 글이면 null
export async function getPost(
  client: ApiClient,
  id: string,
): Promise<PostDetail | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await client
    .from("posts_public")
    .select(`${LIST_COLUMNS}, description`)
    .eq("id", id)
    .maybeSingle();
  if (error) fail(error);
  if (!data) return null;
  const row = data as unknown as PostRow;
  try {
    return { ...toSummary(row), description: row.description ?? "" };
  } catch {
    return null;
  }
}

export type PostInput = { title: string; description: string };

function checkedPost(input: PostInput): PostInput {
  return {
    title: checked(input.title, LIMITS.title),
    description: checked(input.description, LIMITS.description),
  };
}

// 올린 시점 방 그대로 저장 - 이후 원본 방이 바뀌어도 게시글은 그대로
export async function createPost(
  client: ApiClient,
  input: PostInput,
  room: Room,
): Promise<string> {
  const post = checkedPost(input);
  // 가구가 없는 빈 방은 올리지 않음 - DB check와 같은 규칙
  if (room.furniture.length === 0) throw new CommunityError("invalid");
  const { data, error } = await client
    .from("posts")
    .insert({
      ...post,
      data: { schemaVersion: CURRENT_SCHEMA_VERSION, room },
    })
    .select("id")
    .single();
  if (error) fail(error);
  return data.id;
}

export async function updatePost(
  client: ApiClient,
  id: string,
  input: PostInput,
): Promise<void> {
  const post = checkedPost(input);
  const { error } = await client.from("posts").update(post).eq("id", id);
  if (error) fail(error);
}

export async function deletePost(client: ApiClient, id: string): Promise<void> {
  const { error } = await client.from("posts").delete().eq("id", id);
  if (error) fail(error);
}

// 이미 추천한 글도 성공으로 봄 - 고유 제약 위반, 취소는 내 추천만 지워짐
export async function setLike(
  client: ApiClient,
  postId: string,
  liked: boolean,
): Promise<void> {
  const { error } = liked
    ? await client.from("post_likes").insert({ post_id: postId })
    : await client.from("post_likes").delete().eq("post_id", postId);
  if (error?.code === "23505") return;
  // 추천 정책 거부 - 숨겨졌거나 내 글
  if (error?.code === "42501") throw new CommunityError("unavailable");
  if (error) fail(error);
}

export type Comment = {
  id: string;
  body: string;
  nickname: string;
  createdAt: string;
  mine: boolean;
  /** 신고로 숨겨짐 - 작성자에게만 보임 */
  hidden: boolean;
  /** 내가 이미 신고함 */
  reported: boolean;
  /** 본문을 고친 시각 - 고치지 않았으면 null */
  editedAt: string | null;
  /** 글 작성자가 단 댓글 */
  byPostAuthor: boolean;
};

// 오래된 순 - 대댓글 없음
export async function listComments(
  client: ApiClient,
  postId: string,
): Promise<Comment[]> {
  if (!UUID.test(postId)) return [];
  const { data, error } = await client
    .from("post_comments_public")
    .select(
      "id, body, nickname, created_at, mine, hidden, reported, edited_at, is_post_author",
    )
    .eq("post_id", postId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(500);
  if (error) fail(error);
  return data.map((r) => ({
    id: r.id,
    body: r.body,
    nickname: r.nickname,
    createdAt: r.created_at,
    mine: r.mine,
    hidden: r.hidden,
    reported: r.reported,
    editedAt: r.edited_at,
    byPostAuthor: r.is_post_author,
  }));
}

export async function addComment(
  client: ApiClient,
  postId: string,
  body: string,
): Promise<void> {
  const text = checked(body, LIMITS.comment);
  const { error } = await client
    .from("post_comments")
    .insert({ post_id: postId, body: text });
  if (error) fail(error);
}

// 본인의 숨겨지지 않은 댓글만 - 갱신된 행이 없으면(숨겨졌거나 지워짐) unavailable
export async function updateComment(
  client: ApiClient,
  id: string,
  body: string,
): Promise<void> {
  const text = checked(body, LIMITS.comment);
  const { data, error } = await client
    .from("post_comments")
    .update({ body: text })
    .eq("id", id)
    .select("id");
  if (error) fail(error);
  if (data.length === 0) throw new CommunityError("unavailable");
}

export async function deleteComment(
  client: ApiClient,
  id: string,
): Promise<void> {
  const { error } = await client.from("post_comments").delete().eq("id", id);
  if (error) fail(error);
}

// 이미 신고한 대상도 성공으로 봄 - 고유 제약 위반
async function report(
  client: ApiClient,
  target: { post_id?: string; comment_id?: string },
): Promise<void> {
  const { error } = await client.from("reports").insert(target);
  if (error?.code === "23505") return;
  // 추천 정책 거부 - 숨겨졌거나 내 글
  if (error?.code === "42501") throw new CommunityError("unavailable");
  if (error) fail(error);
}

export const reportPost = (client: ApiClient, id: string) =>
  report(client, { post_id: id });

export const reportComment = (client: ApiClient, id: string) =>
  report(client, { comment_id: id });

// 익명 계정은 닉네임이 없어 null
export async function getNickname(client: ApiClient): Promise<string | null> {
  const { data, error } = await client
    .from("profiles")
    .select("nickname")
    .maybeSingle();
  if (error) fail(error);
  return data?.nickname ?? null;
}

export type NicknameResult = { status: "saved" } | { status: "taken" };

// 겹치면 taken - 대소문자·공백을 무시하고 비교
export async function updateNickname(
  client: ApiClient,
  nickname: string,
): Promise<NicknameResult> {
  const next = checked(nickname, LIMITS.nickname);
  if (!NICKNAME_PATTERN.test(next)) throw new CommunityError("invalid");
  const { data: session } = await client.auth.getSession();
  const uid = session.session?.user.id;
  if (!uid) throw new CommunityError("login-required");
  const { error } = await client
    .from("profiles")
    .update({ nickname: next })
    .eq("user_id", uid);
  if (error?.code === "23505") return { status: "taken" };
  if (error) fail(error);
  return { status: "saved" };
}
