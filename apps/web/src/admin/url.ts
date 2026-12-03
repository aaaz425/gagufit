// 관리자 화면의 필터·쪽은 URL 쿼리로 둠 - 새로고침·뒤로 가기에도 유지

/** 현재 쿼리에 바꿀 값을 합친 주소 - null·빈 값은 지움 */
export function adminHref(
  current: URLSearchParams,
  updates: Record<string, string | null>,
): string {
  const params = new URLSearchParams(current);
  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/admin?${qs}` : "/admin";
}

/** 1 이상 정수만, 아니면 1 - 터무니없이 큰 값도 1 */
export function parsePage(value: string | null): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 100000 ? n : 1;
}

/** 허용한 값이면 그 값, 아니면 undefined */
export function oneOf<T extends string>(
  value: string | null,
  allowed: readonly T[],
): T | undefined {
  return allowed.find((a) => a === value);
}
