"use client";

import { COMMUNITY_LIMITS, type PostInput } from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { useState, type ReactNode } from "react";
import { BUTTON_PRIMARY } from "@/rooms/Modal";
import { Counter, FIELD } from "./shared";

/** 제목·설명 입력 - 올리기와 수정이 함께 씀 */
export function PostForm({
  initial,
  submitLabel,
  pending,
  error,
  onSubmit,
  extra,
}: {
  initial: PostInput;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  onSubmit: (input: PostInput) => void;
  /** 제출 버튼 왼쪽 자리 - 취소 버튼 등 */
  extra?: ReactNode;
}) {
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const t = title.trim().length;
  const d = description.trim().length;
  const valid =
    t >= COMMUNITY_LIMITS.title.min &&
    t <= COMMUNITY_LIMITS.title.max &&
    d <= COMMUNITY_LIMITS.description.max;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !pending) onSubmit({ title, description });
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-ink">제목</span>
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="예: 6평 원룸 화이트 우드 배치"
          className={`${FIELD} h-11`}
        />
        <span className="self-end">
          <Counter value={title} max={COMMUNITY_LIMITS.title.max} />
        </span>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-ink">
          설명 <span className="font-normal text-ink-muted">(선택)</span>
        </span>
        <textarea
          value={description}
          rows={5}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="이 방에서 신경 쓴 점을 적어 보세요"
          className={`${FIELD} resize-y py-2`}
        />
        <span className="self-end">
          <Counter value={description} max={COMMUNITY_LIMITS.description.max} />
        </span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {extra}
        <button
          type="submit"
          disabled={!valid || pending}
          className={`${BUTTON_PRIMARY} gap-2`}
        >
          {pending && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
