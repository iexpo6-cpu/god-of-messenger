/**
 * 교내 돌발 사건을 장면으로 보여 주는 대본 형식. 사건 하나 = 대본 하나 (scripts.ts에 등록).
 * 흐름: 발생 장면(intro) → 선택 → (조작) → 결과 장면(outcome) → 결과 글
 */
import type { StageView } from '../../../utils/stageCanvasKit';

export interface IncidentActors {
    player: { name: string; url: string };
    mate: { name: string; url: string };
    /** 구경꾼·경쟁자로 쓰는 다른 학생들 */
    others: { name: string; url: string }[];
}

export interface IncidentDrawState {
    actors: IncidentActors;
    phase: 'intro' | 'choice' | 'play' | 'outcome';
    /** 지금 단계가 시작된 뒤 지난 시간(ms) */
    t: number;
    now: number;
    /** 고른 선택지 (선택 전에는 -1) */
    option: number;
    passed: boolean;
    /** 조작 진행도 0~1 */
    progress: number;
}

/** 연타: 제한 시간 안에 goal번 누른다. 능력치 판정 확률(chance)이 높을수록 goal이 줄어든다 */
export interface MashGame {
    kind: 'mash';
    title: string;
    button: string;
    ms: number;
    goal: (chance: number) => number;
}

export interface IncidentScript {
    backdrop: string;
    /** 발생 장면 대사. speaker가 없으면 내레이션 */
    intro: (actors: IncidentActors) => { speaker?: string; text: string }[];
    /** 선택지 번호 → 조작. 없는 선택지는 바로 결과 장면 */
    games: Record<number, MashGame>;
    /** 결과 장면 길이(ms) */
    outcomeMs: number;
    draw: (ctx: CanvasRenderingContext2D, view: StageView, s: IncidentDrawState) => void;
}
