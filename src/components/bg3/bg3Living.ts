/**
 * 전장이 살아 있어 보이게 하는 작은 움직임: 물결, 솟는 불티, 떨어지는 잎, 비.
 * 전투 규칙에는 아무 영향이 없다.
 */
import { glowOf, type Bg3Mood } from './bg3Mood';

const frac = (v: number) => v - Math.floor(v);

export type Bg3Weather = 'clear' | 'rain';

const DRY = ['middle_east', 'north_africa', 'northern_europe', 'abyssalon'];
/** 전투마다 정해지는 날씨. 사막·설원·마계·신계에는 비가 오지 않는다 (설원의 눈은 늘 내린다) */
export const weatherOf = (culture: string, seed: number): Bg3Weather =>
    culture.startsWith('magye') || culture.startsWith('shingye') || DRY.includes(culture) || seed % 100 >= 28 ? 'clear' : 'rain';

/** 비가 오면 햇살이 사라지고 푸르게 가라앉는다 */
export const wetMood = (mood: Bg3Mood, weather: Bg3Weather): Bg3Mood =>
    weather === 'rain' ? { ...mood, shade: '104, 128, 182', dark: Math.max(0.5, mood.dark), glow: Math.max(0.34, mood.glow), sun: undefined } : mood;

interface Pool { x: number; y: number; radius: number; type: string }

const glow = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, alpha: number, ry = r) => {
    if (alpha <= 0.01) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(glowOf(color), x - r, y - ry, r * 2, ry * 2);
};

const RISE: Record<string, string> = { fire: '#ff8a3c', holy: '#ffe9a3', poison: '#86efac', electrified: '#a5c8ff', moon: '#c7d2fe' };

/** 바닥 웅덩이의 움직임 (바닥 좌표) */
export const drawPoolLife = (ctx: CanvasRenderingContext2D, p: Pool, now: number, rain: boolean) => {
    const t = now / 1000, r = p.radius;
    ctx.save();
    if (p.type === 'water' || p.type === 'electrified') {
        // 번져 나가는 물결. 비가 오면 빗방울이 여기저기 떨어진다
        const n = rain ? 7 : 3;
        ctx.strokeStyle = '#e6f6ff';
        for (let i = 0; i < n; i++) {
            const life = t * (rain ? 0.9 : 0.32) + i / n, q = frac(life), drop = Math.floor(life) * 1.7 + i * 2.4;
            const off = rain ? r * 0.6 * frac(drop * 0.618) : r * 0.18;
            ctx.globalAlpha = (1 - q) * 0.45;
            ctx.lineWidth = 2.2 * (1 - q) + 0.6;
            ctx.beginPath();
            ctx.arc(p.x + Math.cos(drop) * off, p.y + Math.sin(drop) * off, (rain ? r * 0.24 : r * 0.66) * q + 2, 0, Math.PI * 2);
            ctx.stroke();
        }
        // 반짝이는 물비늘
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 6; i++) {
            const a = i * 2.4 + p.x, d = r * (0.2 + 0.5 * frac(i * 0.618));
            glow(ctx, '#bfe9ff', p.x + Math.cos(a) * d + Math.sin(t * 0.7 + i) * 6, p.y + Math.sin(a) * d, 13, 0.5 * Math.max(0, Math.sin(t * 1.6 + i * 1.9)), 4);
        }
    }
    ctx.restore();
};

/** 위로 솟는 불티와 빛 알갱이. up 은 화면 위쪽으로 올라가는 거리(바닥 좌표) */
export const drawRisers = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, count: number, up: number, now: number) => {
    const t = now / 1000;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
        const speed = 0.35 + 0.3 * frac(i * 0.733), q = frac(t * speed + i * 0.618), a = i * 2.4 + Math.floor(t * speed + i * 0.618);
        const px = x + Math.cos(a) * r * 0.62 + Math.sin(t * 2 + i) * 7 * q, py = y + Math.sin(a) * r * 0.5 - up * q;
        const size = 4 + 7 * (1 - q) * (0.5 + frac(i * 0.377));
        glow(ctx, color, px, py, size, Math.sin(q * Math.PI) * 0.85, size * 1.3);
    }
    ctx.restore();
};

export const riseColorOf = (type: string): string | undefined => RISE[type];

/** 나무에서 떨어지는 잎 몇 장 (세워 그린 좌표) */
export const drawLeaves = (ctx: CanvasRenderingContext2D, x: number, base: number, h: number, now: number, wind: number) => {
    ctx.save();
    for (let i = 0; i < 3; i++) {
        const life = now / 5200 + i / 3 + x * 0.013, q = frac(life);
        const side = frac(Math.floor(life) * 0.618 + i * 0.37) - 0.5;
        ctx.save();
        ctx.globalAlpha = Math.min(1, Math.sin(q * Math.PI) * 2) * 0.9;
        ctx.translate(x + side * h * 0.7 + Math.sin(now / 500 + i * 2) * 9 + q * 26 * wind, base - h * 0.72 * (1 - q));
        ctx.rotate(now / 420 + i);
        ctx.scale(1, 0.35 + 0.5 * Math.abs(Math.sin(now / 300 + i)));
        ctx.fillStyle = i % 2 ? '#a3c44a' : '#d9b54a';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.2, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    ctx.restore();
};

/** 화면에 내리는 비 (화면 좌표). 가까운 빗줄기는 굵고 빠르다 */
export const drawRain = (ctx: CanvasRenderingContext2D, w: number, h: number, now: number, camX: number, camY: number, lowSpec: boolean) => {
    const t = now / 1000, layers = lowSpec ? [40] : [70, 55, 26];
    ctx.save();
    ctx.lineCap = 'round';
    layers.forEach((n, l) => {
        const near = 0.55 + l * 0.4, len = 15 * near + 6, vy = 1.25 * near + 0.5;
        ctx.strokeStyle = `rgba(200, 222, 255, ${0.2 + l * 0.09})`;
        ctx.lineWidth = 0.8 + l * 0.45;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
            const x = frac(i * 0.618 + l * 0.21 - t * vy * 0.14 + (camX * near * 0.4) / w) * (w + 60) - 20;
            const y = frac(i * 0.377 + l * 0.43 + t * vy + (camY * near * 0.4) / h) * (h + 60) - 30;
            ctx.moveTo(x, y);
            ctx.lineTo(x - len * 0.17, y + len);
        }
        ctx.stroke();
    });
    // 바닥에 튀는 물방울. 카메라와 함께 움직여 땅에 붙어 보인다
    if (!lowSpec) {
        ctx.lineWidth = 1;
        for (let i = 0; i < 34; i++) {
            const life = t * 1.7 + i * 0.29, q = frac(life), s = Math.floor(life);
            const x = frac(i * 0.618 + s * 0.271 + camX / w) * w, y = h * 0.12 + frac(i * 0.377 + s * 0.433 + camY / (h * 0.88)) * h * 0.88;
            ctx.strokeStyle = `rgba(214, 232, 255, ${(1 - q) * 0.4})`;
            ctx.beginPath();
            ctx.ellipse(x, y, 2 + q * 7, 1 + q * 3.2, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    ctx.restore();
};
