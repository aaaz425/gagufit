import {
  OPENING_DEFAULTS,
  type PlacedFurniture,
  type Room,
  type WindowOpening,
} from "@gagufit/core";
import { DEFAULT_FLOOR_MATERIAL, DEFAULT_WALL_MATERIAL } from "./materials";
import { FURNITURE_PRESETS } from "./presets";
import { entranceDoor, type RoomTemplate } from "./templates";
import { withIds } from "./with-ids";

export type ModelRoom = RoomTemplate & {
  pyeong: Pyeong;
  description: string;
};

/** 평형별 방 크기 cm - 안쪽 치수 */
export const MODEL_ROOM_SIZES = {
  4: { width: 300, depth: 440 },
  6: { width: 340, depth: 580 },
  8: { width: 400, depth: 660 },
  10: { width: 450, depth: 730 },
} as const satisfies Record<number, { width: number; depth: number }>;

export type Pyeong = keyof typeof MODEL_ROOM_SIZES;

/** [프리셋, 중심 x, 중심 y, 회전] - 크기·색은 프리셋 기본값 */
type Item = readonly [string, number, number, number];

function modelRoom(
  pyeong: Pyeong,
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
    openings: [entranceDoor, window],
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
    "침대는 위, 옷장은 구석, 책상은 옆 벽",
    170,
    [
      ["bed", 55, 100, 0],
      ["nightstand", 130, 20, 0],
      ["desk", 270, 200, 270],
      ["chair", 212, 200, 90],
      ["shoe-cabinet", 282.5, 310, 270],
      ["wardrobe", 30, 395, 90],
    ],
  ),
  "4-desk-window": modelRoom(
    4,
    "창가 책상",
    "창가에 책상, 침대는 옆 벽에 길게",
    60,
    [
      ["desk", 110, 30, 0],
      ["chair", 110, 100, 180],
      ["wardrobe", 270, 45, 270],
      ["bed", 55, 320, 0],
      ["nightstand", 130, 240, 0],
      ["shoe-cabinet", 282.5, 260, 270],
    ],
  ),
  "6-split": modelRoom(
    6,
    "침실·거실 나누기",
    "위쪽은 침실, 아래쪽은 소파와 TV",
    130,
    [
      ["bed", 55, 100, 0],
      ["nightstand", 130, 20, 0],
      ["wardrobe", 310, 45, 270],
      ["desk", 30, 270, 90],
      ["chair", 95, 270, 270],
      ["sofa", 150, 390, 0],
      ["low-table", 150, 485, 0],
      ["tv-stand", 150, 560, 180],
      ["shoe-cabinet", 322.5, 400, 270],
    ],
  ),
  "6-bed-center": modelRoom(
    6,
    "침대 가운데",
    "침대를 벽 가운데에 두고 양옆 협탁",
    145,
    [
      ["wardrobe", 45, 30, 0],
      ["nightstand", 115, 20, 0],
      ["bed", 195, 100, 0],
      ["nightstand", 275, 20, 0],
      ["desk", 310, 260, 270],
      ["chair", 245, 260, 90],
      ["sofa", 40, 380, 90],
      ["low-table", 190, 380, 90],
      ["tv-stand", 320, 400, 270],
      ["shoe-cabinet", 150, 562.5, 180],
    ],
  ),
  "8-zones": modelRoom(
    8,
    "침실·거실·작업",
    "한 방을 세 구역으로 나눠 씀",
    160,
    [
      ["bed", 55, 100, 0],
      ["nightstand", 130, 20, 0],
      ["wardrobe", 370, 45, 270],
      ["hanger", 377.5, 145, 270],
      ["desk", 230, 30, 0],
      ["chair", 230, 100, 180],
      ["rug", 220, 400, 0],
      ["sofa", 40, 400, 90],
      ["low-table", 220, 400, 90],
      ["tv-stand", 380, 400, 270],
      ["bookshelf", 80, 645, 180],
      ["shoe-cabinet", 200, 642.5, 180],
    ],
  ),
  "8-dressing": modelRoom(
    8,
    "드레스룸 구역",
    "옷장·화장대를 모서리에 모아 정리",
    150,
    [
      ["wardrobe", 45, 30, 0],
      ["nightstand", 120, 20, 0],
      ["bed", 200, 100, 0],
      ["nightstand", 280, 20, 0],
      ["drawer", 22.5, 190, 90],
      ["dressing-table", 380, 40, 270],
      ["stool", 330, 40, 270],
      ["desk", 370, 230, 270],
      ["chair", 305, 230, 90],
      ["rug", 210, 440, 0],
      ["sofa", 40, 440, 90],
      ["low-table", 210, 440, 90],
      ["tv-stand", 380, 440, 270],
      ["shoe-cabinet", 200, 642.5, 180],
    ],
  ),
  "10-dining": modelRoom(
    10,
    "식탁 있는 구성",
    "아래쪽에 거실과 식탁, 침실은 위",
    200,
    [
      ["bed", 55, 100, 0],
      ["nightstand", 130, 20, 0],
      ["wardrobe", 420, 45, 270],
      ["hanger", 427.5, 145, 270],
      ["desk", 250, 30, 0],
      ["chair", 250, 100, 180],
      ["rug", 235, 390, 0],
      ["sofa", 40, 390, 90],
      ["low-table", 235, 390, 90],
      ["tv-stand", 430, 390, 270],
      ["chair", 130, 500, 0],
      ["dining-table", 130, 570, 0],
      ["chair", 130, 640, 180],
      ["shoe-cabinet", 300, 712.5, 180],
    ],
  ),
  "10-separate": modelRoom(
    10,
    "침실 분리형",
    "침대·옷장은 위, 소파와 TV는 마주 보게",
    175,
    [
      ["wardrobe", 45, 30, 0],
      ["nightstand", 145, 20, 0],
      ["bed", 225, 100, 0],
      ["nightstand", 305, 20, 0],
      ["drawer", 22.5, 190, 90],
      ["dressing-table", 430, 40, 270],
      ["stool", 385, 40, 270],
      ["desk", 30, 300, 90],
      ["chair", 95, 300, 270],
      ["tv-stand", 20, 480, 90],
      ["rug", 230, 480, 0],
      ["low-table", 305, 480, 90],
      ["sofa", 410, 480, 270],
      ["bookshelf", 80, 715, 180],
      ["shoe-cabinet", 300, 712.5, 180],
    ],
  ),
});
