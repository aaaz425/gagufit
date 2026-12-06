"use client";

import {
  useCreateRoom,
  useDeletePost,
  usePost,
  useProducts,
  useReportPost,
  useSetLike,
  useUpdatePost,
  type PostDetail,
} from "@gagufit/api";
import { formatTimestamp } from "@gagufit/core";
import {
  ChevronLeft,
  CloudOff,
  EyeOff,
  Heart,
  MessageCircle,
  LoaderCircle,
  SearchX,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { BUTTON_PRIMARY, Modal, ModalCancel } from "@/rooms/Modal";
import { carryToast } from "@/editor/carriedToast";
import { useEditor } from "@/editor/store";
import { RoomViewer } from "@/share/RoomViewer";
import { CommentSection } from "./CommentSection";
import { PostForm } from "./PostForm";
import { ReportButton } from "./ReportButton";
import {
  ConfirmDeleteModal,
  errorMessage,
  Badge,
  takeFromList,
  useLoginGate,
} from "./shared";

/** /community/[id] - 방 보기, 설명, 복사·신고, 댓글 */
export function PostView({ id }: { id: string }) {
  const query = usePost(id);
  // 방 보기의 상품 참고가·링크 카드용
  useProducts();
  const post = query.data;
  // 글 읽기에 실패해도 표시가 남지 않게 바로 마운트되는 여기서 읽음
  const fromList = useRef(false);
  useEffect(() => {
    if (takeFromList(id)) fromList.current = true;
  }, [id]);

  if (post) return <PostBody post={post} fromList={fromList} />;
  if (query.isError)
    return (
      <Notice
        icon={<CloudOff size={28} aria-hidden />}
        title="글을 불러오지 못했어요"
        description="인터넷 연결을 확인하고 다시 시도해 주세요"
        action={
          <button
            type="button"
            onClick={() => query.refetch()}
            className="h-11 rounded-sm bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            다시 시도
          </button>
        }
      />
    );
  if (query.isSuccess)
    return (
      <Notice
        icon={<SearchX size={28} aria-hidden />}
        title="글을 찾을 수 없어요"
        description="지워졌거나 숨겨진 글이에요"
        action={
          <Link
            href="/community"
            className="flex h-11 items-center rounded-sm bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            쇼룸으로
          </Link>
        }
      />
    );
  return (
    <div className="flex flex-1 flex-col bg-canvas" aria-busy>
      <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-10 md:py-10">
        <div aria-hidden className="h-[320px] rounded-md bg-surface" />
      </div>
    </div>
  );
}

function Notice({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action: ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 bg-surface px-4 py-16 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-canvas text-ink-muted shadow-raised">
        {icon}
      </span>
      <h1 className="text-lg font-bold text-ink">{title}</h1>
      <p className="max-w-[300px] text-sm text-ink-muted">{description}</p>
      {action}
    </main>
  );
}

const TEXT_BUTTON =
  "flex h-11 items-center rounded-sm px-3 text-sm font-medium text-ink-muted hover:bg-surface hover:text-ink";

function PostBody({
  post,
  fromList,
}: {
  post: PostDetail;
  fromList: RefObject<boolean>;
}) {
  const router = useRouter();
  const showToast = useEditor((s) => s.showToast);
  const gate = useLoginGate();
  const copy = useCreateRoom();
  const report = useReportPost();
  const like = useSetLike(post.id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const del = useDeletePost(post.id);

  // 방이 만들어진 뒤 편집기로 이동하는 동안도 막음
  const copying = copy.isPending || copy.isSuccess;
  const copyToMine = () =>
    copy.mutate(post.room, {
      onSuccess: (roomId) => {
        carryToast(roomId, "마이룸에 복사했어요");
        router.push(`/rooms/${roomId}`);
      },
    });

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 md:px-10 md:py-10">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/community"
            onClick={(e) => {
              // 목록에서 왔으면 브라우저 뒤로 가기와 같게
              if (!fromList.current) return;
              e.preventDefault();
              router.back();
            }}
            className="-ml-2 flex h-11 w-fit items-center gap-1 rounded-sm px-2 text-sm font-medium text-ink-muted hover:text-ink"
          >
            <ChevronLeft size={20} aria-hidden />
            쇼룸
          </Link>
        </div>

        {post.hidden && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-sm bg-caution-soft px-3 py-2 text-sm text-caution"
          >
            <EyeOff size={16} className="shrink-0" aria-hidden />
            신고가 쌓여 다른 사람에게는 보이지 않아요
          </p>
        )}

        <header className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold text-balance break-words text-ink">
            {post.title}
          </h1>
          <div className="flex items-center justify-between gap-2">
            <p className="flex min-w-0 items-center gap-2 text-sm text-ink-muted">
              <span className="min-w-0 truncate">{post.nickname}</span>
              {post.mine && <Badge>내 글</Badge>}
              <span aria-hidden className="h-3 w-px shrink-0 bg-border" />
              <span className="tabular-nums">
                {formatTimestamp(post.createdAt)}
              </span>
            </p>
            <div className="-my-2 -mr-3 flex shrink-0 items-center">
              {post.mine ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className={TEXT_BUTTON}
                  >
                    수정
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(true)}
                    className="flex h-11 items-center rounded-sm px-3 text-sm font-medium text-danger hover:bg-danger-soft"
                  >
                    삭제
                  </button>
                </>
              ) : (
                <ReportButton
                  target="글"
                  reported={post.reported}
                  gate={gate}
                  className={TEXT_BUTTON}
                  report={() => report.mutateAsync(post.id)}
                />
              )}
            </div>
          </div>
        </header>

        <div className="overflow-hidden rounded-md border border-border shadow-raised">
          <RoomViewer room={post.room} embedded />
        </div>

        <div className="flex items-center gap-2">
          <LikeButton
            post={post}
            pending={like.isPending}
            onToggle={() => {
              if (gate.pass()) like.mutate(!post.liked);
            }}
          />
          <button
            type="button"
            onClick={() => {
              const title = document.getElementById("comments-title");
              title?.scrollIntoView({ behavior: "smooth", block: "start" });
              title?.focus({ preventScroll: true });
            }}
            className={`${PILL} bg-canvas text-ink-muted hover:bg-surface`}
          >
            <MessageCircle size={16} aria-hidden />
            <span className="sr-only">댓글</span>
            {post.commentCount}
          </button>
          <button
            type="button"
            disabled={copying}
            onClick={copyToMine}
            className={`${BUTTON_PRIMARY} ml-auto shrink-0 gap-2 px-4`}
          >
            {copying && (
              <LoaderCircle size={16} className="animate-spin" aria-hidden />
            )}
            마이룸으로 복사
          </button>
        </div>
        {like.isError && (
          <p role="alert" className="text-sm text-danger">
            {errorMessage(like.error, "추천하지 못했어요. 다시 시도해 주세요")}
          </p>
        )}

        {copy.isError && (
          <p role="alert" className="text-sm text-danger">
            방을 복사하지 못했어요. 다시 시도해 주세요
          </p>
        )}

        {post.description && (
          <p className="text-base break-words whitespace-pre-wrap text-ink">
            {post.description}
          </p>
        )}

        <hr className="border-border" />
        <CommentSection postId={post.id} />
      </main>

      {editing && <EditModal post={post} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmDeleteModal
          title={`'${post.title}' 글을 지울까요?`}
          message="댓글도 함께 지워지고 되돌릴 수 없어요"
          pending={del.isPending}
          error={del.isError}
          onConfirm={() =>
            del.mutate(undefined, {
              onSuccess: () => {
                showToast({ message: "글을 지웠어요" });
                router.replace("/community");
              },
            })
          }
          onClose={() => {
            setDeleting(false);
            del.reset();
          }}
        />
      )}
      {gate.modal}
    </div>
  );
}

