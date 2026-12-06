"use client";

import {
  MODEL_ROOM_LIMITS,
  parsePyeong,
  useAdminModelRooms,
  useCreateModelRoom,
  useDeleteModelRoom,
  useUpdateModelRoom,
  type ModelRoom,
} from "@gagufit/api";
import { customRoom, MODEL_ROOM_TAGS, sizeFromPyeong } from "@gagufit/data";
import { LoaderCircle, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Chip, FIELD } from "@/community/shared";
import { useEditor } from "@/editor/store";
import { Switch } from "@/editor/ui";
import {
  BUTTON_DANGER,
  BUTTON_PRIMARY,
  Modal,
  ModalActions,
  ModalCancel,
} from "@/rooms/Modal";
import { Field } from "./Field";
import { Select } from "./Select";
import { CELL, NUM, Table, TEXT_BUTTON } from "./table";

const CUSTOM = "custom";
/** 숫자 외 입력은 지움 */
const digits = (v: string) => v.replace(/\D/g, "");

const editHref = (id: string) => `/admin/model-rooms/${id}/edit`;

export function ModelRoomsTab() {
  const models = useAdminModelRooms();
  const update = useUpdateModelRoom();
  const showToast = useEditor((s) => s.showToast);
  // 수정할 줄, "new"는 새 모델룸
  const [editing, setEditing] = useState<ModelRoom | "new" | null>(null);
  const [deleting, setDeleting] = useState<ModelRoom | null>(null);

  const togglePublished = (m: ModelRoom) =>
    update.mutate(
      { id: m.id, fields: { published: !m.published } },
      {
        onError: () => showToast({ message: "바꾸지 못했어요", tone: "error" }),
      },
    );

  return (
    <>
      <div className="flex">
        <button
          type="button"
          onClick={() => setEditing("new")}
          className={`${BUTTON_PRIMARY} ml-auto gap-2`}
        >
          <Plus size={16} aria-hidden />새 모델룸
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
                <button
                  type="button"
                  onClick={() => setDeleting(m)}
                  className={`${TEXT_BUTTON} ml-2 bg-danger-soft text-danger hover:bg-danger hover:text-white`}
                >
                  삭제
                </button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {editing && (
        <ModelRoomModal
          model={editing === "new" ? null : editing}
          pyeongs={[...new Set((models.data ?? []).map((m) => m.pyeong))].sort(
            (a, b) => a - b,
          )}
          nextOrder={
            Math.max(0, ...(models.data ?? []).map((m) => m.sortOrder)) + 1
          }
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteModelRoomModal
          model={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

/** 수정(model) 또는 새로 만들기(null) - 새로 만들면 입력한 평형의 빈 방을 비공개로 만들고 편집기로 이동 */
function ModelRoomModal({
  model,
  pyeongs,
  nextOrder,
  onClose,
}: {
  model: ModelRoom | null;
  /** 지금 있는 평형들 - 오름차순 */
  pyeongs: number[];
  /** 새로 만들 때 순서 기본값 - 맨 뒤 */
  nextOrder: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const create = useCreateModelRoom();
  const update = useUpdateModelRoom();
  const showToast = useEditor((s) => s.showToast);
  const [name, setName] = useState(model?.name ?? "");
  const [description, setDescription] = useState(model?.description ?? "");
  // 목록에 없는 평형이거나 목록이 비면 직접 입력
  const initial = model?.pyeong ?? pyeongs[0];
  const [choice, setChoice] = useState(
    initial !== undefined && pyeongs.includes(initial)
      ? String(initial)
      : CUSTOM,
  );
  const [custom, setCustom] = useState(
    initial !== undefined && !pyeongs.includes(initial) ? String(initial) : "",
  );
  const [order, setOrder] = useState(
    String(model ? model.sortOrder : nextOrder),
  );
  const [tags, setTags] = useState<string[]>(model?.tags ?? []);
  const pending = update.isPending || create.isPending || create.isSuccess;

  const size = parsePyeong(choice === CUSTOM ? custom : choice);
  const valid =
    name.trim() !== "" && size !== null && (model === null || order !== "");

  const submit = () => {
    if (!valid || pending || size === null) return;
    const fields = {
      name,
      pyeong: size,
      tags,
      description,
      sortOrder: order === "" ? undefined : Number(order),
    };
    if (model === null) {
      const room = customRoom({ ...sizeFromPyeong(size), height: 240 });
      create.mutate(
        { init: fields, room },
        {
          onSuccess: (id) => router.push(editHref(id)),
          onError: () =>
            showToast({ message: "만들지 못했어요", tone: "error" }),
        },
      );
      return;
    }
    update.mutate(
      { id: model.id, fields },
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
      title={model ? "모델룸 수정" : "새 모델룸"}
      onClose={onClose}
      fullOnMobile
      locked={pending}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 pt-4 pb-2">
          <Field label="이름">
            <input
              value={name}
              maxLength={MODEL_ROOM_LIMITS.name}
              onChange={(e) => setName(e.target.value)}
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
          <Field label="평형" plain>
            <Select
              ariaLabel="평형"
              fullWidth
              value={choice}
              options={[
                ...pyeongs.map((p) => ({ value: String(p), label: `${p}평` })),
                { value: CUSTOM, label: "직접 입력" },
              ]}
              onChange={setChoice}
            />
            {choice === CUSTOM && (
              <input
                inputMode="numeric"
                aria-label="평형 직접 입력"
                value={custom}
                onChange={(e) => setCustom(digits(e.target.value))}
                className={`${FIELD} h-11 tabular-nums`}
              />
            )}
          </Field>
          <Field label="순서">
            <input
              inputMode="numeric"
              value={order}
              placeholder={model ? undefined : "맨 뒤"}
              onChange={(e) => setOrder(digits(e.target.value))}
              className={`${FIELD} h-11 tabular-nums`}
            />
          </Field>
          <Field label="태그" plain>
            <div className="flex flex-wrap gap-2">
              {MODEL_ROOM_TAGS.map((t) => (
                <Chip
                  key={t}
                  on={tags.includes(t)}
                  onClick={() =>
                    setTags((cur) =>
                      cur.includes(t)
                        ? cur.filter((x) => x !== t)
                        : [...cur, t],
                    )
                  }
                >
                  {t}
                </Chip>
              ))}
            </div>
          </Field>
        </div>
        {(update.isError || create.isError) && (
          <p role="alert" className="px-6 pt-2 text-sm text-danger">
            저장하지 못했어요. 입력을 확인해 주세요
          </p>
        )}
        <ModalActions>
          <ModalCancel disabled={pending} />
          <button
            type="submit"
            disabled={!valid || pending}
            className={`${BUTTON_PRIMARY} gap-2`}
          >
            {pending && (
              <LoaderCircle size={16} className="animate-spin" aria-hidden />
            )}
            {model ? "저장" : "만들기"}
          </button>
        </ModalActions>
      </form>
    </Modal>
  );
}
function DeleteModelRoomModal({
  model,
  onClose,
}: {
  model: ModelRoom;
  onClose: () => void;
}) {
  const del = useDeleteModelRoom();
  const showToast = useEditor((s) => s.showToast);
  return (
    <Modal
      title={`'${model.name}' 모델룸을 지울까요?`}
      onClose={onClose}
      locked={del.isPending}
    >
      {del.isError && (
        <p role="alert" className="px-6 pt-2 text-sm text-danger">
          지우지 못했어요. 다시 시도해 주세요
        </p>
      )}
      <ModalActions>
        <ModalCancel disabled={del.isPending} />
        <button
          type="button"
          disabled={del.isPending}
          onClick={() =>
            del.mutate(model.id, {
              onSuccess: () => {
                onClose();
                showToast({ message: "지웠어요" });
              },
            })
          }
          className={`${BUTTON_DANGER} gap-2`}
        >
          {del.isPending && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          지우기
        </button>
      </ModalActions>
    </Modal>
  );
}
