import { Spinner } from "@/site/Spinner";

// 서버에서 모델룸을 읽는 동안 - 짧게 끝나면 깜빡이지 않게 늦게 나타남
export default function Loading() {
  return (
    <div
      className="flex flex-1 items-center justify-center"
      style={{
        animation:
          "motion-fade var(--duration-base) var(--ease-enter) 200ms backwards",
      }}
    >
      <Spinner />
    </div>
  );
}
