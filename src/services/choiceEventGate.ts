/**
 * 선택형 이벤트(ChoiceEventModal) 잠시 보류.
 * 학교 캔버스가 사건을 NPC 연출로 먼저 보여 주는 동안, 같은 id의 선택 창이 바로 뜨지 않게 막는다.
 */
import { useSyncExternalStore } from 'react';

let heldId: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

export const holdChoiceEvent = (id: string | undefined) => {
  if (!id || heldId === id) return;
  heldId = id;
  emit();
};

export const releaseChoiceEvent = () => {
  if (heldId === null) return;
  heldId = null;
  emit();
};

export const getHeldChoiceEventId = () => heldId;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useHeldChoiceEventId = () => useSyncExternalStore(subscribe, getHeldChoiceEventId);
