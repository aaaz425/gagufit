"use client";

import { MODEL_ROOMS, MODEL_ROOM_SIZES, type Pyeong } from "@gagufit/data";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Chip, markFromList } from "@/community/shared";
import { RoomThumb } from "./RoomThumb";

const PYEONGS = Object.keys(MODEL_ROOM_SIZES).map(Number) as Pyeong[];

/** 평형은 쿼리(?p=)에 둠 - 상세에서 돌아와도 같은 탭 */
export function ModelRoomList() {
  const router = useRouter();
  const asked = Number(useSearchParams().get("p"));
  const pyeong = PYEONGS.find((p) => p === asked) ?? PYEONGS[0];
  const { width, depth } = MODEL_ROOM_SIZES[pyeong];
  const rooms = Object.values(MODEL_ROOMS).filter((m) => m.pyeong === pyeong);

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
          <span className="text-sm text-ink-muted tabular-nums">
            {width} × {depth} cm
          </span>
        </div>

        <div
          role="region"
          aria-label={`${pyeong}평 추천 배치`}
          className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4"
        >
          {rooms.map((m) => (
            <Link
              key={m.id}
              href={`/model-rooms/${m.id}`}
              onClick={() => markFromList(m.id)}
              className="flex flex-col gap-3 rounded-md bg-canvas p-3 shadow-raised transition-shadow duration-(--duration-fast) ease-enter hover:shadow-floating"
            >
              <span className="block aspect-3/4 overflow-hidden rounded-sm bg-surface">
                <RoomThumb room={m.room} />
              </span>
              <span className="flex flex-col">
                <span className="text-base font-bold text-ink">{m.name}</span>
                <span className="text-sm text-ink-muted">{m.description}</span>
              </span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
