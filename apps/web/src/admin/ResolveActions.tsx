"use client";

import {
  useResolveReported,
  type ReportKind,
  type Resolution,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { BUTTON_DANGER, Modal, ModalActions, ModalCancel } from "@/rooms/Modal";
import { KIND_LABEL } from "./ReportBadges";
import { TEXT_BUTTON } from "./table";

/** 유지·삭제 버튼 - 이미 그 결과로 처리돼 있으면 눌러도 바뀔 게 없어 비활성, 삭제는 확인을 거침 */
export function ResolveActions({
  kind,
  id,
  resolution,
}: {
  kind: ReportKind;
  id: string;
  resolution: Resolution | null;
}) {
  const resolve = useResolveReported();
  const [confirming, setConfirming] = useState(false);
  const pending = resolve.isPending;

  return (
    <>
      <button
        type="button"
        disabled={pending || resolution === "keep"}
        onClick={() => resolve.mutate({ kind, id, resolution: "keep" })}
        className={`${TEXT_BUTTON} bg-primary-soft text-primary enabled:hover:bg-primary enabled:hover:text-white disabled:bg-surface disabled:text-ink-subtle`}
      >
        유지
      </button>
      <button
        type="button"
        disabled={pending || resolution === "remove"}
        onClick={() => setConfirming(true)}
        className={`${TEXT_BUTTON} ml-1 text-danger enabled:hover:bg-danger-soft disabled:text-ink-subtle`}
      >
        삭제
      </button>
      {resolve.isError && !confirming && (
        <span role="alert" className="ml-2 text-xs text-danger">
          처리하지 못했어요
        </span>
      )}
      {confirming && (
        <Modal
          title={`${KIND_LABEL[kind]} 삭제`}
          onClose={() => {
            resolve.reset();
            setConfirming(false);
          }}
          locked={pending}
        >
          <p className="px-6 pt-2 text-sm text-ink-muted">
            사용자에게 보이지 않아요. 유지로 되돌릴 수 있어요
          </p>
          {resolve.isError && (
            <p role="alert" className="px-6 pt-2 text-sm text-danger">
              처리하지 못했어요. 다시 시도해 주세요
            </p>
          )}
          <ModalActions>
            <ModalCancel disabled={pending} />
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                resolve.mutate(
                  { kind, id, resolution: "remove" },
                  { onSuccess: () => setConfirming(false) },
                )
              }
              className={`${BUTTON_DANGER} gap-2`}
            >
              {pending && (
                <LoaderCircle size={16} className="animate-spin" aria-hidden />
              )}
              삭제
            </button>
          </ModalActions>
        </Modal>
      )}
    </>
  );
}
