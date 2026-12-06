"use client";

import { useCreateRoom } from "@gagufit/api";
import { ROOM_LIMITS } from "@gagufit/core";
import {
  customRoom,
  SIZE_RANGE_IDS,
  SIZE_RANGES,
  sizeRangeOfRoom,
  type SizeRangeId,
} from "@gagufit/data";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Chip } from "@/community/shared";
import { BUTTON_PRIMARY, Modal, ModalActions, ModalCancel } from "./Modal";
import { useEditor } from "@/editor/store";
import { NumberField } from "@/editor/ui";
import { Meta } from "@/site/Meta";
import { RoomThumb } from "./RoomThumb";

const CUSTOM = "custom";
const HEIGHT = 240;

export function TemplateModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const create = useCreateRoom();
  const showToast = useEditor((s) => s.showToast);
  const first = SIZE_RANGE_IDS[0];
  const [picked, setPicked] = useState<SizeRangeId | typeof CUSTOM>(first);
  const [size, setSize] = useState({
    width: SIZE_RANGES[first].width,
    depth: SIZE_RANGES[first].depth,
    height: HEIGHT,
  });
  const room = customRoom(size, true);
  const fit = sizeRangeOfRoom(room.width, room.depth);
  // 양끝 구간은 라벨 그대로, 사이 구간은 "정도"
  const edge = fit === SIZE_RANGE_IDS[0] || fit === SIZE_RANGE_IDS.at(-1);
  const rangeNote = edge
    ? SIZE_RANGES[fit].label
    : `${SIZE_RANGES[fit].label} 정도`;

  // 생성 성공 뒤에도 편집기로 이동하는 동안 유지
  const busy = create.isPending || create.isSuccess;

  const start = () =>
    create.mutate(room, {
      onSuccess: (id) => router.replace(`/rooms/${id}`),
      onError: () =>
        showToast({
          message: "방을 만들지 못했어요. 다시 시도해 주세요",
          tone: "error",
        }),
    });

  return (
    <Modal
      title="어떤 방에서 시작할까요?"
      onClose={onClose}
      fullOnMobile
      locked={busy}
    >
      <fieldset
        disabled={busy}
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pt-4"
      >
        <div role="group" aria-label="평형" className="flex flex-wrap gap-2">
          {SIZE_RANGE_IDS.map((id) => (
            <Chip
              key={id}
              on={picked === id}
              onClick={() => {
                setPicked(id);
                setSize((s) => ({
                  ...s,
                  width: SIZE_RANGES[id].width,
                  depth: SIZE_RANGES[id].depth,
                }));
              }}
            >
              {SIZE_RANGES[id].label}
            </Chip>
          ))}
          <Chip on={picked === CUSTOM} onClick={() => setPicked(CUSTOM)}>
            직접 입력
          </Chip>
        </div>
        <span className="mx-auto block aspect-4/3 max-h-56 w-full shrink-0 overflow-hidden rounded-sm bg-surface">
          <RoomThumb room={room} />
        </span>
        <div className="flex flex-col gap-2 pb-1">
          <div className="flex gap-2">
            {(
              [
                ["width", "가로"],
                ["depth", "세로"],
                ["height", "층고"],
              ] as const
            ).map(([key, label]) => (
              <NumberField
                key={key}
                label={label}
                unit="cm"
                min={ROOM_LIMITS[key].min}
                max={ROOM_LIMITS[key].max}
                value={size[key]}
                onCommit={(v) => {
                  if (key !== "height") setPicked(CUSTOM);
                  setSize((s) => ({ ...s, [key]: v }));
                }}
              />
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-ink">{rangeNote}</p>
            <p className="text-xs text-ink-muted">
              <Meta
                items={[
                  `가로 · 세로 ${ROOM_LIMITS.width.min}~${ROOM_LIMITS.width.max} cm`,
                  `층고 ${ROOM_LIMITS.height.min}~${ROOM_LIMITS.height.max} cm`,
                ]}
              />
            </p>
          </div>
        </div>
      </fieldset>
      <div className="flex flex-col gap-2 pt-4">
        <ModalActions>
          <ModalCancel disabled={busy} />
          <button
            type="button"
            autoFocus
            onClick={start}
            disabled={busy}
            className={`${BUTTON_PRIMARY} gap-2`}
          >
            {busy && (
              <LoaderCircle size={16} className="animate-spin" aria-hidden />
            )}
            {busy ? "방 만드는 중" : "이 방으로 시작"}
          </button>
        </ModalActions>
      </div>
    </Modal>
  );
}
