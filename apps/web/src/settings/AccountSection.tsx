"use client";

import {
  useAccount,
  useDeleteAccount,
  useSignOut,
  useStartWithdrawReauth,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { LoginModal } from "@/auth/LoginModal";
import { PROVIDER_LABELS } from "@/auth/providers";
import { callbackUrl, savePending } from "@/auth/redirect";
import {
  BUTTON_DANGER,
  BUTTON_PRIMARY,
  Modal,
  ModalActions,
  ModalCancel,
} from "@/rooms/Modal";
import { ANON_RETENTION_DAYS } from "@/site/constants";

const SMALL_BUTTON =
  "flex h-11 shrink-0 items-center rounded-sm px-3 text-sm font-semibold text-primary hover:bg-surface disabled:text-ink-subtle disabled:hover:bg-transparent";

/** 설정 > 계정 - 익명이면 로그인 버튼, 로그인 상태면 로그인 수단과 로그아웃 */
export function AccountSection() {
  const account = useAccount();
  const [loginOpen, setLoginOpen] = useState(false);
  const signOut = useSignOut();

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
      <div className="flex py-2">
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

  const label = account.data.providers.map((p) => PROVIDER_LABELS[p]).join("·");

  return (
    <>
      <div className="flex min-h-14 items-center gap-3 border-b border-border py-2">
        <span className="min-w-0 flex-1 text-base font-medium">
          {label} 계정
        </span>
        <button
          type="button"
          disabled={signOut.isPending}
          onClick={() => signOut.mutate()}
          className={SMALL_BUTTON}
        >
          {signOut.isPending ? "로그아웃 중" : "로그아웃"}
        </button>
      </div>
      {signOut.isError && (
        <p role="alert" className="pt-2 text-sm text-danger">
          로그아웃하지 못했어요. 다시 시도해 주세요
        </p>
      )}
    </>
  );
}

/** 설정 맨 아래 회원 탈퇴 - 로그인 상태에서만 */
export function WithdrawLink() {
  const account = useAccount();
  const [open, setOpen] = useState(false);
  // 탈퇴가 끝나면 익명 상태가 되므로 안내는 여기서 들고 있음
  const [withdrawn, setWithdrawn] = useState(false);

  if (withdrawn) {
    return (
      <p role="status" className="text-sm font-medium text-ink">
        탈퇴를 마쳤어요
      </p>
    );
  }
  if (!account.data || account.data.isAnonymous) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="self-start text-sm text-ink-muted underline underline-offset-2 hover:text-ink"
      >
        회원 탈퇴
      </button>
      {open && (
        <WithdrawModal
          hasKakao={account.data.providers.includes("kakao")}
          onClose={() => setOpen(false)}
          onWithdrawn={() => setWithdrawn(true)}
        />
      )}
    </>
  );
}

function WithdrawModal({
  hasKakao,
  onClose,
  onWithdrawn,
}: {
  hasKakao: boolean;
  onClose: () => void;
  onWithdrawn: () => void;
}) {
  const reauth = useStartWithdrawReauth();
  const del = useDeleteAccount();
  const pending = reauth.isPending || del.isPending;
  return (
    <Modal title="회원 탈퇴할까요?" onClose={onClose} locked={pending}>
      <div className="flex flex-col gap-2 px-6 pt-2 text-sm text-ink-muted">
        <p>계정과 저장한 방이 모두 삭제되고 되돌릴 수 없어요</p>
        {hasKakao && (
          <p>카카오 연결도 끊기 위해 카카오 로그인을 한 번 더 해요</p>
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
            if (hasKakao) {
              // 카카오 재인증 뒤 콜백 화면이 연결 끊기·삭제를 이어서 처리
              savePending({ next: "/", provider: "kakao", intent: "withdraw" });
              reauth.mutate(callbackUrl());
            } else {
              del.mutateAsync().then(onWithdrawn, () => {});
            }
          }}
          className={`${BUTTON_DANGER} gap-2`}
        >
          {pending && (
            <LoaderCircle size={16} className="animate-spin" aria-hidden />
          )}
          {hasKakao ? "카카오 로그인 후 탈퇴" : "탈퇴"}
        </button>
      </ModalActions>
    </Modal>
  );
}

/** 설정·목록 하단 안내 - 익명이면 보관 기간, 로그인 상태면 계정 저장 */
export function StorageNote() {
  const account = useAccount();
  if (!account.data) return null;
  return (
    <p className="text-sm text-ink-muted">
      {account.data.isAnonymous
        ? `방은 이 브라우저에 연결되어 저장돼요. ${ANON_RETENTION_DAYS}일간 접속하지 않거나 브라우저 데이터를 지우면 내 방을 다시 불러오지 못할 수 있어요`
        : "방은 내 계정에 저장돼요. 다른 기기에서도 로그인하면 이어볼 수 있어요"}
    </p>
  );
}
