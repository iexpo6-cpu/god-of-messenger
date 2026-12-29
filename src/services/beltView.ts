/**
 * 한 장짜리 맵 그림을 벨트스크롤 시점으로 바꾼다.
 *
 * 깊이 지도(물체 픽셀마다 밑단의 세로 위치)를 써서 바닥은 BELT_FLAT 배로 납작하게 눕히고,
 * 건물·나무·담은 밑단을 바닥에 붙인 채 원래 높이로 다시 세운다. 그림을 새로 만들 필요가 없다.
 * 월드 좌표(칸 좌표)는 그대로이고, 캔버스를 ctx.scale(zoom, zoom * BELT_FLAT)로 두고 그린다.
 */
import { coverZoom, followCamera } from '../utils/canvasFit';
import { getDepthData, type SacredDepthOcc } from './illustratedSacredMaps';

/** 바닥을 눕히는 정도 (전장·사냥터와 같은 느낌) */
export const BELT_FLAT = 0.6;
/** 맵 위쪽으로 보이는 하늘 높이 (확대 전 px) */
export const BELT_SKY = 70;

export interface BeltMap {
    canvas: HTMLCanvasElement;
    pixels: Uint8ClampedArray;
    /** 결과 픽셀마다 그 물체의 밑단 (원본 그림 픽셀, 바닥은 0) */
    outBase: Float32Array;
    /** 원본 픽셀마다 고르게 한 밑단 (바닥은 0) */
    srcBase: Float32Array;
    w: number;
    h: number;
    outH: number;
    /** 바닥을 눕힌 정도. 게임 중에 바꾸는 그림은 1(눕히지 않음), 블렌더가 그 시점으로 렌더한 그림은 BELT_FLAT */
    flat: number;
    /** 바닥 윗변보다 위로 솟은 높이 */
    rise: number;
}

/** 아치·난간이 촘촘해 세우면 조각나는 그림 */
const NOT_STANDABLE = /temple_ella_sanctum/;
const KEEP = 3;
const cache = new Map<string, BeltMap>();

/** 옆 픽셀과 밑단을 고르게 한다. 그대로 두면 지붕이 세로로 갈라진다. 밑단이 크게 다른 물체끼리는 섞지 않는다 */
const smoothBase = (base: Float32Array, w: number, h: number, near: number, reach: number, step: number): Float32Array => {
    const out = new Float32Array(base.length);
    for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
            const b = base[row + x];
            if (b === 0) continue;
            let sum = 0, n = 0;
            for (let o = -reach; o <= reach; o += step) {
                const q = x + o;
                if (q < 0 || q >= w) continue;
                const v = base[row + q];
                if (v !== 0 && v - b < near && b - v < near) { sum += v; n++; }
            }
            out[row + x] = n ? sum / n : b;
        }
    }
    return out;
};

/**
 * 건물 앞에 붙은 통·기둥 때문에 그 세로줄만 밑단이 아래로 잡힌 곳을 양옆 건물에 맞춘다.
 * 그대로 두면 지붕에 가는 줄이 솟는다.
 */
const dropSpikes = (base: Float32Array, w: number, h: number, near: number) => {
    const widest = Math.round(w * 0.035);
    for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 1; x < w; x++) {
            const left = base[row + x - 1];
            if (left <= y || base[row + x] - left < 6) continue;
            let end = x;
            while (end < w && end - x <= widest && base[row + end] - left >= 6) end++;
            const right = end < w ? base[row + end] : 0;
            if (end - x > widest || right === 0 || Math.abs(right - left) > near) continue;
            for (let q = x; q < end; q++) base[row + q] = left + ((right - left) * (q - x + 1)) / (end - x + 1);
            x = end;
        }
    }
};

