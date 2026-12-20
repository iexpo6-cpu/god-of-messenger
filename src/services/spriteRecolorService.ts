/**
 * 쯔꾸르 스프라이트 색 교체(팔레트 스왑) 엔진
 *
 * - 시트에서 많이 쓰인 색을 팔레트로 뽑는다 (extractSpritePalette)
 * - "원래 색 → 새 색" 규칙으로 비슷한 색조의 픽셀을 함께 바꾼다.
 *   명암(밝기 차이)은 그대로 유지해서 음영이 살아 있다.
 * - 색이 바뀐 스프라이트는 `원본URL#rc=해시` 형태의 주소로 다룬다.
 *   공통 로더(loadRpgSpriteImage)가 이 주소를 보면 원본을 불러와 색을 바꾼 이미지를 캐시한다.
 *   공통 로더를 거치지 않는 곳(CSS 배경 등)은 # 뒤를 무시하므로 원본이 보인다(깨지지 않음).
 */
import type { SpriteRecolorRule } from '../types';

export const DEFAULT_RECOLOR_TOLERANCE = 35;

// ---------------------------------------------------------------------------
// 색 변환 유틸
// ---------------------------------------------------------------------------
interface Hsl { h: number; s: number; l: number; }

export const hexToRgb = (hex: string): [number, number, number] => {
    const clean = (hex || '#000000').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0');
    return [
        parseInt(full.slice(0, 2), 16) || 0,
        parseInt(full.slice(2, 4), 16) || 0,
        parseInt(full.slice(4, 6), 16) || 0
    ];
};

export const rgbToHex = (r: number, g: number, b: number): string => {
    const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return `#${h(r)}${h(g)}${h(b)}`;
};

const rgbToHsl = (r: number, g: number, b: number): Hsl => {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h: number;
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return { h: h * 60, s, l };
};

const hslToRgb = ({ h, s, l }: Hsl): [number, number, number] => {
    if (s === 0) {
        const v = l * 255;
        return [v, v, v];
    }
    const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hk = h / 360;
    return [hue2rgb(p, q, hk + 1 / 3) * 255, hue2rgb(p, q, hk) * 255, hue2rgb(p, q, hk - 1 / 3) * 255];
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const GRAY_SAT = 0.12;

// ---------------------------------------------------------------------------
// 팔레트 추출
// ---------------------------------------------------------------------------
export interface SpritePaletteColor {
    hex: string;
    count: number;
}

const getImageDataFromImage = (img: HTMLImageElement): ImageData | null => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true } as any) as CanvasRenderingContext2D | null;
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    try {
        return ctx.getImageData(0, 0, w, h);
    } catch {
        return null; // 다른 출처(CORS) 이미지
    }
};

/** 시트에 많이 쓰인 색을 비슷한 색끼리 묶어서 사용 빈도 순으로 돌려준다. */
export const extractSpritePalette = (img: HTMLImageElement, maxColors = 16): SpritePaletteColor[] => {
    const data = getImageDataFromImage(img);
    if (!data) return [];
    const d = data.data;
    const buckets = new Map<number, { r: number; g: number; b: number; n: number }>();
    let opaque = 0;
    for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        opaque++;
        const key = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
        const b = buckets.get(key);
        if (b) { b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; b.n++; }
        else buckets.set(key, { r: d[i], g: d[i + 1], b: d[i + 2], n: 1 });
    }
    const sorted = Array.from(buckets.values())
        .map(b => ({ r: b.r / b.n, g: b.g / b.n, b: b.b / b.n, n: b.n }))
        .sort((a, b) => b.n - a.n);

    const clusters: { r: number; g: number; b: number; n: number }[] = [];
    for (const c of sorted) {
        const near = clusters.find(k => Math.hypot(k.r - c.r, k.g - c.g, k.b - c.b) < 30);
        if (near) near.n += c.n;
        else clusters.push({ ...c });
    }
    const minCount = Math.max(4, opaque * 0.004);
    return clusters
        .filter(c => c.n >= minCount)
        .sort((a, b) => b.n - a.n)
        .slice(0, maxColors)
        .map(c => ({ hex: rgbToHex(c.r, c.g, c.b), count: c.n }));
};

// ---------------------------------------------------------------------------
// 색 교체
// ---------------------------------------------------------------------------
interface PreparedRule {
    from: Hsl;
    to: Hsl;
    hueTol: number;
    satTol: number;
    lightTol: number;
    fromIsGray: boolean;
}

const prepareRules = (rules: SpriteRecolorRule[]): PreparedRule[] =>
    rules.map(rule => {
        const t = clamp01((rule.tolerance ?? DEFAULT_RECOLOR_TOLERANCE) / 100);
        const from = rgbToHsl(...hexToRgb(rule.from));
        return {
            from,
            to: rgbToHsl(...hexToRgb(rule.to)),
            hueTol: 6 + 54 * t,
            satTol: 0.1 + 0.5 * t,
            lightTol: 0.12 + 0.55 * t,
            fromIsGray: from.s < GRAY_SAT
        };
    });

const hueDistance = (a: number, b: number) => {
    const d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
};

const matchesRule = (p: Hsl, rule: PreparedRule): boolean => {
    if (Math.abs(p.l - rule.from.l) > rule.lightTol) return false;
    if (rule.fromIsGray) return p.s < GRAY_SAT + rule.satTol * 0.5;
    if (p.s < GRAY_SAT) return false;
    return hueDistance(p.h, rule.from.h) <= rule.hueTol && Math.abs(p.s - rule.from.s) <= rule.satTol;
};

