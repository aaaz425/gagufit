"use client";

import { useAdminPost, useProducts, type AdminComment } from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { RoomViewer } from "@/share/RoomViewer";
import { KindBadge, StatusBadges } from "./ReportBadges";
import { ResolveActions } from "./ResolveActions";
import { Spinner } from "@/site/Spinner";
import { Meta } from "@/site/Meta";

/** /admin/posts/[id] - 신고 확인용 원문, 숨김·삭제 처리된 댓글도 보여 주고 각각 처리 */
export function AdminPostView({ id }: { id: string }) {
  const query = useAdminPost(id);
  // 방 보기의 상품 참고가·링크 카드용
  useProducts();
  const search = useSearchParams();
  const highlight = search.get("comment");
  // 목록에서 넘어온 필터·쪽 - 쿼리 문자열로만 다시 만들어 /admin 밖으로 못 나가게 함
  const from = new URLSearchParams(search.get("from") ?? "").toString();

  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-4 pt-6 pb-10 md:pt-14 md:pb-20">
      <Link
        href={from ? `/admin?${from}` : "/admin"}
        className="-ml-3 flex h-11 w-fit items-center gap-1 rounded-sm px-3 text-sm font-semibold text-ink-muted hover:text-ink"
      >
        <ChevronLeft size={16} aria-hidden />
        신고 목록
      </Link>
      {query.isPending ? (
        <Spinner />
      ) : query.isError ? (
        <p role="alert" className="text-sm text-danger">
          불러오지 못했어요
        </p>
      ) : !query.data ? (
        <p className="text-sm text-ink-muted">없는 글이에요</p>
      ) : (
        <>
          <header className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <KindBadge kind="post" />
              <StatusBadges
                status={query.data.post.status}
                resolution={query.data.post.resolution}
              />
              {query.data.post.reportCount > 0 && (
                <span className="text-xs font-semibold text-danger tabular-nums">
                  신고 {query.data.post.reportCount}건
                </span>
              )}
            </div>
            <h1 className="text-xl font-bold break-words">
              {query.data.post.title}
            </h1>
            <p className="text-sm text-ink-muted">
              <Meta
                items={[
                  query.data.post.nickname ?? "-",
                  formatTimestamp(query.data.post.createdAt),
                ]}
              />
            </p>
            <div>
              <ResolveActions
                kind="post"
                id={query.data.post.id}
                status={query.data.post.status}
                resolution={query.data.post.resolution}
              />
            </div>
          </header>
          {query.data.post.description && (
            <p className="text-base break-words whitespace-pre-wrap">
              {query.data.post.description}
            </p>
          )}
          <div className="overflow-hidden rounded-md border border-border shadow-raised">
            <RoomViewer room={query.data.post.room} embedded />
          </div>
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-bold text-ink-muted">
              댓글 {query.data.comments.length}
            </h2>
            {query.data.comments.length === 0 ? (
              <p className="text-sm text-ink-muted">댓글이 없어요</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {query.data.comments.map((c) => (
                  <CommentItem key={c.id} comment={c} on={c.id === highlight} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function CommentItem({
  comment: c,
  on,
}: {
  comment: AdminComment;
  on: boolean;
}) {
  const ref = useRef<HTMLLIElement>(null);
  // 신고 표에서 댓글 행으로 들어오면 그 댓글로 이동
  useEffect(() => {
    if (on) ref.current?.scrollIntoView({ block: "center" });
  }, [on]);
  return (
    <li
      ref={ref}
      aria-current={on || undefined}
      className={`flex flex-col gap-2 rounded-md border p-4 ${
        on ? "border-primary bg-primary-soft" : "border-border bg-canvas"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <span className="font-semibold text-ink">{c.nickname ?? "-"}</span>
        <span className="tabular-nums">{formatTimestamp(c.createdAt)}</span>
        <StatusBadges status={c.status} resolution={c.resolution} />
        {c.reportCount > 0 && (
          <span className="font-semibold text-danger tabular-nums">
            신고 {c.reportCount}건
          </span>
        )}
      </div>
      <p className="text-base break-words whitespace-pre-wrap">{c.body}</p>
      <div>
        <ResolveActions
          kind="comment"
          id={c.id}
          status={c.status}
          resolution={c.resolution}
        />
      </div>
    </li>
  );
}
