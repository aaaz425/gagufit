"use client";

import {
  COMMUNITY_LIMITS,
  NICKNAME_PATTERN,
  useNickname,
  useUpdateNickname,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Counter, errorMessage, FIELD } from "@/community/shared";
import {
  BUTTON_PRIMARY,
  Modal,
  ModalActions,
  ModalCancel,
  useModalClose,
} from "@/rooms/Modal";

/** 설정 > 계정 - 커뮤니티에 표시되는 닉네임, 소셜 계정 이름·사진은 받지 않음 */
export function NicknameRow() {
  const nickname = useNickname(true);
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex min-h-14 items-center gap-3 border-b border-border py-2">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base font-medium">닉네임</span>
          <span className="truncate text-sm text-ink-muted">
            {nickname.data ?? " "}
          </span>
        </span>
        <button
          type="button"
          disabled={!nickname.data}
          onClick={() => setOpen(true)}
          className="flex h-11 shrink-0 items-center rounded-sm px-3 text-sm font-semibold text-primary hover:bg-surface disabled:text-ink-subtle disabled:hover:bg-transparent"
        >
          변경
        </button>
      </div>
      {open && nickname.data && (
        <NicknameModal current={nickname.data} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function NicknameModal({
  current,
  onClose,
}: {
  current: string;
  onClose: () => void;
}) {
  const update = useUpdateNickname();
  return (
    <Modal title="닉네임 변경" onClose={onClose} locked={update.isPending}>
      <NicknameForm current={current} update={update} />
    </Modal>
  );
}

function NicknameForm({
  current,
  update,
}: {
  current: string;
  update: ReturnType<typeof useUpdateNickname>;
}) {
  const close = useModalClose();
  const [value, setValue] = useState(current);
  const length = value.trim().length;
  const valid =
    length >= COMMUNITY_LIMITS.nickname.min &&
    length <= COMMUNITY_LIMITS.nickname.max &&
    NICKNAME_PATTERN.test(value.trim()) &&
    value.trim() !== current;
  const taken = update.data?.status === "taken";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || update.isPending) return;
        update.mutate(value, {
          onSuccess: (result) => {
            if (result.status === "saved") close();
          },
        });
      }}
    >
      <div className="flex flex-col gap-1.5 px-6 pt-4">
        <input
          aria-label="닉네임"
          autoFocus
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            update.reset();
          }}
          className={`${FIELD} h-11`}
        />
        <div className="flex items-start justify-between gap-3">
          <p role="alert" className="min-h-5 text-sm text-danger">
            {taken
              ? "이미 쓰는 이름이에요"
              : update.isError
                ? errorMessage(
                    update.error,
                    "바꾸지 못했어요. 다시 시도해 주세요",
                  )
                : ""}
          </p>
          <Counter value={value} max={COMMUNITY_LIMITS.nickname.max} />
        </div>
        <p className="text-xs text-ink-muted">
          {COMMUNITY_LIMITS.nickname.min}~{COMMUNITY_LIMITS.nickname.max}자,
          한글·영문·숫자만 쓸 수 있고 단어 사이 공백은 하나만 넣을 수 있어요.
          다른 사람과 겹치는 이름은 쓸 수 없어요
        </p>
      </div>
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
  );
}
