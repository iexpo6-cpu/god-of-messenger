/**
 * 필드(사냥터·월드맵) 몬스터 그림을 배경 없이 보이게 만드는 캐시.
 *
 * 몬스터 일러스트는 대부분 네모난 jpg라서 그대로 그리면 땅 위에 사각 카드가 떠 있는 것처럼 보인다.
 * 1) 이미 투명한 PNG → 그대로
 * 2) 가장자리가 한 가지 색(흰색·검정·단색)으로 고른 그림 → 가장자리에서부터 그 색을 지우고, 경계는 부드럽게
 * 3) 배경이 복잡하거나 픽셀을 읽을 수 없는 그림(다른 사이트 이미지) → 둥근 부드러운 가장자리로 페이드
 *    (본체를 파먹지 않도록 가운데는 항상 그대로 둔다)
 */

import { decodeThen, runHeavyJob } from '../utils/heavyJobQueue';

type Entry = HTMLCanvasElement | 'loading' | { error: number; tries: number };

const cache = new Map<string, Entry>();
const SIZE = 128;
const RETRY_MS = 4000;
const MAX_TRIES = 3;

const resolveUrl = (raw: string): string => {
    const t = (raw || '').trim();
    if (!t) return '';
    if (/^(https?:|data:|blob:)/i.test(t) || t.startsWith('/')) return t;
    const base = ((import.meta as any).env?.BASE_URL as string) || './';
    return `${base.endsWith('/') ? base : `${base}/`}${t.replace(/^\.?\/+/, '')}`;
};

/** 둥근 부드러운 가장자리 마스크 (가운데 55%는 그대로, 바깥으로 갈수록 투명) */
const applySoftEdge = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.translate(w / 2, h * 0.52);
    ctx.scale(1, (h / w) * 1.04);
    const r = w / 2;
    const g = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
};

/** 가장자리 색이 고르면 그 색을 가장자리부터 지운다. 성공하면 true */
const tryRemoveFlatBackground = (ctx: CanvasRenderingContext2D, w: number, h: number): boolean => {
    let img: ImageData;
    try {
        img = ctx.getImageData(0, 0, w, h);
    } catch {
        return false; // 다른 사이트 그림이라 픽셀을 못 읽음
    }
    const d = img.data;

    // 이미 투명한 PNG
    const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + w - 1) * 4];
    if (corners.filter(i => d[i + 3] < 24).length >= 3) return true;

    // 테두리 색 평균·흩어짐
    let sr = 0, sg = 0, sb = 0, n = 0;
    const border: number[] = [];
    for (let x = 0; x < w; x += 2) border.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y += 2) border.push(y * w, y * w + w - 1);
    for (const p of border) { const i = p * 4; sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; n++; }
    const br = sr / n, bg = sg / n, bb = sb / n;
    let far = 0;
    for (const p of border) {
        const i = p * 4;
        const dist = Math.abs(d[i] - br) + Math.abs(d[i + 1] - bg) + Math.abs(d[i + 2] - bb);
        if (dist > 60) far++;
    }
    if (far / n > 0.12) return false; // 테두리가 한 가지 색이 아님 → 복잡한 배경

    const TOL = 70;      // 이 안쪽은 완전히 지움
    const SOFT = 120;    // 이 사이는 반투명 (경계 부드럽게)
    const distAt = (p: number) => {
        const i = p * 4;
        return Math.abs(d[i] - br) + Math.abs(d[i + 1] - bg) + Math.abs(d[i + 2] - bb);
    };
    const visited = new Uint8Array(w * h);
    const removed = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0, tail = 0;
    const push = (x: number, y: number) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const p = y * w + x;
        if (visited[p]) return;
        visited[p] = 1;
        if (distAt(p) <= TOL) { removed[p] = 1; queue[tail++] = p; }
    };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    while (head < tail) {
        const p = queue[head++];
        const x = p % w, y = (p - x) / w;
        push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
    }

    // 가운데가 많이 지워졌으면 본체까지 먹은 것 → 취소
    let cRem = 0, cTot = 0;
    for (let y = Math.floor(h * 0.32); y < h * 0.68; y++) {
        for (let x = Math.floor(w * 0.32); x < w * 0.68; x++) { cTot++; if (removed[y * w + x]) cRem++; }
    }
    if (cTot && cRem / cTot > 0.15) return false;
    // 거의 안 지워졌으면 (그림이 꽉 찬 경우) 효과 없음 → 부드러운 가장자리로
    if (tail < w * h * 0.08) return false;

    for (let p = 0; p < w * h; p++) {
        if (removed[p]) { d[p * 4 + 3] = 0; continue; }
        // 지운 영역과 맞닿은 경계 픽셀은 배경색과 가까운 만큼 반투명하게
        const x = p % w, y = (p - x) / w;
        const touches = (x > 0 && removed[p - 1]) || (x < w - 1 && removed[p + 1]) || (y > 0 && removed[p - w]) || (y < h - 1 && removed[p + w]);
        if (!touches) continue;
        const dist = distAt(p);
        if (dist < SOFT) d[p * 4 + 3] = Math.round(d[p * 4 + 3] * Math.max(0.25, (dist - TOL) / (SOFT - TOL)));
    }
    ctx.putImageData(img, 0, 0);
    return true;
};

