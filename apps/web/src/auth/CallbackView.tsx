"use client";

import {
  IDENTITY_EXISTS,
  dropStoredRoomHandoff,
  useAccount,
  useAnonymousRoomCount,
  useCompleteSignIn,
  useDeleteAccount,
  useFinishWithdrawReauth,
  useSignIn,
  useStashRoomHandoff,
  type AuthProvider,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  Modal,
  ModalActions,
  ModalCancel,
} from "@/rooms/Modal";
import { unlinkKakao } from "@/share/kakao";
import { PROVIDER_LABELS } from "./providers";
import { callbackUrl, clearPending, readPending } from "./redirect";

type View =
  | { kind: "working" }
  // 이미 가입된 계정으로 로그인 - 이 기기 익명 방을 어떻게 할지 묻는 중
  | { kind: "choose"; count: number; provider: AuthProvider }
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
    errorCode: get("error_code"),
  };
}

/** 소셜 로그인에서 돌아오는 주소 - 코드 교환 뒤 원래 화면으로 */
export function CallbackView() {
  const router = useRouter();
  const account = useAccount();
  const complete = useCompleteSignIn();
  const finishWithdraw = useFinishWithdrawReauth();
  const deleteAccount = useDeleteAccount();
  const countRooms = useAnonymousRoomCount();
  const stash = useStashRoomHandoff();
  const signIn = useSignIn();
  const [view, setView] = useState<View>({ kind: "working" });
  // 코드는 한 번만 교환 가능 - 개발 모드 이중 실행 막기
  const started = useRef(false);

  const url = typeof location === "undefined" ? null : readUrl();
  const existsCase = url?.errorCode === IDENTITY_EXISTS;
  const accountReady = account.data !== undefined;
  const anonymous = account.data?.isAnonymous ?? true;

  useEffect(() => {
    if (started.current || (existsCase && !accountReady)) return;
    started.current = true;
    const { code, error } = readUrl();
    const pending = readPending();
    const next = pending?.next ?? "/";

    async function run() {
      try {
        if (existsCase) {
          if (!pending?.provider) return router.replace("/");
          // 로그인한 상태에서 다른 수단을 붙이려다 막힘 - 안내만
          if (!anonymous) {
            setView({
              kind: "message",
              text: "이미 다른 계정에 연결된 수단이에요",
            });
            return;
          }
          const count = await countRooms.mutateAsync();
          if (count === 0) return await switchAccount(pending.provider);
          setView({ kind: "choose", count, provider: pending.provider });
          return;
        }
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
        await complete.mutateAsync(code);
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
    // 한 번만 실행 - 값은 처음 렌더 기준
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existsCase, accountReady]);

  // 가입된 계정으로 로그인 - 이 페이지를 떠남
  async function switchAccount(provider: AuthProvider) {
    await signIn.mutateAsync({
      provider,
      existing: true,
      redirectTo: callbackUrl(),
    });
  }

  async function attempt(action: () => Promise<void>) {
    try {
      await action();
    } catch {
      setView({ kind: "message", text: "로그인하지 못했어요" });
    }
  }

  function leave() {
    const next = readPending()?.next ?? "/";
    clearPending();
    router.replace(next);
  }

  const next = readPending()?.next ?? "/";
  const busy = stash.isPending || signIn.isPending;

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
          <p className="text-sm text-ink-muted">
            {account.isError ? "잠시 후 다시 시도해 주세요" : "확인하는 중"}
          </p>
        </>
      )}
      {view.kind === "choose" && (
        <Modal
          title={`이 기기 방 ${view.count}개를 가져올까요?`}
          onClose={leave}
          locked={busy}
        >
          <p className="px-6 pt-2 text-sm text-ink-muted">
            이미 가입된 {PROVIDER_LABELS[view.provider]} 계정으로 로그인해요.
            가져오지 않으면 이 기기의 방은 계정에 합쳐지지 않아요
          </p>
          <ModalActions>
            <ModalCancel disabled={busy} />
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                attempt(async () => {
                  dropStoredRoomHandoff();
                  await switchAccount(view.provider);
                })
              }
              className={BUTTON_SECONDARY}
            >
              버리기
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                attempt(async () => {
                  // 토큰을 못 보관하면 방이 옮겨지지 않으므로 로그인하지 않고 멈춤
                  if (!(await stash.mutateAsync())) throw new Error("stash");
                  await switchAccount(view.provider);
                })
              }
              className={BUTTON_PRIMARY}
            >
              가져오기
            </button>
          </ModalActions>
        </Modal>
      )}
    </main>
  );
}
