"use client";

import { useSignIn, type AuthProvider } from "@gagufit/api";
import { LoaderCircle } from "lucide-react";
import { Modal, ModalActions, ModalCancel } from "@/rooms/Modal";
import { PROVIDER_BUTTONS, PROVIDER_ORDER } from "./providers";
import { callbackUrl, safeNext, savePending } from "./redirect";

/** 소셜 로그인 선택 - 성공하면 브라우저가 소셜 로그인 화면으로 이동 */
export function LoginModal({ onClose }: { onClose: () => void }) {
  const signIn = useSignIn();

  function start(provider: AuthProvider) {
    const next = safeNext(location.pathname + location.search);
    savePending({ next, provider, intent: "login" });
    signIn.mutate({ provider, redirectTo: callbackUrl() });
  }

  return (
    <Modal title="로그인" onClose={onClose} locked={signIn.isPending}>
      <div className="flex flex-col gap-3 px-6 pt-4">
        {PROVIDER_ORDER.map((provider) => {
          const b = PROVIDER_BUTTONS[provider];
          return (
            <button
              key={provider}
              type="button"
              disabled={signIn.isPending}
              onClick={() => start(provider)}
              className={`flex h-11 items-center justify-center gap-2 rounded-sm text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${b.className}`}
            >
              {signIn.isPending && signIn.variables?.provider === provider ? (
                <LoaderCircle size={20} className="animate-spin" aria-hidden />
              ) : (
                b.symbol
              )}
              {b.text}
            </button>
          );
        })}
        <p className="text-center text-xs text-ink-muted">
          처음 로그인한 방법으로 계속 로그인하세요
        </p>
        {signIn.isError && (
          <p role="alert" className="text-center text-sm text-danger">
            로그인을 시작하지 못했어요. 다시 시도해 주세요
          </p>
        )}
      </div>
      <ModalActions>
        <ModalCancel disabled={signIn.isPending} />
      </ModalActions>
    </Modal>
  );
}
