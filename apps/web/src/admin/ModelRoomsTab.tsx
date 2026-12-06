"use client";

import {
  MODEL_ROOM_LIMITS,
  parseTags,
  useAdminModelRooms,
  useUpdateModelRoom,
  type ModelRoom,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { FIELD } from "@/community/shared";
import { useEditor } from "@/editor/store";
import {
  BUTTON_PRIMARY,
  Modal,
  ModalActions,
  ModalCancel,
} from "@/rooms/Modal";
import { Field } from "./Field";
import { CELL, NUM, Table, TEXT_BUTTON } from "./table";

export function ModelRoomsTab() {
  const models = useAdminModelRooms();
  const update = useUpdateModelRoom();
  const showToast = useEditor((s) => s.showToast);
  const [editing, setEditing] = useState<ModelRoom | null>(null);

  const togglePublished = (m: ModelRoom) =>
    update.mutate(
      { id: m.id, fields: { published: !m.published } },
      {
        onError: () => showToast({ message: "바꾸지 못했어요", tone: "error" }),
      },
    );

  if (models.isPending)
    return <p className="text-sm text-ink-muted">불러오는 중</p>;
  if (models.isError)
    return (
      <p role="alert" className="text-sm text-danger">
        불러오지 못했어요
      </p>
    );
  if (models.data.length === 0)
    return (
      <p className="text-sm text-ink-muted">
        모델룸이 없어요. 편집기 공유 메뉴에서 등록해요
      </p>
    );

  return (
    <>
      <Table head={["순서", "이름", "평형", "태그", "설명", "공개", ""]}>
        {models.data.map((m) => (
          <tr key={m.id}>
            <td className={`${NUM} text-ink-muted`}>{m.sortOrder}</td>
            <td className={`${CELL} max-w-[200px]`}>
              <Link
                href={`/model-rooms/${m.id}`}
                className="block truncate font-medium text-ink hover:text-primary"
                title={m.name}
              >
                {m.name}
              </Link>
            </td>
            <td className={NUM}>{m.pyeong}평</td>
            <td className={`${CELL} max-w-[160px]`}>
              <span className="block truncate" title={m.tags.join(", ")}>
                {m.tags.join(", ")}
              </span>
            </td>
            <td className={`${CELL} max-w-[240px]`}>
              <span className="block truncate" title={m.description}>
                {m.description}
              </span>
            </td>
            <td className={CELL}>
              <button
                type="button"
                role="switch"
                aria-checked={m.published}
                aria-label={`${m.name} 공개`}
                disabled={update.isPending}
                onClick={() => togglePublished(m)}
                className={`${TEXT_BUTTON} ${
                  m.published
                    ? "bg-primary-soft text-primary"
                    : "bg-surface text-ink-muted"
                }`}
              >
                {m.published ? "공개" : "비공개"}
              </button>
            </td>
            <td className={`${CELL} text-right`}>
              <button
                type="button"
                onClick={() => setEditing(m)}
                className={`${TEXT_BUTTON} bg-primary-soft text-primary hover:bg-primary hover:text-white`}
              >
                수정
              </button>
            </td>
          </tr>
        ))}
      </Table>
      {editing && (
        <ModelRoomModal model={editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function ModelRoomModal({
  model,
  onClose,
}: {
  model: ModelRoom;
  onClose: () => void;
}) {
  const update = useUpdateModelRoom();
  const showToast = useEditor((s) => s.showToast);
  const [name, setName] = useState(model.name);
  const [pyeong, setPyeong] = useState(String(model.pyeong));
  const [tagText, setTagText] = useState(model.tags.join(", "));
  const [description, setDescription] = useState(model.description);
  const [order, setOrder] = useState(String(model.sortOrder));

  const tags = parseTags(tagText);
  const valid =
    name.trim() !== "" &&
    Number.isInteger(Number(pyeong)) &&
    Number(pyeong) >= 1 &&
    Number(pyeong) <= 100 &&
    tags !== null &&
    order.trim() !== "" &&
    Number.isInteger(Number(order));

  const submit = () => {
    if (!valid || update.isPending) return;
    update.mutate(
      {
        id: model.id,
        fields: {
          name,
          pyeong: Number(pyeong),
          tags: tags ?? [],
          description,
          sortOrder: Number(order),
        },
      },
      {
        onSuccess: () => {
          onClose();
          showToast({ message: "저장했어요" });
        },
      },
    );
  };

  return (
    <Modal
      title="모델룸 수정"
      onClose={onClose}
      fullOnMobile
      locked={update.isPending}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 pt-4">
          <Field label="이름">
            <input
              value={name}
              maxLength={MODEL_ROOM_LIMITS.name}
              onChange={(e) => setName(e.target.value)}
              className={`${FIELD} h-11`}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="평형">
              <input
                inputMode="numeric"
                value={pyeong}
                onChange={(e) => setPyeong(e.target.value)}
                className={`${FIELD} h-11 tabular-nums`}
              />
            </Field>
            <Field label="순서">
              <input
                inputMode="numeric"
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                className={`${FIELD} h-11 tabular-nums`}
              />
            </Field>
          </div>
          <Field label="태그 (쉼표로 구분)">
            <input
              value={tagText}
              onChange={(e) => setTagText(e.target.value)}
              aria-invalid={tags === null}
              className={`${FIELD} h-11`}
            />
          </Field>
          <Field label="설명">
            <input
              value={description}
              maxLength={MODEL_ROOM_LIMITS.description}
              onChange={(e) => setDescription(e.target.value)}
              className={`${FIELD} h-11`}
            />
          </Field>
        </div>
        {update.isError && (
          <p role="alert" className="px-6 pt-2 text-sm text-danger">
            저장하지 못했어요. 입력을 확인해 주세요
          </p>
        )}
        <ModalActions>
          <ModalCancel disabled={update.isPending} />
          <button
            type="submit"
            disabled={!valid || update.isPending}
            className={`${BUTTON_PRIMARY} gap-2`}
          >
            {update.isPending && (
              <LoaderCircle size={16} className="animate-spin" aria-hidden />
            )}
            저장
          </button>
        </ModalActions>
      </form>
    </Modal>
  );
}
