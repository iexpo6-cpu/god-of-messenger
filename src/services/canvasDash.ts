/**
 * 모든 이동 캔버스 공통 돌진. Shift 키나 D패드의 "돌진" 버튼을 누르면 잠깐 빠르게 내닫는다.
 * 캔버스는 이동 속도에 dashBoost() 를 곱하고, 방향 입력을 dashInput() 에 한 번 통과시키면 된다.
 */
const DURATION_MS = 220;
const COOLDOWN_MS = 600;
const BOOST = 3;

let until = 0;
let readyAt = 0;
/** 마지막으로 누른 방향: 손을 뗀 채 돌진하면 이쪽으로 내닫는다 */
let last = { vx: 0, vy: 1 };

export const triggerDash = (): void => {
    const now = performance.now();
    if (now < readyAt) return;
    until = now + DURATION_MS;
    readyAt = now + COOLDOWN_MS;
};

export const dashBoost = (): number => (performance.now() < until ? BOOST : 1);

/** 방향 입력이 없어도 돌진 중이면 마지막 방향을 돌려준다. 눌러 둔 목적지로 걷는 중(hasTarget)이면 그 길로 돌진한다. */
export const dashInput = (vx: number, vy: number, hasTarget = false): { vx: number; vy: number } => {
    if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        last = { vx: vx / len, vy: vy / len };
        return { vx, vy };
    }
    if (!hasTarget && performance.now() < until) return { ...last };
    return { vx, vy };
};

if (typeof window !== 'undefined') {
    window.addEventListener('keydown', e => {
        if (e.key !== 'Shift' || e.repeat) return;
        const el = e.target as HTMLElement | null;
        if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
        triggerDash();
    });
}
