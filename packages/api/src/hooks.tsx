import type { Room } from "@gagufit/core";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { ApiClient } from "./client";
import {
  listAllModelRooms,
  listModelRooms,
  createModelRoom,
  deleteModelRoom,
  getModelRoomRecord,
  saveModelRoomData,
  updateModelRoom,
  type ModelRoomFields,
} from "./model-rooms";
import { isAdmin } from "./admin";
import { listProducts } from "./products";
import {
  createRoom,
  deleteRoom,
  getRoom,
  listRooms,
  saveRoom,
  type SaveResult,
} from "./rooms";
import {
  completeSignIn,
  finishWithdrawReauth,
  getAccount,
  signInWithProvider,
  signOut,
  startWithdrawReauth,
  deleteAccount,
  type AuthProvider,
  type SignInOptions,
} from "./auth";
import {
  addComment,
  createPost,
  deleteComment,
  deletePost,
  getNickname,
  getPost,
  listComments,
  listPosts,
  reportComment,
  reportPost,
  setLike,
  updateComment,
  updateNickname,
  updatePost,
  type PostInput,
  type PostListOptions,
} from "./community";
import {
  addProduct,
  getAdminPost,
  listProductRows,
  listReports,
  resolveReported,
  updateProduct,
  type ProductFilter,
  type ReportFilter,
  type ReportKind,
  type Resolution,
} from "./admin";
import {
  answerInquiry,
  createInquiry,
  getAdminInquiry,
  listAdminInquiries,
  listMyInquiries,
  type InquiryFilter,
  type InquiryInput,
} from "./inquiries";
import { claimRoomHandoff, discardRoomHandoff } from "./handoff";
import { withSession } from "./session";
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

export const inquiryKeys = {
  mine: ["inquiries", "mine"] as const,
};

export const modelRoomKeys = {
  list: ["model-rooms", "list"] as const,
  all: ["model-rooms", "all"] as const,
  record: (id: string) => ["model-rooms", "record", id] as const,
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
  const reset = useResetAfterAccountChange();
  // 세션 복구처럼 훅 밖에서 계정이 바뀌어도 이전 계정 캐시를 비움
  useEffect(() => {
    let userId: string | undefined;
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id;
      if (!id) return;
      const changed = userId !== undefined && id !== userId;
      userId = id;
      // 알림 안에서 기다리면 auth 잠금에 걸리므로 기다리지 않음
      if (changed) void reset();
    });
    return () => data.subscription.unsubscribe();
  }, [client]);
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
    queryFn: () => withSession(client, () => listRooms(client)),
  });
}

/** source - 마이룸이 기본, model은 관리자의 모델룸 편집 */
export type RoomSource = "room" | "model";

export function useRoomQuery(id: string, source: RoomSource = "room") {
  const client = useClient();
  return useQuery({
    queryKey:
      source === "model" ? modelRoomKeys.record(id) : roomKeys.detail(id),
    queryFn: () =>
      withSession(client, () =>
        source === "model"
          ? getModelRoomRecord(client, id)
          : getRoom(client, id),
      ),
  });
}

export function useCreateRoom() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (room: Room) =>
      withSession(client, () => createRoom(client, room)),
    onSuccess: () => qc.invalidateQueries({ queryKey: roomKeys.list }),
  });
}

// 편집기가 자체 상태로 편집하므로 detail 쿼리는 건드리지 않음
// 모델룸은 관리자만 쓰므로 충돌 없이 마지막 저장 우선
export function useSaveRoom(source: RoomSource = "room") {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      room,
      base,
    }: {
      id: string;
      room: Room;
      base: string;
    }): Promise<SaveResult> =>
      withSession(client, async () => {
        if (source === "model") {
          const { updatedAt } = await saveModelRoomData(client, id, room);
          return { status: "saved", updatedAt };
        }
        return saveRoom(client, id, room, base);
      }),
    onSuccess: () =>
      source === "model"
        ? refreshModelRooms(qc)
        : qc.invalidateQueries({ queryKey: roomKeys.list }),
  });
}

export function useDeleteRoom() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      withSession(client, () => deleteRoom(client, id)),
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: roomKeys.detail(id) });
      return qc.invalidateQueries({ queryKey: roomKeys.list });
    },
  });
}

// 마이룸의 공유 토큰 - 꺼져 있으면 null
export function useRoomShare(roomId: string) {
  const client = useClient();
  return useQuery({
    queryKey: roomKeys.share(roomId),
    queryFn: () => withSession(client, () => getShare(client, roomId)),
  });
}

// 켜기는 기존 토큰이 있으면 그대로 돌려줌 - 결과를 캐시에 바로 반영
export function useEnableShare(roomId: string) {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => withSession(client, () => enableShare(client, roomId)),
    onSuccess: (token) => qc.setQueryData(roomKeys.share(roomId), token),
  });
}