/** 블렌더가 벨트 시점으로 렌더해 둔 그림: 세우지 않고 그대로 쓰고, 깊이 지도는 결과 픽셀의 밑단이다 */
const buildReady = (img: HTMLImageElement, depth: { data: Uint8ClampedArray; w: number; h: number }): BeltMap | null => {
    const w = depth.w, outH = depth.h, h = Math.round(w * 2 / 3);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = outH;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(img, 0, 0, w, outH);
    const outBase = new Float32Array(w * outH);
    for (let i = 0; i < outBase.length; i++) outBase[i] = (depth.data[i * 4] << 8) | depth.data[i * 4 + 1];
    return { canvas, pixels: g.getImageData(0, 0, w, outH).data, outBase, srcBase: new Float32Array(w * h), w, h, outH, flat: BELT_FLAT, rise: outH - Math.round(h * BELT_FLAT) };
};

const build = (img: HTMLImageElement, depth: { data: Uint8ClampedArray; w: number; h: number }): BeltMap | null => {
    const w = depth.w, h = depth.h;
    let base: Float32Array = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        if (depth.data[i * 4 + 3] === 0) continue;
        const b = (depth.data[i * 4] << 8) | depth.data[i * 4 + 1];
        if (b > y) base[i] = b;
    }
    dropSpikes(base, w, h, h * 0.06);
    base = smoothBase(smoothBase(base, w, h, h * 0.06, 24, 3), w, h, h * 0.06, 48, 6);

    // 눕히지 않는다: 그림은 그대로 두고, 가림에 쓸 밑단 정보만 만든다
    const flat = 1, lean = 1 - flat;
    let rise = 0;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (base[i]) rise = Math.max(rise, base[i] * lean - y);
    rise = Math.min(Math.ceil(rise), Math.round(h * 0.3));

    const src = document.createElement('canvas');
    src.width = w; src.height = h;
    const sg = src.getContext('2d', { willReadFrequently: true });
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = Math.round(h * flat) + rise;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (!sg || !g) return null;
    sg.drawImage(img, 0, 0, w, h);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, rise, w, canvas.height - rise);
    const outH = canvas.height, from = sg.getImageData(0, 0, w, h).data, to = g.getImageData(0, 0, w, outH), pixels = to.data;
    const outBase = new Float32Array(w * outH);
    const put = (at: number, s: number, b: number) => {
        if (outBase[at] > b) return;
        outBase[at] = b;
        pixels[at * 4] = from[s * 4]; pixels[at * 4 + 1] = from[s * 4 + 1]; pixels[at * 4 + 2] = from[s * 4 + 2]; pixels[at * 4 + 3] = 255;
    };
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const b = base[i];
        if (!b) continue;
        const oy = Math.round(y - b * lean) + rise;
        if (oy < 0 || oy >= outH) continue;
        put(oy * w + x, i, b);
        // 밑단이 조금씩 달라 한 줄이 비는 것을 메운다
        if (oy + 1 < outH && outBase[(oy + 1) * w + x] < b - 2) put((oy + 1) * w + x, i, b - 2);
    }
    g.putImageData(to, 0, 0);
    return { canvas, pixels, outBase, srcBase: base, w, h, outH, flat, rise };
};

/** 'none' 세울 수 없는 그림(예전 방식으로 그린다) · 'wait' 준비 중 · 그 밖에는 바꾼 그림 */
export const getBeltMap = (img: HTMLImageElement | null | undefined, occ: SacredDepthOcc | undefined): BeltMap | 'none' | 'wait' => {
    if (!occ || NOT_STANDABLE.test(occ.depthMap)) return 'none';
    const hit = cache.get(occ.depthMap);
    if (hit) return hit;
    const depth = getDepthData(occ);
    if (depth === 'fail') return 'none';
    if (!depth || !img || !img.complete || img.naturalWidth === 0) return 'wait';
    const made = occ.pre ? buildReady(img, depth) : build(img, depth);
    if (!made) return 'none';
    if (cache.size >= KEEP) cache.delete(cache.keys().next().value as string);
    cache.set(occ.depthMap, made);
    return made;
};

/** (x, 발 y)를 붙잡고 눕힌 바닥 위에 똑바로 세워 그린다 */
export const standUp = (ctx: CanvasRenderingContext2D, flat: number, x: number, y: number, draw: () => void) => {
    if (flat === 1) { draw(); return; }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 1 / flat);
    ctx.translate(-x, -y);
    draw();
    ctx.restore();
};

