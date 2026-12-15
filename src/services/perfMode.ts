/**
 * 그래픽 품질(자동·높음·낮음)과 성능 표시.
 * 낮음이면 전투·연출이 번짐과 오라를 빼고 30fps로 그린다. 높음은 원래 화면 그대로.
 */
export type QualitySetting = 'auto' | 'high' | 'low';

const QUALITY_KEY = 'shinryoku_gfx_quality';
const STATS_KEY = 'shinryoku_perf_stats';

const read = (key: string): string | null => {
    try { return localStorage.getItem(key); } catch { return null; }
};
const write = (key: string, value: string) => {
    try { localStorage.setItem(key, value); } catch { /* 저장이 막힌 브라우저 */ }
};

const saved = typeof window !== 'undefined' ? read(QUALITY_KEY) : null;
let quality: QualitySetting = saved === 'high' || saved === 'low' ? saved : 'auto';
let showStats = typeof window !== 'undefined' && read(STATS_KEY) === '1';
/** 손가락으로 쓰는 기기(태블릿·휴대폰) */
const isTouchDevice = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
/** 자동일 때 낮음으로 내려갔는지 (이번 실행 동안 유지). 터치 기기는 처음부터 낮음으로 시작해 첫 전투의 렉을 피한다 */
let autoLow = quality === 'auto' && isTouchDevice();

export const getQualitySetting = () => quality;
export const isLowSpec = () => quality === 'low' || (quality === 'auto' && autoLow);
export const isPerfStatsShown = () => showStats;

export const setQualitySetting = (next: QualitySetting) => {
    quality = next;
    autoLow = next === 'auto' && isTouchDevice();
    write(QUALITY_KEY, next);
    apply();
};

export const setPerfStatsShown = (next: boolean) => {
    showStats = next;
    if (next) startLongTaskLog();
    write(STATS_KEY, next ? '1' : '0');
    apply();
};

// ---------------------------------------------------------------- 프레임 시간 재기

let rafId = 0;
let lastTs = 0;
let windowStart = 0;
let frames = 0;
let slow = 0;
/** 연달아 느렸던 0.5초 구간 수 */
let slowSeconds = 0;
/** 이 시간(ms)마다 평균 프레임을 따진다 */
const WINDOW_MS = 500;
/** 느린 구간이 이만큼 이어지면 낮음으로 내린다 (1초) */
const SLOW_WINDOWS = 2;
let box: HTMLDivElement | null = null;

const tick = (now: number) => {
    const gap = now - lastTs;
    lastTs = now;
    // 다른 창에 갔다 온 것처럼 크게 끊긴 구간은 버린다
    if (document.hidden || gap > 500) {
        windowStart = now;
        frames = slow = 0;
    } else {
        frames++;
        if (gap > 33.5) slow++;
        const span = now - windowStart;
        if (span >= WINDOW_MS) {
            const fps = (frames * 1000) / span;
            // 절전 모드의 30fps 고정은 느린 것으로 치지 않는다
            slowSeconds = fps < 27 ? slowSeconds + 1 : 0;
            if (quality === 'auto' && !autoLow && slowSeconds >= SLOW_WINDOWS) {
                autoLow = true;
                apply();
            }
            if (box) {
                box.textContent = `${Math.round(fps)}fps · 느린 프레임 ${slow}\n`
                    + `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio || 1}x\n`
                    + `품질 ${isLowSpec() ? '낮음' : '높음'}${quality === 'auto' ? ' (자동)' : ''}`;
            }
            windowStart = now;
            frames = slow = 0;
        }
    }
    rafId = needsMonitor() ? requestAnimationFrame(tick) : 0;
};

/** 재야 할 일이 있을 때만 돈다 */
const needsMonitor = () => showStats || (quality === 'auto' && !autoLow);

const apply = () => {
    document.documentElement.classList.toggle('low-spec', isLowSpec());
    if (showStats && !box) {
        box = document.createElement('div');
        box.style.cssText = 'position:fixed;left:6px;top:6px;z-index:2147483647;pointer-events:none;white-space:pre;'
            + 'font:700 12px/1.45 sans-serif;color:#a7f3d0;background:rgba(2,6,23,0.85);padding:5px 9px;border-radius:8px;';
        box.textContent = '재는 중…';
        document.body.appendChild(box);
    } else if (!showStats && box) {
        box.remove();
        box = null;
    }
    if (needsMonitor() && !rafId) {
        lastTs = windowStart = performance.now();
        frames = slow = slowSeconds = 0;
        rafId = requestAnimationFrame(tick);
    }
};

export const initPerfMode = () => { apply(); startLongTaskLog(); };

// ---------------------------------------------------------------- 단계별 시간 기록
// 성능 표시를 켠 동안만 쌓는다. 렉이 걸린 화면에서 "복사"로 숫자만 보내면 원인을 좁힐 수 있다.

