import { Spinner } from "@/site/Spinner";

/** delay면 짧게 끝나는 불러오기에서 깜빡이지 않게 늦게 나타남 - 이어지는 화면은 바로 */
export function EditorLoading({ delay = false }: { delay?: boolean }) {
  return (
    <main
      className="flex h-dvh flex-col items-center justify-center bg-surface"
      style={
        delay
          ? {
              animation:
                "motion-fade var(--duration-base) var(--ease-enter) 200ms backwards",
            }
          : undefined
      }
    >
      <Spinner label="방을 불러오는 중" />
    </main>
  );
}
