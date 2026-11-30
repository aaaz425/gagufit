import { describe, expect, it } from "vitest";
import { safeNext } from "./redirect";

describe("safeNext", () => {
  it("앱 안 경로는 그대로", () => {
    expect(safeNext("/rooms?new=1")).toBe("/rooms?new=1");
  });

  it.each([
    null,
    "",
    "rooms",
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
  ])("바깥으로 나가는 값은 홈으로: %j", (next) => {
    expect(safeNext(next)).toBe("/");
  });
});
