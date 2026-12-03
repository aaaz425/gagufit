import { describe, expect, it, vi } from "vitest";
import { listReports } from "./admin";
import type { ApiClient } from "./client";

describe("listReports", () => {
  it("DB 열을 화면용으로 바꾸고 신고 수를 숫자로 만듦", async () => {
    const rpc = vi.fn(() =>
      Promise.resolve({
        data: [
          {
            kind: "post",
            id: "p1",
            post_id: "p1",
            excerpt: "제목",
            hidden: true,
            report_count: "5",
            last_reported_at: "t",
          },
        ],
        error: null,
      }),
    );
    expect(await listReports({ rpc } as unknown as ApiClient)).toEqual([
      {
        kind: "post",
        id: "p1",
        postId: "p1",
        excerpt: "제목",
        hidden: true,
        reportCount: 5,
        lastReportedAt: "t",
      },
    ]);
  });

  it("권한 오류는 그대로 던짐", async () => {
    const error = { code: "42501" };
    const rpc = vi.fn(() => Promise.resolve({ data: null, error }));
    await expect(listReports({ rpc } as unknown as ApiClient)).rejects.toBe(
      error,
    );
  });
});
