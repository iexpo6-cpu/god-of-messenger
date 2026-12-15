/**
 * 개조실에서 올리는 이펙트 그림 (무기 공격 효과 · 오라 · 속성 효과).
 * 그림 한 장, 또는 같은 크기의 칸을 가로로 이어 붙인 띠를 받는다.
 */
import { readImageFile, removeBackground } from './weaponArtImport';

export interface FxArt {
    url: string;
    /** 가로로 이어 붙인 칸 수 */
    frames: number;
    /** screen이면 검은 바탕이 비치고 빛만 남는다 */
    blend: 'screen' | 'normal';
}

const MAX_HEIGHT = 256;
const MAX_FRAMES = 12;

/** 가로가 세로의 몇 배인지로 칸 수를 어림한다 */
export const guessFrames = (width: number, height: number) => {
    const ratio = width / height;
    return ratio >= 1.6 ? Math.min(MAX_FRAMES, Math.round(ratio)) : 1;
};

/** 네 모서리를 보고 바탕이 투명·검정·단색 중 무엇인지 가려, 게임에서 쓸 그림으로 만든다. frames 0이면 자동 */
export const convertFxArt = (source: HTMLCanvasElement, frames = 0): FxArt => {
    const read = source.getContext('2d', { willReadFrequently: true })!;
    const corners = [[0, 0], [source.width - 1, 0], [0, source.height - 1], [source.width - 1, source.height - 1]]
        .map(([x, y]) => read.getImageData(x, y, 1, 1).data);
    const clear = corners.filter(c => c[3] < 16).length >= 3;
    const dark = !clear && corners.filter(c => (c[0] + c[1] + c[2]) / 3 < 40).length >= 3;
    const clean = clear || dark ? source : removeBackground(source, 48);
    const count = frames || guessFrames(source.width, source.height);
    const scale = Math.min(1, MAX_HEIGHT / source.height);
    const cell = Math.max(1, Math.round((source.width / count) * scale));
    const sheet = document.createElement('canvas');
    sheet.width = cell * count;
    sheet.height = Math.max(1, Math.round(source.height * scale));
    const ctx = sheet.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(clean, 0, 0, sheet.width, sheet.height);
    return { url: sheet.toDataURL('image/webp', 0.85), frames: count, blend: dark ? 'screen' : 'normal' };
};

export { readImageFile };

/** 띠의 한 칸을 (x, y)가 가운데가 되게 높이 h로 그린다 */
export const drawFxCell = (ctx: CanvasRenderingContext2D, image: HTMLImageElement | HTMLCanvasElement, art: FxArt, frame: number, x: number, y: number, h: number) => {
    const fw = image.width / art.frames;
    const w = (fw / image.height) * h;
    ctx.save();
    if (art.blend === 'screen') ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(image, Math.min(art.frames - 1, Math.max(0, frame)) * fw, 0, fw, image.height, x - w / 2, y - h / 2, w, h);
    ctx.restore();
};

/** 적을 맞힌 자리에 올린 속성 효과가 한 번 재생되는 시간 */
export const HIT_FX_MS = 600;

export interface CustomHitFx {
    art: FxArt;
    x: number;
    y: number;
    start: number;
    size: number;
    /** 왼쪽을 향해 맞았으면 그림을 좌우로 뒤집는다 (그림은 오른쪽을 향하게 그린다) */
    flip?: boolean;
}

/** 다 끝났으면 false */
export const drawCustomHitFx = (ctx: CanvasRenderingContext2D, fx: CustomHitFx, image: HTMLImageElement | null, now: number): boolean => {
    const t = (now - fx.start) / HIT_FX_MS;
    if (t >= 1) return false;
    if (!image || t < 0) return true;
    ctx.save();
    ctx.globalAlpha = t < 0.75 ? 1 : (1 - t) / 0.25;
    if (fx.flip) {
        ctx.translate(fx.x, 0);
        ctx.scale(-1, 1);
        ctx.translate(-fx.x, 0);
    }
    // 한 장짜리는 커지면서 터지듯 보여 준다
    const grow = fx.art.frames > 1 ? 1 : 0.6 + 0.4 * Math.min(1, t * 3);
    drawFxCell(ctx, image, fx.art, Math.floor(t * fx.art.frames), fx.x, fx.y, fx.size * grow);
    ctx.restore();
    return true;
};
