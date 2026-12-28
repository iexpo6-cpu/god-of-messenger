/**
 * 전장 소품 그림·짧은 설명·눕는 그림자·바닥 흔적·화면 앞쪽 장식.
 * 전투 규칙(장애물 좌표와 효과)은 건드리지 않고 보이는 것만 다룬다.
 */
import type { Bg3Obstacle } from '../../services/bg3ArenaEngine';
import { getArenaPropUrl, getCachedCityAssetImage } from '../../services/cityAssetManifest';
import { BG3_SURFACE_INFO } from '../../services/bg3ElementCombos';
import { getTimeOfDay } from '../../services/gameTimeService';

type Img = HTMLImageElement | HTMLCanvasElement;

const isHell = (culture: string) => culture.startsWith('magye') || culture === 'abyssalon';
const isSnow = (culture: string) => culture === 'shingye_ice' || culture === 'northern_europe';

/** 소품 그림 이름과 화면에서의 키 (장애물 반지름의 몇 배) */
const propOf = (o: Bg3Obstacle, culture: string): [string, number] => {
    if (o.id.startsWith('obs_tg_dummy')) return ['dummy', 3];
    if (o.kind === 'fire_barrel') return ['fire_barrel', 2.6];
    if (o.kind === 'ice_crystal') return ['ice_crystal', 2.7];
    if (o.kind === 'mana_obelisk') return ['mana_obelisk', 3.6];
    switch (o.part) {
        case 'forest': return isHell(culture) ? ['dead_tree', 2.9] : ['forest', 2.9];
        case 'fort': return ['fort', 3];
        case 'altar': return ['altar', 2.3];
        case 'ally_camp': return ['ally_camp', 2.5];
        case 'enemy_throne': return ['enemy_throne', 2.7];
        case 'barricade': return ['barricade', 1.7];
        case 'chest': return ['chest', 1.7];
        case 'holy_pillar': return ['holy_pillar', 3.4];
        case 'ice_pillar': return ['ice_pillar', 3.2];
        case 'magma_vent': return ['magma_vent', 1.9];
        default: return ['stone_pillar', 3.2];
    }
};

const FRONT = (culture: string) => isHell(culture) ? ['front_thorn', 'front_thorn'] : isSnow(culture) ? ['front_snow', 'front_snow'] : ['front_grass', 'front_pillar'];
const SURFACES = ['water', 'fire', 'ice', 'poison', 'holy', 'electrified'];

/** 이 전장에서 쓸 그림 주소 (미리 받아 두기) */
export const arenaPropUrls = (obstacles: Bg3Obstacle[], culture: string) => [...new Set([
    ...obstacles.map(o => propOf(o, culture)[0]),
    ...SURFACES.map(s => `surface_${s}`),
    'decal_scorch', 'decal_crack', ...FRONT(culture)
])].map(getArenaPropUrl);

const art = (name: string) => getCachedCityAssetImage(getArenaPropUrl(name));

export const surfaceArt = (type: string) => SURFACES.includes(type) ? art(`surface_${type}`) : null;

/** 소품을 발끝(baseY)에 세워 그린다. 그림이 아직 없으면 false */
export const drawArenaProp = (ctx: CanvasRenderingContext2D, o: Bg3Obstacle, culture: string, baseY: number, light: Bg3Shadow) => {
    const [name] = propOf(o, culture);
    const img = art(name);
    if (!img) return false;
    const h = propHeight(o, culture), w = h * (img.naturalWidth || img.width) / (img.naturalHeight || img.height);
    const put = (src: Img) => ctx.drawImage(src, o.x - w / 2, baseY - h, w, h);
    castShadow(ctx, o.x, baseY - h * 0.04, light, () => put(silhouette(img)));
    put(img);
    return true;
};

export const propHeight = (o: Bg3Obstacle, culture: string) => o.radius * propOf(o, culture)[1] * 0.84;

/** 가리켰을 때 보여 줄 짧은 설명 */
export const obstacleTip = (o: Bg3Obstacle) => {
    const name = (o.label || '').replace(/\s*\(.*\)\s*$/, '');
    if (o.destructible) return `${name} · 때리면 ${o.explosionEffect === 'mana' ? 'HP·MP 회복' : '폭발'}`;
    if (o.kind === 'fort') return `${name} · 회복 ${o.healPct || 15}%`;
    if (o.healPct) return `${name} · 회복 ${o.healPct}%`;
    if (o.defBonus) return `${name} · 방어 +${o.defBonus}`;
    if (o.evaBonus) return `숲 · 회피 +${o.evaBonus}%`;
    return name;
};

