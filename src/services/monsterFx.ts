/**
 * 몬스터 전투 효과. public/assets/visuals/fx/<이름>.webp, 4칸(256px)짜리 띠.
 * 먼지만 제 색이 있고 나머지는 흰 그림이라 원하는 색을 입혀 빛처럼 더해 그린다.
 */
import { ATTACK_MS, HURT_MS, type AttackMotion } from './unitMotion';
import { getStageArt } from '../utils/stageCanvasKit';

type FxName = 'dust' | 'hit' | 'charge' | 'burst' | 'aura' | 'aura1' | 'aura2' | 'aura3' | 'aura4' | 'aura5' | 'aura6' | 'aura7';
const CELL = 256;

const tinted = new Map<string, HTMLCanvasElement>();
const fxArt = (name: FxName, color?: string): CanvasImageSource | null => {
    const art = getStageArt(`/assets/visuals/fx/${name}.webp`);
    if (!art || !color) return art;
    const key = `${name}|${color}`;
    let canvas = tinted.get(key);
    if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.width = art.width;
        canvas.height = art.height;
        const g = canvas.getContext('2d')!;
        g.drawImage(art, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = color;
        g.fillRect(0, 0, canvas.width, canvas.height);
        tinted.set(key, canvas);
    }
    return canvas;
};

/** (x, y)에 그림의 (가운데, anchor) 높이가 오도록 w 크기로 그린다 */
const drawFx = (
    ctx: CanvasRenderingContext2D,
    name: FxName,
    progress: number,
    x: number,
    y: number,
    w: number,
    color?: string,
    alpha = 1,
    anchor = 0.5
) => {
    const art = fxArt(name, color);
    if (!art) return;
    const frame = Math.min(3, Math.max(0, Math.floor(progress * 4)));
    ctx.save();
    ctx.globalAlpha *= alpha;
    if (color) ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(art, frame * CELL, 0, CELL, CELL, x - w / 2, y - w * anchor, w, w);
    ctx.restore();
};

/**
 * 보스 종류별 오라 (1 보스 · 2 일반보스 · 3 신화보스 · 4 신의 사자 · 5 제너럴 · 6 마신 · 7 절대신 엘라).
 * 그림 속 땅에 닿는 고리 높이(anchor)와 입힐 색
 */
const AURA_KINDS: Record<number, { anchor: number; color: string }> = {
    1: { anchor: 0.6, color: '#fb923c' },
    2: { anchor: 0.61, color: '#f43f5e' },
    3: { anchor: 0.64, color: '#a855f7' },
    4: { anchor: 0.68, color: '#fde68a' },
    5: { anchor: 0.58, color: '#ef4444' },
    6: { anchor: 0.6, color: '#8b5cf6' },
    7: { anchor: 0.82, color: '#fde047' },
};

/** 보스 발밑에서 계속 타오르는 기운. 몸보다 먼저 그린다. kind 가 없으면 예전 기운 */
export const drawBossAura = (ctx: CanvasRenderingContext2D, x: number, foot: number, size: number, now: number, color: string, kind?: number) => {
    const k = kind ? AURA_KINDS[kind] : undefined;
    if (!k) return drawFx(ctx, 'aura', (now % 480) / 480, x, foot, size * 1.1, color, 0.7, 0.66);
    drawFx(ctx, `aura${kind}` as FxName, (now % 640) / 640, x, foot, size * 1.3, k.color, 0.85, k.anchor);
};

/**
 * 공격: 기를 모으고(발광) → 뛰어들며(먼지) → 때리는 자리에서 터진다.
 * (x, foot)은 발밑, size는 화면에 그려지는 몸 크기
 */
export const drawAttackFx = (ctx: CanvasRenderingContext2D, x: number, foot: number, size: number, now: number, attack?: AttackMotion) => {
    if (!attack) return;
    const t = (now - attack.start) / (attack.ms || ATTACK_MS);
    if (t < 0 || t >= 1) return;
    const cos = Math.cos(attack.angle);
    const sin = Math.sin(attack.angle);
    if (t < 0.36) drawFx(ctx, 'charge', t / 0.36, x, foot - size * 0.45, size * 0.9, '#fbbf24', 0.9);
    if (t >= 0.28 && !attack.ranged) drawFx(ctx, 'dust', (t - 0.28) / 0.72, x - cos * size * 0.15, foot, size * 0.8, undefined, 0.95, 0.79);
    if (t >= 0.42) drawFx(ctx, 'burst', (t - 0.42) / 0.58, x + cos * size * 0.45, foot - size * 0.2 + sin * size * 0.3, size * 0.8, '#fb923c', 1, 0.66);
};

/** 맞은 자리에 번쩍이는 타격선 */
export const drawHitFx = (ctx: CanvasRenderingContext2D, x: number, foot: number, size: number, now: number, hurt?: { start: number }) => {
    if (!hurt) return;
    const t = (now - hurt.start) / HURT_MS;
    if (t < 0 || t >= 1) return;
    drawFx(ctx, 'hit', t, x, foot - size * 0.45, Math.min(size * 0.85, 360), '#fff7d6');
};
