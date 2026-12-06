import {
  createApiClient,
  getModelRoom,
  type ModelRoom,
} from "@gagufit/api/server";
import { cache } from "react";

// 서버 컴포넌트용 - 로그인 없이 읽고, 실패하면 없는 것으로 봄
export const loadModelRoom = cache(
  async (id: string): Promise<ModelRoom | null> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return null;
    try {
      return await getModelRoom(createApiClient(url, key), id);
    } catch {
      return null;
    }
  },
);
