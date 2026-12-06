"use client";

import {
  type AuthProvider,
  useAccount,
  useDeleteAccount,
  useSignOut,
  useStartWithdrawReauth,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoginModal } from "@/auth/LoginModal";
import { PROVIDER_LABELS } from "@/auth/providers";
import { callbackUrl, savePending } from "@/auth/redirect";
import { markWithdrawn } from "@/auth/withdrawn";
import { useEditor } from "@/editor/store";
import {
  BUTTON_DANGER,
  BUTTON_PRIMARY,
  Modal,
  ModalActions,
  ModalCancel,
} from "@/rooms/Modal";
import { NicknameRow } from "./NicknameRow";

const SMALL_BUTTON =
  "flex h-11 shrink-0 items-center rounded-sm px-3 text-sm font-semibold text-primary hover:bg-surface disabled:text-ink-subtle disabled:hover:bg-transparent";

/** 설정 > 계정 - 익명이면 로그인 버튼, 로그인 상태면 로그인 수단·로그아웃·회원 탈퇴 */
export function AccountSection() {
  const account = useAccount();
  const [loginOpen, setLoginOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const signOut = useSignOut();
  const showToast = useEditor((s) => s.showToast);

  if (!account.data) {
    return account.isError ? (
      <p className="py-3 text-sm text-ink-muted">
        계정 정보를 불러오지 못했어요
      </p>
    ) : (
      <div aria-hidden className="h-14" />
    );
  }

  if (account.data.isAnonymous) {
    return (
      <div className="flex flex-col items-start py-2">
        <button
          type="button"
          onClick={() => setLoginOpen(true)}
          className={BUTTON_PRIMARY}
        >
          로그인
        </button>
        {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} />}
      </div>
    );
  }

  const label = account.data.providers
    .map((p) => PROVIDER_LABELS[p])
    .join(", ");

  return (
    <>
      <div className="flex min-h-14 items-center gap-3 border-b border-border py-2">
        <span className="min-w-0 flex-1 text-base font-medium">
          {label} 계정
        </span>
        <button
          type="button"
          disabled={signOut.isPending}
          onClick={() =>
            signOut.mutate(undefined, {
              onSuccess: () => showToast({ message: "로그아웃했어요" }),
            })
          }
          className={`${SMALL_BUTTON} gap-2`}
        >
          {signOut.isPending && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          로그아웃
        </button>
      </div>
      <NicknameRow />
      {signOut.isError && (
        <p role="alert" className="pt-2 text-sm text-danger">
          로그아웃하지 못했어요. 다시 시도해 주세요
        </p>
      )}
      <button
        type="button"
        onClick={() => setWithdrawOpen(true)}
        className="self-start pt-3 text-sm text-ink-muted underline underline-offset-2 hover:text-ink"
      >
        회원 탈퇴
      </button>
      {withdrawOpen && (
        <WithdrawModal
          provider={account.data.providers[0]}
          onClose={() => setWithdrawOpen(false)}
        />
      )}
    </>
  );
}

// 계정마다 소셜 수단은 하나 - 수동 연결을 막아 둠
function WithdrawModal({
  provider,
  onClose,
}: {
  provider: AuthProvider | undefined;
  onClose: () => void;
}) {
  const label = provider && PROVIDER_LABELS[provider];
  const router = useRouter();
  const reauth = useStartWithdrawReauth();
  const del = useDeleteAccount();
  const pending = reauth.isPending || del.isPending;
  return (
    <Modal title="회원 탈퇴할까요?" onClose={onClose} locked={pending}>
      <div className="flex flex-col gap-2 px-6 pt-2 text-sm text-ink-muted">
        <p>계정과 저장한 방이 모두 삭제되고 되돌릴 수 없어요</p>
        {label && (
          <p>
            {label} 연결도 끊기 위해 {label} 로그인을 한 번 더 해요
          </p>
        )}
      </div>
      {(reauth.isError || del.isError) && (
        <p role="alert" className="px-6 pt-2 text-sm text-danger">
          탈퇴하지 못했어요. 다시 시도해 주세요
        </p>
      )}
      <ModalActions>
        <ModalCancel disabled={pending} />
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (provider) {
              // 재인증 뒤 콜백 화면이 연결 끊기·삭제를 이어서 처리
              savePending({ next: "/", provider, intent: "withdraw" });
              reauth.mutate({ provider, redirectTo: callbackUrl() });
            } else {
              del.mutate(undefined, {
                onSuccess: () => {
                  markWithdrawn();
                  router.replace("/withdrawn");
                },
              });
            }
          }}
          className={`${BUTTON_DANGER} gap-2`}
        >
          {pending && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          {label ? `${label} 로그인 후 탈퇴` : "탈퇴"}
        </button>
      </ModalActions>
    </Modal>
  );
}
