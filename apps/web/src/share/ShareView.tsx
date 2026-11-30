"use client";

import { useProducts, useSharedRoomQuery } from "@gagufit/api";
import { CloudOff, LinkIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EditorLayout } from "@/editor/Editor";
import { EditorLoading } from "@/editor/EditorLoading";
import { useEditor } from "@/editor/store";
import { SiteShell } from "@/site/SiteShell";

/** 공유 링크로 연 방 - 로그인 없이, 편집기 화면을 읽기 전용으로 */
export function ShareView({ token }: { token: string }) {
  const load = useEditor((s) => s.load);
  const query = useSharedRoomQuery(token);
  // 상품 참고가·링크 카드용 - 방과 동시에 요청
  useProducts();
  const [ready, setReady] = useState(false);

  const record = query.data;
  // 캐시된 이전 값이 아니라 새로 받은 값으로 열기
  const fresh = query.isSuccess && !query.isFetching;
  useEffect(() => {
    if (ready || !fresh || !record) return;
    load(record.room, true);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 불러온 방을 스토어에 옮긴 뒤 화면을 여는 신호
    setReady(true);
  }, [ready, fresh, record, load]);

  if (ready) return <EditorLayout roomId={null} />;
  if (query.isError) return <LoadError onRetry={() => query.refetch()} />;
  if (fresh && record === null) return <ShareGone />;
  return <EditorLoading />;
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-3 bg-surface px-4 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-canvas text-ink-muted shadow-raised">
        <CloudOff size={28} aria-hidden />
      </span>
      <h1 className="text-lg font-bold text-ink">방을 불러오지 못했어요</h1>
      <p className="max-w-[300px] text-sm text-ink-muted">
        인터넷 연결을 확인하고 다시 시도해 주세요
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="h-11 rounded-sm bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
      >
        다시 시도
      </button>
    </main>
  );
}

/** 꺼졌거나 없는 링크 - 없는 페이지 화면과 같은 모양 */
function ShareGone() {
  return (
    <SiteShell>
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-surface text-ink-muted">
          <LinkIcon size={28} aria-hidden />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold md:text-[28px]">
            열 수 없는 공유 링크예요
          </h1>
          <p className="text-base text-ink-muted">
            공유가 꺼졌거나 주소가 잘못됐어요
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/rooms?new=1"
            className="flex h-11 items-center rounded-sm bg-primary px-6 text-base font-semibold text-white hover:bg-primary-hover"
          >
            나도 방 만들기
          </Link>
          <Link
            href="/"
            className="flex h-11 items-center rounded-sm border border-border bg-canvas px-6 text-base font-semibold text-ink hover:bg-surface"
          >
            처음으로
          </Link>
        </div>
      </main>
    </SiteShell>
  );
}
