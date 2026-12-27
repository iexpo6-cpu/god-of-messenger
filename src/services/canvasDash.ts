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
    if (!unlocked || now < readyAt) return;
    until = now + DURATION_MS;
    readyAt = now + COOLDOWN_MS;
};

/** 전투처럼 따로 움직이는 화면에서 돌진 연출만 켠다. 돌려받은 함수를 부르면 끈다. */
export const playDashFx = (): (() => void) => {
    const end = performance.now() + 2000;
    until = end;
    return () => { if (until === end) until = 0; };
};

/** 이동 스킬을 배운 캐릭터만 지도에서 돌진할 수 있다 */
let unlocked = false;
const listeners = new Set<() => void>();
export const setDashUnlocked = (value: boolean): void => {
    if (unlocked === value) return;
    unlocked = value;
    listeners.forEach(fn => fn());
};
export const isDashUnlocked = (): boolean => unlocked;
export const subscribeDashUnlock = (fn: () => void): (() => void) => {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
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

// ── 돌진 연출: 출발 충격파 · 발밑 먼지 · 속도선(그림) + 흐린 잔상(캐릭터를 다시 그림)
const CELL = 144;
const PUFF_MS = 360;
const GHOST_MS = 200;
const BURST_MS = 260;

type Point = { x: number; y: number; t: number };
type Trail = { x: number; y: number; angle: number; puffs: Point[]; ghosts: Point[]; burst: (Point & { angle: number }) | null; dash: number; seen: number };

const trails = new WeakMap<HTMLCanvasElement, Trail>();
let sheet: HTMLImageElement | null = null;
const fxSheet = (): HTMLImageElement | null => {
    if (!sheet) {
        sheet = new Image();
        sheet.src = 'assets/visuals/fx/dash_fx.webp';
    }
    return sheet.complete && sheet.naturalWidth > 0 ? sheet : null;
};

const stamp = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, col: number, row: number, x: number, y: number, size: number, anchorY: number, angle = 0) => {
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.drawImage(img, col * CELL, row * CELL, CELL, CELL, -size / 2, -size * anchorY, size, size);
    ctx.restore();
};

/**
 * 플레이어를 그리는 코드를 감싼다. footX/footY 는 발밑 근처의 좌표, draw 는 캐릭터만 그리는 함수(이름표 제외).
 * active 가 false 면 그대로 그리기만 하므로, 여러 인물을 한 반복문에서 그리는 곳에도 쓸 수 있다.
 */
export const drawWithDash = (ctx: CanvasRenderingContext2D, footX: number, footY: number, draw: () => void, active = true): void => {
    if (!active) {
        draw();
        return;
    }
    const now = performance.now();
    let tr = trails.get(ctx.canvas);
    if (!tr) {
        tr = { x: footX, y: footY, angle: 0, puffs: [], ghosts: [], burst: null, dash: 0, seen: now };
        trails.set(ctx.canvas, tr);
    }
    if (now - tr.seen > 120) {
        tr.x = footX;
        tr.y = footY;
    }
    tr.seen = now;
    const img = fxSheet();
    const step = Math.hypot(footX - tr.x, footY - tr.y);
    // 순간 이동(맵 전환 등)은 흔적을 남기지 않는다
    if (step > 120) {
        tr.puffs = [];
        tr.ghosts = [];
        tr.burst = null;
    } else if (step > 0.5) {
        tr.angle = Math.atan2(footY - tr.y, footX - tr.x);
    }
    const dashing = now < until;
    const moving = step > 0.5 && step <= 120;
    if (dashing && moving) {
        if (tr.dash !== until) {
            tr.dash = until;
            tr.burst = { x: tr.x, y: tr.y, t: now, angle: tr.angle };
        }
        const lastGhost = tr.ghosts[tr.ghosts.length - 1];
        if (!lastGhost || Math.hypot(footX - lastGhost.x, footY - lastGhost.y) >= 14) tr.ghosts.push({ x: tr.x, y: tr.y, t: now });
        const lastPuff = tr.puffs[tr.puffs.length - 1];
        if (!lastPuff || Math.hypot(footX - lastPuff.x, footY - lastPuff.y) >= 38) tr.puffs.push({ x: tr.x, y: tr.y, t: now });
    }
    tr.x = footX;
    tr.y = footY;
    tr.puffs = tr.puffs.filter(q => now - q.t < PUFF_MS);
    tr.ghosts = tr.ghosts.filter(q => now - q.t < GHOST_MS);
    if (tr.burst && now - tr.burst.t >= BURST_MS) tr.burst = null;

    if (img) {
        for (const q of tr.puffs) {
            const k = (now - q.t) / PUFF_MS;
            ctx.save();
            ctx.globalAlpha *= 0.85 * (1 - k * 0.6);
            stamp(ctx, img, Math.min(3, Math.floor(k * 4)), 0, q.x, q.y + 4, 46, 0.8);
            ctx.restore();
        }
        if (tr.burst) {
            const k = (now - tr.burst.t) / BURST_MS;
            stamp(ctx, img, Math.min(3, Math.floor(k * 4)), 2, tr.burst.x, tr.burst.y - 18, 64, 0.5, tr.burst.angle);
        }
        if (dashing && moving) {
            const back = 30;
            stamp(ctx, img, Math.floor(now / 50) % 4, 1, footX - Math.cos(tr.angle) * back, footY - 20 - Math.sin(tr.angle) * back, 68, 0.5, tr.angle);
        }
    }
    // ctx.filter 를 못 쓰는 브라우저에서는 잔상이 진하게 겹치므로 잔상만 생략한다
    if (typeof ctx.filter === 'string') {
        for (const q of tr.ghosts) {
            const k = (now - q.t) / GHOST_MS;
            ctx.save();
            ctx.filter = `opacity(${(0.45 * (1 - k)).toFixed(2)})`;
            ctx.translate(q.x - footX, q.y - footY);
            draw();
            ctx.restore();
        }
    }
    draw();
};
