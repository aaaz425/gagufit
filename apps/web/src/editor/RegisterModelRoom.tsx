"use client";

import {
  MODEL_ROOM_LIMITS,
  parseTags,
  useAdminModelRooms,
  useOverwriteModelRoom,
  useRegisterModelRoom,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Field } from "@/admin/Field";
import { Select } from "@/admin/Select";
import { Chip, FIELD } from "@/community/shared";
import {
  BUTTON_PRIMARY,
  Modal,
  ModalActions,
  ModalCancel,
} from "@/rooms/Modal";
import { useEditor, useRoom } from "./store";

/** 관리자 - 지금 방을 모델룸으로 새로 등록하거나 기존 모델룸의 방 데이터를 덮어씀 */
export function RegisterModelRoom() {
  const open = useEditor((s) => s.registerOpen);
  const setOpen = useEditor((s) => s.setRegisterOpen);
  if (!open) return null;
  return <RegisterModal onClose={() => setOpen(false)} />;
}

function RegisterModal({ onClose }: { onClose: () => void }) {
  const room = useRoom();
  const showToast = useEditor((s) => s.showToast);
  const models = useAdminModelRooms();
  const register = useRegisterModelRoom();
  const overwrite = useOverwriteModelRoom();
  const pending = register.isPending || overwrite.isPending;
  const failed = register.isError || overwrite.isError;

  const [mode, setMode] = useState<"new" | "overwrite">("new");
  const [name, setName] = useState("");
  const [pyeong, setPyeong] = useState("");
  const [tagText, setTagText] = useState("");
  const [description, setDescription] = useState("");
  const [targetId, setTargetId] = useState("");

  const tags = parseTags(tagText);
  const pyeongValue = Number(pyeong);
  const valid =
    room.furniture.length > 0 &&
    (mode === "overwrite"
      ? targetId !== ""
      : name.trim() !== "" &&
        Number.isInteger(pyeongValue) &&
        pyeongValue >= 1 &&
        pyeongValue <= 100 &&
        tags !== null);

  const submit = () => {
    if (!valid || pending) return;
    const opts = {
      onSuccess: () => {
        onClose();
        showToast({ message: "모델룸에 등록했어요" });
      },
    };
    if (mode === "overwrite") overwrite.mutate({ id: targetId, room }, opts);
    else
      register.mutate(
        {
          input: {
            name,
            pyeong: pyeongValue,
            tags: tags ?? [],
            description,
          },
          room,
        },
        opts,
      );
  };

  return (
    <Modal
      title="모델룸으로 등록"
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
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 pt-4">
          <div role="group" aria-label="등록 방식" className="flex gap-2">
            <Chip on={mode === "new"} onClick={() => setMode("new")}>
              새로 등록
            </Chip>
            <Chip
              on={mode === "overwrite"}
              onClick={() => setMode("overwrite")}
            >
              기존 모델룸 덮어쓰기
            </Chip>
          </div>
          {mode === "overwrite" ? (
            <Field label="덮어쓸 모델룸" plain>
              <Select
                ariaLabel="덮어쓸 모델룸"
                fullWidth
                value={targetId}
                placeholder={models.isPending ? "불러오는 중" : "선택"}
                options={(models.data ?? []).map((m) => ({
                  value: m.id,
                  label: `${m.pyeong}평 ${m.name}${m.published ? "" : " (비공개)"}`,
                }))}
                onChange={setTargetId}
              />
            </Field>
          ) : (
            <>
              <Field label="이름">
                <input
                  value={name}
                  maxLength={MODEL_ROOM_LIMITS.name}
                  onChange={(e) => setName(e.target.value)}
                  className={`${FIELD} h-11`}
                />
              </Field>
              <Field label="평형">
                <input
                  inputMode="numeric"
                  value={pyeong}
                  onChange={(e) => setPyeong(e.target.value)}
                  className={`${FIELD} h-11 tabular-nums`}
                />
              </Field>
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
            </>
          )}
          {room.furniture.length === 0 && (
            <p className="text-sm text-ink-muted">가구를 놓은 뒤 등록해요</p>
          )}
        </div>
        {failed && (
          <p role="alert" className="px-6 pt-2 text-sm text-danger">
            등록하지 못했어요. 입력을 확인해 주세요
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
            등록
          </button>
        </ModalActions>
      </form>
    </Modal>
  );
}
