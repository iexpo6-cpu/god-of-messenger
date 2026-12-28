/**
 * 전장의 조명과 분위기. 게임 시간과 지역에 따라 어둠의 색을 정하고,
 * 인물·불·기술이 있는 자리는 밝게 뚫은 뒤 빛을 얹는다. 좌표는 모두 화면 px.
 */
import { getTimeOfDay } from '../../services/gameTimeService';

type MoteKind = 'motes' | 'embers' | 'snow' | 'fireflies' | 'dust';
/** shade: 화면에 곱하는 색, dark: 곱하는 세기, glow: 불빛이 도드라지는 정도 */
export interface Bg3Mood { shade: string; dark: number; glow: number; sun?: string; mote: MoteKind; moteColor: string }
export interface MoodLight { x: number; y: number; r: number; color?: string; power?: number; /** 색을 얹는 세기 (없으면 power) */ tint?: number }

const BY_TIME: Record<ReturnType<typeof getTimeOfDay>['period'], Bg3Mood> = {
    dawn: { shade: '78, 104, 186', dark: 0.72, glow: 0.4, mote: 'fireflies', moteColor: '#a5c8ff' },
    morning: { shade: '255, 214, 170', dark: 0.3, glow: 0.2, sun: '#ffe2a8', mote: 'motes', moteColor: '#fff1c9' },
    afternoon: { shade: '214, 222, 255', dark: 0.2, glow: 0.18, sun: '#fff3cf', mote: 'motes', moteColor: '#fff6dc' },
    sunset: { shade: '255, 132, 104', dark: 0.5, glow: 0.34, sun: '#ff9d4d', mote: 'motes', moteColor: '#ffc27d' },
    night: { shade: '48, 66, 146', dark: 0.82, glow: 0.46, mote: 'fireflies', moteColor: '#d9f99d' }
};

export const moodOf = (cultureKey: string, time?: string): Bg3Mood => {
    const base = BY_TIME[getTimeOfDay(time).period];
    if (cultureKey.startsWith('magye') || cultureKey === 'abyssalon') return { shade: '150, 52, 74', dark: 0.7, glow: 0.42, mote: 'embers', moteColor: '#ff7a3c' };
    if (cultureKey === 'shingye_ice' || cultureKey === 'northern_europe') return { ...base, mote: 'snow', moteColor: '#eef6ff' };
    if (cultureKey.startsWith('shingye')) return { shade: '255, 236, 200', dark: 0.3, glow: 0.26, sun: '#ffeeb0', mote: 'motes', moteColor: '#ffe9a3' };
    if (cultureKey === 'sylvanar') return { ...base, mote: 'fireflies', moteColor: '#bef264' };
    if (cultureKey === 'middle_east' || cultureKey === 'north_africa') return { ...base, mote: 'dust', moteColor: '#e7c48f' };
    return base;
};

const glows = new Map<string, HTMLCanvasElement>();
/** 가운데가 밝고 가장자리로 사라지는 빛 한 장 */
export const glowOf = (color: string) => {
    let g = glows.get(color);
    if (g) return g;
    if (glows.size > 60) glows.clear();
    g = document.createElement('canvas');
    g.width = g.height = 64;
    const c = g.getContext('2d')!;
    const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.42)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, 64, 64);
    // 빛의 모양은 그대로 두고 색만 입힌다
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, 64, 64);
    glows.set(color, g);
    return g;
};

let shadeCanvas: HTMLCanvasElement | null = null;
let lightCanvas: HTMLCanvasElement | null = null;
/** 어둠과 빛은 흐릿해도 되므로 화면의 1/6 크기로 칠해 한 번에 늘려 찍는다 */
const DIV = 6;
const sheet = (old: HTMLCanvasElement | null, w: number, h: number) => {
    const s = old || document.createElement('canvas');
    if (s.width !== w || s.height !== h) { s.width = w; s.height = h; }
    const c = s.getContext('2d')!;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, w, h);
    return { s, c };
};

