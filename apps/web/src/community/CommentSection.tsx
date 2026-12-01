"use client";

import {
  COMMUNITY_LIMITS,
  useAddComment,
  useComments,
  useDeleteComment,
  useReportComment,
  type Comment,
} from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import { Flag, LoaderCircle, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  ConfirmDeleteModal,
  Counter,
  errorMessage,
  FIELD,
  useLoginGate,
} from "./shared";

/** 댓글 목록과 작성 - 대댓글 없음 */
export function CommentSection({ postId }: { postId: string }) {
  const comments = useComments(postId);
  const gate = useLoginGate();
  const [deleting, setDeleting] = useState<Comment | null>(null);
  const del = useDeleteComment(postId);
  const list = comments.data;

  return (
    <section aria-labelledby="comments-title" className="flex flex-col gap-4">
      <h2 id="comments-title" className="text-xl font-semibold text-ink">
        댓글 <span className="tabular-nums">{list?.length ?? 0}</span>
      </h2>

      <CommentForm postId={postId} gate={gate} />

      {comments.isError ? (
        <p className="text-sm text-ink-muted">
          댓글을 불러오지 못했어요.{" "}
          <button
            type="button"
            onClick={() => comments.refetch()}
            className="font-semibold text-primary hover:text-ink"
          >
            다시 시도
          </button>
        </p>
      ) : list && list.length === 0 ? (
        <p className="py-4 text-sm text-ink-muted">
          아직 댓글이 없어요. 첫 댓글을 남겨 보세요
        </p>
      ) : (
        <ul className="flex flex-col">
          {list?.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              gate={gate}
              onDelete={() => setDeleting(c)}
            />
          ))}
        </ul>
      )}

      {deleting && (
        <ConfirmDeleteModal
          title="댓글을 지울까요?"
          message="지운 댓글은 되돌릴 수 없어요"
          pending={del.isPending}
          error={del.isError}
          onConfirm={() =>
            del.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
          }
          onClose={() => {
            setDeleting(null);
            del.reset();
          }}
        />
      )}
      {gate.modal}
    </section>
  );
}

type Gate = ReturnType<typeof useLoginGate>;

function CommentForm({ postId, gate }: { postId: string; gate: Gate }) {
  const add = useAddComment(postId);
  const [body, setBody] = useState("");
  const trimmed = body.trim();
  const valid =
    trimmed.length >= COMMUNITY_LIMITS.comment.min &&
    trimmed.length <= COMMUNITY_LIMITS.comment.max;

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || !gate.pass()) return;
        add.mutate(body, { onSuccess: () => setBody("") });
      }}
    >
      <textarea
        aria-label="댓글"
        value={body}
        rows={3}
        placeholder={
          gate.anonymous
            ? "댓글을 남겨요. 등록할 때 로그인이 필요해요"
            : "댓글을 남겨요"
        }
        onChange={(e) => setBody(e.target.value)}
        className={`${FIELD} resize-y py-2`}
      />
      <div className="flex items-center justify-between gap-3">
        <Counter value={body} max={COMMUNITY_LIMITS.comment.max} />
        <button
          type="submit"
          disabled={!valid || add.isPending}
          className="flex h-11 items-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover disabled:bg-surface disabled:text-ink-subtle disabled:hover:bg-surface"
        >
          {add.isPending && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          댓글 등록
        </button>
      </div>
      {add.isError && (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(
            add.error,
            "댓글을 올리지 못했어요. 다시 시도해 주세요",
          )}
        </p>
      )}
    </form>
  );
}

function CommentItem({
  comment,
  gate,
  onDelete,
}: {
  comment: Comment;
  gate: Gate;
  onDelete: () => void;
}) {
  const report = useReportComment();
  const reported = report.isSuccess;
  return (
    <li className="flex flex-col gap-1 border-b border-border py-3">
      <div className="flex items-center gap-2 text-xs text-ink-muted">
        <span className="min-w-0 truncate font-semibold text-ink">
          {comment.nickname}
        </span>
        <span className="shrink-0 tabular-nums">
          {formatTimestamp(comment.createdAt)}
        </span>
        <span className="ml-auto flex shrink-0 items-center">
          {comment.mine ? (
            <button
              type="button"
              aria-label="댓글 삭제"
              onClick={onDelete}
              className="flex size-11 items-center justify-center rounded-sm text-ink-muted hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 size={16} aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              disabled={reported || report.isPending}
              onClick={() => {
                if (gate.pass()) report.mutate(comment.id);
              }}
              className="flex h-11 items-center gap-1 rounded-sm px-2 text-xs text-ink-muted hover:bg-surface hover:text-ink disabled:text-ink-subtle disabled:hover:bg-transparent"
            >
              <Flag size={16} aria-hidden />
              {reported ? "신고함" : "신고"}
            </button>
          )}
        </span>
      </div>
      {comment.hidden && (
        <p className="text-xs text-caution">
          신고가 쌓여 다른 사람에게는 보이지 않아요
        </p>
      )}
      <p className="text-sm break-words whitespace-pre-wrap text-ink">
        {comment.body}
      </p>
      {report.isError && (
        <p role="alert" className="text-xs text-danger">
          {errorMessage(report.error, "신고하지 못했어요. 다시 시도해 주세요")}
        </p>
      )}
    </li>
  );
}
