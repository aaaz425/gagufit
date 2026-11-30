import type { Room } from "@gagufit/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import type { ApiClient } from "./client";
import { listProducts } from "./products";
import { createRoom, deleteRoom, getRoom, listRooms, saveRoom } from "./rooms";
import {
  completeSignIn,
  finishWithdrawReauth,
  getAccount,
  linkProvider,
  signInWithProvider,
  signOut,
  startWithdrawReauth,
  deleteAccount,
  unlinkProvider,
  type AuthProvider,
  type SignInOptions,
} from "./auth";
import { countAnonymousRooms, stashRoomHandoff } from "./handoff";
import { ensureSession } from "./session";
import { disableShare, enableShare, getShare, getSharedRoom } from "./shares";

export const productKeys = {
  list: ["products", "list"] as const,
};

export const roomKeys = {
  list: ["rooms", "list"] as const,
  detail: (id: string) => ["rooms", "detail", id] as const,
  share: (id: string) => ["rooms", "share", id] as const,
  shared: (token: string) => ["rooms", "shared", token] as const,
};

export const accountKey = ["auth", "account"] as const;

const ApiContext = createContext<ApiClient | null>(null);

export function ApiProvider({
  client,
  children,
}: {
  client: ApiClient;
  children: ReactNode;
}) {
  return <ApiContext value={client}>{children}</ApiContext>;
}

function useClient(): ApiClient {
  const client = useContext(ApiContext);
  if (!client) throw new Error("ApiProvider 안에서만 사용");
  return client;
}

// 거의 안 바뀌므로 세션 동안 한 번만 불러옴
export function useProducts() {
  const client = useClient();
  return useQuery({
    queryKey: productKeys.list,
    queryFn: () => listProducts(client),
    staleTime: Infinity,
    retry: 1,
  });
}

export function useRooms() {
  const client = useClient();
  return useQuery({
    queryKey: roomKeys.list,
    queryFn: async () => {
      await ensureSession(client);
      return listRooms(client);
    },
  });
}

export function useRoomQuery(id: string) {
  const client = useClient();
  return useQuery({
    queryKey: roomKeys.detail(id),
    queryFn: async () => {
      await ensureSession(client);
      return getRoom(client, id);
    },
  });
}

export function useCreateRoom() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (room: Room) => {
      await ensureSession(client);
      return createRoom(client, room);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: roomKeys.list }),
  });
}

// 편집기가 자체 상태로 편집하므로 detail 쿼리는 건드리지 않음
export function useSaveRoom() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      room,
      base,
    }: {
      id: string;
      room: Room;
      base: string;
    }) => {
      await ensureSession(client);
      return saveRoom(client, id, room, base);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: roomKeys.list }),
  });
}

export function useDeleteRoom() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await ensureSession(client);
      return deleteRoom(client, id);
    },
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: roomKeys.detail(id) });
      return qc.invalidateQueries({ queryKey: roomKeys.list });
    },
  });
}

// 내 방의 공유 토큰 - 꺼져 있으면 null
export function useRoomShare(roomId: string) {
  const client = useClient();
  return useQuery({
    queryKey: roomKeys.share(roomId),
    queryFn: async () => {
      await ensureSession(client);
      return getShare(client, roomId);
    },
  });
}

// 켜기는 기존 토큰이 있으면 그대로 돌려줌 - 결과를 캐시에 바로 반영
export function useEnableShare(roomId: string) {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await ensureSession(client);
      return enableShare(client, roomId);
    },
    onSuccess: (token) => qc.setQueryData(roomKeys.share(roomId), token),
  });
}

export function useDisableShare(roomId: string) {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await ensureSession(client);
      return disableShare(client, roomId);
    },
    onSuccess: () => qc.setQueryData(roomKeys.share(roomId), null),
  });
}

// 로그인 없이 읽음 - ensureSession을 부르지 않음
export function useSharedRoomQuery(token: string) {
  const client = useClient();
  return useQuery({
    queryKey: roomKeys.shared(token),
    queryFn: () => getSharedRoom(client, token),
    // 열 때마다 서버 원본
    gcTime: 0,
  });
}

export function useAccount() {
  const client = useClient();
  return useQuery({
    queryKey: accountKey,
    queryFn: () => getAccount(client),
  });
}

// 계정이 바뀌는 동작 뒤에는 계정 정보·방 목록을 다시 읽음
function useAfterAccountChange() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: accountKey }),
      qc.invalidateQueries({ queryKey: ["rooms"] }),
    ]);
}

// 다른 계정으로 바뀌면 이전 계정 방이 잠깐이라도 보이지 않게 캐시를 비우고 다시 읽음
function useResetAfterAccountChange() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: accountKey }),
      qc.resetQueries({ queryKey: ["rooms"] }),
    ]);
}

// 성공하면 브라우저가 소셜 로그인 화면으로 이동
export function useSignIn() {
  const client = useClient();
  return useMutation({
    mutationFn: ({
      provider,
      ...options
    }: { provider: AuthProvider } & SignInOptions) =>
      signInWithProvider(client, provider, options),
  });
}

export function useLinkProvider() {
  const client = useClient();
  return useMutation({
    mutationFn: ({
      provider,
      redirectTo,
    }: {
      provider: AuthProvider;
      redirectTo: string;
    }) => linkProvider(client, provider, redirectTo),
  });
}

export function useUnlinkProvider() {
  const client = useClient();
  const after = useAfterAccountChange();
  return useMutation({
    mutationFn: (provider: AuthProvider) => unlinkProvider(client, provider),
    onSuccess: after,
  });
}

export function useSignOut() {
  const client = useClient();
  const after = useResetAfterAccountChange();
  return useMutation({
    mutationFn: () => signOut(client),
    onSuccess: after,
  });
}

export function useDeleteAccount() {
  const client = useClient();
  const after = useResetAfterAccountChange();
  return useMutation({
    mutationFn: () => deleteAccount(client),
    onSuccess: after,
  });
}

// 이미 가입된 계정으로 전환하기 전에 방 개수 확인
export function useAnonymousRoomCount() {
  const client = useClient();
  return useMutation({ mutationFn: () => countAnonymousRooms(client) });
}

// 이 기기 방을 새 계정으로 넘길 토큰을 보관 - 다음 로그인 직후 콜백이 사용
export function useStashRoomHandoff() {
  const client = useClient();
  return useMutation({ mutationFn: () => stashRoomHandoff(client) });
}

export function useCompleteSignIn() {
  const client = useClient();
  const after = useAfterAccountChange();
  return useMutation({
    mutationFn: (code: string) => completeSignIn(client, code),
    onSuccess: after,
  });
}

export function useStartWithdrawReauth() {
  const client = useClient();
  return useMutation({
    mutationFn: (redirectTo: string) => startWithdrawReauth(client, redirectTo),
  });
}

export function useFinishWithdrawReauth() {
  const client = useClient();
  const reset = useResetAfterAccountChange();
  return useMutation({
    mutationFn: (code: string) => finishWithdrawReauth(client, code),
    // 불일치로 로그아웃된 경우 화면의 계정·방 정보를 새 익명 세션 기준으로 정리
    onError: reset,
  });
}
