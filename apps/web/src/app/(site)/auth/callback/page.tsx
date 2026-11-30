import type { Metadata } from "next";
import { CallbackView } from "@/auth/CallbackView";

export const metadata: Metadata = {
  title: "로그인 확인",
  robots: { index: false },
};

export default function AuthCallbackPage() {
  return <CallbackView />;
}
