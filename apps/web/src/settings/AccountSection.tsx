"use client";

import {
  useAccount,
  useDeleteAccount,
  useLinkProvider,
  useSignOut,
  useStartWithdrawReauth,
  useUnlinkProvider,
  type AuthProvider,
} from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { LoginModal } from "@/auth/LoginModal";
import { PROVIDER_LABELS, PROVIDER_ORDER } from "@/auth/providers";
import { callbackUrl, safeNext, savePending } from "@/auth/redirect";
import { BUTTON_DANGER, Modal, ModalActions, ModalCancel } from "@/rooms/Modal";
import { ANON_RETENTION_DAYS } from "@/site/constants";

const ROW = "flex min-h-14 items-center gap-3 border-b border-border py-2";
const SMALL_BUTTON =
  "flex h-11 shrink-0 items-center rounded-sm px-3 text-sm font-semibold text-primary hover:bg-surface disabled:text-ink-subtle disabled:hover:bg-transparent";

/** 설정 > 계정 - 익명이면 로그인, 로그인 상태면 연결 수단과 로그아웃·탈퇴 */
export function AccountSection() {
  const account = useAccount();
  const [loginOpen, setLoginOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  // 탈퇴가 끝나면 이 섹션이 익명 화면으로 바뀌므로 안내는 여기서 들고 있음
  const [withdrawn, setWithdrawn] = useState(false);
  const link = useLinkProvider();
  const unlink = useUnlinkProvider();
  const signOut = useSignOut();

  if (!account.data) {
    return account.isError ? (
      <p className="py-3 text-sm text-ink-muted">
        계정 정보를 불러오지 못했어요
      </p>
    ) : (
      <div aria-hidden className="h-14 border-b border-border" />
    );
  }

  if (account.data.isAnonymous) {
    return (
      <>
        {withdrawn && (
          <p role="status" className="py-3 text-sm font-medium text-ink">
            탈퇴를 마쳤어요
          </p>
        )}
        <div className={ROW}>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-base font-medium">로그인 안 함</span>
            <span className="text-xs text-ink-muted">
              로그인하면 다른 기기에서도 내 방을 이어볼 수 있어요
            </span>
          </span>
          <button
            type="button"
            onClick={() => setLoginOpen(true)}
            className={SMALL_BUTTON}
          >
            로그인
          </button>
        </div>
        {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} />}
      </>
    );
  }

  const connected = account.data.providers;
  const others = PROVIDER_ORDER.filter((p) => !connected.includes(p));
  const lastOne = connected.length < 2;

  function connect(provider: AuthProvider) {
    savePending({
      next: safeNext(location.pathname),
      provider,
      intent: "link",
    });
    link.mutate({ provider, redirectTo: callbackUrl() });
  }

  return (
    <>
      <ul>
        {connected.map((provider) => (
          <li key={provider} className={ROW}>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-base font-medium">
                {PROVIDER_LABELS[provider]}
              </span>
              <span className="text-xs text-ink-muted">
                {lastOne
                  ? "하나뿐인 로그인 수단이라 해제할 수 없어요"
                  : "연결됨"}
              </span>
            </span>
            <button
              type="button"
              disabled={lastOne || unlink.isPending}
              onClick={() => unlink.mutate(provider)}
              className={SMALL_BUTTON}
            >
              연결 해제
            </button>
          </li>
        ))}
        {others.map((provider) => (
          <li key={provider} className={ROW}>
            <span className="min-w-0 flex-1 text-base font-medium text-ink-muted">
              {PROVIDER_LABELS[provider]}
            </span>
            <button
              type="button"
              disabled={link.isPending}
              onClick={() => connect(provider)}
              className={SMALL_BUTTON}
            >
              연결
            </button>
          </li>
        ))}
        <li className={ROW}>
          <span className="min-w-0 flex-1 text-base font-medium">로그아웃</span>
          <button
            type="button"
            disabled={signOut.isPending}
            onClick={() => signOut.mutate()}
            className={SMALL_BUTTON}
          >
            {signOut.isPending ? "로그아웃 중" : "로그아웃"}
          </button>
        </li>
        <li className={ROW}>
          <span className="min-w-0 flex-1 text-base font-medium">
            회원 탈퇴
          </span>
          <button
            type="button"
            onClick={() => setWithdrawOpen(true)}
            className="flex h-11 shrink-0 items-center rounded-sm px-3 text-sm font-semibold text-danger hover:bg-danger-soft"
          >
            탈퇴
          </button>
        </li>
      </ul>
      {(link.isError || unlink.isError || signOut.isError) && (
        <p role="alert" className="pt-2 text-sm text-danger">
          처리하지 못했어요. 다시 시도해 주세요
        </p>
      )}
      {withdrawOpen && (
        <WithdrawModal
          hasKakao={connected.includes("kakao")}
          onClose={() => setWithdrawOpen(false)}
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
