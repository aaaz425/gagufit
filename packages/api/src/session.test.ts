import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "./client";
import { ensureSession, withSession } from "./session";

function fakeClient(hasSession: boolean, userError: object | null = null) {
  const signInAnonymously = vi.fn(async () => ({ error: null }));
  const signOut = vi.fn(async () => {
    hasSession = false;
    return { error: null };
  });
  const getUser = vi.fn(async () => ({ error: userError }));
  const client = {
    auth: {
      getSession: async () => ({ data: { session: hasSession ? {} : null } }),
      getUser,
      signInAnonymously,
      signOut,
    },
  } as unknown as ApiClient;
  return { client, signInAnonymously, signOut, getUser };
}

const fkError = { code: "23503" };
const gone = { code: "user_not_found" };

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
});

describe("withSession", () => {
  it("성공하면 서버 확인 없이 한 번만 실행", async () => {
    const { client, getUser } = fakeClient(true);
    const run = vi.fn(async () => "ok");
    expect(await withSession(client, run)).toBe("ok");
    expect(run).toHaveBeenCalledTimes(1);
    expect(getUser).not.toHaveBeenCalled();
  });

  it("계정이 지워졌으면 이 기기 세션만 지우고 새 익명 세션으로 한 번 재시도", async () => {
    const { client, signOut, signInAnonymously } = fakeClient(true, gone);
    const run = vi.fn().mockRejectedValueOnce(fkError).mockResolvedValue("ok");
    expect(await withSession(client, run)).toBe("ok");
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("세션 없음 오류도 복구", async () => {
    const { client } = fakeClient(true, { name: "AuthSessionMissingError" });
    const run = vi.fn().mockRejectedValueOnce(fkError).mockResolvedValue("ok");
    expect(await withSession(client, run)).toBe("ok");
  });

  it("외래키 오류여도 계정이 있으면 세션을 유지하고 그대로 실패", async () => {
    const { client, signOut } = fakeClient(true);
    const run = vi.fn().mockRejectedValue(fkError);
    await expect(withSession(client, run)).rejects.toBe(fkError);
    expect(signOut).not.toHaveBeenCalled();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("다른 오류는 확인 없이 그대로 실패", async () => {
    const { client, getUser } = fakeClient(true, gone);
    const run = vi.fn().mockRejectedValue({ code: "42501" });
    await expect(withSession(client, run)).rejects.toEqual({ code: "42501" });
    expect(getUser).not.toHaveBeenCalled();
  });

  it("재시도도 실패하면 더 시도하지 않음", async () => {
    const { client } = fakeClient(true, gone);
    const run = vi.fn().mockRejectedValue(fkError);
    await expect(withSession(client, run)).rejects.toBe(fkError);
    expect(run).toHaveBeenCalledTimes(2);
  });
});