/** ImageData의 픽셀을 규칙대로 바꾼다 (첫 번째로 맞는 규칙만 적용, 명암 차이는 유지). */
export const applyRecolorToImageData = (data: ImageData, rules: SpriteRecolorRule[]): void => {
    const prepared = prepareRules(rules.filter(r => r && r.from && r.to));
    if (prepared.length === 0) return;
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const p = rgbToHsl(d[i], d[i + 1], d[i + 2]);
        const rule = prepared.find(r => matchesRule(p, r));
        if (!rule) continue;
        const next: Hsl = {
            h: rule.to.h,
            s: clamp01(rule.to.s < GRAY_SAT ? rule.to.s : p.s + (rule.to.s - rule.from.s)),
            l: clamp01(p.l + (rule.to.l - rule.from.l))
        };
        const [r, g, b] = hslToRgb(next);
        d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
};

/**
 * 파츠 전체를 한 가지 색으로 입힌다 (LPC 색 입히기 파츠용).
 * - 아주 어두운 외곽선은 그대로 둔다
 * - 나머지는 색조·채도를 목표 색으로 바꾸고, 밝기는 파츠 평균 대비 차이를 유지해 음영을 살린다
 */
export const tintImageData = (data: ImageData, hex: string): void => {
    const target = rgbToHsl(...hexToRgb(hex));
    const d = data.data;
    let sumL = 0;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        const l = rgbToHsl(d[i], d[i + 1], d[i + 2]).l;
        if (l < OUTLINE_LIGHTNESS) continue;
        sumL += l;
        n++;
    }
    if (n === 0) return;
    const refL = sumL / n;
    for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const p = rgbToHsl(d[i], d[i + 1], d[i + 2]);
        if (p.l < OUTLINE_LIGHTNESS) continue;
        const [r, g, b] = hslToRgb({ h: target.h, s: target.s, l: clamp01(target.l + (p.l - refL)) });
        d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
};

const OUTLINE_LIGHTNESS = 0.18;

/** 이미지에 규칙을 적용한 PNG Data URL을 만든다. 읽을 수 없는 이미지면 null. */
export const recolorImageToDataUrl = (img: HTMLImageElement, rules: SpriteRecolorRule[]): string | null => {
    const data = getImageDataFromImage(img);
    if (!data) return null;
    applyRecolorToImageData(data, rules);
    const canvas = document.createElement('canvas');
    canvas.width = data.width;
    canvas.height = data.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.putImageData(data, 0, 0);
    return canvas.toDataURL('image/png');
};

// ---------------------------------------------------------------------------
// 색 교체 주소 (`원본URL#rc=해시`) 레지스트리
// ---------------------------------------------------------------------------
const RECOLOR_MARK = '#rc=';
const ruleRegistry = new Map<string, SpriteRecolorRule[]>();
const recoloredDataUrlCache = new Map<string, string>();

const hashString = (str: string): string => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
};

const normalizeRules = (rules: SpriteRecolorRule[]): SpriteRecolorRule[] =>
    rules
        .filter(r => r && r.from && r.to && r.from.toLowerCase() !== r.to.toLowerCase())
        .map(r => ({
            from: r.from.toLowerCase(),
            to: r.to.toLowerCase(),
            tolerance: Math.round(r.tolerance ?? DEFAULT_RECOLOR_TOLERANCE)
        }));

/** 규칙이 있으면 `원본URL#rc=해시` 주소를 만들고 규칙을 등록한다. 규칙이 없으면 원본 주소 그대로. */
export const buildRecolorUrl = (baseUrl: string, rules?: SpriteRecolorRule[] | null): string => {
    if (!baseUrl || baseUrl.startsWith('data:')) return baseUrl;
    const normalized = normalizeRules(rules || []);
    if (normalized.length === 0) return baseUrl;
    const hash = hashString(JSON.stringify(normalized));
    ruleRegistry.set(hash, normalized);
    return `${baseUrl}${RECOLOR_MARK}${hash}`;
};

/** 색 교체 주소를 원본 주소와 규칙으로 나눈다. 색 교체 주소가 아니면 null. */
export const parseRecolorUrl = (url: string): { baseUrl: string; rules: SpriteRecolorRule[] } | null => {
    const idx = url ? url.indexOf(RECOLOR_MARK) : -1;
    if (idx < 0) return null;
    const rules = ruleRegistry.get(url.slice(idx + RECOLOR_MARK.length));
    if (!rules) return null;
    return { baseUrl: url.slice(0, idx), rules };
};

export const rememberRecoloredDataUrl = (url: string, dataUrl: string) => {
    recoloredDataUrlCache.set(url, dataUrl);
};

/**
 * CSS 배경처럼 공통 로더를 거치지 않는 곳에서 쓸 주소.
 * 색 교체·LPC 합성 결과가 이미 만들어져 있으면 그 Data URL, 아니면 # 앞의 원본 주소.
 */
export const getSpriteCssUrl = (url: string): string => {
    if (!url || url.startsWith('data:')) return url;
    const made = recoloredDataUrlCache.get(url);
    if (made) return made;
    return url.indexOf('#') < 0 ? url : url.slice(0, url.indexOf('#'));
};
