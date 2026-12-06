"use client";

import { useCreateRoom, type ModelRoom } from "@gagufit/api";
import { roomFromTemplate, sizeRangeOf } from "@gagufit/data";
import { ChevronLeft, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { takeFromList } from "@/community/shared";
import { useEditor } from "@/editor/store";
import { RoomViewer } from "@/share/RoomViewer";
import { PAGE_DETAIL } from "@/site/pageWidth";
import { BUTTON_PRIMARY } from "./Modal";
import { ModelRoomMeta } from "./ModelRoomMeta";

/** /model-rooms/[id] - 읽기 전용 2D·3D 보기와 시작 */
export function ModelRoomDetail({ model }: { model: ModelRoom }) {
  const router = useRouter();
  const create = useCreateRoom();
  const showToast = useEditor((s) => s.showToast);

  // 생성 성공 뒤에도 편집기로 이동하는 동안 유지
  // 목록에서 왔으면 뒤로 링크가 브라우저 뒤로 가기와 같게 - 고른 구간 탭이 그대로
  const fromList = useRef(false);
  useEffect(() => {
    if (takeFromList(model.id)) fromList.current = true;
  }, [model.id]);

  const busy = create.isPending || create.isSuccess;

  const start = () =>
    create.mutate(roomFromTemplate(model), {
      onSuccess: (id) => router.replace(`/rooms/${id}`),
      onError: () =>
        showToast({
          message: "방을 만들지 못했어요. 다시 시도해 주세요",
          tone: "error",
        }),
    });

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <main className={`${PAGE_DETAIL} flex flex-col gap-6`}>
        <Link
          href={`/model-rooms?r=${sizeRangeOf(model.pyeong)}`}
          onClick={(e) => {
            if (!fromList.current) return;
            e.preventDefault();
            router.back();
          }}
          className="-ml-2 flex h-11 w-fit items-center gap-1 rounded-sm px-2 text-sm font-medium text-ink-muted hover:text-ink"
        >
          <ChevronLeft size={20} aria-hidden />
          모델룸
        </Link>

        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-ink">{model.name}</h1>
          <p className="text-xl font-semibold text-primary tabular-nums">
            {model.room.width} × {model.room.depth} cm
          </p>
          <ModelRoomMeta model={model} />
          <p className="text-sm text-ink-muted">{model.description}</p>
        </header>

        <div className="overflow-hidden rounded-md border border-border shadow-raised">
          <RoomViewer room={model.room} embedded />
        </div>

        <button
          type="button"
          onClick={start}
          disabled={busy}
          className={`${BUTTON_PRIMARY} w-full gap-2 md:w-fit`}
        >
          {busy && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          {busy ? "방 만드는 중" : "이 배치로 시작"}
        </button>
      </main>
    </div>
  );
}
