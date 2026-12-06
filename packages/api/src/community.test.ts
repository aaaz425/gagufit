import { CURRENT_SCHEMA_VERSION, type Room } from "@gagufit/core";
import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "./client";
import {
  CommunityError,
  POSTS_PAGE_SIZE,
  addComment,
  createPost,
  getPost,
  listPosts,
  reportPost,
  setLike,
  updateComment,
  updateNickname,
} from "./community";

const room: Room = {
  name: "마이룸",
  width: 300,
  depth: 300,
  height: 240,
  floorMaterial: "floor-light-oak",
  wallMaterial: "wall-white-paint",
  openings: [],
  furniture: [],
};

// 어떤 체인 호출이든 같은 결과를 돌려주는 가짜 클라이언트
function fake(result: { data?: unknown; error?: unknown }) {
  const calls: { method: string; args: unknown[] }[] = [];
  const chain: unknown = new Proxy(
    {},
    {
      get: (_, method: string) => {
        if (method === "then")
          return (resolve: (v: unknown) => void) =>
            resolve({ data: null, error: null, ...result });
        return (...args: unknown[]) => {
          calls.push({ method, args });
          return chain;
        };
      },
    },
  );
  const client = {
    from: vi.fn(() => chain),
    auth: {
      getSession: () =>
        Promise.resolve({ data: { session: { user: { id: "u" } } } }),
    },
  } as unknown as ApiClient;
  return { client, calls };
}

const row = (i: number) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
  title: `글${i}`,
  data: { schemaVersion: CURRENT_SCHEMA_VERSION, room },
  created_at: `2026-12-01T00:00:${String(i).padStart(2, "0")}+00:00`,
  hidden: false,
  nickname: "포근한소파1234",
  mine: false,
  comment_count: 0,
  like_count: 0,
  liked: false,
  reported: false,
});

describe("listPosts", () => {
  it("한 페이지보다 더 있으면 마지막 글 기준 커서를 줌", async () => {
    const rows = Array.from({ length: POSTS_PAGE_SIZE + 1 }, (_, i) => row(i));
    const { client } = fake({ data: rows });
    const page = await listPosts(client);
    expect(page.posts).toHaveLength(POSTS_PAGE_SIZE);
    expect(page.nextCursor).toBe(
      `${rows[POSTS_PAGE_SIZE - 1].created_at}|${rows[POSTS_PAGE_SIZE - 1].id}`,
    );
  });

  it("마지막 페이지는 커서가 null", async () => {
    const { client } = fake({ data: [row(1)] });
    expect((await listPosts(client)).nextCursor).toBeNull();
  });

  it("추천순은 정렬값을 커서에 담아 다음 페이지를 이어 읽음", async () => {
    const rows = Array.from({ length: POSTS_PAGE_SIZE + 1 }, (_, i) => ({
      ...row(i),
      like_count: 7,
    }));
    const first = fake({ data: rows });
    const { nextCursor } = await listPosts(first.client, { sort: "likes" });
    expect(nextCursor).toBe(
      `7|${rows[POSTS_PAGE_SIZE - 1].created_at}|${rows[POSTS_PAGE_SIZE - 1].id}`,
    );
    const next = fake({ data: [] });
    await listPosts(next.client, { sort: "likes", cursor: nextCursor });
    const or = next.calls.find((c) => c.method === "or")?.args[0] as string;
    expect(or).toContain("like_count.lt.7");
    expect(or).toContain("and(like_count.eq.7,created_at.lt.");
    expect(
      next.calls.filter((c) => c.method === "order").map((c) => c.args[0]),
    ).toEqual(["like_count", "created_at", "id"]);
  });

  it("정렬값이 숫자가 아닌 커서는 거부", async () => {
    const { client } = fake({ data: [] });
    await expect(
      listPosts(client, {
        sort: "comments",
        cursor: `x|2026-12-01T00:00:00+00:00|${row(1).id}`,
      }),
    ).rejects.toMatchObject({ kind: "invalid" });
  });

  it("시각 자리에 필터 문법이 든 커서는 거부", async () => {
    const { client } = fake({ data: [] });
    await expect(
      listPosts(client, { cursor: `x",id.gt.0|${row(1).id}` }),
    ).rejects.toMatchObject({ kind: "invalid" });
  });

  it("평형 구간은 전용면적 경계에서 5㎡를 뺀 바닥 넓이로 거름", async () => {
    const { client, calls } = fake({ data: [] });
    await listPosts(client, { area: "7-8" });
    expect(
      calls.filter((c) => c.method === "gt" || c.method === "lte"),
    ).toEqual([
      { method: "gt", args: ["area_cm2", 6.5 * 33058 - 50000] },
      { method: "lte", args: ["area_cm2", 8.5 * 33058 - 50000] },
    ]);
  });

  it("못 여는 글은 건너뜀", async () => {
    const { client } = fake({ data: [{ ...row(1), data: {} }, row(2)] });
    expect((await listPosts(client)).posts.map((p) => p.title)).toEqual([
      "글2",
    ]);
  });

  it("형식이 다른 커서는 거부", async () => {
    const { client } = fake({ data: [] });
    await expect(listPosts(client, { cursor: "broken" })).rejects.toMatchObject(
      {
        kind: "invalid",
      },
    );
  });
});

