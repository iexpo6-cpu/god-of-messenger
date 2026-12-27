/**
 * 모든 이동 캔버스 공통 돌진. Shift 키나 D패드의 "돌진" 버튼을 누르면 잠깐 빠르게 내닫는다.
 * 캔버스는 이동 속도에 dashBoost() 를 곱하고, 방향 입력을 dashInput() 에 한 번 통과시키면 된다.
 * blinkJump() 까지 부르면 순간이동이 벽 너머의 빈자리로 건너뛴다.
 */
import { playMoveSound } from './moveSfx';

const DURATION_MS = 220;
const COOLDOWN_MS = 600;
const BOOST = 3;
// 순간이동: 잠깐 캐릭터를 감추고 착지 지점으로 건너뛴다. blinkJump 를 안 부르는 화면에서는 아주 빠르게 옮기는 것으로 대신한다.
const BLINK_MS = 170;
const BLINK_BOOST = 7;
const BLINK_COOLDOWN_MS = 900;

let until = 0;
let readyAt = 0;
/** 지금 진행 중인 이동이 순간이동인지 */
let blinking = false;
/** 마지막으로 누른 방향: 손을 뗀 채 돌진하면 이쪽으로 내닫는다 */
let last = { vx: 0, vy: 1 };

export const triggerDash = (): void => {
    const now = performance.now();
    if (!unlocked || now < readyAt) return;
    blinking = blinkUnlocked;
    battleColor = undefined;
    until = now + (blinking ? BLINK_MS : DURATION_MS);
    if (blinking) {
        blinkSeq += 1;
        blinkAt = now;
        playMoveSound('blinkOut');
        playMoveSound('blinkIn', BLINK_MS / 1000);
    } else {
        playMoveSound('dash');
    }
    readyAt = now + (blinking ? BLINK_COOLDOWN_MS : COOLDOWN_MS);
};

/** 효과 색: 지도는 배운 이동 스킬의 색, 전투는 지금 쓰는 스킬의 색 */
let mapColor: string | null = null;
let battleColor: string | null | undefined;
export const setMoveFxColor = (color: string | null): void => { mapColor = color; };

