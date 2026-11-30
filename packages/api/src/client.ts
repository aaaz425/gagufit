import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type ApiClient = SupabaseClient;

// 환경변수 읽기는 앱 몫
// OAuth 코드 교환은 콜백 화면이 직접 호출하므로 URL 자동 감지는 끔
export function createApiClient(url: string, key: string): ApiClient {
  return createClient(url, key, {
    auth: { flowType: "pkce", detectSessionInUrl: false },
  });
}
