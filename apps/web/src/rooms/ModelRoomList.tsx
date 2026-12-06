"use client";

import { useCreateRoom, useModelRooms, type ModelRoom } from "@gagufit/api";
import {
  MODEL_ROOM_TAGS,
  roomFromTemplate,
  SIZE_RANGE_IDS,
  SIZE_RANGES,
  sizeRangeOf,
} from "@gagufit/data";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Chip, markFromList } from "@/community/shared";
import { useEditor } from "@/editor/store";
import { PAGE_LIST } from "@/site/pageWidth";
import { BUTTON_SECONDARY } from "./Modal";
import { ModelRoomMeta } from "./ModelRoomMeta";
import { RoomThumb } from "./RoomThumb";
import { Spinner } from "@/site/Spinner";

/** 구간(?r=)·태그(?t=)는 쿼리에 둠 - 상세에서 돌아와도 같은 필터 */
export function ModelRoomList() {
  const router = useRouter();
  const params = useSearchParams();
  const models = useModelRooms();
  const range =
    SIZE_RANGE_IDS.find((id) => id === params.get("r")) ?? SIZE_RANGE_IDS[0];
  const tag = MODEL_ROOM_TAGS.find((t) => t === params.get("t"));
  const go = (next: { r: string; t?: string }) => {
    const q = new URLSearchParams({ r: next.r });
    if (next.t) q.set("t", next.t);
    router.replace(`/model-rooms?${q}`, { scroll: false });
  };
  const create = useCreateRoom();
  const showToast = useEditor((s) => s.showToast);
  const [starting, setStarting] = useState<string | null>(null);
  const rooms = (models.data ?? []).filter(
    (m) => sizeRangeOf(m.pyeong) === range && (!tag || m.tags.includes(tag)),
  );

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
      <main className={`${PAGE_LIST} flex flex-1 flex-col gap-4`}>
        <h1 className="text-2xl font-extrabold text-ink">모델룸</h1>

        <div role="group" aria-label="평형" className="flex flex-wrap gap-2">
          {SIZE_RANGE_IDS.map((id) => (
            <Chip
              key={id}
              on={id === range}
              onClick={() => go({ r: id, t: tag })}
            >
              {SIZE_RANGES[id].label}
            </Chip>
          ))}
        </div>
        <div
          role="group"
          aria-label="생활 방식"
          className="flex flex-wrap gap-2"
        >
          <Chip on={!tag} onClick={() => go({ r: range })}>
            전체
          </Chip>
          {MODEL_ROOM_TAGS.map((t) => (
            <Chip key={t} on={t === tag} onClick={() => go({ r: range, t })}>
              {t}
            </Chip>
          ))}
        </div>

        {models.isPending ? (
          <Spinner />
        ) : models.isError ? (
          <p role="alert" className="text-sm text-danger">
            불러오지 못했어요
          </p>
        ) : rooms.length === 0 ? (
          <p className="text-sm text-ink-muted">
            {tag && models.data.some((m) => sizeRangeOf(m.pyeong) === range)
              ? "맞는 모델룸이 없어요"
              : "아직 모델룸이 없어요"}
          </p>
        ) : null}

        {rooms.length > 0 && (
          <div
            role="region"
            aria-label={`${SIZE_RANGES[range].label} 추천 배치`}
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
                      <ModelRoomMeta model={m} />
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
        )}
      </main>
    </div>
  );
}
