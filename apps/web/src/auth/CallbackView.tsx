"use client";

import {
  IDENTITY_EXISTS,
  dropStoredRoomHandoff,
  useClaimRoomHandoff,
  useCompleteSignIn,
  useDeleteAccount,
  useFinishWithdrawReauth,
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
} from "@/rooms/Modal";
import { unlinkKakao } from "@/share/kakao";
import { PROVIDER_LABELS } from "./providers";
import { clearPending, readPending } from "./redirect";

type View =
  | { kind: "working" }
  // 이미 방이 있는 계정으로 로그인 - 이 기기 방을 가져올지 묻는 중
  | { kind: "choose"; count: number; provider: AuthProvider | null }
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
  const complete = useCompleteSignIn();
  const claim = useClaimRoomHandoff();
  const finishWithdraw = useFinishWithdrawReauth();
  const deleteAccount = useDeleteAccount();
  const [view, setView] = useState<View>({ kind: "working" });
  // 코드는 한 번만 교환 가능 - 개발 모드 이중 실행 막기
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const { code, error, errorCode } = readUrl();
    const pending = readPending();
    const next = pending?.next ?? "/";

    async function run() {
      try {
        // 로그인한 상태에서 다른 수단을 붙이려다 막힘 - 안내만
        if (errorCode === IDENTITY_EXISTS) {
          setView({
            kind: "message",
            text: "이미 다른 계정에 연결된 수단이에요",
          });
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
        const count = await complete.mutateAsync(code);
        if (count > 0) {
          setView({
            kind: "choose",
            count,
            provider: pending?.provider ?? null,
          });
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

  // 가져오지 않음 - 로그인은 이미 끝남, 토큰만 정리
  function discard() {
    dropStoredRoomHandoff();
    leave();
  }

  async function bring() {
    try {
      await claim.mutateAsync();
      leave();
    } catch {
      setView({ kind: "message", text: "방을 가져오지 못했어요" });
    }
  }

  const next = readPending()?.next ?? "/";
  const busy = claim.isPending;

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
        <Modal
          title={`이 기기 방 ${view.count}개를 가져올까요?`}
          onClose={discard}
          locked={busy}
        >
          <p className="px-6 pt-2 text-sm text-ink-muted">
            {view.provider ? `${PROVIDER_LABELS[view.provider]} ` : ""}계정에
            이미 방이 있어요. 가져오지 않으면 이 기기의 방은 계정에 합쳐지지
            않아요
          </p>
          <ModalActions>
            <button
              type="button"
              disabled={busy}
              onClick={discard}
              className={BUTTON_SECONDARY}
            >
              버리기
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void bring()}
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
