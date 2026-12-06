"use client";

import { useCreateRoom } from "@gagufit/api";
import {
  MODEL_ROOMS,
  MODEL_ROOM_SIZES,
  roomFromTemplate,
  type ModelRoom,
} from "@gagufit/data";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RoomThumb } from "./RoomThumb";

const PYEONGS = Object.keys(MODEL_ROOM_SIZES).map(Number);

export function ModelRoomList() {
  const router = useRouter();
  const create = useCreateRoom();
  const [pyeong, setPyeong] = useState(PYEONGS[0]);
  const [starting, setStarting] = useState<string | null>(null);
  const { width, depth } = MODEL_ROOM_SIZES[pyeong];
  const rooms = Object.values(MODEL_ROOMS).filter((m) => m.pyeong === pyeong);

  // 생성 성공 뒤에도 편집기로 이동하는 동안 유지
  const busy = create.isPending || create.isSuccess;

  const start = (m: ModelRoom) => {
    setStarting(m.id);
    create.mutate(roomFromTemplate(m), {
      onSuccess: (id) => router.replace(`/rooms/${id}`),
    });
  };

  return (
    <div className="flex flex-1 flex-col bg-surface">
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-6 md:px-10 md:py-10">
        <h1 className="text-2xl font-extrabold text-ink">모델룸</h1>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div role="tablist" aria-label="평형" className="flex gap-2">
            {PYEONGS.map((p) => {
              const on = p === pyeong;
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setPyeong(p)}
                  className={`h-11 rounded-full px-5 text-sm font-semibold ${
                    on
                      ? "bg-primary-soft text-primary"
                      : "border border-border bg-canvas text-ink hover:bg-surface"
                  }`}
                >
                  {p}평
                </button>
              );
            })}
          </div>
          <span className="text-sm text-ink-muted tabular-nums">
            {width} × {depth} cm
          </span>
        </div>

        <div
          role="tabpanel"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {rooms.map((m) => (
            <div
              key={m.id}
              className="flex flex-col gap-3 rounded-md bg-canvas p-3 shadow-raised"
            >
              <span className="block aspect-4/3 overflow-hidden rounded-sm bg-surface">
                <RoomThumb room={m.room} />
              </span>
              <span className="flex flex-col">
                <span className="text-base font-bold text-ink">{m.name}</span>
                <span className="text-sm text-ink-muted">{m.description}</span>
              </span>
              <button
                type="button"
                onClick={() => start(m)}
                disabled={busy}
                className="flex h-11 items-center justify-center gap-2 rounded-sm bg-primary text-sm font-semibold text-white enabled:hover:bg-primary-hover disabled:bg-surface disabled:text-ink-subtle"
              >
                {busy && starting === m.id && (
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                    aria-hidden
                  />
                )}
                {busy && starting === m.id ? "방 만드는 중" : "이 배치로 시작"}
              </button>
            </div>
          ))}
        </div>

        {create.isError && (
          <p role="alert" className="text-sm text-danger">
            방을 만들지 못했어요. 다시 시도해 주세요
          </p>
        )}
      </main>
    </div>
  );
}
