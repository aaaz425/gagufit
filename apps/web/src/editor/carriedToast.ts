// 편집기가 방을 불러올 때 스토어 토스트를 비우므로 화면 이동 뒤에 띄울 토스트를 방 id와 함께 보관
let carried: { roomId: string; message: string } | null = null;

export function carryToast(roomId: string, message: string): void {
  carried = { roomId, message };
}

export function takeCarriedToast(roomId: string): string | null {
  const found = carried?.roomId === roomId ? carried.message : null;
  carried = null;
  return found;
}