/** 맵 위쪽에 무엇이 보이는가: 하늘 · 마계의 붉은 하늘 · 실내의 어둠 */
export type BeltPlace = 'sky' | 'magye' | 'indoor';

/** 하늘과 바꾼 그림을 그린다 (worldW = 맵 너비 px) */
export const drawBeltGround = (ctx: CanvasRenderingContext2D, map: BeltMap, worldW: number, hour: number, place: BeltPlace = 'sky') => {
    const top = -BELT_SKY / map.flat, k = worldW / map.w;
    const tone = place === 'indoor' ? ['#0b0a14', '#0b0a14'] : place === 'magye' ? ['#1c0a18', '#7a2a35'] : hour >= 20 || hour < 5 ? ['#0b1230', '#2a3a66'] : hour >= 17 && hour < 20 ? ['#5b4a7a', '#f0a36b'] : ['#6fa8d6', '#dcebd8'];
    const sky = ctx.createLinearGradient(0, top, 0, 0);
    sky.addColorStop(0, tone[0]);
    sky.addColorStop(1, tone[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, top * 4, worldW, -top * 4 + 1);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(map.canvas, 0, (-map.rise * k) / map.flat, worldW, (map.outH * k) / map.flat);
    ctx.imageSmoothingEnabled = false;
};

let scratch: HTMLCanvasElement | null = null;
/** 인물을 그린 뒤, 인물보다 앞에 있는 건물·나무 부분만 다시 덮는다 */
export const drawBeltFront = (ctx: CanvasRenderingContext2D, map: BeltMap, worldW: number, feet: { x: number; y: number; ghost?: boolean }[], bodyH = 60) => {
    const k = worldW / map.w;
    if (!scratch) scratch = document.createElement('canvas');
    for (const f of feet) {
        const x0 = Math.max(0, Math.floor((f.x - 26) / k)), x1 = Math.min(map.w, Math.ceil((f.x + 26) / k));
        const footY = (f.y * map.flat) / k + map.rise;
        const y0 = Math.max(0, Math.floor(footY - bodyH / k)), y1 = Math.min(map.outH, Math.ceil(footY + 3 / k));
        const w = x1 - x0, h = y1 - y0;
        if (w <= 0 || h <= 0) continue;
        const front = f.y / k + 2;
        scratch.width = w; scratch.height = h;
        const g = scratch.getContext('2d');
        if (!g) return;
        const out = g.createImageData(w, h);
        let n = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const s = (y0 + y) * map.w + x0 + x;
            if (map.outBase[s] <= front) continue;
            const d = (y * w + x) * 4;
            out.data[d] = map.pixels[s * 4]; out.data[d + 1] = map.pixels[s * 4 + 1]; out.data[d + 2] = map.pixels[s * 4 + 2]; out.data[d + 3] = 255;
            n++;
        }
        if (n < 6) continue;
        g.putImageData(out, 0, 0);
        // 주인공은 가려져도 어디 있는지 비쳐 보이게 한다
        ctx.globalAlpha = f.ghost ? 0.72 : 1;
        ctx.drawImage(scratch, x0 * k, ((y0 - map.rise) * k) / map.flat, w * k, (h * k) / map.flat);
        ctx.globalAlpha = 1;
    }
};

/** 원래 그림의 (x, y)에 있던 것이 세운 뒤 놓이는 월드 y (간판·이름표 자리) */
export const beltLiftY = (map: BeltMap, worldW: number, x: number, y: number): number => {
    const k = worldW / map.w, ix = Math.round(x / k), iy = Math.round(y / k);
    if (ix < 0 || iy < 0 || ix >= map.w || iy >= map.h) return y;
    const b = map.srcBase[iy * map.w + ix] * k;
    return b ? b - (b - y) / map.flat : y;
};

/** 화면에서 누른 월드 (x, y)가 세운 건물 위면, 원래 그림에서의 y로 되돌린다 */
export const beltDropY = (map: BeltMap, worldW: number, x: number, y: number): number => {
    const k = worldW / map.w, ix = Math.round(x / k), oy = Math.round((y * map.flat) / k + map.rise);
    if (ix < 0 || oy < 0 || ix >= map.w || oy >= map.outH) return y;
    const b = map.outBase[oy * map.w + ix] * k;
    return b ? b - (b - y) * map.flat : y;
};

