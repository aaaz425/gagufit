"use client";

import {
  useAccount,
  useCreatePost,
  useRoomQuery,
  useRooms,
  type RoomSummary,
} from "@gagufit/api";
import { ChevronLeft, CloudOff, LogIn, Plus, SearchX } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { RoomThumb } from "@/rooms/RoomThumb";
import { PostForm } from "./PostForm";
import { errorMessage, useLoginGate } from "./shared";

/** /community/new?room=<방 id> - 방을 고르고 제목·설명을 적어 올림, 방 id가 없으면 고르기부터 */
export function ComposeView() {
  const roomId = useSearchParams().get("room");
  const account = useAccount();
  const gate = useLoginGate();

  return (
    <div className="flex flex-1 flex-col bg-surface">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 md:px-10 md:py-10">
        <Link
          href="/community"
          className="-ml-2 flex h-11 w-fit items-center gap-1 rounded-sm px-2 text-sm font-medium text-ink-muted hover:text-ink"
        >
          <ChevronLeft size={20} aria-hidden />
          쇼룸
        </Link>
        <h1 className="text-2xl font-extrabold text-ink">쇼룸에 올리기</h1>

        {!account.data ? (
          <div aria-hidden className="h-40 rounded-md bg-canvas" />
        ) : account.data.isAnonymous ? (
          <div className="flex flex-col items-start gap-3 rounded-md bg-canvas p-6 shadow-raised">
            <p className="text-base font-bold text-ink">
              로그인하면 방을 올릴 수 있어요
            </p>
            <p className="text-sm text-ink-muted">
              올린 글에는 자동으로 정해진 닉네임이 표시돼요. 닉네임은 설정에서
              바꿀 수 있어요
            </p>
            <button
              type="button"
              onClick={() => gate.pass()}
              className="flex h-11 items-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              <LogIn size={20} aria-hidden />
              로그인
            </button>
          </div>
        ) : roomId ? (
          <Form roomId={roomId} />
        ) : (
          <Picker />
        )}
      </main>
      {gate.modal}
    </div>
  );
}

function Picker() {
  const rooms = useRooms();
  const list = rooms.data;
  if (rooms.isError)
    return (
      <Message
        icon={<CloudOff size={28} aria-hidden />}
        text="방 목록을 불러오지 못했어요"
        action={
          <button
            type="button"
            onClick={() => rooms.refetch()}
            className="h-11 rounded-sm border border-border bg-canvas px-5 text-sm font-semibold text-ink hover:bg-surface"
          >
            다시 시도
          </button>
        }
      />
    );
  if (list && list.length === 0)
    return (
      <Message
        icon={<Plus size={28} aria-hidden />}
        text="올릴 방이 아직 없어요"
        action={
          <Link
            href="/rooms?new=1"
            className="flex h-11 items-center rounded-sm bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            새 방 만들기
          </Link>
        }
      />
    );
  return (
    <section className="flex flex-col gap-3">
      <p className="text-sm text-ink-muted">올릴 방을 골라 주세요</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {list?.map((r) => (
          <PickCard key={r.id} room={r} />
        ))}
      </div>
    </section>
  );
}

function PickCard({ room }: { room: RoomSummary }) {
  if (room.room.furniture.length === 0)
    return (
      <div
        aria-disabled="true"
        className="flex cursor-not-allowed flex-col gap-2 rounded-md bg-surface p-3"
      >
        <span className="block aspect-4/3 overflow-hidden rounded-sm opacity-50">
          <RoomThumb room={room.room} />
        </span>
        <span className="truncate text-sm font-bold text-ink-subtle">
          {room.name}
        </span>
        <span className="text-xs text-ink-muted">
          가구를 하나 이상 놓아야 올릴 수 있어요
        </span>
      </div>
    );
  return (
    <Link
      href={`/community/new?room=${room.id}`}
      className="flex flex-col gap-2 rounded-md bg-canvas p-3 shadow-raised hover:shadow-floating"
    >
      <span className="block aspect-4/3 overflow-hidden rounded-sm bg-surface">
        <RoomThumb room={room.room} />
      </span>
      <span className="truncate text-sm font-bold text-ink">{room.name}</span>
    </Link>
  );
}

function Message({
  icon,
  text,
  action,
}: {
  icon: ReactNode;
  text: string;
  action: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-canvas text-ink-muted shadow-raised">
        {icon}
      </span>
      <p className="text-sm text-ink-muted">{text}</p>
      {action}
    </div>
  );
}

function Form({ roomId }: { roomId: string }) {
  const router = useRouter();
  const room = useRoomQuery(roomId);
  const create = useCreatePost();
  const record = room.data;

  if (room.isError)
    return (
      <Message
        icon={<CloudOff size={28} aria-hidden />}
        text="방을 불러오지 못했어요"
        action={
          <button
            type="button"
            onClick={() => room.refetch()}
            className="h-11 rounded-sm border border-border bg-canvas px-5 text-sm font-semibold text-ink hover:bg-surface"
          >
            다시 시도
          </button>
        }
      />
    );
  if (room.isSuccess && !record)
    return (
      <Message
        icon={<SearchX size={28} aria-hidden />}
        text="방을 찾을 수 없어요"
        action={
          <Link
            href="/community/new"
            className="flex h-11 items-center rounded-sm bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            다른 방 고르기
          </Link>
        }
      />
    );
  if (!record) return <div aria-hidden className="h-40 rounded-md bg-canvas" />;
  if (record.room.furniture.length === 0)
    return (
      <Message
        icon={<SearchX size={28} aria-hidden />}
        text="가구를 하나 이상 놓아야 올릴 수 있어요"
        action={
          <Link
            href={`/rooms/${roomId}`}
            className="flex h-11 items-center rounded-sm bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            편집기에서 가구 놓기
          </Link>
        }
      />
    );

  return (
    <div className="flex flex-col gap-6 rounded-md bg-canvas p-4 shadow-raised md:p-6">
      <span className="block aspect-4/3 max-w-sm overflow-hidden rounded-sm bg-surface">
        <RoomThumb room={record.room} />
      </span>
      <p className="text-sm text-ink-muted">
        지금 저장된 방 그대로 올라가요. 올린 뒤에 방을 고쳐도 글은 바뀌지 않아요
      </p>
      <PostForm
        initial={{ title: record.room.name, description: "" }}
        submitLabel="올리기"
        pending={create.isPending || create.isSuccess}
        error={
          create.isError
            ? errorMessage(create.error, "올리지 못했어요. 다시 시도해 주세요")
            : null
        }
        onSubmit={(input) =>
          create.mutate(
            { input, room: record.room },
            { onSuccess: (id) => router.replace(`/community/${id}`) },
          )
        }
      />
    </div>
  );
}
