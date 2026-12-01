"use client";

import type { Room } from "@gagufit/core";
import { useEffect, useState, type ReactNode } from "react";
import { EditorLayout, useIsDesktop } from "@/editor/Editor";
import { EditorLoading } from "@/editor/EditorLoading";
import { PlanCanvas } from "@/editor/plan/PlanCanvas";
import { useEditor } from "@/editor/store";
import { ViewSwitch } from "@/editor/TopBar";
import { View3D } from "@/editor/View3D";

/** 방을 읽기 전용 2D·3D로 보여 줌 - 공유 보기(화면 전체)와 게시글(상자 안)이 함께 씀 */
export function RoomViewer({
  room,
  embedded = false,
  action,
}: {
  room: Room;
  /** 상자 안에 넣는 모양 - 아니면 편집기 화면 전체 */
  embedded?: boolean;
  /** 상자 안 오른쪽 위에 띄울 버튼 - 보기 전환은 왼쪽 위 */
  action?: ReactNode;
}) {
  const load = useEditor((s) => s.load);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    load(room, true);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 불러온 방을 스토어에 옮긴 뒤 화면을 여는 신호
    setReady(true);
  }, [room, load]);

  if (!ready) return embedded ? <EmbeddedLoading /> : <EditorLoading />;
  return embedded ? (
    <EmbeddedView action={action} />
  ) : (
    <EditorLayout roomId={null} />
  );
}

// 캔버스 포커스 링이 상자 모서리와 같은 둥글기를 따르게
const BOX =
  "relative h-[min(60dvh,520px)] min-h-[320px] overflow-hidden rounded-md [&_[data-editor-canvas]]:rounded-md";

function EmbeddedLoading() {
  return <div aria-hidden className={`${BOX} bg-surface`} />;
}

function EmbeddedView({ action }: { action?: ReactNode }) {
  const desktop = useIsDesktop();
  const view = useEditor((s) => s.view);
  return (
    <div className={BOX}>
      {view === "2d" ? (
        <PlanCanvas compact={!desktop} embedded />
      ) : (
        <View3D compact={!desktop} embedded />
      )}
      {/* 캔버스(surface) 위에서도 토글 바탕이 보이게 편집기 상단 바처럼 canvas 바탕에 올림 */}
      <div className="absolute top-3 left-3 z-10 rounded-full bg-canvas shadow-raised">
        <ViewSwitch />
      </div>
      {action && <div className="absolute top-3 right-3 z-10">{action}</div>}
    </div>
  );
}
