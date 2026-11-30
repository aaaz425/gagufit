import { afterEach, describe, expect, it, vi } from "vitest";
import { isAuthProvider, signInWithProvider, unlinkProvider } from "./auth";
import type { ApiClient } from "./client";
import { claimStoredRoomHandoff } from "./handoff";

function fakeClient(user: { is_anonymous: boolean } | null) {
  const auth = {
    getSession: async () => ({ data: { session: user ? { user } : null } }),
    linkIdentity: vi.fn(async () => ({ error: null })),
    signInWithOAuth: vi.fn(async () => ({ error: null })),
    getUserIdentities: vi.fn(),
    unlinkIdentity: vi.fn(async () => ({ error: null })),
  };
  return { client: { auth } as unknown as ApiClient, auth };
}

const redirectTo = "http://x/auth/callback";

describe("signInWithProvider", () => {
  it("익명 세션이면 연결해서 방을 유지", async () => {
    const { client, auth } = fakeClient({ is_anonymous: true });
    await signInWithProvider(client, "kakao", { redirectTo });
    expect(auth.linkIdentity).toHaveBeenCalled();
    expect(auth.signInWithOAuth).not.toHaveBeenCalled();
  });

  it("세션이 없거나 전환을 고르면 새 로그인", async () => {
    const none = fakeClient(null);
    await signInWithProvider(none.client, "google", { redirectTo });
    expect(none.auth.signInWithOAuth).toHaveBeenCalled();

    const anon = fakeClient({ is_anonymous: true });
    await signInWithProvider(anon.client, "google", {
      redirectTo,
      existing: true,
    });
    expect(anon.auth.signInWithOAuth).toHaveBeenCalled();
    expect(anon.auth.linkIdentity).not.toHaveBeenCalled();
  });
});

describe("unlinkProvider", () => {
  it("남은 수단이 하나면 막음", async () => {
    const { client, auth } = fakeClient({ is_anonymous: false });
    auth.getUserIdentities.mockResolvedValue({
      data: { identities: [{ provider: "kakao" }] },
      error: null,
    });
    await expect(unlinkProvider(client, "kakao")).rejects.toThrow();
    expect(auth.unlinkIdentity).not.toHaveBeenCalled();
  });

  it("둘 이상이면 해제", async () => {
    const { client, auth } = fakeClient({ is_anonymous: false });
    auth.getUserIdentities.mockResolvedValue({
      data: { identities: [{ provider: "kakao" }, { provider: "google" }] },
      error: null,
    });
    await unlinkProvider(client, "google");
    expect(auth.unlinkIdentity).toHaveBeenCalledWith({ provider: "google" });
  });
});

describe("isAuthProvider", () => {
  it("알려진 수단만 통과", () => {
    expect(isAuthProvider("kakao")).toBe(true);
    expect(isAuthProvider("toString")).toBe(false);
  });
});

describe("claimStoredRoomHandoff", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("토큰은 한 번만 쓰고, 없으면 서버를 부르지 않음", async () => {
    const data = new Map([["gagufit:room-handoff", "tok"]]);
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      removeItem: (k: string) => data.delete(k),
    });
    const rpc = vi.fn(async () => ({ data: 2, error: null }));
    const client = { rpc } as unknown as ApiClient;
    expect(await claimStoredRoomHandoff(client)).toBe(2);
    expect(await claimStoredRoomHandoff(client)).toBe(0);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
