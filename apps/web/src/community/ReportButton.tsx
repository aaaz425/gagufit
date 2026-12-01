"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useEditor } from "@/editor/store";
import {
  BUTTON_PRIMARY,
  Modal,
  ModalActions,
  ModalCancel,
  useModalClose,
} from "@/rooms/Modal";
import { errorMessage, type useLoginGate } from "./shared";

/** 신고 버튼 - 누르면 확인 모달, 이미 신고했으면 모달 없이 안내, 글자는 늘 "신고" */
export function ReportButton({
  target,
  reported,
  gate,
  className,
  report,
}: {
  target: "글" | "댓글";
  reported: boolean;
  gate: ReturnType<typeof useLoginGate>;
  className: string;
  /** 성공하면 resolve, 실패하면 reject */
  report: () => Promise<unknown>;
}) {
  const showToast = useEditor((s) => s.showToast);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (!gate.pass()) return;
          if (reported) showToast({ message: "이미 신고했어요" });
          else setOpen(true);
        }}
        className={className}
      >
        신고
      </button>
      {open && (
        <Modal
          title={`이 ${target}을 신고할까요?`}
          onClose={() => setOpen(false)}
        >
          <ConfirmBody
            target={target}
            report={report}
            onDone={() => showToast({ message: "신고했어요" })}
          />
        </Modal>
      )}
    </>
  );
}

function ConfirmBody({
  target,
  report,
  onDone,
}: {
  target: string;
  report: () => Promise<unknown>;
  onDone: () => void;
}) {
  const close = useModalClose();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      await report();
      setPending(false);
      onDone();
      close();
    } catch (e) {
      setPending(false);
      setError(errorMessage(e, "신고하지 못했어요. 다시 시도해 주세요"));
    }
  };
  return (
    <>
      <p className="px-6 pt-2 text-sm text-ink-muted">
        서로 다른 5명이 신고하면 이 {target}은 다른 사람에게 보이지 않게 돼요
      </p>
      {error && (
        <p role="alert" className="px-6 pt-2 text-sm text-danger">
          {error}
        </p>
      )}
      <ModalActions>
        <ModalCancel disabled={pending} />
        <button
          type="button"
          disabled={pending}
          onClick={submit}
          className={`${BUTTON_PRIMARY} gap-2`}
        >
          {pending && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          신고
        </button>
      </ModalActions>
    </>
  );
}
