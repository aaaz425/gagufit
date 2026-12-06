"use client";

import { useCreateRoom } from "@gagufit/api";
import { ROOM_LIMITS } from "@gagufit/core";
import {
  customRoom,
  ROOM_TEMPLATES,
  roomFromTemplate,
  sizeFromPyeong,
} from "@gagufit/data";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BUTTON_PRIMARY, Modal, ModalActions, ModalCancel } from "./Modal";
import { useEditor } from "@/editor/store";
import { NumberField } from "@/editor/ui";
import { RoomThumb } from "./RoomThumb";

const TEMPLATES = Object.values(ROOM_TEMPLATES);
const CUSTOM = "custom";
const MAX_PYEONG = 100;

export function TemplateModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const create = useCreateRoom();
  const showToast = useEditor((s) => s.showToast);
  const [picked, setPicked] = useState(TEMPLATES[0].id);
  const [pyeong, setPyeong] = useState<number>();
  const [size, setSize] = useState({ width: 300, depth: 400, height: 240 });
  const custom = picked === CUSTOM;
  const customPreview = customRoom(size);
  const fieldsRef = useRef<HTMLDivElement>(null);

  // 모바일 전체 화면에서 입력 칸이 가려지지 않게
  useEffect(() => {
    if (custom) fieldsRef.current?.scrollIntoView({ block: "nearest" });
  }, [custom]);

  // 생성 성공 뒤에도 편집기로 이동하는 동안 유지
  const busy = create.isPending || create.isSuccess;

  const start = () =>
    create.mutate(
      custom ? customPreview : roomFromTemplate(ROOM_TEMPLATES[picked]),
      {
        onSuccess: (id) => router.replace(`/rooms/${id}`),
        onError: () =>
          showToast({
            message: "방을 만들지 못했어요. 다시 시도해 주세요",
            tone: "error",
          }),
      },
    );

  return (
    <Modal
      title="어떤 방에서 시작할까요?"
      onClose={onClose}
      fullOnMobile
      locked={busy}
    >
      <div
        role="radiogroup"
        aria-label="방 템플릿"
        className="grid min-h-0 flex-1 grid-cols-2 content-start gap-3 overflow-y-auto px-6 pt-4"
      >
        {TEMPLATES.map((t) => {
          const on = t.id === picked;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPicked(t.id)}
              disabled={busy}
              className={`flex flex-col gap-2 rounded-md p-2 text-left ${
                on
                  ? "border-2 border-primary bg-primary-soft"
                  : "border border-border bg-canvas hover:bg-surface"
              }`}
            >
              <span className="block aspect-4/3 overflow-hidden rounded-sm bg-surface">
                <RoomThumb room={t.room} />
              </span>
              <span className="text-sm font-bold text-ink">{t.name}</span>
              <span className="-mt-1 text-xs text-ink-muted tabular-nums">
                {t.room.width} × {t.room.depth} cm
              </span>
            </button>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={custom}
          onClick={() => setPicked(CUSTOM)}
          disabled={busy}
          className={`flex flex-col gap-2 rounded-md p-2 text-left ${
            custom
              ? "border-2 border-primary bg-primary-soft"
              : "border border-border bg-canvas hover:bg-surface"
          }`}
        >
          <span className="block aspect-4/3 overflow-hidden rounded-sm bg-surface">
            <RoomThumb room={customPreview} />
          </span>
          <span className="text-sm font-bold text-ink">직접 입력</span>
          <span className="-mt-1 text-xs text-ink-muted tabular-nums">
            {size.width} × {size.depth} cm
          </span>
        </button>
        {custom && (
          <div ref={fieldsRef} className="col-span-2 flex flex-col gap-3 pb-1">
            <div className="grid grid-cols-3 gap-2">
              <NumberField
                label="평수"
                unit="평"
                min={1}
                max={MAX_PYEONG}
                value={pyeong}
                placeholder="선택"
                onClear={() => setPyeong(undefined)}
                onCommit={(v) => {
                  setPyeong(v);
                  setSize((s) => ({ ...s, ...sizeFromPyeong(v) }));
                }}
              />
            </div>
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
                    setPyeong(undefined);
                    setSize((s) => ({ ...s, [key]: v }));
                  }}
                />
              ))}
            </div>
            <p className="text-xs text-ink-muted">
              가로·세로 {ROOM_LIMITS.width.min}~{ROOM_LIMITS.width.max} cm
            </p>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2 pt-4">
        <ModalActions>
          <ModalCancel disabled={busy} />
          <button
            type="button"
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
