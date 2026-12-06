"use client";

import { useAccount } from "@gagufit/api";
import { LoginModal } from "@/auth/LoginModal";
import { ComposeModal } from "@/community/ComposeModal";
import { useEditor } from "./store";

/** 편집기에서 연 쇼룸 올리기 모달 - 서버 방 기준이라 자동 저장이 끝난 뒤에 입력으로 넘어감 */
export function ComposeHost({ roomId }: { roomId: string }) {
  const composing = useEditor((s) => s.composing);
  const status = useEditor((s) => s.saveStatus);
  const setComposing = useEditor((s) => s.setComposing);
  const account = useAccount();
  if (!composing || !account.data) return null;
  const close = () => setComposing(false);
  if (account.data.isAnonymous) return <LoginModal onClose={close} />;
  return (
    <ComposeModal
      roomId={roomId}
      blocked={
        status === "saved"
          ? undefined
          : status === "failed"
            ? "failed"
            : "saving"
      }
      onClose={close}
    />
  );
}
