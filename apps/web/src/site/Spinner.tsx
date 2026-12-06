import { LoaderCircle } from "lucide-react";

/** 영역 로딩 - 영역 가운데에 이것만, 글자는 화면 낭독용 */
export function Spinner({ label = "불러오는 중" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center py-6">
      <LoaderCircle
        size={28}
        className="animate-spin text-primary"
        aria-hidden
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}
