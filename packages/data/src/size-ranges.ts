/** 평형 구간 - 평은 전용면적 기준, min 초과·max 이하, 치수는 대표 방 크기(cm) */
export const SIZE_RANGES = {
  "to-6": { label: "6평 이하", max: 6.5, width: 330, depth: 450 },
  "7-8": { label: "7~8평", min: 6.5, max: 8.5, width: 400, depth: 540 },
  "9-10": { label: "9~10평", min: 8.5, max: 10.5, width: 460, depth: 610 },
  "from-11": { label: "11평 이상", min: 10.5, width: 510, depth: 680 },
} as const satisfies Record<
  string,
  {
    label: string;
    min?: number;
    max?: number;
    width: number;
    depth: number;
  }
>;

export type SizeRangeId = keyof typeof SIZE_RANGES;

/** 표시 순서 */
export const SIZE_RANGE_IDS = Object.keys(SIZE_RANGES) as SizeRangeId[];

const MAXES: Record<SizeRangeId, { min?: number; max?: number }> = SIZE_RANGES;

export function sizeRangeOf(pyeong: number): SizeRangeId {
  // 마지막 구간은 max가 없어 항상 찾음
  return SIZE_RANGE_IDS.find((id) => pyeong <= (MAXES[id].max ?? Infinity))!;
}

const CM2_PER_PYEONG = 33058;
// 욕실·현관 몫 5㎡ - 방 바닥 넓이에 더하면 추정 전용면적
const EXTRA_AREA_CM2 = 50000;

/** 방 가로·세로(cm)가 속한 구간 - 바닥 넓이에 5㎡를 더해 전용면적으로 봄 */
export function sizeRangeOfRoom(width: number, depth: number): SizeRangeId {
  return sizeRangeOf((width * depth + EXTRA_AREA_CM2) / CM2_PER_PYEONG);
}

/** 전용 평 → 그만큼의 방 바닥 넓이(cm²) */
export function floorAreaCm2(pyeong: number): number {
  return Math.round(pyeong * CM2_PER_PYEONG) - EXTRA_AREA_CM2;
}
