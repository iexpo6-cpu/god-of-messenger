/**
 * 공격 속성 + 클래스 단계에 따라 맞은 자리에 겹쳐 터지는 부가 효과.
 * 그림은 가로 4칸(퍼스트 → 파이널)이며, 그림이 있는 속성만 올린다.
 */
import { getStageArt } from '../utils/stageCanvasKit';
import { classRank } from './auraService';
import { ClassTier } from '../types';

export type TierElement = 'fire' | 'ice' | 'lightning' | 'solar' | 'light' | 'moon' | 'earth' | 'steel' | 'wind' | 'bloom' | 'dark' | 'sea' | 'force';

/** ground: 칸마다 맞은 사람의 발밑에 맞출 위치 (0~1). 공중에 터지는 그림은 가운데가 몸에 오도록 아래쪽 값을 쓴다 */
const spec = (match: RegExp, element: TierElement, ...ground: Array<[number, number]>) =>
    ({ match, url: `/assets/visuals/tier_${element}.webp`, ground });

const ELEMENTS: Record<TierElement, ReturnType<typeof spec>> = {
    fire: spec(/화염/, 'fire', [0.51, 0.75], [0.5, 0.76], [0.5, 0.85], [0.5, 0.79]),
    ice: spec(/빙결/, 'ice', [0.5, 0.73], [0.5, 0.64], [0.48, 0.78], [0.5, 0.66]),
    lightning: spec(/전격/, 'lightning', [0.5, 0.69], [0.5, 0.61], [0.5, 0.8], [0.49, 0.81]),
    solar: spec(/태양/, 'solar', [0.5, 0.67], [0.5, 0.67], [0.5, 0.67], [0.5, 0.75]),
    light: spec(/광휘|신성/, 'light', [0.5, 0.67], [0.5, 0.67], [0.5, 0.82], [0.5, 0.81]),
    moon: spec(/월광/, 'moon', [0.52, 0.67], [0.5, 0.67], [0.5, 0.7], [0.5, 0.75]),
    earth: spec(/대지/, 'earth', [0.49, 0.64], [0.5, 0.6], [0.5, 0.76], [0.49, 0.78]),
    steel: spec(/강철/, 'steel', [0.5, 0.71], [0.5, 0.64], [0.5, 0.78], [0.5, 0.75]),
    wind: spec(/질풍/, 'wind', [0.5, 0.69], [0.5, 0.62], [0.49, 0.78], [0.5, 0.79]),
    bloom: spec(/초화/, 'bloom', [0.5, 0.71], [0.49, 0.6], [0.49, 0.76], [0.5, 0.75]),
    dark: spec(/암흑/, 'dark', [0.51, 0.61], [0.5, 0.64], [0.5, 0.78], [0.5, 0.75]),
    sea: spec(/해수/, 'sea', [0.5, 0.64], [0.5, 0.62], [0.5, 0.8], [0.5, 0.79]),
    force: spec(/신체강화|무기강화/, 'force', [0.5, 0.68], [0.5, 0.68], [0.5, 0.67], [0.49, 0.78])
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

/** 기술(일반공격은 시전자)의 속성·등급으로 정한다. 해방 전이면 첫 단계, 해당 그림이 없으면 null */
export const tierFxOf = (shinryokuType: string | undefined, skillTier?: ClassTier, casterTier?: ClassTier): { element: TierElement; step: number } | null => {
    const element = (Object.keys(ELEMENTS) as TierElement[]).find(k => ELEMENTS[k].match.test(String(shinryokuType || '')));
    const rank = classRank(skillTier) || classRank(casterTier) || 1;
    if (!element) return null;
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
