// 브라우저 기본 alert/confirm 대신 쓰는 게임식 알림·확인창의 대기열.
// 화면은 components/GameDialogHost.tsx가 그린다.

export interface GameDialogRequest {
  id: number;
  kind: 'alert' | 'confirm';
  message: string;
  resolve: (ok: boolean) => void;
}

let queue: GameDialogRequest[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach(listener => listener());

export const subscribeGameDialog = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const getGameDialog = (): GameDialogRequest | null => queue[0] ?? null;

export const closeGameDialog = (ok: boolean) => {
  const [current, ...rest] = queue;
  if (!current) return;
  queue = rest;
  emit();
  current.resolve(ok);
};

const open = (kind: GameDialogRequest['kind'], message: unknown) =>
  new Promise<boolean>(resolve => {
    queue = [...queue, { id: nextId++, kind, message: String(message ?? ''), resolve }];
    emit();
  });

export const gameAlert = (message?: unknown) => {
  // 같은 알림이 연달아 쌓이면 한 번만 보여 준다
  const last = queue[queue.length - 1];
  if (last && last.kind === 'alert' && last.message === String(message ?? '')) return;
  void open('alert', message);
};

export const gameConfirm = (message: string) => open('confirm', message);
