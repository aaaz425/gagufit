import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "./client";
import { createInquiry } from "./inquiries";

function fake(error: unknown = null) {
  const insert = vi.fn(() => Promise.resolve({ error }));
  const client = {
    from: () => ({ insert }),
  } as unknown as ApiClient;
  return { client, insert };
}

describe("createInquiry", () => {
  it("본문을 다듬고, 가구 요청이 아니면 링크를 버림", async () => {
    const { client, insert } = fake();
    await createInquiry(client, {
      kind: "other",
      body: "  안녕  ",
      url: "https://example.com",
    });
    expect(insert).toHaveBeenCalledWith({
      kind: "other",
      body: "안녕",
      url: null,
    });
  });

  it("http(s)가 아닌 링크는 거부", async () => {
    const { client, insert } = fake();
    await expect(
      createInquiry(client, {
        kind: "furniture",
        body: "x",
        url: "javascript:alert(1)",
      }),
    ).rejects.toMatchObject({ kind: "invalid" });
    expect(insert).not.toHaveBeenCalled();
  });

  it("도배 제한을 구분함", async () => {
    const { client } = fake({ message: "rate_limited" });
    await expect(
      createInquiry(client, { kind: "other", body: "x" }),
    ).rejects.toMatchObject({ kind: "rate-limited" });
  });
});
