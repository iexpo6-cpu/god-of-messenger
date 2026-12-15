/**
 * 무거운 그림 후처리(배경 지우기 등)를 한 프레임에 하나씩만 돌린다.
 * 몬스터 수십 마리의 그림이 한꺼번에 도착해도 화면이 한 번에 수백 ms 멈추지 않고 여러 프레임에 나뉜다.
 */
const queue: Array<() => void> = [];
let scheduled = false;

const pump = () => {
    scheduled = false;
    const job = queue.shift();
    if (job) {
        try { job(); } catch (err) { console.error('[heavyJobQueue]', err); }
    }
    if (queue.length) schedule();
};

const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    // 숨은 탭에서는 rAF가 멈추므로 시간 제한 타이머도 같이 걸어 둔다
    let fired = false;
    const run = () => { if (fired) return; fired = true; pump(); };
    requestAnimationFrame(run);
    setTimeout(run, 250);
};

export const runHeavyJob = (job: () => void) => {
    queue.push(job);
    schedule();
};

/** 그림을 미리 해독해 두면 그리기 단계에서 동기 해독으로 멈추지 않는다. 실패해도 그대로 이어 간다 */
export const decodeThen = (img: HTMLImageElement, next: () => void) => {
    if (typeof img.decode === 'function') img.decode().then(next, next);
    else next();
};
