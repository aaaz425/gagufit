"use client";

import { useDeletePost, type PostSummary } from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import {
  EyeOff,
  Heart,
  MessageCircle,
  MoreVertical,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { usePresence } from "@/motion";
import { RoomThumb } from "@/rooms/RoomThumb";
import { ConfirmDeleteModal, markFromList, Badge } from "./shared";

/** 쇼룸 카드 - 큰 방 썸네일 + 제목 + 닉네임 + 추천·댓글 수 + 날짜, 내 글은 ⋮ 메뉴로 삭제 */
export function PostCard({ post }: { post: PostSummary }) {
  return (
    <div className="relative rounded-md bg-canvas shadow-raised transition-shadow duration-(--duration-fast) ease-enter hover:shadow-floating">
      <Link
        href={`/community/${post.id}`}
        onClick={() => markFromList(post.id)}
        className="flex flex-col gap-4 rounded-md p-4"
      >
        <span className="block aspect-4/3 overflow-hidden rounded-sm bg-surface">
          <RoomThumb room={post.room} />
        </span>
        <span
          className={`flex min-w-0 flex-col gap-1.5 ${post.mine ? "pr-10" : ""}`}
        >
          <span className="flex items-center gap-1.5">
            {post.hidden && (
              <EyeOff
                size={16}
                className="shrink-0 text-caution"
                aria-label="숨겨진 글"
              />
            )}
            <span className="truncate text-lg font-bold text-ink">
              {post.title}
            </span>
          </span>
          <span className="text-base font-semibold text-primary tabular-nums">
            {post.room.width} × {post.room.depth} cm
          </span>
          <span className="flex items-center gap-2 text-sm text-ink-muted">
            <span className="min-w-0 truncate">{post.nickname}</span>
            {post.mine && <Badge>내 글</Badge>}
            <span aria-hidden className="h-3 w-px shrink-0 bg-border" />
            <span className="shrink-0 tabular-nums">
              {formatTimestamp(post.createdAt)}
            </span>
            <span className="ml-auto flex shrink-0 items-center gap-3 tabular-nums">
              <span className="flex items-center gap-1">
                <Heart size={14} aria-hidden />
                <span className="sr-only">추천</span>
                {post.likeCount}
              </span>
              <span className="flex items-center gap-1">
                <MessageCircle size={14} aria-hidden />
                <span className="sr-only">댓글</span>
                {post.commentCount}
              </span>
            </span>
          </span>
        </span>
      </Link>
      {post.mine && <PostMenu post={post} />}
    </div>
  );
}

function PostMenu({ post }: { post: PostSummary }) {
  const [menu, setMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { mounted, exiting } = usePresence(menu);
  const ref = useRef<HTMLDivElement>(null);
  const del = useDeletePost(post.id);

  useEffect(() => {
    if (!menu) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setMenu(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  return (
    <>
      <div ref={ref} className="absolute right-2 bottom-2">
        <button
          type="button"
          aria-label={`${post.title} 메뉴`}
          aria-expanded={menu}
          onClick={() => setMenu((v) => !v)}
          className="flex size-11 items-center justify-center rounded-sm text-ink-muted hover:bg-surface"
        >
          <MoreVertical size={20} />
        </button>
        {mounted && (
          <div
            role="menu"
            data-exiting={exiting || undefined}
            style={{ "--motion-y": "4px" } as CSSProperties}
            className="motion-menu absolute right-0 bottom-full z-20 mb-1 w-36 rounded-md border border-border bg-canvas p-1 shadow-floating"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenu(false);
                setDeleting(true);
              }}
              className="flex h-10 w-full items-center gap-2 rounded-sm px-3 text-sm font-medium text-danger hover:bg-danger-soft"
            >
              <Trash2 size={16} aria-hidden />
              삭제
            </button>
          </div>
        )}
      </div>
      {deleting && (
        <ConfirmDeleteModal
          title={`'${post.title}' 글을 지울까요?`}
          message="댓글도 함께 지워지고 되돌릴 수 없어요"
          pending={del.isPending}
          error={del.isError}
          onConfirm={() =>
            del.mutate(undefined, { onSuccess: () => setDeleting(false) })
          }
          onClose={() => {
            setDeleting(false);
            del.reset();
          }}
        />
      )}
    </>
  );
}
