import {
  OPENING_DEFAULTS,
  type HingedDoor,
  type PlacedFurniture,
  type Room,
  type WindowOpening,
} from "@gagufit/core";
import { DEFAULT_FLOOR_MATERIAL, DEFAULT_WALL_MATERIAL } from "./materials";
import { FURNITURE_PRESETS } from "./presets";
import type { RoomTemplate } from "./templates";
import { withIds } from "./with-ids";

export type ModelRoom = RoomTemplate & { pyeong: number; description: string };

/** 평형별 방 크기 cm - 안쪽 치수 */
export const MODEL_ROOM_SIZES: Readonly<
  Record<number, { width: number; depth: number }>
> = {
  4: { width: 300, depth: 440 },
  6: { width: 340, depth: 580 },
  8: { width: 400, depth: 660 },
  10: { width: 450, depth: 730 },
};

/** 아래 벽 오른쪽 구석, 경첩은 구석 쪽 - 문 앞 부채꼴은 비워 둠 */
const door: HingedDoor = {
  id: "door-1",
  kind: "hinged",
  wall: 2,
  offset: 20,
  ...OPENING_DEFAULTS.hinged,
  hinge: "left",
  swing: "in",
};

/** [프리셋, 중심 x, 중심 y, 회전] - 크기·색은 프리셋 기본값 */
type Item = readonly [string, number, number, number];

function modelRoom(
  pyeong: number,
  name: string,
  description: string,
  windowOffset: number,
  items: Item[],
): Omit<ModelRoom, "id"> {
  const { width, depth } = MODEL_ROOM_SIZES[pyeong];
  const window: WindowOpening = {
    id: "window-1",
    kind: "window",
    wall: 0,
    offset: windowOffset,
    ...OPENING_DEFAULTS.window,
  };
  const furniture: PlacedFurniture[] = items.map(([presetId, x, y, r], i) => {
    const preset = FURNITURE_PRESETS[presetId];
    return {
      id: `f${i + 1}`,
      presetId,
      position: { x, y },
      rotation: r,
      size: { ...preset.size },
      color: preset.defaultColor,
    };
  });
  const room: Room = {
    name: `${pyeong}평 ${name}`,
    width,
    depth,
    height: 240,
    floorMaterial: DEFAULT_FLOOR_MATERIAL,
    wallMaterial: DEFAULT_WALL_MATERIAL,
    openings: [door, window],
    furniture,
  };
  return { name, pyeong, description, room };
}

export const MODEL_ROOMS: Readonly<Record<string, ModelRoom>> = withIds<
  string,
  Omit<ModelRoom, "id">
