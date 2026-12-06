"use client";

import {
  pendingHandoffCount,
  useAccount,
  useRooms,
  type RoomSummary,
} from "@gagufit/api";
import { CloudOff } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { exitDelay } from "@/motion";
import { HandoffModal, handoffSnoozed } from "@/auth/HandoffModal";
import { LoginModal } from "@/auth/LoginModal";
import { ANON_RETENTION_DAYS } from "@/site/constants";
import { PAGE_LIST } from "@/site/pageWidth";
import { useComposeModal } from "@/community/ComposeModal";
import { DeleteModal } from "./DeleteModal";
import { NewRoomCard, RoomCard } from "./RoomCard";
import { TemplateModal } from "./TemplateModal";

export function RoomList() {
  const rooms = useRooms();
  const account = useAccount();
  const compose = useComposeModal();
  const [loginOpen, setLoginOpen] = useState(false);
  // 로그인 뒤 "다음에"를 고른 이 기기 방 - 목록을 열 때마다 다시 물음
  const [handoffDone, setHandoffDone] = useState(false);
  const handoffCount =
    !handoffDone &&
    !handoffSnoozed() &&
    account.data &&
    !account.data.isAnonymous
      ? pendingHandoffCount()
      : 0;
  const [deleting, setDeleting] = useState<RoomSummary | null>(null);
  // 지운 카드를 퇴장 효과 동안만 제자리에 남김
  const [leaving, setLeaving] = useState<{
    summary: RoomSummary;
    index: number;
  } | null>(null);
  const [now] = useState(() => Date.now());
  const list = rooms.data;
  const cards = list?.map((summary) => ({ summary, exiting: false }));
  if (cards && leaving && !list?.some((r) => r.id === leaving.summary.id))
    cards.splice(leaving.index, 0, { summary: leaving.summary, exiting: true });

  return (
    <div className="flex flex-1 flex-col bg-surface">
      <main className={`${PAGE_LIST} flex flex-1 flex-col gap-4`}>
        <header className="flex flex-col gap-2 pb-2">
          <h1 className="text-2xl font-extrabold text-ink">마이룸</h1>
          <Link
            href="/model-rooms"
            className="-mt-2 flex h-11 w-fit items-center text-sm font-semibold text-primary hover:text-ink"
          >
            평형별 추천 배치 보기
          </Link>
          {!(account.data && !account.data.isAnonymous) && (
            <p className="text-sm text-balance text-ink-muted">
              로그인하지 않으면 방이 {ANON_RETENTION_DAYS}일 뒤 삭제될 수
              있어요.{" "}
              {account.data && (
                <button
                  type="button"
                  onClick={() => setLoginOpen(true)}
                  className="font-semibold text-primary hover:text-ink"
                >
                  로그인
                </button>
              )}
            </p>
          )}
        </header>

        {rooms.isError ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <CloudOff size={28} className="text-ink-muted" aria-hidden />
            <p className="text-sm text-ink-muted">
              방 목록을 불러오지 못했어요
            </p>
            <button
              type="button"
              onClick={() => rooms.refetch()}
              className="h-11 rounded-sm border border-border bg-canvas px-5 text-sm font-semibold text-ink hover:bg-surface"
            >
              다시 시도
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              <NewRoomCard />
              {!list && (
                <>
                  <Placeholder />
                  <Placeholder />
                </>
              )}
              {cards?.map(({ summary, exiting }) => (
                <RoomCard
                  key={summary.id}
                  summary={summary}
                  exiting={exiting}
                  now={now}
                  onDelete={() => setDeleting(summary)}
                  onShare={() => compose.open(summary.id)}
                />
              ))}
            </div>
          </>
        )}
      </main>

      <Suspense>
        <NewRoomModal />
      </Suspense>
      {compose.modal}
      {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} />}
      {handoffCount > 0 && (
        <HandoffModal
          count={handoffCount}
          onDone={() => setHandoffDone(true)}
        />
      )}
      {deleting && (
        <DeleteModal
          id={deleting.id}
          name={deleting.name}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setLeaving({
              summary: deleting,
              index: list?.findIndex((r) => r.id === deleting.id) ?? 0,
            });
            setTimeout(() => setLeaving(null), exitDelay());
          }}
        />
      )}
    </div>
  );
}

// useSearchParams는 정적 렌더를 막아서 이 부분만 분리
function NewRoomModal() {
  const router = useRouter();
  const open = useSearchParams().has("new");
  if (!open) return null;
  return (
    <TemplateModal
      onClose={() => router.replace("/rooms", { scroll: false })}
    />
  );
}

/** 불러오는 중 자리 */
function Placeholder() {
  return (
    <div
      aria-hidden
      className="flex flex-col gap-3 rounded-md bg-canvas p-3 shadow-raised"
    >
      <span className="aspect-4/3 rounded-sm bg-surface" />
      <span className="h-4 w-2/3 rounded-sm bg-surface" />
      <span className="h-3 w-1/3 rounded-sm bg-surface" />
    </div>
  );
}
