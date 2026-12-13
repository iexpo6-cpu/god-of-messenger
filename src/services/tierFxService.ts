/**
 * 공격 속성 + 클래스 단계에 따라 맞은 자리에 겹쳐 터지는 부가 효과.
 * 그림은 가로 4칸(퍼스트 → 파이널)이며, 그림이 있는 속성만 올린다.
 */
import { getStageArt } from '../utils/stageCanvasKit';
import { classRank } from './auraService';
import { ClassTier } from '../types';

export type TierElement = 'fire';

const ELEMENTS: Record<TierElement, { match: RegExp; url: string; ground: Array<[number, number]> }> = {
    // ground: 칸마다 불길의 발밑 위치 (0~1)
    fire: { match: /화염/, url: '/assets/visuals/tier_fire.webp', ground: [[0.51, 0.75], [0.5, 0.76], [0.5, 0.85], [0.5, 0.79]] }
};

const TIER_MS = 650;
/** 칸 하나의 화면 크기. 단계별 크기 차이는 그림 자체에 들어 있다 */
const SIZE = 180;

export interface TierFx {
    element: TierElement;
    /** 0(퍼스트) ~ 3(파이널) */
    step: number;
    x: number;
    y: number;
    start: number;
    color?: string;
}

/** 기술의 속성·등급으로 정한다. 해당 그림이 없거나 해방 전이면 null */
export const tierFxOf = (shinryokuType: string | undefined, skillTier?: ClassTier, casterTier?: ClassTier): { element: TierElement; step: number } | null => {
    const element = (Object.keys(ELEMENTS) as TierElement[]).find(k => ELEMENTS[k].match.test(String(shinryokuType || '')));
    const rank = classRank(skillTier) || classRank(casterTier);
    if (!element || !rank) return null;
    getStageArt(ELEMENTS[element].url);
    return { element, step: rank - 1 };
};

const tinted = new Map<string, HTMLCanvasElement>();

/** (x, y)는 맞은 사람의 발밑. 다 끝났으면 false */
export const drawTierFx = (ctx: CanvasRenderingContext2D, fx: TierFx, now: number): boolean => {
    const t = (now - fx.start) / TIER_MS;
    if (t >= 1) return false;
    const spec = ELEMENTS[fx.element];
    let image: HTMLImageElement | HTMLCanvasElement | null = getStageArt(spec.url);
    if (!image || t < 0) return true;
    if (fx.color) {
        const key = `${fx.element}|${fx.color}`;
        let canvas = tinted.get(key);
        if (!canvas) {
            canvas = document.createElement('canvas');
            canvas.width = image.width;
            canvas.height = image.height;
            const c2 = canvas.getContext('2d')!;
            c2.drawImage(image, 0, 0);
            c2.globalCompositeOperation = 'color';
            c2.fillStyle = fx.color;
            c2.fillRect(0, 0, canvas.width, canvas.height);
            if (tinted.size > 12) tinted.clear();
            tinted.set(key, canvas);
        }
        image = canvas;
    }
    const cell = image.height;
    const [gx, gy] = spec.ground[fx.step];
    // 작게 시작해 확 피어난 뒤 사그라든다
    const size = SIZE * (0.6 + 0.4 * (1 - Math.pow(1 - Math.min(1, t / 0.25), 3)));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
    ctx.drawImage(image, fx.step * cell, 0, cell, cell, fx.x - size * gx, fx.y - size * gy, size, size);
    ctx.restore();
    return true;
};
