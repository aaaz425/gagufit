"use client";

import { Component, type ReactNode } from "react";
import { useEditor } from "../store";

/** 3D가 깨져도(WebGL 미지원·렌더 오류) 편집기·2D는 유지 */
export class Canvas3DBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    useEditor
      .getState()
      .showToast({ message: "3D를 표시할 수 없어요", tone: "error" });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-base text-ink-muted">3D를 표시할 수 없어요</p>
        <button
          type="button"
          onClick={() => this.setState({ failed: false })}
          className="flex h-11 items-center rounded-sm border border-border bg-canvas px-6 text-base font-semibold text-ink hover:bg-surface"
        >
          다시 시도
        </button>
      </div>
    );
  }
}
