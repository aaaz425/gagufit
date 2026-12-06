"use client";

import {
  MODEL_ROOM_LIMITS,
  parsePyeong,
  parseTags,
  useAdminModelRooms,
  useCreateModelRoom,
  useUpdateModelRoom,
  type ModelRoom,
} from "@gagufit/api";
import { customRoom, sizeFromPyeong } from "@gagufit/data";
import { LoaderCircle, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FIELD } from "@/community/shared";
import { useEditor } from "@/editor/store";
import { Switch } from "@/editor/ui";
import {
  BUTTON_PRIMARY,
  Modal,
  ModalActions,
  ModalCancel,
} from "@/rooms/Modal";
import { Field } from "./Field";
import { CELL, NUM, Table, TEXT_BUTTON } from "./table";

const editHref = (id: string) => `/admin/model-rooms/${id}/edit`;

export function ModelRoomsTab() {
  const router = useRouter();
  const models = useAdminModelRooms();
  const create = useCreateModelRoom();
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

  // 비공개로 빈 방을 만들고 바로 편집기로 - 이름·평형 등은 목록에서 고침
  const add = () => {
    const pyeong = 4;
    const room = {
      ...customRoom({ ...sizeFromPyeong(pyeong), height: 240 }),
      name: "새 모델룸",
    };
    create.mutate(
      { init: { name: "새 모델룸", pyeong }, room },
      {
        onSuccess: (id) => router.push(editHref(id)),
        onError: () => showToast({ message: "만들지 못했어요", tone: "error" }),
      },
    );
  };

  return (
    <>
      <div className="flex">
        <button
          type="button"
          onClick={add}
          disabled={create.isPending || create.isSuccess}
          className={`${BUTTON_PRIMARY} ml-auto gap-2`}
        >
          {create.isPending || create.isSuccess ? (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          ) : (
            <Plus size={16} aria-hidden />
          )}
          새 모델룸
        </button>
      </div>
      {models.isPending ? (
        <p className="text-sm text-ink-muted">불러오는 중</p>
      ) : models.isError ? (
        <p role="alert" className="text-sm text-danger">
          불러오지 못했어요
        </p>
      ) : models.data.length === 0 ? (
        <p className="text-sm text-ink-muted">모델룸이 없어요</p>
      ) : (
        <Table head={["순서", "이름", "평형", "태그", "설명", "공개", ""]}>
          {models.data.map((m) => (
            <tr key={m.id}>
              <td className={`${NUM} text-ink-muted`}>{m.sortOrder}</td>
              <td className={`${CELL} max-w-[200px]`}>
                {m.published ? (
                  <Link
                    href={`/model-rooms/${m.id}`}
                    className="block truncate font-medium text-ink hover:text-primary"
                    title={m.name}
                  >
                    {m.name}
                  </Link>
                ) : (
                  <span
                    className="block truncate font-medium text-ink-muted"
                    title={m.name}
                  >
                    {m.name}
                  </span>
                )}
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
                <Switch
                  on={m.published}
                  label={`${m.name} 공개`}
                  disabled={update.isPending}
                  onChange={() => togglePublished(m)}
                />
              </td>
              <td className={`${CELL} text-right whitespace-nowrap`}>
                <Link
                  href={editHref(m.id)}
                  className={`${TEXT_BUTTON} mr-2 inline-flex items-center bg-primary-soft text-primary hover:bg-primary hover:text-white`}
                >
                  배치 편집
                </Link>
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
      )}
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
    parsePyeong(pyeong) !== null &&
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
          pyeong: parsePyeong(pyeong) ?? model.pyeong,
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
