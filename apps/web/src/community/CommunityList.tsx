"use client";

import { usePosts } from "@gagufit/api";
import { CloudOff, LoaderCircle, Plus, Users } from "lucide-react";
import Link from "next/link";
import { PostCard } from "./PostCard";

/** /community - 다른 사람이 올린 방, 최신순 20개씩 */
export function CommunityList() {
  const posts = usePosts();
  const list = posts.data?.pages.flatMap((p) => p.posts);

  return (
    <div className="flex flex-1 flex-col bg-surface">
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-6 md:px-10 md:py-10">
        <header className="flex items-end justify-between gap-3 pb-2">
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="text-2xl font-extrabold text-ink">집들이</h1>
            <p className="text-sm text-balance text-ink-muted">
              다른 사람의 방을 구경하고 내 방으로 가져와 보세요
            </p>
          </div>
          <Link
            href="/community/new"
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-sm bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            <Plus size={20} aria-hidden />
            집들이에 올리기
          </Link>
        </header>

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
              아직 올라온 방이 없어요
            </p>
            <p className="text-sm text-ink-muted">
              첫 번째로 내 방을 올려 보세요
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {!list && (
                <>
                  <Placeholder />
                  <Placeholder />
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

/** 불러오는 중 자리 */
function Placeholder() {
  return (
    <div
      aria-hidden
      className="flex flex-col gap-3 rounded-md bg-canvas p-3 shadow-raised"
    >
      <span className="aspect-4/3 rounded-sm bg-surface" />
      <span className="h-4 w-2/3 rounded-sm bg-surface" />
      <span className="h-3 w-1/3 rounded-sm bg-surface" />
    </div>
  );
}
