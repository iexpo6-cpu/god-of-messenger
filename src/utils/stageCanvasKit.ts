/**
 * 정면 무대 캔버스 공용 도구 (몬스터 투기장 · 경매장 · 기지 습격 · 휴식)
 * - 좌표: x는 가운데가 0, y는 위 0 ~ 아래 720. 세로로 긴 화면에서는 위쪽(y<0)이 더 보이고 좌우가 잘린다.
 * - 배경은 화면을 덮되 아래쪽에 맞춰 붙인다 (PaintedBackdrop과 같은 방식).
 */
import { parseRecolorUrl, recolorImageToDataUrl } from '../services/spriteRecolorService';
import { RefObject, useEffect, useRef } from 'react';
import { DIRECTION_ROW_MAP, SpriteDirection, getCachedRpgSpriteImage } from '../services/rpgSpriteManifest';
import { drawFieldMonsterSprite, getFieldMonsterSprite } from '../services/fieldMonsterSprite';

export const STAGE_FONT = '"Pretendard", "Noto Sans KR", sans-serif';
const VIEW_H = 720;
const MIN_W = 640;

export interface StageView {
    /** 보이는 폭의 절반 */
    hw: number;
    /** 보이는 위쪽 끝 (0 이하) */
    top: number;
    /** 1280×720 배경이 화면을 덮는 배율 */
    cover: number;
}

const visualUrl = (path: string) => {
    const base = (import.meta as any).env?.BASE_URL || './';
    return `${base.endsWith('/') ? base : `${base}/`}assets/visuals/${path}`;
};

