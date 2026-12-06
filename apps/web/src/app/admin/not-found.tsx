import type { Metadata } from "next";
import { NotFoundView } from "@/site/NotFoundView";

export const metadata: Metadata = {
  title: "페이지를 찾을 수 없어요",
};

export default function AdminNotFound() {
  return <NotFoundView />;
}