describe("입력 검증", () => {
  it("공백만 있는 제목은 서버에 보내지 않음", async () => {
    const { client } = fake({ data: { id: "x" } });
    await expect(
      createPost(client, { title: "  ", description: "" }, room),
    ).rejects.toBeInstanceOf(CommunityError);
    expect(client.from).not.toHaveBeenCalled();
  });

  it("가구가 없는 방은 서버에 보내지 않음", async () => {
    const { client } = fake({ data: { id: "x" } });
    await expect(
      createPost(client, { title: "제목", description: "" }, room),
    ).rejects.toMatchObject({ kind: "invalid" });
    expect(client.from).not.toHaveBeenCalled();
  });

  it("앞뒤 공백을 지우고 경계 길이는 통과", async () => {
    const { client, calls } = fake({ data: { id: "x" } });
    await createPost(
      client,
      { title: ` ${"가".repeat(40)} `, description: "나".repeat(500) },
      { ...room, furniture: [{}] as unknown as Room["furniture"] },
    );
    const insert = calls.find((c) => c.method === "insert")?.args[0] as {
      title: string;
    };
    expect(insert.title).toBe("가".repeat(40));
  });

  it("경계를 넘는 댓글·닉네임은 거부", async () => {
    const { client } = fake({});
    await expect(addComment(client, "p", "가".repeat(301))).rejects.toThrow();
    await expect(updateComment(client, "c", "  ")).rejects.toThrow();
    await expect(updateNickname(client, "가")).rejects.toThrow();
    await expect(updateNickname(client, "가".repeat(13))).rejects.toThrow();
  });

  it("보이지 않는 공백·연속 공백이 든 닉네임은 거부", async () => {
    const { client } = fake({});
    for (const bad of ["가\u00a0나", "가\u200b나", "가\t나", "가  나"])
      await expect(updateNickname(client, bad)).rejects.toMatchObject({
        kind: "invalid",
      });
  });
});

describe("서버 오류 구분", () => {
  it("갱신된 행이 없는 댓글 수정은 unavailable", async () => {
    const { client } = fake({ data: [] });
    await expect(updateComment(client, "c", "고침")).rejects.toMatchObject({
      kind: "unavailable",
    });
  });

  it("도배 제한", async () => {
    const { client } = fake({
      error: { code: "P0001", message: "rate_limited" },
    });
    await expect(addComment(client, "p", "안녕")).rejects.toMatchObject({
      kind: "rate-limited",
    });
  });

  it("프로필이 없으면 profile-unavailable", async () => {
    const { client } = fake({
      error: { code: "P0001", message: "profile_unavailable" },
    });
    await expect(addComment(client, "p", "안녕")).rejects.toMatchObject({
      kind: "profile-unavailable",
    });
  });

  it("익명 계정의 쓰기 거부", async () => {
    const { client } = fake({ error: { code: "42501", message: "denied" } });
    await expect(addComment(client, "p", "안녕")).rejects.toMatchObject({
      kind: "login-required",
    });
  });

  it("이미 신고한 대상은 성공으로 처리", async () => {
    const { client } = fake({ error: { code: "23505", message: "dup" } });
    await expect(reportPost(client, "p")).resolves.toBeUndefined();
  });

  it("겹치는 닉네임은 taken", async () => {
    const { client } = fake({ error: { code: "23505", message: "dup" } });
    expect(await updateNickname(client, "포근한소파")).toEqual({
      status: "taken",
    });
  });
});

describe("setLike", () => {
  it("이미 추천한 글은 성공으로 처리", async () => {
    const { client } = fake({ error: { code: "23505", message: "dup" } });
    await expect(setLike(client, "p", true)).resolves.toBeUndefined();
  });

  it("숨겨진 글은 unavailable", async () => {
    const { client } = fake({
      error: { code: "42501", message: "rls" },
    });
    await expect(setLike(client, "p", true)).rejects.toMatchObject({
      kind: "unavailable",
    });
  });
});

describe("getPost", () => {
  it("못 여는 글은 오류 대신 null", async () => {
    const { client } = fake({ data: { ...row(1), data: {} } });
    expect(await getPost(client, row(1).id)).toBeNull();
  });
});