const PILL =
  "flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-medium tabular-nums transition-colors duration-(--duration-fast)";

/** 추천 토글 알약 - 내 글·숨겨진 글은 수만 보이고 누르면 안내 */
function LikeButton({
  post,
  pending,
  onToggle,
}: {
  post: PostDetail;
  pending: boolean;
  onToggle: () => void;
}) {
  const showToast = useEditor((s) => s.showToast);
  const icon = (
    <Heart size={16} fill={post.liked ? "currentColor" : "none"} aria-hidden />
  );
  if (post.mine || post.hidden)
    return (
      <button
        type="button"
        onClick={() =>
          showToast({ message: "내 글은 추천할 수 없어요", tone: "warning" })
        }
        className={`${PILL} bg-canvas text-ink-muted`}
      >
        {icon}
        <span className="sr-only">추천</span>
        {post.likeCount}
      </button>
    );
  return (
    <button
      type="button"
      aria-pressed={post.liked}
      disabled={pending}
      onClick={onToggle}
      className={`${PILL} enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:border-transparent disabled:bg-surface disabled:text-ink-subtle ${
        post.liked
          ? "border-transparent bg-primary-soft font-semibold text-primary"
          : "bg-canvas text-ink-muted enabled:hover:bg-surface"
      }`}
    >
      {icon}
      <span className="sr-only">추천</span>
      {post.likeCount}
    </button>
  );
}

function EditModal({
  post,
  onClose,
}: {
  post: PostDetail;
  onClose: () => void;
}) {
  const update = useUpdatePost(post.id);
  return (
    <Modal
      title="글 수정"
      onClose={onClose}
      fullOnMobile
      locked={update.isPending}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-6">
        <PostForm
          initial={{ title: post.title, description: post.description }}
          submitLabel="저장"
          pending={update.isPending}
          error={
            update.isError
              ? errorMessage(
                  update.error,
                  "저장하지 못했어요. 다시 시도해 주세요",
                )
              : null
          }
          onSubmit={(input) => update.mutate(input, { onSuccess: onClose })}
          extra={<ModalCancel disabled={update.isPending} />}
        />
      </div>
    </Modal>
  );
}
