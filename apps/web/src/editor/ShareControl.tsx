"use client";

import {
  useDisableShare,
  useEnableShare,
  useIsAdmin,
  useRoomShare,
} from "@gagufit/api";
import { Home, Link2, LoaderCircle, Share2, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePresence } from "@/motion";
import { copyText, KAKAO_KEY, preloadKakao, shareToKakao } from "@/share/kakao";
import { KakaoSymbol } from "@/share/KakaoSymbol";
import { useEditor, useRoom } from "./store";
import { IconButton } from "./ui";

const linkOf = (token: string) => `${location.origin}/share/${token}`;

/** 상단 바 공유 버튼 - 데스크톱은 아래 팝오버, 모바일은 바텀시트 */
export function ShareButton({
  roomId,
  compact,
}: {
  roomId: string;
  compact: boolean;
}) {
  const setSheet = useEditor((s) => s.setSheet);
  const sheetOpen = useEditor((s) => s.sheet === "share");
  const [popover, setPopover] = useState(false);
  const { mounted, exiting } = usePresence(popover);
  const open = compact ? sheetOpen : popover;
  return (
    <div className="relative">
      <IconButton
        label="공유"
        expanded={open}
        onClick={() =>
          compact ? setSheet(sheetOpen ? null : "share") : setPopover((v) => !v)
        }
      >
        <Share2 size={compact ? 22 : 20} />
      </IconButton>
      {!compact && mounted && (
        <SharePopover
          roomId={roomId}
          exiting={exiting}
          onClose={() => setPopover(false)}
        />
      )}
    </div>
  );
}

function SharePopover({
  roomId,
  exiting,
  onClose,
}: {
  roomId: string;
  exiting: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // 버튼까지 포함한 부모 기준 - 버튼 누름은 버튼이 처리
    const area = ref.current?.parentElement;
    const onPointer = (e: PointerEvent) => {
      if (area && !area.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="방 공유"
      data-exiting={exiting || undefined}
      className="motion-menu absolute top-full right-0 z-30 mt-1 flex w-[min(360px,calc(100vw-16px))] flex-col gap-3 rounded-md border border-border bg-canvas p-4 shadow-floating"
    >
      <ShareBody roomId={roomId} onClose={onClose} />
    </div>
  );
}

// 비활성 버튼의 툴팁
const EMPTY_HINT = "가구를 하나 이상 놓아야 해요";
const UNSAVED_HINT = "저장이 끝나면 할 수 있어요";

const ACTION =
  "flex h-11 w-full items-center justify-center gap-2 rounded-sm text-sm font-semibold disabled:cursor-not-allowed disabled:bg-surface disabled:text-ink-subtle disabled:hover:bg-surface";

/** 링크 복사·카카오톡 공유·끄기 - 링크는 처음 쓸 때 만들고 같은 방은 같은 링크 */
export function ShareBody({
  roomId,
  onClose,
}: {
  roomId: string;
  /** 등록 창을 열 때 시트·팝오버를 닫음 */
  onClose: () => void;
}) {
  const room = useRoom();
  const showToast = useEditor((s) => s.showToast);
  const share = useRoomShare(roomId);
  const enable = useEnableShare(roomId);
  const disable = useDisableShare(roomId);
  const [busy, setBusy] = useState<"copy" | "kakao" | null>(null);
  const token = share.data ?? null;
  const empty = room.furniture.length === 0;
  // 서버에 저장된 방으로 링크·글을 만들기 때문에 저장이 끝난 뒤에만
  const unsaved = useEditor((s) => s.saveStatus !== "saved");
  const admin = useIsAdmin().data === true;
  const setRegisterOpen = useEditor((s) => s.setRegisterOpen);
  const hint = empty ? EMPTY_HINT : unsaved ? UNSAVED_HINT : undefined;
  // 이미 켜진 링크는 그대로 쓰고, 새로 켜는 것만 막음
  const noShare = hint !== undefined && !token;
  useEffect(preloadKakao, []);

  const issue = async () => {
    const t = share.data ?? (await enable.mutateAsync());
    if (!t) throw new Error("share");
    return linkOf(t);
  };

  const copy = async () => {
    setBusy("copy");
    try {
      await copyText(issue());
      showToast({ message: "링크를 복사했어요" });
    } catch {
      showToast({ message: "링크를 복사하지 못했어요", tone: "error" });
    } finally {
      setBusy(null);
    }
  };
  const kakao = async () => {
    setBusy("kakao");
    try {
      await shareToKakao({ title: room.name, url: await issue() });
    } catch {
      showToast({ message: "카카오톡 공유를 열지 못했어요", tone: "error" });
    } finally {
      setBusy(null);
    }
  };
  const turnOff = () =>
    disable.mutate(undefined, {
      onSuccess: () => showToast({ message: "공유를 껐어요" }),
      onError: () =>
        showToast({ message: "공유를 끄지 못했어요", tone: "error" }),
    });

  return (
    <>
      <h2 className="text-base font-semibold text-ink">방 공유</h2>
      {token && (
        <input
          readOnly
          aria-label="공유 링크"
          value={linkOf(token)}
          onFocus={(e) => e.currentTarget.select()}
          className="h-11 w-full min-w-0 rounded-sm border border-border bg-surface px-3 text-base text-ink-muted"
        />
      )}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={busy !== null || share.isPending || noShare}
          onClick={copy}
          title={noShare ? hint : undefined}
          className={`${ACTION} bg-primary text-white hover:bg-primary-hover`}
        >
          {busy === "copy" ? (
            <LoaderCircle size={20} className="animate-spin" aria-hidden />
          ) : (
            <Link2 size={20} aria-hidden />
          )}
          링크 복사
        </button>
        {KAKAO_KEY && (
          <button
            type="button"
            disabled={busy !== null || share.isPending || noShare}
            onClick={kakao}
            title={noShare ? hint : undefined}
            className={`${ACTION} bg-[#FEE500] text-[#191919] hover:brightness-95`}
          >
            <KakaoSymbol />
            카카오톡으로 공유
          </button>
        )}
      </div>
      {hint ? (
        <span
          aria-disabled="true"
          title={hint}
          className={`${ACTION} bg-surface text-ink-subtle`}
        >
          <Upload size={20} aria-hidden />
          쇼룸에 올리기
        </span>
      ) : (
        <Link
          href={`/community/new?room=${roomId}`}
          className={`${ACTION} border border-border bg-canvas text-ink hover:bg-surface`}
        >
          <Upload size={20} aria-hidden />
          쇼룸에 올리기
        </Link>
      )}
      {admin && (
        <button
          type="button"
          onClick={() => {
            onClose();
            setRegisterOpen(true);
          }}
          className={`${ACTION} border border-border bg-canvas text-ink hover:bg-surface`}
        >
          <Home size={20} aria-hidden />
          모델룸으로 등록
        </button>
      )}
      {token && (
        <button
          type="button"
          disabled={disable.isPending}
          onClick={turnOff}
          className="h-11 w-full rounded-sm text-sm font-semibold text-danger hover:bg-danger-soft disabled:opacity-60"
        >
          공유 끄기
        </button>
      )}
    </>
  );
}