/** 월드 (x, 바닥 y)에 보이는 건물의 밑단 y. 맨바닥이면 null */
export const beltBaseY = (map: BeltMap, worldW: number, x: number, y: number): number | null => {
    const k = worldW / map.w, ix = Math.round(x / k), oy = Math.round((y * map.flat) / k + map.rise);
    if (ix < 0 || oy < 0 || ix >= map.w || oy >= map.outH) return null;
    return map.outBase[oy * map.w + ix] * k || null;
};

/** 화면을 채우는 카메라. x·y·visW·visH는 월드 px이고, 그릴 때는 scale(fz, fz * flat) 뒤 translate(-x, -y) */
export interface BeltCam { belt: BeltMap | null; flat: number; fz: number; x: number; y: number; visW: number; visH: number }

export const flatCam = (): BeltCam => ({ belt: null, flat: 1, fz: 1, x: 0, y: 0, visW: 0, visH: 0 });

export const beltCamera = (belt: BeltMap | null, px: number, py: number, viewW: number, viewH: number, worldW: number, worldH: number, place: BeltPlace = 'sky', minZoom = 0, grown = 1, boost = 1): BeltCam => {
    // grown: 맵을 그만큼 키워 깐 경우. 확대는 키우기 전 크기로 정해 카메라는 그대로 둔다
    if (!belt) {
        // 맵을 키워 깐 곳은 눕혀 보이던 때와 같은 확대를 유지한다
        const fz = grown === 1 ? coverZoom(viewW, viewH, worldW, worldH) : coverZoom(viewW, viewH, worldW / grown, (worldH / grown) * BELT_FLAT + BELT_SKY) * 1.12;
        return { belt, flat: 1, fz, ...followCamera(px, py, viewW, viewH, worldW, worldH, fz) };
    }
    // 실내는 벽 윗부분이 잘리지 않을 만큼만 위로 볼 수 있다
    const sky = place === 'indoor' ? Math.min(150, (belt.rise * worldW) / belt.w + 6) : BELT_SKY;
    const fz = Math.max(minZoom, coverZoom(viewW, viewH, worldW / grown, (worldH / grown) * BELT_FLAT + sky) * 1.12);
    // 눕히지 않는 그림: 확대는 위에서 정한 그대로(인물 크기 유지), 하늘 없이 평평하게 따라간다
    if (belt.flat === 1) {
        const z = Math.max(fz, coverZoom(viewW, viewH, worldW, worldH)) * boost; // boost: 그 화면만 더 확대
        return { belt, flat: 1, fz: z, ...followCamera(px, py, viewW, viewH, worldW, worldH, z) };
    }
    const visW = viewW / fz, visH = viewH / (fz * BELT_FLAT);
    const x = Math.max(0, Math.min(worldW - visW, px - visW / 2));
    const y = Math.max(-sky / BELT_FLAT, Math.min(worldH - visH, py - visH * 0.6));
    return { belt, flat: BELT_FLAT, fz, x: Math.round(x * fz) / fz, y: Math.round(y * fz * BELT_FLAT) / (fz * BELT_FLAT), visW, visH };
};

/**
 * 화면 (sx, sy)를 월드로 바꾼다.
 * gy = 누른 바닥 자리, wy = 세운 건물이면 원래 그림에서의 y, base = 누른 건물의 밑단,
 * up(footY) = 발 자리에서 화면상 위로 얼마나 떨어졌는지(위가 음수, 확대 전 px)
 */
export const beltPick = (cam: BeltCam, sx: number, sy: number, worldW: number) => {
    const wx = cam.x + sx / cam.fz, gy = cam.y + sy / (cam.fz * cam.flat);
    return {
        wx, gy,
        wy: cam.belt ? beltDropY(cam.belt, worldW, wx, gy) : gy,
        base: cam.belt ? beltBaseY(cam.belt, worldW, wx, gy) : null,
        up: (footY: number) => (gy - footY) * cam.flat
    };
};