interface PerfEntry { at: number; label: string; ms: number; note?: string }
const log: PerfEntry[] = [];
const LOG_MAX = 100;
let longTaskStarted = false;

const pushLog = (label: string, ms: number, note?: string) => {
    if (!showStats) return;
    log.push({ at: Date.now(), label, ms: Math.round(ms * 10) / 10, note });
    if (log.length > LOG_MAX) log.shift();
};

/** 한 단계에 걸린 시간을 기록하고 결과 함수를 돌려준다. 예: const done = perfStart('전투 시작'); … done(); */
export const perfStart = (label: string) => {
    const t0 = performance.now();
    return (note?: string) => pushLog(label, performance.now() - t0, note);
};

/** 이미 잰 시간을 그대로 기록한다 */
export const perfRecord = (label: string, ms: number, note?: string) => pushLog(label, ms, note);

/** 화면을 막는 긴 작업(50ms 이상)을 현재 화면 이름과 함께 기록한다 */
const currentScene = () => {
    if (document.querySelector('canvas[data-bg3-arena]')) return '전투';
    return document.querySelector('[data-perf-scene]')?.getAttribute('data-perf-scene') || '일반';
};

function startLongTaskLog() {
    if (longTaskStarted || typeof PerformanceObserver === 'undefined') return;
    longTaskStarted = true;
    try {
        const obs = new PerformanceObserver(list => {
            if (!showStats) return;
            for (const e of list.getEntries()) pushLog('긴 작업', e.duration, currentScene());
        });
        obs.observe({ entryTypes: ['longtask'] });
    } catch { /* 지원하지 않는 브라우저 */ }
    // 100ms 이상 걸린 화면 한 장은 어느 스크립트(파일:글자 위치)가 오래 잡았는지까지 남긴다
    try {
        const loaf = new PerformanceObserver(list => {
            if (!showStats) return;
            for (const e of list.getEntries() as any[]) {
                if (e.duration < 100) continue;
                const scripts: any[] = e.scripts || [];
                const top = [...scripts].sort((a, b) => b.duration - a.duration)[0];
                const scriptMs = Math.round(scripts.reduce((sum, s) => sum + s.duration, 0));
                const where = top
                    ? `${top.sourceFunctionName || top.invoker || '?'} ${String(top.sourceURL || '').split('/').pop()}:${top.sourceCharPosition}`
                    : '스크립트 없음';
                const paint = e.renderStart ? Math.max(0, Math.round(e.startTime + e.duration - e.renderStart)) : 0;
                pushLog('느린 화면', e.duration, `${currentScene()} · 스크립트 ${scriptMs}ms · 그리기 ${paint}ms · ${where}`);
            }
        });
        loaf.observe({ type: 'long-animation-frame' } as any);
    } catch { /* 지원하지 않는 브라우저 */ }
}

/** 성능 표시 창에서 복사할 글 */
export const getPerfReport = (): string => {
    const head = `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio || 1}x · 품질 ${isLowSpec() ? '낮음' : '높음'}${quality === 'auto' ? '(자동)' : ''}`;
    if (!log.length) return `${head}\n기록 없음 (성능 표시를 켠 뒤 렉이 걸리는 동작을 한 번 해 주세요)`;
    const lines = log.slice(-70).map(e => {
        const t = new Date(e.at);
        const hh = `${t.getHours()}`.padStart(2, '0') + ':' + `${t.getMinutes()}`.padStart(2, '0') + ':' + `${t.getSeconds()}`.padStart(2, '0');
        return `${hh} ${e.label} ${e.ms}ms${e.note ? ` (${e.note})` : ''}`;
    });
    return `${head}\n${lines.join('\n')}`;
};

// ---------------------------------------------------------------- 가려진 맵

const covered = new WeakMap<HTMLCanvasElement, { at: number; value: boolean }>();

/** 캔버스가 화면을 덮는 창에 완전히 가려졌는지. 가려진 맵은 다시 그리지 않아도 된다 */
export const isCanvasCovered = (canvas: HTMLCanvasElement | null | undefined): boolean => {
    if (!canvas) return false;
    const now = performance.now();
    const last = covered.get(canvas);
    if (last && now - last.at < 400) return last.value;

    const rect = canvas.getBoundingClientRect();
    const x = Math.min(window.innerWidth - 1, Math.max(0, rect.left + rect.width / 2));
    const y = Math.min(window.innerHeight - 1, Math.max(0, rect.top + rect.height / 2));
    let el = document.elementFromPoint(x, y);
    let value = false;
    while (el && el !== document.body && !el.contains(canvas)) {
        const box = el.getBoundingClientRect();
        if (box.width >= window.innerWidth * 0.95 && box.height >= window.innerHeight * 0.95
            && getComputedStyle(el).position === 'fixed') {
            value = true;
            break;
        }
        el = el.parentElement;
    }
    covered.set(canvas, { at: now, value });
    return value;
};
