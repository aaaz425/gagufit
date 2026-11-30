import { afterEach, describe, expect, it, vi } from "vitest";
import { completeSignIn, isAuthProvider, signInWithProvider } from "./auth";
import type { ApiClient } from "./client";
import { claimRoomHandoff, pendingHandoffCount } from "./handoff";

function fakeClient(user: { is_anonymous: boolean } | null, ownRooms = 0) {
  const auth = {
    getSession: async () => ({ data: { session: user ? { user } : null } }),
    exchangeCodeForSession: async () => ({ error: null }),
    linkIdentity: vi.fn(async () => ({ error: null })),
    signInWithOAuth: vi.fn(async () => ({ error: null })),
  };
  const rpc = vi.fn(async (name: string) => ({
    data: name === "issue_room_handoff" ? "tok" : ownRooms,
    error: null,
  }));
  const from = () => ({
    select: async () => ({ count: ownRooms, error: null }),
  });
  return { client: { auth, rpc, from } as unknown as ApiClient, auth, rpc };
}

function stubLocalStorage() {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  });
}

const redirectTo = "http://x/auth/callback";

afterEach(() => vi.unstubAllGlobals());

describe("signInWithProvider", () => {
  it("익명 방이 있으면 넘기기 토큰을 보관하고 새로 로그인 - 연결하지 않음", async () => {
    stubLocalStorage();
    const { client, auth, rpc } = fakeClient({ is_anonymous: true }, 2);
    await signInWithProvider(client, "kakao", { redirectTo });
    expect(rpc).toHaveBeenCalledWith("issue_room_handoff");
    expect(auth.signInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "custom:kakao" }),
    );
    expect(auth.linkIdentity).not.toHaveBeenCalled();
  });

  it("익명 방이 없으면 토큰 없이 로그인", async () => {
    stubLocalStorage();
    const { client, rpc } = fakeClient({ is_anonymous: true }, 0);
    await signInWithProvider(client, "google", { redirectTo });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("handoff", () => {
  it("로그인 뒤 물을 방 개수를 돌려주고, 연동하면 토큰을 한 번만 씀", async () => {
    stubLocalStorage();
    const anon = fakeClient({ is_anonymous: true }, 3);
    await signInWithProvider(anon.client, "kakao", { redirectTo });

    const user = fakeClient({ is_anonymous: false }, 0);
    expect(await completeSignIn(user.client, "code")).toBe(3);
    await claimRoomHandoff(user.client);
    await claimRoomHandoff(user.client);
    expect(user.rpc).toHaveBeenCalledTimes(1);
    expect(user.rpc).toHaveBeenCalledWith("claim_room_handoff", {
      p_token: "tok",
    });
    expect(pendingHandoffCount()).toBe(0);
  });

  it("새 익명 세션에 방이 없으면 고르지 않은 이전 토큰을 유지", async () => {
    stubLocalStorage();
    await signInWithProvider(
      fakeClient({ is_anonymous: true }, 2).client,
      "kakao",
      { redirectTo },
    );
    await signInWithProvider(
      fakeClient({ is_anonymous: true }, 0).client,
      "kakao",
      { redirectTo },
    );
    expect(pendingHandoffCount()).toBe(2);
  });
});

describe("isAuthProvider", () => {
  it("알려진 수단만 통과", () => {
    expect(isAuthProvider("kakao")).toBe(true);
    expect(isAuthProvider("toString")).toBe(false);
  });
});
