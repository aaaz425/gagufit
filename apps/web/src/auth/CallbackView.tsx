"use client";

import {
  useCompleteSignIn,
  useDeleteAccount,
  useFinishWithdrawReauth,
  WithdrawMismatchError,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { HandoffModal } from "./HandoffModal";
import { PROVIDER_LABELS } from "./providers";
import { clearPending, readPending } from "./redirect";
import { unlinkProvider } from "./unlink";
import { markWithdrawn } from "./withdrawn";

type View =
  | { kind: "working" }
  // 이 기기 익명 방을 연동·폐기할지 묻는 중
  | { kind: "choose"; count: number }
  // 취소는 오류가 아니라 status, 실패만 alert
  | { kind: "message"; text: string; cancelled?: boolean };

const LINK_BUTTON =
  "flex h-11 items-center rounded-sm bg-primary px-6 text-base font-semibold text-white hover:bg-primary-hover";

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
          // 소셜 동의 화면에서 취소
          const cancelled = error === "access_denied";
          const withdraw = pending?.intent === "withdraw";
          setView({
            kind: "message",
            cancelled,
            text: cancelled
              ? withdraw
                ? "탈퇴를 취소했어요"
                : "로그인을 취소했어요"
              : withdraw
                ? "탈퇴하지 못했어요. 다시 시도해 주세요"
                : "로그인하지 못했어요",
          });
          return;
        }
        if (pending?.intent === "withdraw") {
          const { providerToken } = await finishWithdraw.mutateAsync(code);
          const provider = pending.provider;
          const unlinked =
            !provider ||
            (providerToken !== null &&
              (await unlinkProvider(provider, providerToken)));
          await deleteAccount.mutateAsync();
          clearPending();
          markWithdrawn(unlinked ? null : provider);
          router.replace("/withdrawn");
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
        const mismatch = e instanceof WithdrawMismatchError;
        // 실수로 고른 계정이 새로 생겨 지웠으면 그 소셜 연결도 끊음 - 실패해도 안내는 같음
        if (mismatch && e.strayProviderToken && pending?.provider) {
          await unlinkProvider(pending.provider, e.strayProviderToken);
        }
        const label = pending?.provider
          ? PROVIDER_LABELS[pending.provider]
          : "소셜";
        setView({
          kind: "message",
          text: mismatch
            ? `다른 ${label} 계정이라 탈퇴를 멈췄어요. 처음 로그인한 ${label} 계정으로 다시 시도해 주세요`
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
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      {view.kind === "message" && (
        <>
          <p
            role={view.cancelled ? "status" : "alert"}
            className="text-xl font-bold"
          >
            {view.text}
          </p>
          <Link href={next} onClick={clearPending} className={LINK_BUTTON}>
            돌아가기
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
