"use client";

import { history } from "@gagufit/core";
import {
  ChevronLeft,
  CloudAlert,
  LoaderCircle,
  Redo2,
  Settings,
  TriangleAlert,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { usePresence } from "@/motion";
import { strongestTone, warningBadgeLabel } from "./labels";
import { QuoteButton } from "./QuotePanel";
import { MODEL_ROOMS_ADMIN_HREF, useIsModelEditor } from "./source";
import { SettingsPopover } from "./SettingsPopover";
import { ShareButton } from "./ShareControl";
import {
  currentRoom,
  useEditor,
  useRoom,
  warningsOf,
  type SaveStatus,
} from "./store";
import { isWebGLAvailable } from "./webgl";
import { IconButton, Segment } from "./ui";

const NAME_MAX = 20;

export function TopBar({
  roomId,
  compact,
}: {
  roomId: string;
  compact: boolean;
}) {
  const room = useRoom();
  const canUndo = useEditor((s) => history.canUndo(s.history));
  const canRedo = useEditor((s) => history.canRedo(s.history));
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const warnings = warningsOf(room);
  const model = useIsModelEditor();

  return (
    <header
      className={`flex shrink-0 items-center border-b border-border bg-canvas ${
        compact ? "h-13 gap-0 px-1" : "h-15 gap-3 px-4"
      }`}
    >
      <Link
        href={model ? MODEL_ROOMS_ADMIN_HREF : "/rooms"}
        aria-label={model ? "모델룸 관리로" : "마이룸으로"}
        title={model ? "모델룸 관리로" : "마이룸으로"}
        className="flex size-11 shrink-0 items-center justify-center rounded-sm text-ink hover:bg-surface"
      >
        <ChevronLeft size={compact ? 22 : 20} />
      </Link>
      {model ? (
        <span className="h-11 min-w-0 truncate px-1 text-base leading-11 font-bold text-ink">
          {room.name}
        </span>
      ) : (
        <RoomName />
      )}
      <SaveState compact={compact} />
      <div className="flex items-center">
        <IconButton
          label="실행 취소"
          onClick={undo}
          disabled={!canUndo}
          size={compact ? 44 : 40}
        >
          <Undo2 size={20} />
        </IconButton>
        <IconButton
          label="다시 실행"
          onClick={redo}
          disabled={!canRedo}
          size={compact ? 44 : 40}
        >
          <Redo2 size={20} />
        </IconButton>
      </div>
      {/* 모바일은 견적 알약에 합쳐 시각 배지가 없어 안내만 남김 */}
      {compact && (
        <span role="status" className="sr-only">
          {warnings.length > 0 && warningBadgeLabel(warnings)}
        </span>
      )}
      {/* 배지가 생기고 없어져도 옆 버튼이 밀리지 않게 데스크톱은 자리 고정 - 모바일은 견적 알약에 합침 */}
      {!compact && (
        <span role="status" className="flex w-26 shrink-0">
          {warnings.length > 0 && (
            <span
              aria-label={warningBadgeLabel(warnings)}
              className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap tabular-nums ${
                strongestTone(warnings) === "danger"
                  ? "bg-danger-soft text-danger"
                  : "bg-caution-soft text-caution"
              }`}
            >
              <TriangleAlert size={14} aria-hidden />
              {warningBadgeLabel(warnings)}
            </span>
          )}
        </span>
      )}
      {!model && <QuoteButton compact={compact} warnings={warnings} />}
      {!compact && <ViewSwitch />}
      {!model && <ShareButton roomId={roomId} compact={compact} />}
      <SettingsButton compact={compact} />
    </header>
  );
}

const SAVE_LABELS: Record<SaveStatus, string> = {
  saved: "저장됨",
  unsaved: "저장 중",
  saving: "저장 중",
  failed: "저장 실패",
};

function SaveState({ compact }: { compact: boolean }) {
  const status = useEditor((s) => s.saveStatus);
  // 모바일은 이름 자리가 좁아 실패일 때만 아이콘, 나머지는 스크린 리더용
  if (compact) {
    return (
      <span role="status" className="flex min-w-0 flex-1 items-center">
        {status === "failed" && (
          <CloudAlert size={18} aria-hidden className="mx-1 text-danger" />
        )}
        <span className="sr-only">{SAVE_LABELS[status]}</span>
      </span>
    );
  }
  return (
    <span
      role="status"
      className={`min-w-0 flex-1 truncate text-xs ${
        status === "failed" ? "font-semibold text-danger" : "text-ink-muted"
      }`}
    >
      {(status === "unsaved" || status === "saving") && (
        <LoaderCircle
          size={12}
          aria-hidden
          className="mr-1 inline animate-spin align-[-2px]"
        />
      )}
      {status === "failed" ? "저장 실패 - 다시 시도 중" : SAVE_LABELS[status]}
    </span>
  );
}

const noSubscribe = () => () => {};

export function ViewSwitch() {
  const view = useEditor((s) => s.view);
  const setView = useEditor((s) => s.setView);
  const showToast = useEditor((s) => s.showToast);
  // 서버·hydration 중에는 false로 그리고 바로 실제 값으로
  const webgl = useSyncExternalStore(
    noSubscribe,
    isWebGLAvailable,
    () => false,
  );
  return (
    <Segment
      toggle
      label={view === "2d" ? "3D로 보기" : "2D로 보기"}
      value={view}
      onChange={(next) => {
        if (next === "3d" && !webgl) {
          showToast({
            message: "이 브라우저에서는 3D를 쓸 수 없어 2D로 보여드려요",
            tone: "warning",
          });
          return;
        }
        setView(next);
      }}
      options={[
        { value: "2d", label: "2D" },
        { value: "3d", label: "3D", unavailable: !webgl },
      ]}
    />
  );
}

export function SettingsButton({ compact }: { compact: boolean }) {
  const [open, setOpen] = useState(false);
  const { mounted, exiting } = usePresence(open);
  return (
    <div className="relative">
      <IconButton
        label="설정"
        expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Settings size={compact ? 22 : 20} />
      </IconButton>
      {mounted && (
        <SettingsPopover exiting={exiting} onClose={() => setOpen(false)} />
      )}
    </div>
  );
}

/** 바로 입력 - Enter·바깥 누르면 저장, Esc 취소, 빈 이름은 이전 이름 */
function RoomName() {
  const room = useRoom();
  const update = useEditor((s) => s.update);
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);

  const save = () => {
    if (draft === null) return;
    const name = draft.trim();
    setDraft(null);
    if (name && name !== room.name) update({ ...currentRoom(), name });
  };

  if (draft === null) {
    return (
      <button
        type="button"
        onClick={() => setDraft(room.name)}
        title="방 이름 바꾸기"
        className="h-11 min-w-0 truncate rounded-sm px-1 text-left text-base font-bold text-ink hover:bg-surface"
      >
        {room.name}
      </button>
    );
  }
  return (
    <input
      autoFocus
      aria-label="방 이름"
      maxLength={NAME_MAX}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => {
        if (cancelled.current) cancelled.current = false;
        else save();
      }}
      onKeyDown={(e) => {
        // 저장은 blur 한 곳에서만
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          cancelled.current = true;
          e.currentTarget.blur();
          setDraft(null);
        }
      }}
      className="h-10 w-full max-w-60 min-w-0 rounded-sm border-2 border-primary bg-canvas px-2 text-base font-bold text-ink outline-none"
    />
  );
}