/** '화염 (매턴 -6% · 해수/질풍)' → '화염 · 매턴 -6%' */
export const surfaceTip = (type: keyof typeof BG3_SURFACE_INFO) => {
    const label = BG3_SURFACE_INFO[type]?.label || '';
    const m = label.match(/^(.+?) \((.+)\)$/);
    if (!m) return label;
    const effect = m[2].split(' · ')[0];
    return /[-+%↑↓]|절반/.test(effect) ? `${m[1]} · ${effect}` : m[1];
};

// ---------------------------------------------------------------- 그림자

export interface Bg3Shadow { lean: number; flat: number; alpha: number }
/** 해가 낮을수록 길게 눕는다. 밤에는 달빛이라 옅다 */
export const shadowOf = (time?: string): Bg3Shadow => {
    switch (getTimeOfDay(time).period) {
        case 'morning': return { lean: 0.85, flat: 0.36, alpha: 0.34 };
        case 'afternoon': return { lean: 0.5, flat: 0.3, alpha: 0.36 };
        case 'sunset': return { lean: 1.25, flat: 0.34, alpha: 0.36 };
        case 'dawn': return { lean: 0.95, flat: 0.32, alpha: 0.24 };
        default: return { lean: 0.6, flat: 0.32, alpha: 0.24 };
    }
};

const darks = new WeakMap<Img, HTMLCanvasElement>();
/** 그림의 검은 실루엣. 그림마다 한 번만 만든다 */
export const silhouette = (img: Img): Img => {
    let d = darks.get(img);
    if (d) return d;
    const w = (img as HTMLImageElement).naturalWidth || img.width, h = (img as HTMLImageElement).naturalHeight || img.height;
    if (!w || !h) return img;
    d = document.createElement('canvas');
    d.width = w;
    d.height = h;
    const c = d.getContext('2d')!;
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#050816';
    c.fillRect(0, 0, w, h);
    darks.set(img, d);
    return d;
};

/** draw가 그리는 실루엣을 발끝(x, y)을 축으로 바닥에 눕힌다 */
export const castShadow = (ctx: CanvasRenderingContext2D, x: number, y: number, s: Bg3Shadow, draw: () => void) => {
    ctx.save();
    ctx.globalAlpha *= s.alpha;
    ctx.translate(x, y);
    ctx.transform(1, 0, -s.lean, s.flat, 0, 0);
    ctx.translate(-x, -y);
    draw();
    ctx.restore();
};

// ---------------------------------------------------------------- 바닥 흔적

export interface GroundMark { kind: 'scorch' | 'crack'; x: number; y: number; r: number; turn: number; start: number }
const MARK_MS = 16000;

export const addGroundMark = (list: GroundMark[], kind: GroundMark['kind'], x: number, y: number, r: number) => {
    list.push({ kind, x, y, r, turn: Math.random() * Math.PI * 2, start: performance.now() });
    if (list.length > 14) list.shift();
};

export const drawGroundMarks = (ctx: CanvasRenderingContext2D, list: GroundMark[], now: number) => {
    list.forEach(m => {
        const t = (now - m.start) / MARK_MS;
        const img = t < 1 ? art(`decal_${m.kind}`) : null;
        if (!img) return;
        ctx.save();
        ctx.globalAlpha = 0.85 * Math.min(1, (1 - t) * 3);
        ctx.translate(m.x, m.y);
        ctx.rotate(m.turn);
        const r = m.r * Math.min(1, 0.7 + (now - m.start) / 260);
        ctx.drawImage(img, -r, -r, r * 2, r * 2);
        ctx.restore();
    });
};

// ---------------------------------------------------------------- 화면 앞쪽 장식

/** 화면 아래 양 모서리에 걸친 풀과 기둥. 카메라를 따라 조금 더 크게 흐른다. fade 는 왼쪽·오른쪽 투명도 */
export const drawForeground = (ctx: CanvasRenderingContext2D, w: number, floor: number, culture: string, camX: number, now: number, fade: [number, number]) => {
    if (w < 700) return;
    const [left, right] = FRONT(culture).map(art);
    const slide = Math.max(-60, Math.min(60, camX * 0.09));
    const put = (img: Img | null, side: -1 | 1, alpha: number) => {
        if (!img || alpha <= 0.02) return;
        const iw = (img as HTMLImageElement).naturalWidth || img.width, ih = (img as HTMLImageElement).naturalHeight || img.height;
        const h = Math.min(190, w * 0.14), dw = h * iw / ih;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(side < 0 ? dw * 0.36 - 30 + slide : w - dw * 0.36 + 30 + slide, floor);
        // 풀이 바람에 조금 흔들린다
        ctx.transform(side, 0, Math.sin(now / 1500 + side) * 0.018, 1, 0, 0);
        ctx.drawImage(img, -dw / 2, -h * 0.9, dw, h);
        ctx.restore();
    };
    put(left, -1, fade[0]);
    put(right, 1, fade[1]);
};
