import { afterEach, describe, expect, it, vi } from "vitest";
import { completeSignIn, isAuthProvider, signInWithProvider } from "./auth";
import type { ApiClient } from "./client";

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

function stubSessionStorage() {
  const data = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  });
}

const redirectTo = "http://x/auth/callback";

afterEach(() => vi.unstubAllGlobals());

describe("signInWithProvider", () => {
  it("익명 방이 있으면 넘기기 토큰을 보관하고 새로 로그인 - 연결하지 않음", async () => {
    stubSessionStorage();
    const { client, auth, rpc } = fakeClient({ is_anonymous: true }, 2);
    await signInWithProvider(client, "kakao", { redirectTo });
    expect(rpc).toHaveBeenCalledWith("issue_room_handoff");
    expect(auth.signInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "custom:kakao" }),
    );
    expect(auth.linkIdentity).not.toHaveBeenCalled();
  });

  it("익명 방이 없으면 토큰 없이 로그인", async () => {
    stubSessionStorage();
    const { client, rpc } = fakeClient({ is_anonymous: true }, 0);
    await signInWithProvider(client, "google", { redirectTo });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("completeSignIn", () => {
  it("계정에 방이 없으면 바로 가져오고, 있으면 물을 개수를 돌려줌", async () => {
    stubSessionStorage();
    const before = fakeClient({ is_anonymous: true }, 3);
    await signInWithProvider(before.client, "kakao", { redirectTo });

    const empty = fakeClient({ is_anonymous: false }, 0);
    expect(await completeSignIn(empty.client, "code")).toBe(0);
    expect(empty.rpc).toHaveBeenCalledWith("claim_room_handoff", {
      p_token: "tok",
    });

    await signInWithProvider(before.client, "kakao", { redirectTo });
    const full = fakeClient({ is_anonymous: false }, 5);
    expect(await completeSignIn(full.client, "code")).toBe(3);
    expect(full.rpc).not.toHaveBeenCalled();
  });
});

describe("isAuthProvider", () => {
  it("알려진 수단만 통과", () => {
    expect(isAuthProvider("kakao")).toBe(true);
    expect(isAuthProvider("toString")).toBe(false);
  });
});