/** 전투처럼 따로 움직이는 화면에서 돌진 연출만 켠다. 돌려받은 함수를 부르면 끈다. */
export const playDashFx = (color: string | null = null): (() => void) => {
    battleColor = color;
    const end = performance.now() + 2000;
    blinking = false;
    until = end;
    playMoveSound('dash');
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
/** 텔레포트를 배운 캐릭터는 돌진 대신 순간이동한다 */
let blinkUnlocked = false;
export const setBlinkUnlocked = (value: boolean): void => {
    if (blinkUnlocked === value) return;
    blinkUnlocked = value;
    listeners.forEach(fn => fn());
};
export const isBlinkUnlocked = (): boolean => blinkUnlocked;
export const subscribeDashUnlock = (fn: () => void): (() => void) => {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
};

export const dashBoost = (): number => {
    if (performance.now() >= until) return 1;
    if (!blinking) return BOOST;
    return jumpedUntil === until ? 1 : BLINK_BOOST;
};

let blinkSeq = 0;
let blinkAt = 0;
let jumpedUntil = 0;
export type BlinkJump = { seq: number; at: number; fromX: number; fromY: number; toX: number; toY: number; blocked: (x: number, y: number) => boolean };
let lastJump: BlinkJump | null = null;
export const getLastBlinkJump = (): BlinkJump | null => lastJump;

type Walker = {
    x: number; y: number; blinkSeq?: number;
    targetX?: number | null; targetY?: number | null;
    target?: [number, number] | null;
};

/**
 * 순간이동을 눌렀으면 진행 방향의 가장 먼 빈자리(최대 reach)로 옮긴다. 사이의 벽은 건너뛴다.
 * 방향 입력이 없으면 눌러 둔 목적지 쪽(목적지를 넘지 않음), 그것도 없으면 마지막 방향이다.
 */
export const blinkJump = (p: Walker, vx: number, vy: number, blocked: (x: number, y: number) => boolean, reach = 190): boolean => {
    if (p.blinkSeq === blinkSeq) return false;
    p.blinkSeq = blinkSeq;
    if (!blinking || performance.now() - blinkAt > 120) return false;
    let dx = vx, dy = vy, max = reach;
    const steering = dx !== 0 || dy !== 0;
    if (!steering) {
        const goal = p.target ?? (p.targetX != null && p.targetY != null ? [p.targetX, p.targetY] : null);
        if (goal) {
            dx = goal[0] - p.x;
            dy = goal[1] - p.y;
            max = Math.min(reach, Math.hypot(dx, dy));
        } else {
            dx = last.vx;
            dy = last.vy;
        }
    }
    const len = Math.hypot(dx, dy);
    if (!len) return false;
    for (let d = max; d >= 24; d -= 8) {
        const x = p.x + (dx / len) * d;
        const y = p.y + (dy / len) * d;
        if (blocked(x, y)) continue;
        lastJump = { seq: blinkSeq, at: performance.now(), fromX: p.x, fromY: p.y, toX: x, toY: y, blocked };
        p.x = x;
        p.y = y;
        jumpedUntil = until;
        // 방향키로 건너뛰었으면 예전 목적지는 버린다
        if (steering) {
            if (p.target !== undefined) p.target = null;
            if (p.targetX !== undefined) { p.targetX = null; p.targetY = null; }
        }
        return true;
    }
    return false;
};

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
type Flash = Point & { kind: 0 | 1 };
const FLASH_MS = 320;
type Trail = { flashes: Flash[]; hidden: number; x: number; y: number; angle: number; puffs: Point[]; ghosts: Point[]; burst: (Point & { angle: number }) | null; dash: number; seen: number };

const trails = new WeakMap<HTMLCanvasElement, Trail>();
let sheet: HTMLImageElement | null = null;
const fxSheet = (): HTMLImageElement | null => {
    if (!sheet) {
        sheet = new Image();
        sheet.src = 'assets/visuals/fx/dash_fx.webp';
    }
    return sheet.complete && sheet.naturalWidth > 0 ? sheet : null;
};

let tpSheet: HTMLImageElement | null = null;
const teleportSheet = (): HTMLImageElement | null => {
    if (!tpSheet) {
        tpSheet = new Image();
        tpSheet.src = 'assets/visuals/fx/teleport_fx.webp';
    }
    return tpSheet.complete && tpSheet.naturalWidth > 0 ? tpSheet : null;
};

const tinted = new Map<string, HTMLCanvasElement>();
/** 효과 그림을 색으로 물들인다. 밝은 심지는 살려 두고, 한 번 만든 것은 다시 쓴다. */
const paint = (img: HTMLImageElement | null, color: string | null): CanvasImageSource | null => {
    if (!img || !color) return img;
    const key = `${img.src}|${color}`;
    let out = tinted.get(key);
    if (!out) {
        out = document.createElement('canvas');
        out.width = img.naturalWidth;
        out.height = img.naturalHeight;
        const c = out.getContext('2d');
        if (!c) return img;
        c.drawImage(img, 0, 0);
        c.globalCompositeOperation = 'multiply';
        c.fillStyle = color;
        c.fillRect(0, 0, out.width, out.height);
        c.globalCompositeOperation = 'destination-in';
        c.drawImage(img, 0, 0);
        c.globalCompositeOperation = 'source-atop';
        c.globalAlpha = 0.25;
        c.drawImage(img, 0, 0);
        tinted.set(key, out);
    }
    return out;
};

/** 동료가 순간이동할 때의 섬광. since 부터 지난 시간으로 그리고, 끝나면 false */
export const drawBlinkFlash = (ctx: CanvasRenderingContext2D, x: number, y: number, kind: 0 | 1, color: string | null, since: number): boolean => {
    const age = performance.now() - since;
    if (age >= FLASH_MS) return false;
    const img = paint(teleportSheet(), color);
    if (img && age >= 0) {
        const k = Math.min(3, Math.floor((age / FLASH_MS) * 4));
        stamp(ctx, img, k, 2, x, y + 2, 58, 0.55);
        stamp(ctx, img, k, kind, x, y - 16, 76, 0.55);
    }
    return true;
};

const stamp = (ctx: CanvasRenderingContext2D, img: CanvasImageSource, col: number, row: number, x: number, y: number, size: number, anchorY: number, angle = 0) => {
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
        tr = { flashes: [], hidden: 0, x: footX, y: footY, angle: 0, puffs: [], ghosts: [], burst: null, dash: 0, seen: now };
        trails.set(ctx.canvas, tr);
    }
    if (now - tr.seen > 120) {
        tr.x = footX;
        tr.y = footY;
    }
    tr.seen = now;
    const color = battleColor !== undefined ? battleColor : mapColor;
    const img = paint(fxSheet(), color);
    const step = Math.hypot(footX - tr.x, footY - tr.y);
    // 순간 이동(맵 전환 등)은 흔적을 남기지 않는다
    if (step > 120) {
        tr.puffs = [];
        tr.ghosts = [];
        tr.burst = null;
    } else if (step > 0.5) {
        tr.angle = Math.atan2(footY - tr.y, footX - tr.x);
    }
    // 순간이동: 떠난 자리와 나타난 자리에 섬광을 남기고, 옮기는 동안은 캐릭터를 그리지 않는다
    const tpImg = paint(teleportSheet(), color);
    if (blinking && now < until) {
        if (tr.hidden !== until) {
            tr.hidden = until;
            tr.flashes.push({ x: tr.x, y: tr.y, t: now, kind: 0 });
        }
        tr.x = footX;
        tr.y = footY;
    } else if (tr.hidden) {
        tr.hidden = 0;
        tr.flashes.push({ x: footX, y: footY, t: now, kind: 1 });
    }
    tr.flashes = tr.flashes.filter(q => now - q.t < FLASH_MS);
    const flash = () => {
        if (!tpImg) return;
        for (const q of tr.flashes) {
            const k = Math.min(3, Math.floor(((now - q.t) / FLASH_MS) * 4));
            stamp(ctx, tpImg, k, 2, q.x, q.y + 2, 58, 0.55);
            stamp(ctx, tpImg, k, q.kind, q.x, q.y - 16, 76, 0.55);
        }
    };
    if (tr.hidden) {
        tr.puffs = [];
        tr.ghosts = [];
        tr.burst = null;
        flash();
        return;
    }
    const dashing = !blinking && now < until;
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
    flash();
};
