"use client";

import { ErrorView } from "@/site/ErrorView";

export default function SiteError({ retry }: { retry: () => void }) {
  return (
    <>
      <title>문제가 생겼어요</title>
      <ErrorView retry={retry} />
    </>
  );
}
