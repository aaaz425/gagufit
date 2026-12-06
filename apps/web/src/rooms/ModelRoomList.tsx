"use client";

import { useCreateRoom } from "@gagufit/api";
import {
  MODEL_ROOMS,
  MODEL_ROOM_SIZES,
  roomFromTemplate,
  type ModelRoom,
  type Pyeong,
} from "@gagufit/data";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Chip, markFromList } from "@/community/shared";
import { useEditor } from "@/editor/store";
import { BUTTON_SECONDARY } from "./Modal";
import { RoomThumb } from "./RoomThumb";

const PYEONGS = Object.keys(MODEL_ROOM_SIZES).map(Number) as Pyeong[];

/** 평형은 쿼리(?p=)에 둠 - 상세에서 돌아와도 같은 탭 */
export function ModelRoomList() {
  const router = useRouter();
  const asked = Number(useSearchParams().get("p"));
  const pyeong = PYEONGS.find((p) => p === asked) ?? PYEONGS[0];
  const create = useCreateRoom();
  const showToast = useEditor((s) => s.showToast);
  const [starting, setStarting] = useState<string | null>(null);
  const rooms = Object.values(MODEL_ROOMS).filter((m) => m.pyeong === pyeong);

  // 생성 성공 뒤에도 편집기로 이동하는 동안 유지
  const busy = create.isPending || create.isSuccess;

  const start = (m: ModelRoom) => {
    setStarting(m.id);
    create.mutate(roomFromTemplate(m), {
      onSuccess: (id) => router.replace(`/rooms/${id}`),
      onError: () =>
        showToast({
          message: "방을 만들지 못했어요. 다시 시도해 주세요",
          tone: "error",
        }),
    });
  };

  return (
    <div className="flex flex-1 flex-col bg-surface">
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-6 md:px-10 md:py-10">
        <h1 className="text-2xl font-extrabold text-ink">모델룸</h1>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div role="group" aria-label="평형" className="flex gap-2">
            {PYEONGS.map((p) => (
              <Chip
                key={p}
                on={p === pyeong}
                onClick={() =>
                  router.replace(`/model-rooms?p=${p}`, { scroll: false })
                }
              >
                {p}평
              </Chip>
            ))}
          </div>
        </div>

        <div
          role="region"
          aria-label={`${pyeong}평 추천 배치`}
          className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4"
        >
          {rooms.map((m) => {
            const active = busy && starting === m.id;
            return (
              <div
                key={m.id}
                className="flex flex-col gap-3 rounded-md bg-canvas p-3 shadow-raised transition-shadow duration-(--duration-fast) ease-enter hover:shadow-floating"
              >
                <Link
                  href={`/model-rooms/${m.id}`}
                  onClick={() => markFromList(m.id)}
                  className="flex flex-col gap-3 rounded-sm"
                >
                  <span className="block aspect-3/4 overflow-hidden rounded-sm bg-surface">
                    <RoomThumb room={m.room} />
                  </span>
                  <span className="flex flex-col">
                    <span className="text-base font-bold text-ink">
                      {m.name}
                    </span>
                    <span className="text-base font-semibold text-primary tabular-nums">
                      {m.room.width} × {m.room.depth} cm
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => start(m)}
                  disabled={busy}
                  className={`${BUTTON_SECONDARY} w-full gap-2`}
                >
                  {active && (
                    <LoaderCircle
                      size={16}
                      className="animate-spin"
                      aria-hidden
                    />
                  )}
                  {active ? "방 만드는 중" : "이 배치로 시작"}
                </button>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