export function useDisableShare(roomId: string) {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => withSession(client, () => disableShare(client, roomId)),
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

// 익명은 관리자가 될 수 없어 묻지 않음 - 계정이 바뀌면 ["admin"] 캐시와 함께 초기화
export function useIsAdmin() {
  const client = useClient();
  const account = useAccount();
  return useQuery({
    queryKey: ["admin", "me"],
    queryFn: () => isAdmin(client),
    enabled: account.data?.isAnonymous === false,
    staleTime: Infinity,
  });
}

// 다른 계정으로 바뀌면 이전 계정 방이 잠깐이라도 보이지 않게 캐시를 비우고 다시 읽음
function useResetAfterAccountChange() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: accountKey }),
      qc.resetQueries({ queryKey: ["rooms"] }),
      qc.resetQueries({ queryKey: ["community"] }),
      qc.resetQueries({ queryKey: ["admin"] }),
      qc.resetQueries({ queryKey: ["model-rooms"] }),
      qc.resetQueries({ queryKey: inquiryKeys.mine }),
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

// 로그인 뒤 이 기기 익명 방 연동 - 방 목록 다시 읽기
export function useClaimRoomHandoff() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => claimRoomHandoff(client),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rooms"] }),
  });
}

// 로그인 뒤 이 기기 익명 계정을 방과 함께 폐기
export function useDiscardRoomHandoff() {
  const client = useClient();
  return useMutation({ mutationFn: () => discardRoomHandoff(client) });
}

// 로그인은 언제나 다른 계정으로 바뀜 - 익명 방이 잠깐 보이지 않게 비우고 다시 읽음
export function useCompleteSignIn() {
  const client = useClient();
  const reset = useResetAfterAccountChange();
  return useMutation({
    mutationFn: (code: string) => completeSignIn(client, code),
    onSuccess: reset,
  });
}

export function useStartWithdrawReauth() {
  const client = useClient();
  return useMutation({
    mutationFn: ({
      provider,
      redirectTo,
    }: { provider: AuthProvider } & SignInOptions) =>
      startWithdrawReauth(client, provider, redirectTo),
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

export const communityKeys = {
  posts: ["community", "posts"] as const,
  post: (id: string) => ["community", "post", id] as const,
  comments: (postId: string) => ["community", "comments", postId] as const,
  nickname: ["community", "nickname"] as const,
};

// 정렬·필터별 커서 방식 - 더 보기는 fetchNextPage
export function usePosts(options: Omit<PostListOptions, "cursor"> = {}) {
  const client = useClient();
  return useInfiniteQuery({
    queryKey: [
      ...communityKeys.posts,
      options.sort ?? "latest",
      options.area ?? "all",
    ],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      withSession(client, () =>
        listPosts(client, { ...options, cursor: pageParam }),
      ),
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function usePost(id: string) {
  const client = useClient();
  return useQuery({
    queryKey: communityKeys.post(id),
    queryFn: () => withSession(client, () => getPost(client, id)),
  });
}

export function useCreatePost() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ input, room }: { input: PostInput; room: Room }) =>
      withSession(client, () => createPost(client, input, room)),
    onSuccess: () => qc.invalidateQueries({ queryKey: communityKeys.posts }),
  });
}

export function useUpdatePost(id: string) {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PostInput) => updatePost(client, id, input),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: communityKeys.post(id) }),
        qc.invalidateQueries({ queryKey: communityKeys.posts }),
      ]),
  });
}

export function useDeletePost(id: string) {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => deletePost(client, id),
    onSuccess: () => {
      qc.removeQueries({ queryKey: communityKeys.post(id) });
      return qc.invalidateQueries({ queryKey: communityKeys.posts });
    },
  });
}

export function useComments(postId: string) {
  const client = useClient();
  return useQuery({
    queryKey: communityKeys.comments(postId),
    queryFn: () => withSession(client, () => listComments(client, postId)),
  });
}

// 댓글 수가 목록·상세에 보이므로 함께 다시 읽음
function useRefreshComments(postId: string) {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: communityKeys.comments(postId) }),
      qc.invalidateQueries({ queryKey: communityKeys.post(postId) }),
      qc.invalidateQueries({ queryKey: communityKeys.posts }),
    ]);
}

export function useAddComment(postId: string) {
  const client = useClient();
  const refresh = useRefreshComments(postId);
  return useMutation({
    mutationFn: (body: string) => addComment(client, postId, body),
    onSuccess: refresh,
  });
}

export function useUpdateComment(postId: string) {
  const client = useClient();
  const refresh = useRefreshComments(postId);
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) =>
      updateComment(client, id, body),
    onSuccess: refresh,
  });
}

export function useDeleteComment(postId: string) {
  const client = useClient();
  const refresh = useRefreshComments(postId);
  return useMutation({
    mutationFn: (id: string) => deleteComment(client, id),
    onSuccess: refresh,
  });
}

// 신고 여부(reported)가 목록·상세·댓글에 들어 있어 함께 다시 읽음
export function useReportPost() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => reportPost(client, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community"] }),
  });
}

// 추천 수·여부가 목록·상세에 들어 있어 함께 다시 읽음
export function useSetLike(postId: string) {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (liked: boolean) => setLike(client, postId, liked),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community"] }),
  });
}

