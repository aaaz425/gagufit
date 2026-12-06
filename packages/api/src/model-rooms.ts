import { CURRENT_SCHEMA_VERSION, migrate, type Room } from "@gagufit/core";
import type { ApiClient } from "./client";
import type { RoomRecord } from "./rooms";

export type ModelRoom = {
  id: string;
  name: string;
  /** 정수 평 */
  pyeong: number;
  tags: string[];
  description: string;
  /** 작은 순서가 앞 */
  sortOrder: number;
  published: boolean;
  /** 이름은 "N평 이름"으로 만듦 - 시작하면 내 방 이름이 됨 */
  room: Room;
};

/** 방 데이터를 뺀 수정 가능한 값 */
export type ModelRoomFields = Pick<
  ModelRoom,
  "name" | "pyeong" | "tags" | "description" | "sortOrder" | "published"
>;

export const MODEL_ROOM_LIMITS = {
  name: 30,
  description: 100,
  tags: 10,
  tag: 20,
} as const;

/** 1~100 정수 평형 입력, 아니면 null */
export function parsePyeong(text: string): number | null {
  const n = Number(text);
  return text.trim() !== "" && Number.isInteger(n) && n >= 1 && n <= 100
    ? n
    : null;
}

/** 쉼표로 나눈 입력 - 공백·중복·빈 칸 정리, 제한을 넘으면 null */
export function parseTags(text: string): string[] | null {
  const tags = [
    ...new Set(
      text
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
  const ok =
    tags.length <= MODEL_ROOM_LIMITS.tags &&
    tags.every((t) => t.length <= MODEL_ROOM_LIMITS.tag);
  return ok ? tags : null;
}

const COLUMNS =
  "id, name, pyeong, tags, description, sort_order, published, data";

type Row = {
  id: string;
  name: string;
  pyeong: number;
  tags: string[];
  description: string;
  sort_order: number;
  published: boolean;
  data: unknown;
};

const toModelRoom = (r: Row): ModelRoom => ({
  id: r.id,
  name: r.name,
  pyeong: r.pyeong,
  tags: r.tags,
  description: r.description,
  sortOrder: r.sort_order,
  published: r.published,
  room: { ...migrate(r.data).room, name: `${r.pyeong}평 ${r.name}` },
});

// 사용자 입력가는 개인 값이라 뺌
const toSaved = (room: Room) => ({
  schemaVersion: CURRENT_SCHEMA_VERSION,
  room: {
    ...room,
    furniture: room.furniture.map((f) => {
      const copy = { ...f };
      delete copy.price;
      return copy;
    }),
  },
});

// 못 여는 방 하나가 목록 전체를 막지 않게 뺌
const parseRows = (rows: Row[]) =>
  rows.flatMap((r) => {
    try {
      return [toModelRoom(r)];
    } catch {
      return [];
    }
  });

/** 공개된 모델룸 - 관리자가 불러도 비공개는 뺌, 로그인 없이 가능 */
export async function listModelRooms(client: ApiClient): Promise<ModelRoom[]> {
  const { data, error } = await client
    .from("model_rooms")
    .select(COLUMNS)
    .eq("published", true)
    .order("sort_order")
    .order("id");
  if (error) throw error;
  return parseRows(data);
}

/** 비공개 포함 - 관리자만 비공개가 보임 */
export async function listAllModelRooms(
  client: ApiClient,
): Promise<ModelRoom[]> {
  const { data, error } = await client
    .from("model_rooms")
    .select(COLUMNS)
    .order("sort_order")
    .order("id");
  if (error) throw error;
  return parseRows(data);
}

/** 없거나 비공개면 null, 로그인 없이 가능 */
export async function getModelRoom(
  client: ApiClient,
  id: string,
): Promise<ModelRoom | null> {
  const { data, error } = await client
    .from("model_rooms")
    .select(COLUMNS)
    .eq("id", id)
    .eq("published", true)
    .maybeSingle();
  if (error) throw error;
  return data ? toModelRoom(data) : null;
}

/** 새 모델룸 - 비공개로 만들고 id를 돌려줌, 순서를 비우면 맨 뒤 */
export async function createModelRoom(
  client: ApiClient,
  init: Omit<ModelRoomFields, "published" | "sortOrder"> & {
    sortOrder?: number;
  },
  room: Room,
): Promise<string> {
  const { data, error } = await client
    .from("model_rooms")
    .insert({
      name: init.name.trim(),
      pyeong: init.pyeong,
      tags: init.tags,
      description: init.description.trim(),
      sort_order: init.sortOrder,
      published: false,
      data: toSaved(room),
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

/** 편집기용 방 - 비공개도 읽음(관리자), 없으면 null */
export async function getModelRoomRecord(
  client: ApiClient,
  id: string,
): Promise<RoomRecord | null> {
  const { data, error } = await client
    .from("model_rooms")
    .select("name, pyeong, data, updated_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    room: {
      ...migrate(data.data).room,
      name: `${data.pyeong}평 ${data.name}`,
    },
    updatedAt: data.updated_at,
  };
}

/** 방 데이터만 마지막 저장 우선으로 바꿈 - 관리자가 아니거나 없으면 오류 */
export async function saveModelRoomData(
  client: ApiClient,
  id: string,
  room: Room,
): Promise<{ updatedAt: string }> {
  const { data, error } = await client
    .from("model_rooms")
    .update({ data: toSaved(room) })
    .eq("id", id)
    .select("updated_at");
  if (error) throw error;
  if (data.length === 0) throw new Error("model room not found");
  return { updatedAt: data[0].updated_at };
}

export async function updateModelRoom(
  client: ApiClient,
  id: string,
  fields: Partial<ModelRoomFields>,
): Promise<void> {
  const { name, pyeong, tags, description, sortOrder, published } = fields;
  const { data, error } = await client
    .from("model_rooms")
    .update({
      name: name?.trim(),
      pyeong,
      tags,
      description: description?.trim(),
      sort_order: sortOrder,
      published,
    })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw new Error("model room not found");
}

export async function deleteModelRoom(
  client: ApiClient,
  id: string,
): Promise<void> {
  const { error } = await client.from("model_rooms").delete().eq("id", id);
  if (error) throw error;
}
