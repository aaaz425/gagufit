"use client";

import {
  AREA_FILTERS,
  usePosts,
  type AreaFilter,
  type PostSort,
} from "@gagufit/api";
import { CloudOff, LoaderCircle, Plus, Users } from "lucide-react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PostCard } from "./PostCard";
import { SortMenu } from "./SortMenu";

const SORTS: Record<PostSort, string> = {
  latest: "최신순",
  likes: "추천순",
  comments: "댓글 많은 순",
};

/** URL 쿼리 값이 모르는 값이면 기본값 */
function pick<T extends string>(
  value: string | null,
  options: Record<T, unknown>,
  fallback: T,
): T {
  return value !== null && Object.hasOwn(options, value)
    ? (value as T)
    : fallback;
}

/** /community - 다른 사람이 올린 방, 20개씩, 정렬·평수 구간은 URL 쿼리에 남김 */
export function CommunityList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const sort = pick(params.get("sort"), SORTS, "latest");
  const area = pick(params.get("area"), AREA_FILTERS, "all");
  const posts = usePosts({ sort, area });
  const setParam = (key: "sort" | "area", value: string, fallback: string) => {
    const next = new URLSearchParams(params.toString());
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  };
  // 페이지 사이에 순서가 바뀌면 같은 글이 다시 올 수 있어 id로 한 번만
  const list = posts.data && [
    ...new Map(
      posts.data.pages.flatMap((p) => p.posts).map((post) => [post.id, post]),
    ).values(),
  ];

  return (
    <div className="flex flex-1 flex-col bg-surface">
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 px-4 py-6 md:px-10 md:py-10">
        <header className="flex items-end justify-between gap-3 pb-2">
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="text-2xl font-extrabold text-ink">쇼룸</h1>
            <p className="text-sm text-balance text-ink-muted">
              다른 사람의 방을 구경해요
            </p>
          </div>
          <Link
            href="/community/new"
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-sm bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            <Plus size={20} aria-hidden />
            쇼룸에 올리기
          </Link>
        </header>

        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <div
              role="group"
              aria-label="방 크기"
              className="flex [scrollbar-width:none] gap-2 overflow-x-auto pr-8 [&::-webkit-scrollbar]:hidden"
            >
              {(Object.keys(AREA_FILTERS) as AreaFilter[]).map((key) => (
                <Chip
                  key={key}
                  on={area === key}
                  onClick={() => setParam("area", key, "all")}
                >
                  {AREA_FILTERS[key].label}
                </Chip>
              ))}
            </div>
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-r from-transparent to-surface"
            />
          </div>
          <SortMenu
            options={SORTS}
            value={sort}
            onChange={(key) => setParam("sort", key, "latest")}
          />
        </div>

        {posts.isError ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <CloudOff size={28} className="text-ink-muted" aria-hidden />
            <p className="text-sm text-ink-muted">글을 불러오지 못했어요</p>
            <button
              type="button"
              onClick={() => posts.refetch()}
              className="h-11 rounded-sm border border-border bg-canvas px-5 text-sm font-semibold text-ink hover:bg-surface"
            >
              다시 시도
            </button>
          </div>
        ) : list && list.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-canvas text-ink-muted shadow-raised">
              <Users size={28} aria-hidden />
            </span>
            <p className="text-base font-bold text-ink">
              {area === "all"
                ? "아직 올라온 방이 없어요"
                : "조건에 맞는 방이 없어요"}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
              {!list && (
                <>
                  <Placeholder />
                  <Placeholder />
                </>
              )}
              {list?.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
            {posts.hasNextPage && (
              <button
                type="button"
                disabled={posts.isFetchingNextPage}
                onClick={() => posts.fetchNextPage()}
                className="mx-auto flex h-11 items-center gap-2 rounded-sm border border-border bg-canvas px-6 text-sm font-semibold text-ink hover:bg-surface disabled:bg-surface disabled:text-ink-subtle"
              >
                {posts.isFetchingNextPage && (
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                    aria-hidden
                  />
                )}
                더 보기
              </button>
            )}
            {posts.isFetchNextPageError && (
              <p role="alert" className="text-center text-sm text-danger">
                더 불러오지 못했어요. 다시 시도해 주세요
              </p>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`h-10 shrink-0 rounded-full border px-4 text-sm whitespace-nowrap transition-colors duration-(--duration-fast) active:scale-[0.97] ${
        on
          ? "border-transparent bg-primary-soft font-semibold text-primary"
          : "border-border bg-canvas font-medium text-ink hover:bg-surface"
      }`}
    >
      {children}
    </button>
  );
}

/** 불러오는 중 자리 */
function Placeholder() {
  return (
    <div
      aria-hidden
      className="flex flex-col gap-4 rounded-md bg-canvas p-4 shadow-raised"
    >
      <span className="aspect-4/3 rounded-sm bg-surface" />
      <span className="h-4 w-2/3 rounded-sm bg-surface" />
      <span className="h-3 w-1/3 rounded-sm bg-surface" />
    </div>
  );
}
