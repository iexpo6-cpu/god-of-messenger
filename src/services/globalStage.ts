/**
 * 창이 곧바로 닫히는 곳(스킬 강화·연구 완료 등)에서도 연출을 띄울 수 있게, 앱 전체 무대로 대본을 보낸다.
 * RosterStageWatcher가 받아서 차례대로 재생한다.
 */
import type { EventSceneScript } from './choiceEventScenes';

type Listener = (s: EventSceneScript) => void;
const listeners = new Set<Listener>();

export const playGlobalStage = (s: EventSceneScript | null | undefined) => {
    if (!s) return;
    listeners.forEach(fn => fn(s));
};

export const subscribeGlobalStage = (fn: Listener) => {
    listeners.add(fn);
    return () => {
        listeners.delete(fn);
    };
};