const process = (img: HTMLImageElement, maxSize: number): HTMLCanvasElement => {
    const natW = img.naturalWidth || SIZE;
    const natH = img.naturalHeight || SIZE;
    const scale = Math.min(1, maxSize / Math.max(natW, natH));
    const w = Math.max(16, Math.round(natW * scale));
    const h = Math.max(16, Math.round(natH * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return c;
    ctx.drawImage(img, 0, 0, w, h);
    if (!tryRemoveFlatBackground(ctx, w, h)) applySoftEdge(ctx, w, h);
    return c;
};

const load = (raw: string, url: string, crossOrigin: boolean, maxSize: number) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    // 해독을 먼저 하고, 배경 지우기는 한 프레임에 하나씩 (수십 마리가 한꺼번에 도착해도 안 멈추게)
    img.onload = () => decodeThen(img, () => runHeavyJob(() => { cache.set(raw, process(img, maxSize)); }));
    img.onerror = () => {
        // CORS 거부일 수 있으니 한 번은 crossOrigin 없이 (픽셀은 못 읽지만 부드러운 가장자리는 가능)
        if (crossOrigin) { load(raw, url, false, maxSize); return; }
        const prev = cache.get(raw);
        const tries = prev && typeof prev === 'object' && 'tries' in prev ? prev.tries + 1 : 1;
        cache.set(raw, { error: Date.now(), tries });
    };
    img.src = url;
};

/** 배경을 지운(또는 가장자리를 부드럽게 한) 몬스터 그림. 크게 그릴 화면은 maxSize를 키운다. 아직 준비 안 됐으면 null (자동으로 불러오기 시작) */
export const getFieldMonsterSprite = (raw?: string, maxSize = SIZE): HTMLCanvasElement | null => {
    if (!raw) return null;
    const key = maxSize === SIZE ? raw : `${raw}|${maxSize}`;
    const e = cache.get(key);
    if (e instanceof HTMLCanvasElement) return e;
    if (e === 'loading') return null;
    if (e && (e.tries >= MAX_TRIES || Date.now() - e.error < RETRY_MS)) return null;
    const url = resolveUrl(raw);
    if (!url) return null;
    cache.set(key, 'loading');
    load(key, url, true, maxSize);
    return null;
};

/** 그림을 상자(boxW×boxH) 안에 비율 유지로, 발이 바닥(0,0 기준 footY)에 닿게 그린다 */
export const drawFieldMonsterSprite = (
    ctx: CanvasRenderingContext2D,
    sprite: HTMLCanvasElement,
    cx: number,
    footY: number,
    box: number,
    flip: boolean
) => {
    const s = box / Math.max(sprite.width, sprite.height);
    const dw = sprite.width * s;
    const dh = sprite.height * s;
    ctx.save();
    ctx.translate(cx, footY);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(sprite, -dw / 2, -dh, dw, dh);
    ctx.restore();
};
