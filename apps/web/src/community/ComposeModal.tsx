"use client";

import {
  useAccount,
  useCreatePost,
  useRoomQuery,
  useRooms,
  type PostInput,
  type RoomRecord,
  type RoomSummary,
} from "@gagufit/api";
import type { Room } from "@gagufit/core";
import { CloudOff, LoaderCircle, Plus, SearchX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  Modal,
  ModalCancel,
} from "@/rooms/Modal";
import { RoomThumb } from "@/rooms/RoomThumb";
import { PostForm } from "./PostForm";
import { errorMessage, useLoginGate } from "./shared";

/** 올리기 모달 여는 훅 - 익명이면 로그인 모달, roomId가 없으면 방 고르기부터 */
export function useComposeModal() {
  const account = useAccount();
  const gate = useLoginGate();
  const [target, setTarget] = useState<{ roomId?: string } | null>(null);
  return {
    open: (roomId?: string) => {
      // 계정을 모르면 로그인한 사용자에게 로그인 모달이 뜰 수 있어 무시
      if (account.data && gate.pass()) setTarget({ roomId });
    },
    modal: (
      <>
        {gate.modal}
        {target && (
          <ComposeModal
            roomId={target.roomId}
            onClose={() => setTarget(null)}
          />
        )}
      </>
    ),
  };
}

/**
 * 방을 고르고 제목·설명을 적어 올린 뒤 글로 이동
 * blocked - 서버 방이 최신이 아닌 동안(편집기 저장 중·실패) 입력 단계를 막음
 */
export function ComposeModal({
  roomId,
  blocked,
  onClose,
}: {
  roomId?: string;
  blocked?: "saving" | "failed";
  onClose: () => void;
}) {
  const router = useRouter();
  const create = useCreatePost();
  const [picked, setPicked] = useState(roomId);
  const done = create.isPending || create.isSuccess;

  let body: ReactNode;
  if (blocked)
    body = (
      <Notice
        icon={
          blocked === "saving" ? (
            <LoaderCircle size={28} className="animate-spin" aria-hidden />
          ) : (
            <CloudOff size={28} aria-hidden />
          )
        }
        text={
          blocked === "saving"
            ? "저장하는 중이에요"
            : "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요"
        }
      />
    );
  else if (picked)
    body = (
      <Form
        roomId={picked}
        pending={done}
        error={
          create.isError
            ? errorMessage(create.error, "올리지 못했어요. 다시 시도해 주세요")
            : null
        }
        onSubmit={(input, room) =>
          create.mutate(
            { input, room },
            { onSuccess: (id) => router.push(`/community/${id}`) },
          )
        }
        onBack={() => setPicked(undefined)}
      />
    );
  else body = <Picker onPick={setPicked} />;

  return (
    <Modal
      title={picked ? "쇼룸에 올리기" : "올릴 방을 골라 주세요"}
      onClose={onClose}
      fullOnMobile
      locked={done}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-6">
        {body}
      </div>
    </Modal>
  );
}

function Notice({
  icon,
  text,
  action,
}: {
  icon: ReactNode;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-surface text-ink-muted">
        {icon}
      </span>
      <p className="text-sm text-ink-muted">{text}</p>
      <div className="flex gap-2">
        <ModalCancel />
        {action}
      </div>
    </div>
  );
}

function Picker({ onPick }: { onPick: (id: string) => void }) {
  const rooms = useRooms();
  const list = rooms.data;
  if (rooms.isError)
    return (
      <Notice
        icon={<CloudOff size={28} aria-hidden />}
        text="방 목록을 불러오지 못했어요"
        action={
          <button
            type="button"
            onClick={() => rooms.refetch()}
            className={BUTTON_SECONDARY}
          >
            다시 시도
          </button>
        }
      />
    );
  if (list && list.length === 0)
    return (
      <Notice
        icon={<Plus size={28} aria-hidden />}
        text="올릴 방이 아직 없어요"
        action={
          <Link href="/rooms?new=1" className={BUTTON_PRIMARY}>
            새 방 만들기
          </Link>
        }
      />
    );
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        {!list && (
          <>
            <span aria-hidden className="aspect-4/3 rounded-md bg-surface" />
            <span aria-hidden className="aspect-4/3 rounded-md bg-surface" />
          </>
        )}
        {list?.map((r) => (
          <PickCard key={r.id} room={r} onPick={() => onPick(r.id)} />
        ))}
      </div>
      <div className="flex justify-end">
        <ModalCancel />
      </div>
    </div>
  );
}

function PickCard({ room, onPick }: { room: RoomSummary; onPick: () => void }) {
  const empty = room.room.furniture.length === 0;
  return (
    <button
      type="button"
      disabled={empty}
      onClick={onPick}
      className="flex flex-col gap-2 rounded-md bg-surface p-2 text-left enabled:hover:bg-primary-soft"
    >
      <span
        className={`block aspect-4/3 w-full overflow-hidden rounded-sm bg-canvas ${empty ? "opacity-50" : ""}`}
      >
        <RoomThumb room={room.room} />
      </span>
      <span
        className={`w-full truncate text-sm font-bold ${empty ? "text-ink-subtle" : "text-ink"}`}
      >
        {room.name}
      </span>
      {empty && (
        <span className="text-xs text-ink-muted">
          가구를 하나 이상 놓아야 올릴 수 있어요
        </span>
      )}
    </button>
  );
}

function Form({
  roomId,
  pending,
  error,
  onSubmit,
  onBack,
}: {
  roomId: string;
  pending: boolean;
  error: string | null;
  onSubmit: (input: PostInput, room: Room) => void;
  onBack: () => void;
}) {
  const room = useRoomQuery(roomId);
  const refetch = room.refetch;
  // 진행 중이던 요청이 아니라 지금 시작한 요청의 결과로 올림 - undefined는 불러오는 중
  const [record, setRecord] = useState<RoomRecord | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void refetch().then((r) => {
      if (!live) return;
      setFailed(r.isError);
      setRecord(r.data ?? null);
    });
    return () => {
      live = false;
    };
  }, [refetch, attempt]);

  if (failed)
    return (
      <Notice
        icon={<CloudOff size={28} aria-hidden />}
        text="방을 불러오지 못했어요"
        action={
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
            className={BUTTON_SECONDARY}
          >
            다시 시도
          </button>
        }
      />
    );
  if (record === null)
    return (
      <Notice
        icon={<SearchX size={28} aria-hidden />}
        text="방을 찾을 수 없어요"
        action={
          <button type="button" onClick={onBack} className={BUTTON_PRIMARY}>
            다른 방 고르기
          </button>
        }
      />
    );
  if (!record)
    return <div aria-hidden className="h-40 rounded-md bg-surface" />;
  if (record.room.furniture.length === 0)
    return (
      <Notice
        icon={<SearchX size={28} aria-hidden />}
        text="가구를 하나 이상 놓아야 올릴 수 있어요"
      />
    );

  return (
    <div className="flex flex-col gap-4">
      <span className="block aspect-4/3 max-w-xs overflow-hidden rounded-sm bg-surface">
        <RoomThumb room={record.room} />
      </span>
      <PostForm
        initial={{ title: record.room.name, description: "" }}
        submitLabel="올리기"
        pending={pending}
        error={error}
        onSubmit={(input) => onSubmit(input, record.room)}
        extra={<ModalCancel disabled={pending} />}
      />
    </div>
  );
}
