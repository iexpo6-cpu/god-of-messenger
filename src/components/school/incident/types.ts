/**
 * 교내 돌발 사건을 장면으로 보여 주는 대본 형식. 사건 하나 = 대본 하나 (scripts.ts에 등록).
 * 흐름: 발생 장면 → 선택 → (조작 또는 실제 전투) → 결과 장면 → 결과 글
 */
import type { StageView } from '../../../utils/stageCanvasKit';

export interface IncidentPerson {
    name: string;
    url: string;
}

export interface IncidentActors {
    player: IncidentPerson;
    mate: IncidentPerson;
    teacher: IncidentPerson;
    senior: IncidentPerson;
    /** 구경꾼·경쟁자로 쓰는 다른 학생들 */
    others: IncidentPerson[];
    /** 야외 사냥터에서 흘러든 새끼 마수 */
    monster?: IncidentPerson;
    /** 사건에만 나오는 바깥 사람 (수학여행의 소매치기·현지 학생) */
    guest?: IncidentPerson;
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

/** 타이밍: 왕복하는 표시가 가운데 구역에 올 때 누른다. rounds번 중 need번 맞히면 성공 */
export interface TimingGame {
    kind: 'timing';
    title: string;
    button: string;
    rounds: number;
    need: number;
    /** 표시가 한쪽 끝에서 반대쪽까지 가는 시간(ms) */
    sweepMs: number;
    /** 성공 구역 폭 (0~1) */
    zone: (chance: number) => number;
}

export type IncidentGame = MashGame | TimingGame;

export interface IncidentScript {
    backdrop: string;
    /** 밤 장면은 푸르게 덮는다 */
    night?: boolean;
    /** 선택지 번호 → 조작. 없는 선택지는 바로 결과 장면 */
    games?: Record<number, IncidentGame>;
    /** 실제 전투로 가는 선택지 번호 */
    fights?: number[];
    /** 결과 장면 길이(ms) */
    outcomeMs: number;
    draw: (ctx: CanvasRenderingContext2D, view: StageView, s: IncidentDrawState) => void;
}