const artCache = new Map<string, HTMLImageElement | null>();
/** assets/visuals 아래 그림 (외부 주소도 가능). 아직 없으면 null을 주고 불러오기 시작한다 */
export const getStageArt = (path: string): HTMLImageElement | null => {
    if (!path) return null;
    const hit = artCache.get(path);
    if (hit !== undefined) return hit;
    // 색을 바꾼 외형의 동작 그림(`주소#rc=해시`): 원본을 받은 뒤 같은 규칙으로 칠한다
    const recolor = parseRecolorUrl(path);
    if (recolor) {
        const source = getStageArt(recolor.baseUrl);
        if (!source) return null;
        artCache.set(path, null);
        const data = recolorImageToDataUrl(source, recolor.rules);
        const done = new Image();
        done.onload = () => artCache.set(path, done);
        done.src = data || source.src;
        return null;
    }
    artCache.set(path, null);
    const img = new Image();
    img.onload = () => artCache.set(path, img);
    img.src = /^(https?:|data:|blob:)/.test(path)
        ? path
        : path.includes('/assets/visuals/') && !path.startsWith('/assets/') && !path.startsWith('./assets/')
            ? path
            : visualUrl(path.replace(/^\.?\/?assets\/visuals\//, ''));
    return null;
};

/** 캔버스를 상자 크기에 맞추고 매 프레임 draw를 부른다 */
export const useStageLoop = (
    boxRef: RefObject<HTMLDivElement>,
    canvasRef: RefObject<HTMLCanvasElement>,
    draw: (ctx: CanvasRenderingContext2D, view: StageView, now: number) => void
) => {
    const drawRef = useRef(draw);
    drawRef.current = draw;
    useEffect(() => {
        let raf = 0;
        const tick = (now: number) => {
            raf = requestAnimationFrame(tick);
            const box = boxRef.current;
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (!box || !canvas || !ctx) return;
            const cw = box.clientWidth;
            const ch = box.clientHeight;
            if (cw < 2 || ch < 2) return;
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const pw = Math.round(cw * dpr);
            const ph = Math.round(ch * dpr);
            if (canvas.width !== pw || canvas.height !== ph) {
                canvas.width = pw;
                canvas.height = ph;
            }
            const viewW = Math.max(MIN_W, (VIEW_H * cw) / ch);
            const scale = pw / viewW;
            const viewH = ph / scale;
            const view: StageView = { hw: viewW / 2, top: VIEW_H - viewH, cover: Math.max(viewW / 1280, viewH / VIEW_H) };
            ctx.setTransform(scale, 0, 0, scale, pw / 2, ph - VIEW_H * scale);
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#0b0d14';
            ctx.fillRect(-view.hw, view.top, viewW, viewH);
            drawRef.current(ctx, view, now);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [boxRef, canvasRef]);
};

/** 16:9 배경 그림을 화면 가득, 바닥에 맞춰 */
export const drawStageBackdrop = (ctx: CanvasRenderingContext2D, view: StageView, path: string) => {
    const art = getStageArt(path);
    if (!art) return;
    const k = view.cover;
    ctx.drawImage(art, -640 * k, VIEW_H - VIEW_H * k, 1280 * k, VIEW_H * k);
};

/** 불빛이 일렁이는 자리. 좌표는 배경 그림 기준 % */
export const drawStageGlow = (ctx: CanvasRenderingContext2D, view: StageView, xPct: number, yPct: number, size: number, now: number, strength = 1) => {
    const k = view.cover;
    const x = (xPct / 100 - 0.5) * 1280 * k;
    const y = VIEW_H - (1 - yPct / 100) * VIEW_H * k;
    drawGlow(ctx, x, y, size * k, now, strength);
};

export const drawGlow = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, now: number, strength = 1, color = '255, 176, 88') => {
    const flick = (0.36 + Math.sin(now * 0.011 + x) * 0.05 + Math.sin(now * 0.023 + y) * 0.04) * strength;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${color}, ${Math.max(0, flick)})`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
};

const drawShadow = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, lift: number) => {
    ctx.fillStyle = `rgba(20, 13, 6, ${0.42 - Math.min(0.25, lift / 500)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
};

export interface FigureOpts {
    size: number;
    lift?: number;
    alpha?: number;
    /** 몸 기울기 (라디안, 발끝 기준) */
    rot?: number;
    /** 맞아서 하얗게 번쩍이는 정도 (0~1) */
    flash?: number;
    noShadow?: boolean;
}

const withFigure = (ctx: CanvasRenderingContext2D, x: number, y: number, o: FigureOpts, paint: () => void) => {
    ctx.save();
    if (o.alpha !== undefined) ctx.globalAlpha *= Math.max(0, o.alpha);
    if (!o.noShadow) drawShadow(ctx, x, y, o.size * 0.28, o.lift || 0);
    ctx.translate(x, y - (o.lift || 0));
    if (o.rot) ctx.rotate(o.rot);
    if (o.flash && o.flash > 0.05) ctx.filter = `brightness(${(1 + o.flash * 1.5).toFixed(2)})`;
    paint();
    ctx.restore();
};

/** 걷는 시트 인물. y는 발끝 */
export const drawStagePerson = (
    ctx: CanvasRenderingContext2D,
    url: string,
    x: number,
    y: number,
    dir: SpriteDirection,
    walking: boolean,
    now: number,
    o: FigureOpts
) => {
    const img = getCachedRpgSpriteImage(url);
    if (!img) return;
    const col = walking ? [0, 1, 2, 1][Math.floor(now / 130) % 4] : 1;
    const fw = img.width / 3;
    const fh = img.height / 4;
    withFigure(ctx, x, y, o, () => ctx.drawImage(img, col * fw, (DIRECTION_ROW_MAP[dir] ?? 0) * fh, fw, fh, -o.size / 2, -o.size * 0.93, o.size, o.size));
};

/** 몬스터 그림. 배경을 지워서 그리고, 그림이 없으면 이모지로 */
export const drawStageMonster = (
    ctx: CanvasRenderingContext2D,
    url: string | undefined,
    icon: string,
    x: number,
    y: number,
    faceRight: boolean,
    o: FigureOpts
) => {
    const sprite = getFieldMonsterSprite(url, 420);
    withFigure(ctx, x, y, o, () => {
        if (sprite) {
            drawFieldMonsterSprite(ctx, sprite, 0, o.size * 0.08, o.size, faceRight);
            return;
        }
        ctx.font = `${Math.round(o.size * 0.62)}px ${STAGE_FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        if (faceRight) ctx.scale(-1, 1);
        ctx.fillStyle = '#fff';
        ctx.fillText(icon, 0, -o.size * 0.08);
    });
};

export const drawStageBubble = (ctx: CanvasRenderingContext2D, view: StageView, x: number, y: number, text: string, size = 21) => {
    ctx.save();
    ctx.font = `700 ${size}px ${STAGE_FONT}`;
    const maxW = Math.min(size * 17, view.hw * 1.1);
    const lines: string[] = [];
    let cur = '';
    for (const word of text.split(' ')) {
        const next = cur ? `${cur} ${word}` : word;
        if (cur && ctx.measureText(next).width > maxW) {
            lines.push(cur);
            cur = word;
        } else cur = next;
    }
    if (cur) lines.push(cur);
    const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 28;
    const lh = size * 1.35;
    const h = lines.length * lh + 14;
    const bx = Math.max(-view.hw + w / 2 + 8, Math.min(view.hw - w / 2 - 8, x));
    const by = Math.max(view.top + 10, y - h);
    ctx.fillStyle = '#fffdf6';
    ctx.strokeStyle = '#2a2430';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx - w / 2, by, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2a2430';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, bx, by + 7 + lh * (i + 0.5)));
    ctx.restore();
};

/** 굵은 외곽선 글씨 */
export const drawStageText = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    opts: { size?: number; color?: string; align?: CanvasTextAlign; alpha?: number; weight?: number } = {}
) => {
    const size = opts.size || 18;
    ctx.save();
    if (opts.alpha !== undefined) ctx.globalAlpha *= Math.max(0, opts.alpha);
    ctx.font = `${opts.weight || 800} ${size}px ${STAGE_FONT}`;
    ctx.textAlign = opts.align || 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, size * 0.2);
    ctx.strokeStyle = 'rgba(22, 15, 8, 0.88)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = opts.color || '#fff7e6';
    ctx.fillText(text, x, y);
    ctx.restore();
};

/** 체력·기세 막대 */
export const drawStageBar = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string) => {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 14, 8, 0.85)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2 - 3, y - 3, w + 6, 16, 5);
    ctx.fill();
    ctx.fillStyle = color;
    const r = Math.max(0, Math.min(1, ratio));
    if (r > 0.01) ctx.fillRect(x - w / 2, y, w * r, 10);
    ctx.restore();
};

/** 맞은 자리의 할퀸 자국 (p: 0→1) */
export const drawSlash = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: number, mirror: boolean, color = '#fff3d6') => {
    if (p < 0 || p > 1) return;
    ctx.save();
    ctx.translate(x, y);
    if (mirror) ctx.scale(-1, 1);
    ctx.rotate(-0.6);
    ctx.globalAlpha *= 1 - p * p;
    ctx.fillStyle = color;
    const grow = Math.min(1, p * 4);
    for (let i = -1; i <= 1; i++) {
        const len = size * (i === 0 ? 1 : 0.76) * grow;
        const w = size * 0.07 * (1 - p * 0.6);
        ctx.beginPath();
        ctx.moveTo(-len / 2, i * size * 0.2);
        ctx.quadraticCurveTo(0, i * size * 0.2 - w * 2.4, len / 2, i * size * 0.2);
        ctx.quadraticCurveTo(0, i * size * 0.2 - w * 0.4, -len / 2, i * size * 0.2);
        ctx.fill();
    }
    ctx.restore();
};

/** 발밑에서 이는 흙먼지 (p: 0→1) */
export const drawDust = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: number) => {
    if (p < 0 || p > 1) return;
    ctx.save();
    ctx.fillStyle = `rgba(214, 190, 148, ${0.5 * (1 - p)})`;
    for (let i = 0; i < 6; i++) {
        const a = (i / 5) * Math.PI;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * size * p, y - Math.sin(a) * size * 0.3 * p - 4, size * (0.1 + p * 0.1), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
};

export const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
