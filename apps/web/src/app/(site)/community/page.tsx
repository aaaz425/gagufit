import type { Metadata } from "next";
import { CommunityList } from "@/community/CommunityList";

export const metadata: Metadata = {
  title: "쇼룸",
  description: "다른 사람이 올린 방을 구경하고 마이룸으로 가져와요",
};

export default function CommunityPage() {
  return <CommunityList />;
}
