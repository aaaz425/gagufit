"use client";

import {
  COMMUNITY_LIMITS,
  useAddComment,
  useComments,
  useDeleteComment,
  useReportComment,
  useUpdateComment,
  type Comment,
} from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { ReportButton } from "./ReportButton";
import {
  ConfirmDeleteModal,
  Counter,
  errorMessage,
  FIELD,
  Badge,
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
      <h2
        id="comments-title"
        tabIndex={-1}
        className="text-xl font-semibold text-ink outline-none"
      >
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
        <p className="py-4 text-sm text-ink-muted">아직 댓글이 없어요</p>
      ) : (
        <ul className="flex flex-col">
          {list?.map((c) => (
            <CommentItem
              key={c.id}
              postId={postId}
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
        id="comment-input"
        aria-label="댓글"
        value={body}
        rows={3}
        placeholder="댓글을 남겨요"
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
  postId,
  comment,
  gate,
  onDelete,
}: {
  postId: string;
  comment: Comment;
  gate: Gate;
  onDelete: () => void;
}) {
  const report = useReportComment();
  const [editing, setEditing] = useState(false);
  return (
    <li className="flex flex-col gap-1 border-b border-border py-3">
      <div className="flex items-center gap-2 text-xs text-ink-muted">
        <span className="min-w-0 truncate font-semibold text-ink">
          {comment.nickname}
        </span>
        {comment.byPostAuthor && <Badge>작성자</Badge>}
        <span className="shrink-0 tabular-nums">
          {formatTimestamp(comment.createdAt)}
        </span>
        {comment.editedAt && <span className="shrink-0">수정됨</span>}
        <span className="ml-auto flex shrink-0 items-center">
          {comment.mine ? (
            <>
              {!comment.hidden && !editing && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="flex h-11 items-center rounded-sm px-3 text-xs font-medium text-ink-muted hover:bg-surface hover:text-ink"
                >
                  수정
                </button>
              )}
              <button
                type="button"
                onClick={onDelete}
                className="flex h-11 items-center rounded-sm px-3 text-xs font-medium text-danger hover:bg-danger-soft"
              >
                삭제
              </button>
            </>
          ) : (
            <ReportButton
              target="댓글"
              reported={comment.reported}
              gate={gate}
              className="flex h-11 items-center rounded-sm px-3 text-xs font-medium text-ink-muted hover:bg-surface hover:text-ink"
              report={() => report.mutateAsync(comment.id)}
            />
          )}
        </span>
      </div>
      {comment.hidden && (
        <p className="text-xs text-caution">
          신고가 쌓여 다른 사람에게는 보이지 않아요
        </p>
      )}
      {editing ? (
        <CommentEdit
          postId={postId}
          comment={comment}
          onDone={() => setEditing(false)}
        />
      ) : (
        <p className="text-sm break-words whitespace-pre-wrap text-ink">
          {comment.body}
        </p>
      )}
    </li>
  );
}

/** 그 자리에서 고치기 - 길이는 작성과 같음 */
function CommentEdit({
  postId,
  comment,
  onDone,
}: {
  postId: string;
  comment: Comment;
  onDone: () => void;
}) {
  const update = useUpdateComment(postId);
  const [body, setBody] = useState(comment.body);
  const length = body.trim().length;
  const valid =
    length >= COMMUNITY_LIMITS.comment.min &&
    length <= COMMUNITY_LIMITS.comment.max;
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || update.isPending) return;
        if (body.trim() === comment.body) return onDone();
        update.mutate({ id: comment.id, body }, { onSuccess: onDone });
      }}
    >
      <textarea
        aria-label="댓글 수정"
        autoFocus
        value={body}
        rows={3}
        onChange={(e) => setBody(e.target.value)}
        className={`${FIELD} resize-y py-2`}
      />
      <div className="flex items-center justify-between gap-3">
        <Counter value={body} max={COMMUNITY_LIMITS.comment.max} />
        <div className="flex gap-2">
          <button
            type="button"
            disabled={update.isPending}
            onClick={onDone}
            className="flex h-11 items-center rounded-sm border border-border bg-canvas px-4 text-sm font-semibold text-ink hover:bg-surface disabled:bg-surface disabled:text-ink-subtle"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={!valid || update.isPending}
            className="flex h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:bg-surface disabled:text-ink-subtle disabled:hover:bg-surface"
          >
            {update.isPending && (
              <LoaderCircle size={16} className="animate-spin" aria-hidden />
            )}
            저장
          </button>
        </div>
      </div>
      {update.isError && (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(
            update.error,
            "저장하지 못했어요. 다시 시도해 주세요",
            "숨겨졌거나 지워진 댓글이에요",
          )}
        </p>
      )}
    </form>
  );
}
