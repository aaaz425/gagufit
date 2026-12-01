import type { PostSummary } from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import { EyeOff, MessageCircle } from "lucide-react";
import Link from "next/link";
import { RoomThumb } from "@/rooms/RoomThumb";

/** 집들이 카드 - 방 썸네일 + 제목 + 닉네임 + 댓글 수 + 날짜 */
export function PostCard({ post }: { post: PostSummary }) {
  return (
    <Link
      href={`/community/${post.id}`}
      className="flex flex-col gap-3 rounded-md bg-canvas p-3 shadow-raised transition-shadow duration-(--duration-fast) ease-enter hover:shadow-floating"
    >
      <span className="block aspect-4/3 overflow-hidden rounded-sm bg-surface">
        <RoomThumb room={post.room} />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex items-center gap-1.5">
          {post.hidden && (
            <EyeOff
              size={16}
              className="shrink-0 text-caution"
              aria-label="숨겨진 글"
            />
          )}
          <span className="truncate text-base font-bold text-ink">
            {post.title}
          </span>
        </span>
        <span className="flex items-center gap-2 text-xs text-ink-muted">
          <span className="min-w-0 truncate">{post.nickname}</span>
          <span aria-hidden className="h-3 w-px shrink-0 bg-border" />
          <span className="shrink-0 tabular-nums">
            {formatTimestamp(post.createdAt)}
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1 tabular-nums">
            <MessageCircle size={14} aria-hidden />
            <span className="sr-only">댓글</span>
            {post.commentCount}
          </span>
        </span>
      </span>
    </Link>
  );
}
