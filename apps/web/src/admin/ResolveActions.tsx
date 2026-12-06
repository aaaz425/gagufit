"use client";

import {
  useResolveReported,
  type ReportKind,
  type ReportStatus,
  type Resolution,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { ConfirmDeleteModal } from "@/community/shared";
import { useEditor } from "@/editor/store";
import { KIND_LABEL } from "./ReportBadges";
import { TEXT_BUTTON } from "./table";

/**
 * 유지·삭제 버튼 - 완료 상태에서 이미 그 결과면 바뀔 게 없어 비활성, 삭제는 확인을 거침
 * 유지 뒤 새 신고로 다시 대기·숨김이 되면 같은 결과로도 다시 처리할 수 있음
 */
export function ResolveActions({
  kind,
  id,
  status,
  resolution,
}: {
  kind: ReportKind;
  id: string;
  status: ReportStatus;
  resolution: Resolution | null;
}) {
  const resolve = useResolveReported();
  const showToast = useEditor((s) => s.showToast);
  const [confirming, setConfirming] = useState(false);
  const pending = resolve.isPending;
  const settled = (r: Resolution) => status === "done" && resolution === r;

  return (
    <>
      <button
        type="button"
        disabled={pending || settled("keep")}
        onClick={() =>
          resolve.mutate(
            { kind, id, resolution: "keep" },
            { onSuccess: () => showToast({ message: "유지했어요" }) },
          )
        }
        className={`${TEXT_BUTTON} inline-flex items-center gap-2 bg-primary-soft text-primary enabled:hover:bg-primary enabled:hover:text-white disabled:bg-surface disabled:text-ink-subtle`}
      >
        {pending && resolve.variables?.resolution === "keep" && (
          <LoaderCircle size={16} className="animate-spin" aria-hidden />
        )}
        유지
      </button>
      <button
        type="button"
        disabled={pending || settled("remove")}
        onClick={() => setConfirming(true)}
        className={`${TEXT_BUTTON} ml-1 text-danger enabled:hover:bg-danger-soft disabled:bg-surface disabled:text-ink-subtle`}
      >
        삭제
      </button>
      {resolve.isError && !confirming && (
        <span role="alert" className="ml-2 text-xs text-danger">
          처리하지 못했어요
        </span>
      )}
      {confirming && (
        <ConfirmDeleteModal
          title={`${KIND_LABEL[kind]} 삭제`}
          message="사용자에게 보이지 않아요. 유지로 되돌릴 수 있어요"
          pending={pending}
          error={resolve.isError}
          onConfirm={() =>
            resolve.mutate(
              { kind, id, resolution: "remove" },
              {
                onSuccess: () => {
                  setConfirming(false);
                  showToast({ message: "삭제했어요" });
                },
              },
            )
          }
          onClose={() => {
            resolve.reset();
            setConfirming(false);
          }}
        />
      )}
    </>
  );
}
