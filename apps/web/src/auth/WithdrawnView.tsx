"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PROVIDER_LABELS } from "./providers";
import { takeWithdrawn, type Withdrawn } from "./withdrawn";

/** 탈퇴 직후에만 보임 - 표시가 없으면 홈으로 */
export function WithdrawnView() {
  const router = useRouter();
  const [state, setState] = useState<Withdrawn | null>(null);
  // 개발 모드 effect 이중 실행에서 표시가 먼저 지워져도 첫 결과를 유지
  const taken = useRef<{ value: Withdrawn | null } | null>(null);

  useEffect(() => {
    taken.current ??= { value: takeWithdrawn() };
    const { value } = taken.current;
    if (value) setState(value);
    else router.replace("/");
  }, [router]);

  if (!state) return null;
  const label = state.unlinkFailed ? PROVIDER_LABELS[state.unlinkFailed] : null;
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-bold">탈퇴를 마쳤어요</h1>
        <p className="text-base text-ink-muted">
          계정과 저장한 방을 모두 삭제했어요
        </p>
        {label && (
          <p className="max-w-sm text-sm text-balance text-ink-muted">
            {label} 연결은 끊지 못했어요. {label} 계정 설정의 연결된 서비스에서
            직접 끊을 수 있어요
          </p>
        )}
      </div>
      <Link
        href="/"
        className="flex h-11 items-center rounded-sm bg-primary px-6 text-base font-semibold text-white hover:bg-primary-hover"
      >
        처음으로
      </Link>
    </main>
  );
}