export const drawMoodLight = (ctx: CanvasRenderingContext2D, w: number, h: number, mood: Bg3Mood, lights: MoodLight[], now: number, extraDark: number, lowSpec: boolean) => {
    const sw = Math.max(1, Math.ceil(w / DIV)), sh = Math.max(1, Math.ceil(h / DIV));
    const { s, c } = sheet(shadeCanvas, sw, sh);
    shadeCanvas = s;
    c.fillStyle = `rgba(${mood.shade}, ${mood.dark})`;
    c.fillRect(0, 0, sw, sh);
    if (extraDark > 0) {
        c.fillStyle = `rgba(6, 8, 26, ${extraDark * 2})`;
        c.fillRect(0, 0, sw, sh);
    }
    // 가장자리는 한 겹 더 어둡게
    const vig = c.createRadialGradient(sw / 2, sh / 2, Math.min(sw, sh) * 0.42, sw / 2, sh / 2, Math.hypot(sw, sh) * 0.56);
    vig.addColorStop(0, 'rgba(2, 4, 16, 0)');
    vig.addColorStop(1, 'rgba(2, 4, 16, 0.42)');
    c.fillStyle = vig;
    c.fillRect(0, 0, sw, sh);
    c.globalCompositeOperation = 'destination-out';
    const seen = lights.filter(l => l.x > -l.r && l.x < w + l.r && l.y > -l.r && l.y < h + l.r);
    const hole = glowOf('#ffffff');
    seen.forEach(l => {
        const r = l.r / DIV;
        c.globalAlpha = Math.min(1, l.power ?? 0.8);
        c.drawImage(hole, l.x / DIV - r, l.y / DIV - r * 0.8, r * 2, r * 1.6);
    });

    const lit = sheet(lightCanvas, sw, sh);
    lightCanvas = lit.s;
    const g = lit.c;
    g.globalCompositeOperation = 'lighter';
    const tint = mood.glow + extraDark * 0.5;
    seen.forEach(l => {
        if (!l.color) return;
        const r = l.r / DIV;
        g.globalAlpha = Math.min(0.6, tint * (l.tint ?? l.power ?? 0.8));
        g.drawImage(glowOf(l.color), l.x / DIV - r * 0.8, l.y / DIV - r * 0.62, r * 1.6, r * 1.24);
    });
    // 비껴드는 햇살: 화면 위쪽에서 비스듬히 내려오는 넓은 빛줄기
    if (mood.sun && !lowSpec) {
        const ray = glowOf(mood.sun);
        for (let i = 0; i < 3; i++) {
            g.save();
            g.globalAlpha = 0.13 + 0.04 * Math.sin(now / 2600 + i * 2.1);
            g.translate(sw * (0.12 + i * 0.3) + Math.sin(now / 9000 + i) * 4, sh * 0.3);
            g.rotate(0.5);
            g.drawImage(ray, -sw * 0.05, -sh * 0.85, sw * (0.1 + (i % 2) * 0.05), sh * 1.7);
            g.restore();
        }
    }

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(s, 0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(lit.s, 0, 0, w, h);
    ctx.restore();
};

const frac = (v: number) => v - Math.floor(v);

/** 떠다니는 것(빛 먼지·불티·눈·반딧불·모래). 카메라를 움직이면 가까운 것이 더 많이 흐른다 */
export const drawMoodMotes = (ctx: CanvasRenderingContext2D, w: number, h: number, mood: Bg3Mood, now: number, camX: number, camY: number, lowSpec: boolean) => {
    const n = lowSpec ? 12 : mood.mote === 'snow' ? 80 : 28;
    const glow = glowOf(mood.moteColor);
    const t = now / 1000;
    ctx.save();
    if (mood.mote !== 'snow' && mood.mote !== 'dust') ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
        const a = frac(i * 0.618 + 0.13), b = frac(i * 0.377 + 0.57), near = 0.5 + frac(i * 0.733);
        let vx = 0.004, vy = -0.006, size = 5 * near, alpha = 0.32;
        if (mood.mote === 'embers') { vx = 0.012; vy = -0.06 * near; size = 5.5 * near; alpha = 0.7; }
        else if (mood.mote === 'snow') { vx = 0.012; vy = 0.055 * near; size = 6 * near; alpha = 0.7; }
        else if (mood.mote === 'dust') { vx = 0.05 * near; vy = 0.002; size = 11 * near; alpha = 0.2; }
        else if (mood.mote === 'fireflies') { vx = 0.006; vy = -0.003; size = 9 * near; alpha = 0.75 * Math.max(0, Math.sin(t * (0.9 + b) + i * 1.7)); }
        if (alpha <= 0.02) continue;
        const x = frac(a + vx * t + camX * near * 0.5 / w + Math.sin(t * 0.5 + i) * 0.012) * (w + 40) - 20;
        const y = frac(b + vy * t + camY * near * 0.5 / h) * (h + 40) - 20;
        ctx.globalAlpha = alpha;
        ctx.drawImage(glow, x - size, y - size, size * 2, size * 2);
    }
    ctx.restore();
};
