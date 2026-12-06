import {
  OPENING_DEFAULTS,
  resizeRoom,
  ROOM_LIMITS,
  type HingedDoor,
  type Room,
} from "@gagufit/core";
import { DEFAULT_FLOOR_MATERIAL, DEFAULT_WALL_MATERIAL } from "./materials";
import { withIds } from "./with-ids";

type RoomSize = Pick<Room, "width" | "depth" | "height">;

export type RoomTemplate = { id: string; name: string; room: Room };

/** 아래 벽 오른쪽 구석, 경첩은 구석 쪽 */
const entranceDoor: HingedDoor = {
  id: "door-1",
  kind: "hinged",
  wall: 2,
  offset: 20,
  ...OPENING_DEFAULTS.hinged,
  hinge: "left",
  swing: "in",
};

function template(
  name: string,
  width: number,
  depth: number,
  door: boolean,
): Omit<RoomTemplate, "id"> {
  return {
    name,
    room: {
      name,
      width,
      depth,
      height: 240,
      floorMaterial: DEFAULT_FLOOR_MATERIAL,
      wallMaterial: DEFAULT_WALL_MATERIAL,
      openings: door ? [entranceDoor] : [],
      furniture: [],
    },
  };
}

export const ROOM_TEMPLATES: Readonly<Record<string, RoomTemplate>> = withIds<
  string,
  Omit<RoomTemplate, "id">
>({
  "one-room": template("원룸 기본", 300, 400, true),
  "one-room-long": template("원룸 긴 형", 250, 500, true),
  "one-half-room": template("1.5룸", 400, 450, true),
  empty: template("빈 방", 300, 400, false),
});

/** 공유 데이터가 바뀌지 않게 복사 */
export function roomFromTemplate(template: RoomTemplate): Room {
  const { room } = template;
  return {
    ...room,
    openings: room.openings.map((o) => ({ ...o })),
    furniture: room.furniture.map((f) => ({
      ...f,
      position: { ...f.position },
    })),
  };
}

const CM2_PER_PYEONG = 33058;
/** 가로:세로 = 3:4 */
const WIDTH_RATIO = 3 / 4;

/** 평수를 3:4 가로·세로로 - 10cm 단위 반올림, 범위 밖이면 null */
export function sizeFromPyeong(
  pyeong: number,
): Pick<RoomSize, "width" | "depth"> | null {
  if (!(pyeong > 0)) return null;
  const area = pyeong * CM2_PER_PYEONG;
  const width = Math.round(Math.sqrt(area * WIDTH_RATIO) / 10) * 10;
  const depth = Math.round(area / width / 10) * 10;
  const { width: w, depth: d } = ROOM_LIMITS;
  const fits = (v: number, l: { min: number; max: number }) =>
    v >= l.min && v <= l.max;
  return fits(width, w) && fits(depth, d) ? { width, depth } : null;
}

/** 문 없는 빈 방 - 치수는 방 크기 제한으로 맞춤 */
export function customRoom(size: RoomSize): Room {
  return resizeRoom(template("내 방", 300, 400, false).room, size);
}
