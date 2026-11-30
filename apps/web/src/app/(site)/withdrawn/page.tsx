import type { Metadata } from "next";
import Link from "next/link";
import { PROVIDER_LABELS } from "@/auth/providers";

export const metadata: Metadata = {
  title: "탈퇴 완료",
  robots: { index: false },
};

/** 탈퇴 완료 - 재인증·연결 끊기·삭제를 마친 콜백 화면이 보냄 */
export default async function WithdrawnPage({
  searchParams,
}: {
  searchParams: Promise<{ "unlink-failed"?: string }>;
}) {
  const failed = (await searchParams)["unlink-failed"];
  const label =
    failed && Object.hasOwn(PROVIDER_LABELS, failed)
      ? PROVIDER_LABELS[failed as keyof typeof PROVIDER_LABELS]
      : null;
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold md:text-[28px]">탈퇴를 마쳤어요</h1>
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
