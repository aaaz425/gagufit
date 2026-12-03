import type { Metadata } from "next";
import { MyInquiriesView } from "@/inquiry/MyInquiriesView";

export const metadata: Metadata = { title: "내 문의" };

export default function InquiriesPage() {
  return <MyInquiriesView />;
}
