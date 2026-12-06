import type { Metadata } from "next";
import { SettingsView } from "@/settings/SettingsView";

export const metadata: Metadata = {
  title: "설정",
  description: "계정, 화면 품질, 서비스 정보를 확인해요",
};

export default function SettingsPage() {
  return <SettingsView />;
}
