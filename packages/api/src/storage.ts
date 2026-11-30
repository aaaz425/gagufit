// api는 DOM 타입 없이 빌드 - 브라우저 저장소를 쓸 수 있을 때만 돌려줌
type KeyValue = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function browserStorage(kind: "local" | "session"): KeyValue | null {
  try {
    const g = globalThis as {
      localStorage?: KeyValue;
      sessionStorage?: KeyValue;
    };
    return (kind === "local" ? g.localStorage : g.sessionStorage) ?? null;
  } catch {
    return null;
  }
}
