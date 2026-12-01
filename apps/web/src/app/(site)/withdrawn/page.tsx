import type { Metadata } from "next";
import { WithdrawnView } from "@/auth/WithdrawnView";

export const metadata: Metadata = {
  title: "탈퇴 완료",
  robots: { index: false },
};

export default function WithdrawnPage() {
  return <WithdrawnView />;
}
