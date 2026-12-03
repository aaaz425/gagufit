"use client";

import {
  INQUIRY_LIMITS,
  INQUIRY_URL_INPUT_MAX,
  normalizeInquiryUrl,
  useCreateInquiry,
  type InquiryKind,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Counter, FIELD, errorMessage } from "@/community/shared";
import { useEditor } from "@/editor/store";
import { Segment } from "@/editor/ui";
import {
  BUTTON_PRIMARY,
  Modal,
  ModalActions,
  ModalCancel,
  useModalClose,
} from "@/rooms/Modal";
import { INQUIRY_KIND_LABEL } from "./shared";

const KIND_OPTIONS = (["furniture", "other"] as const).map((value) => ({
  value,
  label: INQUIRY_KIND_LABEL[value],
}));

/** 문의 작성 - 로그인한 사용자만, 보내면 닫고 토스트 */
export function InquiryModal({
  initialKind = "other",
  onSent,
  onClose,
}: {
  initialKind?: InquiryKind;
  onSent?: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title="문의하기" onClose={onClose}>
      <Form initialKind={initialKind} onSent={onSent} />
    </Modal>
  );
}

function Form({
  initialKind,
  onSent,
}: {
  initialKind: InquiryKind;
  onSent?: () => void;
}) {
  const close = useModalClose();
  const showToast = useEditor((s) => s.showToast);
  const create = useCreateInquiry();
  const [kind, setKind] = useState(initialKind);
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("");
  // 입력 중에는 안 띄우고, 칸을 벗어나거나 보낼 때만
  const [urlChecked, setUrlChecked] = useState(false);
  const length = body.trim().length;
  const hasUrl = kind === "furniture" && url.trim() !== "";
  const badUrl = hasUrl && normalizeInquiryUrl(url) === null;
  const valid =
    length >= INQUIRY_LIMITS.body.min && length <= INQUIRY_LIMITS.body.max;
  const pending = create.isPending;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || pending) return;
        if (badUrl) {
          setUrlChecked(true);
          return;
        }
        create.mutate(
          { kind, body, url },
          {
            onSuccess: () => {
              close();
              onSent?.();
              showToast({ message: "문의를 보냈어요" });
            },
          },
        );
      }}
    >
      <div className="flex flex-col gap-4 px-6 pt-4">
        <Segment
          full
          label="문의 종류"
          value={kind}
          onChange={setKind}
          options={KIND_OPTIONS}
        />
        <label className="flex flex-col gap-1.5">
          <span className="sr-only">내용</span>
          <textarea
            value={body}
            rows={5}
            autoFocus
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              kind === "furniture"
                ? "찾는 가구의 이름, 크기, 색상을 적어 주세요"
                : "궁금한 점을 적어 주세요"
            }
            className={`${FIELD} resize-none py-2`}
          />
          <span className="self-end">
            <Counter value={body} max={INQUIRY_LIMITS.body.max} />
          </span>
        </label>
        {kind === "furniture" && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-ink">
              상품 링크{" "}
              <span className="font-normal text-ink-muted">(선택)</span>
            </span>
            <input
              value={url}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              maxLength={INQUIRY_URL_INPUT_MAX}
              onChange={(e) => setUrl(e.target.value)}
              onBlur={() => setUrlChecked(true)}
              placeholder="https://www.coupang.com/..."
              className={`${FIELD} h-11`}
            />
            {urlChecked && badUrl && (
              <span role="alert" className="text-xs text-danger">
                올바른 링크를 넣어 주세요
              </span>
            )}
          </label>
        )}
        {create.isError && (
          <p role="alert" className="text-sm text-danger">
            {errorMessage(create.error, "보내지 못했어요. 다시 시도해 주세요")}
          </p>
        )}
      </div>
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
          보내기
        </button>
      </ModalActions>
    </form>
  );
}
