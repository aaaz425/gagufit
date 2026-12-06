import {
  checkRoom,
  history,
  type History,
  type Room,
  type Warning,
} from "@gagufit/core";
import {
  DEFAULT_FLOOR_MATERIAL,
  DEFAULT_WALL_MATERIAL,
  FURNITURE_PRESETS,
} from "@gagufit/data";
import { create } from "zustand";
import { WARNING_TONE, type WarningTone } from "./labels";

export type Selection = { kind: "furniture" | "opening"; id: string } | null;

export type PanelTab = "furniture" | "room";

/** 모바일 바텀시트 - props는 선택 대상 전체 속성, quote는 견적 목록, share는 공유 */
type Sheet = PanelTab | "props" | "quote" | "share" | null;

export type ToastTone = "default" | "warning" | "error";
export type Toast = { message: string; undo?: boolean; tone?: ToastTone };

/** unsaved - 바뀐 뒤 저장 시작 전 */
export type SaveStatus = "saved" | "unsaved" | "saving" | "failed";

type EditorState = {
  history: History<Room>;
  selection: Selection;
  view: "2d" | "3d";
  panel: PanelTab;
  /** 데스크톱 왼쪽 패널 펼침 */
  leftOpen: boolean;
  sheet: Sheet;
  toast: Toast | null;
  /** 도면에서 끄는 중 - 실행 취소 막음 */
  dragging: boolean;
  saveStatus: SaveStatus;
  /** 쇼룸 올리기 모달 열림 */
  composing: boolean;
  /** 공유 보기 - 방을 바꾸는 동작(update·preview·commit·nudge·undo·redo)이 모두 무시됨 */
  readOnly: boolean;
  /** 2D 화면 회전 도 - 방향키가 화면 기준으로 움직이게, 2D가 아니면 0 */
  planAngle: number;

  load: (room: Room, readOnly?: boolean) => void;
  /** 기록 한 단계 */
  update: (next: Room) => void;
  /** 끌기 중 - 기록 안 함 */
  preview: (next: Room) => void;
  /** 끌기 끝 - before는 끌기 시작 때 room */
  commit: (before: Room) => void;
  undo: () => void;
  redo: () => void;
  select: (selection: Selection) => void;
  setView: (view: "2d" | "3d") => void;
  setPanel: (panel: PanelTab) => void;
  setLeftOpen: (open: boolean) => void;
  setSheet: (sheet: Sheet) => void;
  showToast: (toast: Toast | null) => void;
  setDragging: (dragging: boolean) => void;
  setSaveStatus: (status: SaveStatus) => void;
  setComposing: (composing: boolean) => void;
  setPlanAngle: (angle: number) => void;
  /** 방향키 이동 - merge면 앞 기록에 합침 */
  nudge: (next: Room, merge: boolean) => void;
};

export const useEditor = create<EditorState>()((set) => ({
  history: history.create<Room>(emptyRoom()),
  selection: null,
  view: "2d",
  panel: "furniture",
  leftOpen: true,
  sheet: null,
  toast: null,
  dragging: false,
  saveStatus: "saved",
  composing: false,
  readOnly: false,
  planAngle: 0,

  load: (room, readOnly = false) =>
    set({
      readOnly,
      saveStatus: "saved",
      composing: false,
      history: history.create(room),
      selection: null,
      view: "2d",
      panel: "furniture",
      sheet: null,
      toast: null,
      dragging: false,
    }),
  // 바뀐 게 없으면 기록 안 함 - 편집 함수가 같은 room을 돌려줌
  // 새 편집이 생기면 삭제 토스트의 실행 취소 대상이 달라져 닫음
  update: (next) =>
    set((s) =>
      s.readOnly || next === s.history.present
        ? {}
        : {
            history: history.push(s.history, next),
            toast: null,
          },
    ),
  nudge: (next, merge) =>
    set((s) =>
      s.readOnly || next === s.history.present
        ? {}
        : {
            history: merge
              ? history.replace(s.history, next)
              : history.push(s.history, next),
            toast: null,
          },
    ),
  preview: (next) =>
    set((s) =>
      s.readOnly || next === s.history.present
        ? {}
        : { history: history.replace(s.history, next) },
    ),
  commit: (before) =>
    set((s) =>
      s.readOnly || before === s.history.present
        ? {}
        : {
            history: history.commit(s.history, before),
            toast: null,
          },
    ),
  undo: () =>
    set((s) => {
      if (s.readOnly || s.dragging) return {};
      const next = history.undo(s.history);
      return {
        history: next,
        selection: keepSelection(next.present, s),
        toast: null,
      };
    }),
  redo: () =>
    set((s) => {
      if (s.readOnly || s.dragging) return {};
      const next = history.redo(s.history);
      return {
        history: next,
        selection: keepSelection(next.present, s),
        toast: null,
      };
    }),
  select: (selection) =>
    set((s) => ({
      selection,
      sheet: s.sheet === "props" && !selection ? null : s.sheet,
    })),
  setView: (view) => set({ view }),
  setPanel: (panel) => set({ panel }),
  setLeftOpen: (leftOpen) => set({ leftOpen }),
  setSheet: (sheet) => set({ sheet }),
  showToast: (toast) => set({ toast }),
  setDragging: (dragging) => set({ dragging }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  setComposing: (composing) => set({ composing }),
  setPlanAngle: (planAngle) => set({ planAngle }),
}));

/** 되돌린 뒤 없는 대상이면 선택 해제 */
function keepSelection(room: Room, s: EditorState): Selection {
  const sel = s.selection;
  if (!sel) return null;
  const list = sel.kind === "furniture" ? room.furniture : room.openings;
  return list.some((item) => item.id === sel.id) ? sel : null;
}

function emptyRoom(): Room {
  return {
    name: "",
    width: 1,
    depth: 1,
    height: 1,
    floorMaterial: DEFAULT_FLOOR_MATERIAL,
    wallMaterial: DEFAULT_WALL_MATERIAL,
    openings: [],
    furniture: [],
  };
}

/** 렌더 밖(이벤트·액션)에서 현재 방 읽기 */
export const currentRoom = () => useEditor.getState().history.present;

export const useRoom = () => useEditor((s) => s.history.present);

const warningCache = new WeakMap<Room, Warning[]>();

/** room 객체별로 한 번만 판정 */
export function warningsOf(room: Room): Warning[] {
  let warnings = warningCache.get(room);
  if (!warnings) {
    warnings = checkRoom(room, FURNITURE_PRESETS);
    warningCache.set(room, warnings);
  }
  return warnings;
}

const warnedTonesCache = new WeakMap<Room, ReadonlyMap<string, WarningTone>>();

/** 경고에 걸린 가구 id → 가장 강한 경고 */
export function warnedFurnitureTones(
  room: Room,
): ReadonlyMap<string, WarningTone> {
  let tones = warnedTonesCache.get(room);
  if (!tones) {
    const map = new Map<string, WarningTone>();
    for (const w of warningsOf(room)) {
      const tone = WARNING_TONE[w.type];
      const ids = w.type === "overlap" ? w.furnitureIds : [w.furnitureId];
      for (const id of ids) {
        if (map.get(id) !== "danger") map.set(id, tone);
      }
    }
    tones = map;
    warnedTonesCache.set(room, tones);
  }
  return tones;
}
