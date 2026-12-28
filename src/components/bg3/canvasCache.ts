/**
 * 전투 화면에서 매 프레임 같은 모양으로 다시 그리던 것(바닥, 이름표 글자)을 한 번 그려 두고 다시 쓴다.
 */

import { isLowSpec } from '../../services/perfMode';

/** 전투 캔버스 해상도 상한. 고해상도 휴대폰·태블릿은 화소 수가 몇 배라 그대로 그리면 느리다 */
export const battlePixelRatio = (): number => {
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    // 낮음 품질이면서 화면이 큰 터치 기기(태블릿)는 그림을 75%로 그려 늘린다.
    // 화면 갱신마다 스크립트는 10ms 안팎인데 한 장이 100~200ms 걸리는 기록이 있어, 그리기·합성 쪽(화소 수)이 병목으로 보인다
    if (isLowSpec()) return touch && Math.max(window.innerWidth, window.innerHeight) > 1100 ? 0.75 : 1;
    return Math.min(window.devicePixelRatio || 1, touch ? 1.25 : 1.5);
};

const widthCache = new Map<string, number>();

/** 같은 글씨체·같은 글자의 폭은 한 번만 잰다 (매 프레임 같은 글자를 다시 재던 비용을 없앤다) */
export const textWidth = (ctx: CanvasRenderingContext2D, text: string): number => {
    const key = `${ctx.font}|${text}`;
    let w = widthCache.get(key);
    if (w === undefined) {
        w = ctx.measureText(text).width;
        if (widthCache.size > 2000) widthCache.clear();
        widthCache.set(key, w);
    }
    return w;
};

const layers = new Map<string, HTMLCanvasElement>();

/** key가 같으면 처음 그려 둔 판(w×h)을 그대로 쓴다 */
export const cachedLayer = (key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement => {
    let layer = layers.get(key);
    if (!layer) {
        layer = document.createElement('canvas');
        layer.width = w;
        layer.height = h;
        paint(layer.getContext('2d')!);
        if (layers.size >= 4) layers.clear();
        layers.set(key, layer);
    }
    return layer;
};

export interface LabelStyle {
    font: string;
    fill: string;
    /** 글자 둘레선 */
    stroke?: string;
    lineWidth?: number;
    /** 오른쪽 아래로 1px 겹쳐 찍는 그림자 색 */
    shadow?: string;
}

interface Label { canvas: HTMLCanvasElement; w: number; h: number }

const labels = new Map<string, Label>();
const PAD = 4;

/** (x, y)가 글자의 가로 가운데·세로 가운데가 되게 찍는다 */
export const drawLabel = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, style: LabelStyle) => {
    // 카메라 확대 정도에 맞춰 그려 둔다 (조금씩 바뀔 때마다 새로 만들지 않게 0.25 단위)
    const scale = Math.max(1, Math.ceil(ctx.getTransform().a * 4) / 4);
    const key = `${scale}|${style.font}|${style.fill}|${style.stroke}|${style.shadow}|${text}`;
    let label = labels.get(key);
    if (!label) {
        const canvas = document.createElement('canvas');
        const c = canvas.getContext('2d')!;
        c.font = style.font;
        const w = Math.ceil(c.measureText(text).width) + PAD * 2;
        const h = Math.ceil((parseFloat(style.font.match(/([\d.]+)px/)?.[1] || '12')) * 1.6) + PAD * 2;
        canvas.width = Math.ceil(w * scale);
        canvas.height = Math.ceil(h * scale);
        c.scale(scale, scale);
        c.font = style.font;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        if (style.shadow) {
            c.fillStyle = style.shadow;
            c.fillText(text, w / 2 + 1, h / 2 + 1);
        }
        if (style.stroke) {
            c.strokeStyle = style.stroke;
            c.lineWidth = style.lineWidth || 2;
            c.strokeText(text, w / 2, h / 2);
        }
        c.fillStyle = style.fill;
        c.fillText(text, w / 2, h / 2);
        label = { canvas, w: canvas.width / scale, h: canvas.height / scale };
        // HP 숫자가 계속 바뀌므로 너무 쌓이면 비운다
        if (labels.size > 400) labels.clear();
        labels.set(key, label);
    }
    ctx.drawImage(label.canvas, x - label.w / 2, y - label.h / 2, label.w, label.h);
};

const tinted = new Map<string, HTMLCanvasElement>();
const imageIds = new WeakMap<object, number>();
let nextImageId = 1;
const imageId = (img: object) => {
    let id = imageIds.get(img);
    if (!id) imageIds.set(img, (id = nextImageId++));
    return id;
};

/** ctx.filter를 걸어 그리면 매 프레임 다시 계산하므로, 거른 그림을 한 번 만들어 두고 쓴다 */
export const filteredImage = (img: HTMLImageElement | HTMLCanvasElement, filter: string): HTMLImageElement | HTMLCanvasElement => {
    const w = (img as HTMLImageElement).naturalWidth || img.width;
    const h = (img as HTMLImageElement).naturalHeight || img.height;
    if (!w || !h) return img;
    const key = `${imageId(img)}|${w}x${h}|${filter}`;
    let out = tinted.get(key);
    if (!out) {
        out = document.createElement('canvas');
        out.width = w;
        out.height = h;
        const c = out.getContext('2d')!;
        c.filter = filter;
        c.drawImage(img, 0, 0);
        if (tinted.size >= 48) tinted.delete(tinted.keys().next().value!);
        tinted.set(key, out);
    }
    return out;
};

const glows = new Map<string, HTMLCanvasElement>();

/**
 * shadowBlur 번짐을 한 번만 그려 두고 다시 쓴다. paint는 (0,0)~(w,h) 안에 모양을 그린다.
 * (x, y)는 그 판의 왼쪽 위가 놓일 자리.
 */
export const drawGlow = (
    ctx: CanvasRenderingContext2D, key: string, x: number, y: number, w: number, h: number,
    color: string, blur: number, paint: (c: CanvasRenderingContext2D) => void
) => {
    const scale = Math.max(1, Math.ceil(ctx.getTransform().a * 4) / 4);
    // 번짐 크기는 화면 화소 기준이라 그만큼 여백을 둔다
    const pad = Math.ceil((blur * 2) / scale) + 2;
    const id = `${scale}|${w}x${h}|${color}|${blur}|${key}`;
    let glow = glows.get(id);
    if (!glow) {
        glow = document.createElement('canvas');
        glow.width = Math.ceil((w + pad * 2) * scale);
        glow.height = Math.ceil((h + pad * 2) * scale);
        const c = glow.getContext('2d')!;
        c.scale(scale, scale);
        c.translate(pad, pad);
        c.shadowColor = color;
        c.shadowBlur = blur;
        paint(c);
        if (glows.size >= 96) glows.delete(glows.keys().next().value!);
        glows.set(id, glow);
    }
    ctx.drawImage(glow, x - pad, y - pad, glow.width / scale, glow.height / scale);
};

/** 그림에 번짐을 붙여 그린다 */
export const drawGlowImage = (
    ctx: CanvasRenderingContext2D, img: HTMLImageElement | HTMLCanvasElement,
    x: number, y: number, w: number, h: number, color: string, blur: number
) => drawGlow(ctx, `img${imageId(img)}`, x, y, w, h, color, blur, c => c.drawImage(img, 0, 0, w, h));
