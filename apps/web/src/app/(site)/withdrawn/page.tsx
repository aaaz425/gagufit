import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "탈퇴 완료",
  robots: { index: false },
};

/** 탈퇴 완료 - 카카오(콜백 뒤)·구글(바로 삭제) 모두 여기로 */
export default async function WithdrawnPage({
  searchParams,
}: {
  searchParams: Promise<{ kakao?: string }>;
}) {
  const { kakao } = await searchParams;
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold md:text-[28px]">탈퇴를 마쳤어요</h1>
        <p className="text-base text-ink-muted">
          계정과 저장한 방을 모두 삭제했어요
        </p>
        {kakao === "failed" && (
          <p className="max-w-sm text-sm text-balance text-ink-muted">
            카카오 연결은 끊지 못했어요. 카카오 계정의 연결된 서비스 관리에서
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