export function useReportComment() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => reportComment(client, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community"] }),
  });
}

export function useNickname() {
  const client = useClient();
  return useQuery({
    queryKey: communityKeys.nickname,
    queryFn: () => getNickname(client),
  });
}

export function useUpdateNickname() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (nickname: string) => updateNickname(client, nickname),
    onSuccess: (result) => {
      if (result.status === "saved")
        return qc.invalidateQueries({ queryKey: ["community"] });
    },
  });
}

const adminKeys = {
  reports: ["admin", "reports"] as const,
  post: (id: string) => ["admin", "post", id] as const,
  products: ["admin", "products"] as const,
};

// 쪽·필터를 바꿀 때 이전 표를 유지해 깜빡이지 않게 함
export function useAdminReports(filter: ReportFilter) {
  const client = useClient();
  return useQuery({
    queryKey: [...adminKeys.reports, filter],
    queryFn: () => listReports(client, filter),
    placeholderData: keepPreviousData,
  });
}

export function useAdminPost(id: string) {
  const client = useClient();
  return useQuery({
    queryKey: adminKeys.post(id),
    queryFn: () => getAdminPost(client, id),
  });
}

// 처리 결과는 신고 표·상세·쇼룸에 모두 영향
export function useResolveReported() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { kind: ReportKind; id: string; resolution: Resolution }) =>
      resolveReported(client, v.kind, v.id, v.resolution),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["admin"] }),
        qc.invalidateQueries({ queryKey: ["community"] }),
      ]),
  });
}

export function useAdminProducts(filter: ProductFilter) {
  const client = useClient();
  return useQuery({
    queryKey: [...adminKeys.products, filter],
    queryFn: () => listProductRows(client, filter),
    placeholderData: keepPreviousData,
  });
}

// 편집기가 쓰는 상품 목록도 다시 읽게 함
function refreshProducts(qc: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: adminKeys.products }),
    qc.invalidateQueries({ queryKey: productKeys.list }),
  ]);
}

export function useAddProduct() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (row: Parameters<typeof addProduct>[1]) =>
      addProduct(client, row),
    onSuccess: () => refreshProducts(qc),
  });
}

export function useUpdateProduct() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      fields,
    }: {
      id: string;
      fields: Parameters<typeof updateProduct>[2];
    }) => updateProduct(client, id, fields),
    onSuccess: () => refreshProducts(qc),
  });
}

export function useMyInquiries(page: number) {
  const client = useClient();
  return useQuery({
    queryKey: [...inquiryKeys.mine, page],
    queryFn: () => listMyInquiries(client, page),
    placeholderData: keepPreviousData,
  });
}

export function useCreateInquiry() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: InquiryInput) => createInquiry(client, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: inquiryKeys.mine }),
  });
}

export function useAdminInquiries(filter: InquiryFilter) {
  const client = useClient();
  return useQuery({
    queryKey: ["admin", "inquiries", "list", filter],
    queryFn: () => listAdminInquiries(client, filter),
    placeholderData: keepPreviousData,
  });
}

export function useAdminInquiry(id: string) {
  const client = useClient();
  return useQuery({
    queryKey: ["admin", "inquiries", "detail", id],
    queryFn: () => getAdminInquiry(client, id),
  });
}

// 표·상세·작성자의 내 문의가 모두 바뀜
export function useAnswerInquiry(id: string) {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (answer: string) => answerInquiry(client, id, answer),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["admin", "inquiries"] }),
        qc.invalidateQueries({ queryKey: inquiryKeys.mine }),
      ]),
  });
}

export function useModelRooms() {
  const client = useClient();
  return useQuery({
    queryKey: modelRoomKeys.list,
    queryFn: () => listModelRooms(client),
  });
}

// 비공개 포함 - 관리자가 아니면 공개된 것만 옴
export function useAdminModelRooms() {
  const client = useClient();
  return useQuery({
    queryKey: modelRoomKeys.all,
    queryFn: () => listAllModelRooms(client),
  });
}

// 편집기가 여는 record는 저장할 때마다 다시 읽지 않게 목록만
const refreshModelRooms = (qc: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    qc.invalidateQueries({ queryKey: modelRoomKeys.list }),
    qc.invalidateQueries({ queryKey: modelRoomKeys.all }),
  ]);

export function useCreateModelRoom() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      init,
      room,
    }: {
      init: Parameters<typeof createModelRoom>[1];
      room: Room;
    }) => createModelRoom(client, init, room),
    onSuccess: () => refreshModelRooms(qc),
  });
}

export function useDeleteModelRoom() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteModelRoom(client, id),
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: modelRoomKeys.record(id) });
      return refreshModelRooms(qc);
    },
  });
}

export function useUpdateModelRoom() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      fields,
    }: {
      id: string;
      fields: Partial<ModelRoomFields>;
    }) => updateModelRoom(client, id, fields),
    onSuccess: () => refreshModelRooms(qc),
  });
}
