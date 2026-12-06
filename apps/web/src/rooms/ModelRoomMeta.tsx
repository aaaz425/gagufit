import type { ModelRoom } from "@gagufit/api";
import { Badge } from "@/community/shared";

/** 평형과 생활 방식 태그 - 태그가 없으면 평형만 */
export function ModelRoomMeta({ model }: { model: ModelRoom }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-sm text-ink-muted">
      <span className="tabular-nums">{model.pyeong}평</span>
      {model.tags.map((t) => (
        <Badge key={t}>{t}</Badge>
      ))}
    </span>
  );
}
