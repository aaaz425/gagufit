import { PageToast } from "@/community/shared";

// 셸은 각 페이지에서 감쌈 - 여기서 감싸면 notFound() 때 셸이 두 번 그려짐
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      {children}
      <PageToast />
    </>
  );
}
