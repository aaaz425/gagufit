import {
  OPENING_DEFAULTS,
  resizeRoom,
  type HingedDoor,
  type Room,
} from "@gagufit/core";
import { DEFAULT_FLOOR_MATERIAL, DEFAULT_WALL_MATERIAL } from "./materials";

type RoomSize = Pick<Room, "width" | "depth" | "height">;

/** 아래 벽 오른쪽 구석, 경첩은 구석 쪽 */
export const entranceDoor: HingedDoor = {
  id: "door-1",
  kind: "hinged",
  wall: 2,
  offset: 20,
  ...OPENING_DEFAULTS.hinged,
  hinge: "left",
  swing: "in",
};

/** 공유 데이터가 바뀌지 않게 복사 */
export function roomFromTemplate({ room }: { room: Room }): Room {
  return {
    ...room,
    openings: room.openings.map((o) => ({ ...o })),
    furniture: room.furniture.map((f) => ({
      ...f,
      position: { ...f.position },
    })),
  };
}

/** 빈 방 - 치수는 방 크기 제한으로 맞춤, 현관문은 선택 */
export function customRoom(size: RoomSize, door = false): Room {
  return resizeRoom(
    {
      name: "내 방",
      width: 300,
      depth: 400,
      height: 240,
      floorMaterial: DEFAULT_FLOOR_MATERIAL,
      wallMaterial: DEFAULT_WALL_MATERIAL,
      openings: door ? [{ ...entranceDoor }] : [],
      furniture: [],
    },
    size,
  );
}
