"use client";

import { useClaimRoomHandoff, useDiscardRoomHandoff } from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { useEditor } from "@/editor/store";
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  Modal,
  ModalActions,
} from "@/rooms/Modal";

// "다음에"를 고른 뒤 탭을 닫기 전까지 다시 묻지 않음 - 새 탭에서 마이룸 목록을 열면 다시 물음
const LATER_KEY = "gagufit:handoff-later";

export function handoffSnoozed(): boolean {
  try {
    return sessionStorage.getItem(LATER_KEY) === "1";
  } catch {
    return false;
  }
}

function snooze(): void {
  try {
    sessionStorage.setItem(LATER_KEY, "1");
  } catch {
    // 못 저장하면 다음에 목록을 열 때 다시 물음
  }
}

/** 로그인 뒤 이 기기 익명 방 처리 - 다음에 고르면 마이룸 목록에서 다시 물음 */
export function HandoffModal({
  count,
  onDone,
}: {
  count: number;
  onDone: () => void;
}) {
  const claim = useClaimRoomHandoff();
  const discard = useDiscardRoomHandoff();
  const busy = claim.isPending || discard.isPending;
  const showToast = useEditor((s) => s.showToast);

  function later() {
    snooze();
    onDone();
  }

  return (
    <Modal
      title={`이 기기 방 ${count}개를 어떻게 할까요?`}
      onClose={later}
      locked={busy}
    >
      <div className="flex flex-col gap-1 px-6 pt-2 text-sm text-ink-muted">
        <p>연동하면 계정에 저장되고, 폐기하면 바로 삭제돼요</p>
        {(claim.isError || discard.isError) && (
          <p role="alert" className="text-danger">
            처리하지 못했어요. 다시 시도해 주세요
          </p>
        )}
      </div>
      <ModalActions>
        <button
          type="button"
          disabled={busy}
          onClick={later}
          className={BUTTON_SECONDARY}
        >
          다음에
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            discard.mutate(undefined, {
              onSuccess: () => {
                showToast({ message: "이 기기 방을 지웠어요" });
                onDone();
              },
            })
          }
          className={`${BUTTON_SECONDARY} gap-2`}
        >
          {discard.isPending && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          폐기
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            claim.mutate(undefined, {
              onSuccess: (moved) => {
                if (moved > 0)
                  showToast({ message: `방 ${moved}개를 계정으로 옮겼어요` });
                onDone();
              },
            })
          }
          autoFocus
          className={`${BUTTON_PRIMARY} gap-2`}
        >
          {claim.isPending && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          연동
        </button>
      </ModalActions>
    </Modal>
  );
}
