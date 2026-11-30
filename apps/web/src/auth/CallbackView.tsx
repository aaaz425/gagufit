"use client";

import {
  useCompleteSignIn,
  useDeleteAccount,
  useFinishWithdrawReauth,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { unlinkKakao } from "@/share/kakao";
import { HandoffModal } from "./HandoffModal";
import { clearPending, readPending } from "./redirect";

type View =
  | { kind: "working" }
  // 이 기기 익명 방을 연동·폐기할지 묻는 중
  | { kind: "choose"; count: number }
  | { kind: "message"; text: string }
  | { kind: "withdrawn"; kakaoUnlinked: boolean | null };

const LINK_BUTTON =
  "flex h-11 items-center justify-center rounded-sm border border-border bg-canvas px-5 text-sm font-semibold text-ink hover:bg-surface";

function readUrl() {
  const query = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.slice(1));
  const get = (key: string) => query.get(key) ?? hash.get(key);
  return {
    code: query.get("code"),
    error: get("error") ?? get("error_code"),
  };
}

/** 소셜 로그인에서 돌아오는 주소 - 코드 교환 뒤 원래 화면으로 */
export function CallbackView() {
  const router = useRouter();
  const complete = useCompleteSignIn();
  const finishWithdraw = useFinishWithdrawReauth();
  const deleteAccount = useDeleteAccount();
  const [view, setView] = useState<View>({ kind: "working" });
  // 코드는 한 번만 교환 가능 - 개발 모드 이중 실행 막기
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const { code, error } = readUrl();
    const pending = readPending();
    const next = pending?.next ?? "/";

    async function run() {
      try {
        if (error || !code) {
          if (!code && !error) return router.replace("/");
          setView({ kind: "message", text: "로그인하지 못했어요" });
          return;
        }
        if (pending?.intent === "withdraw") {
          const { providerToken } = await finishWithdraw.mutateAsync(code);
          const kakaoUnlinked = providerToken
            ? await unlinkKakao(providerToken)
            : null;
          await deleteAccount.mutateAsync();
          clearPending();
          setView({ kind: "withdrawn", kakaoUnlinked });
          return;
        }
        const count = await complete.mutateAsync(code);
        if (count > 0) {
          setView({ kind: "choose", count });
          return;
        }
        clearPending();
        router.replace(next);
      } catch (e) {
        const mismatch = e instanceof Error && e.message === "account-mismatch";
        setView({
          kind: "message",
          text: mismatch
            ? "다른 카카오 계정이라 탈퇴를 멈췄어요. 처음 로그인한 카카오 계정으로 다시 시도해 주세요"
            : pending?.intent === "withdraw"
              ? "탈퇴하지 못했어요. 다시 시도해 주세요"
              : "로그인하지 못했어요",
        });
      }
    }
    void run();
    // 한 번만 실행
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function leave() {
    const next = readPending()?.next ?? "/";
    clearPending();
    router.replace(next);
  }

  const next = readPending()?.next ?? "/";

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-surface px-6 text-center">
      {view.kind === "message" && (
        <>
          <p role="alert" className="text-base font-medium text-ink">
            {view.text}
          </p>
          <Link href={next} onClick={clearPending} className={LINK_BUTTON}>
            돌아가기
          </Link>
        </>
      )}
      {view.kind === "withdrawn" && (
        <>
          <p className="text-base font-medium text-ink">탈퇴를 마쳤어요</p>
          {view.kakaoUnlinked === false && (
            <p className="max-w-sm text-sm text-balance text-ink-muted">
              카카오 연결은 끊지 못했어요. 카카오 계정의 연결된 서비스 관리에서
              직접 끊을 수 있어요
            </p>
          )}
          <Link href="/" className={LINK_BUTTON}>
            홈으로
          </Link>
        </>
      )}
      {(view.kind === "working" || view.kind === "choose") && (
        <>
          <LoaderCircle
            size={28}
            className="animate-spin text-ink-muted"
            aria-hidden
          />
          <p className="text-sm text-ink-muted">확인하는 중</p>
        </>
      )}
      {view.kind === "choose" && (
        <HandoffModal count={view.count} onDone={leave} />
      )}
    </main>
  );
}
