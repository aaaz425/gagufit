"use client";

import type { RoomSource } from "@gagufit/api";
import { createContext, useContext } from "react";

/** 편집기가 여는 방의 종류 - model이면 관리자의 모델룸 편집, 공유·견적·가격 메뉴를 숨김 */
export const EditorSourceContext = createContext<RoomSource>("room");
export const useEditorSource = () => useContext(EditorSourceContext);
export const useIsModelEditor = () => useEditorSource() === "model";

/** 모델룸 편집기를 나가는 곳 */
export const MODEL_ROOMS_ADMIN_HREF = "/admin?tab=model-rooms";
