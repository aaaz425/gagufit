import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "./client";
import { ensureSession } from "./session";

function fakeClient(
  hasSession: boolean,
  userError: {
    code?: string;
    name?: string;
    __isAuthError?: boolean;
  } | null = null,
) {
  const signInAnonymously = vi.fn(async () => ({ error: null }));
  const signOut = vi.fn(async () => ({ error: null }));
  const client = {
    auth: {
      getUser: async () => ({ error: userError }),
      signOut,
      getSession: async () => ({ data: { session: hasSession ? {} : null } }),
      signInAnonymously,
    },
  } as unknown as ApiClient;
  return { client, signInAnonymously, signOut };
}

describe("ensureSession", () => {
  it("동시 호출해도 익명 로그인은 한 번", async () => {
    const { client, signInAnonymously } = fakeClient(false);
    await Promise.all([ensureSession(client), ensureSession(client)]);
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it("세션이 있으면 로그인하지 않음", async () => {
    const { client, signInAnonymously } = fakeClient(true);
    await ensureSession(client);
    expect(signInAnonymously).not.toHaveBeenCalled();
  });

  it("계정이 지워진 세션이면 이 기기 세션만 지우고 새 익명 세션", async () => {
    const { client, signInAnonymously, signOut } = fakeClient(true, {
      code: "user_not_found",
    });
    await ensureSession(client);
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it("다른 오류면 세션을 유지", async () => {
    const { client, signInAnonymously, signOut } = fakeClient(true, {
      code: "unexpected_failure",
    });
    await ensureSession(client);
    expect(signOut).not.toHaveBeenCalled();
    expect(signInAnonymously).not.toHaveBeenCalled();
  });

  it("세션이 이미 사라진 오류도 새 익명 세션", async () => {
    const { client, signInAnonymously } = fakeClient(true, {
      __isAuthError: true,
      name: "AuthSessionMissingError",
    });
    await ensureSession(client);
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
  });
});