>({
  "4-bed-top": modelRoom(
    4,
    "침대 위쪽",
    "침대를 안쪽에 두고 책상은 벽 쪽으로",
    150,
    [
      ["bed", 55, 100, 0],
      ["nightstand", 140, 20, 0],
      ["wardrobe", 270, 50, 270],
      ["desk", 30, 270, 90],
      ["chair", 90, 270, 270],
      ["shoe-cabinet", 282.5, 250, 270],
    ],
  ),
  "4-desk-window": modelRoom(
    4,
    "창가 책상",
    "창가에 책상, 침대는 옆 벽에 길게",
    100,
    [
      ["desk", 150, 30, 0],
      ["chair", 150, 92, 180],
      ["wardrobe", 270, 130, 270],
      ["bed", 55, 240, 0],
      ["nightstand", 130, 160, 0],
      ["shoe-cabinet", 282.5, 260, 270],
    ],
  ),
  "6-split": modelRoom(
    6,
    "침실·거실 나누기",
    "위쪽은 침실, 아래쪽은 소파와 TV",
    170,
    [
      ["bed", 55, 100, 0],
      ["nightstand", 140, 20, 0],
      ["wardrobe", 310, 50, 270],
      ["desk", 30, 300, 90],
      ["chair", 90, 300, 270],
      ["sofa", 130, 430, 0],
      ["low-table", 130, 500, 0],
      ["tv-stand", 100, 560, 180],
      ["shoe-cabinet", 322.5, 400, 270],
    ],
  ),
  "6-bed-center": modelRoom(
    6,
    "침대 가운데",
    "침대를 벽 가운데에 두고 양옆 협탁",
    120,
    [
      ["bed", 170, 100, 0],
      ["nightstand", 90, 20, 0],
      ["nightstand", 250, 20, 0],
      ["wardrobe", 30, 70, 90],
      ["desk", 310, 230, 270],
      ["chair", 250, 230, 90],
      ["sofa", 40, 330, 90],
      ["tv-stand", 320, 400, 270],
      ["shoe-cabinet", 150, 562.5, 180],
    ],
  ),
  "8-zones": modelRoom(
    8,
    "침실·거실·작업",
    "한 방을 세 구역으로 나눠 씀",
    200,
    [
      ["bed", 55, 100, 0],
      ["nightstand", 140, 20, 0],
      ["wardrobe", 370, 50, 270],
      ["hanger", 377.5, 150, 270],
      ["desk", 230, 30, 0],
      ["chair", 230, 92, 180],
      ["rug", 200, 330, 0],
      ["sofa", 40, 330, 90],
      ["low-table", 200, 330, 0],
      ["tv-stand", 380, 330, 270],
      ["bookshelf", 80, 645, 180],
      ["shoe-cabinet", 200, 642.5, 180],
    ],
  ),
  "8-dressing": modelRoom(
    8,
    "드레스룸 구역",
    "옷장·화장대를 모서리에 모아 정리",
    170,
    [
      ["bed", 200, 100, 0],
      ["nightstand", 110, 20, 0],
      ["nightstand", 290, 20, 0],
      ["wardrobe", 30, 70, 90],
      ["drawer", 22.5, 160, 90],
      ["dressing-table", 380, 60, 270],
      ["stool", 335, 60, 270],
      ["desk", 370, 260, 270],
      ["chair", 310, 260, 90],
      ["sofa", 40, 400, 90],
      ["low-table", 200, 400, 0],
      ["tv-stand", 380, 430, 270],
      ["shoe-cabinet", 200, 642.5, 180],
    ],
  ),
  "10-dining": modelRoom(
    10,
    "식탁 있는 구성",
    "거실과 식탁을 아래쪽에 두고 침실은 위로",
    230,
    [
      ["bed", 55, 100, 0],
      ["nightstand", 140, 20, 0],
      ["wardrobe", 420, 50, 270],
      ["hanger", 427.5, 150, 270],
      ["desk", 250, 30, 0],
      ["chair", 250, 92, 180],
      ["rug", 220, 380, 0],
      ["sofa", 40, 380, 90],
      ["low-table", 220, 380, 0],
      ["tv-stand", 430, 380, 270],
      ["dining-table", 130, 610, 0],
      ["chair", 130, 540, 0],
      ["chair", 130, 680, 180],
      ["shoe-cabinet", 300, 712.5, 180],
    ],
  ),
  "10-separate": modelRoom(
    10,
    "침실 분리형",
    "침대와 옷장은 위로, 소파와 TV는 마주 보게",
    200,
    [
      ["bed", 225, 100, 0],
      ["nightstand", 135, 20, 0],
      ["nightstand", 315, 20, 0],
      ["wardrobe", 30, 70, 90],
      ["drawer", 22.5, 160, 90],
      ["dressing-table", 430, 70, 270],
      ["stool", 385, 70, 270],
      ["desk", 30, 260, 90],
      ["chair", 90, 260, 270],
      ["tv-stand", 20, 420, 90],
      ["sofa", 410, 420, 270],
      ["low-table", 225, 420, 0],
      ["shoe-cabinet", 300, 712.5, 180],
    ],
  ),
});
