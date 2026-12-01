import { beforeEach, describe, expect, it, vi } from "vitest";
import { markWithdrawn, takeWithdrawn } from "./withdrawn";

describe("withdrawn", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    });
  });

  it("표시가 없으면 null", () => {
    expect(takeWithdrawn()).toBeNull();
  });

  it("한 번 읽으면 지워짐", () => {
    markWithdrawn();
    expect(takeWithdrawn()).toEqual({ unlinkFailed: null });
    expect(takeWithdrawn()).toBeNull();
  });

  it("연결 끊기 실패 provider 보존", () => {
    markWithdrawn("kakao");
    expect(takeWithdrawn()).toEqual({ unlinkFailed: "kakao" });
  });
});
