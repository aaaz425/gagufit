"use client";

import { ErrorView } from "@/site/ErrorView";

export default function AdminError({ retry }: { retry: () => void }) {
  return (
    <>
      <title>문제가 생겼어요</title>
      <ErrorView retry={retry} />
    </>
  );
}
