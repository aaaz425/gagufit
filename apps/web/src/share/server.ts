import { createApiClient, getSharedRoom } from "@gagufit/api/server";
import type { Room } from "@gagufit/core";
import { cache } from "react";

// 서버 컴포넌트·미리보기 이미지용 - 로그인 없이 읽고, 실패하면 없는 것으로 봄
export const loadSharedRoom = cache(
  async (token: string): Promise<Room | null> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return null;
    try {
      const record = await getSharedRoom(createApiClient(url, key), token);
      return record?.room ?? null;
    } catch {
      return null;
    }
  },
);
