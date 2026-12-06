import Link from "next/link";
import { STATUS_PRIMARY, STATUS_SECONDARY, StatusView } from "./StatusView";

export function NotFoundView() {
  return (
    <StatusView
      title="페이지를 찾을 수 없어요"
      description="주소가 바뀌었거나 없는 페이지예요"
    >
      <Link href="/" className={STATUS_PRIMARY}>
        처음으로
      </Link>
      <Link href="/rooms" className={STATUS_SECONDARY}>
        마이룸
      </Link>
    </StatusView>
  );
}
