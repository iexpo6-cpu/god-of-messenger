/**
 * 클래스를 해방한 인물을 감싸는 오라. 모습만 바꾸며 능력치에는 영향이 없다.
 * 그림은 검은 바탕이라 'screen'으로 겹치면 빛만 남는다.
 */
import { ClassTier } from '../types';
import { getStageArt } from '../utils/stageCanvasKit';

export type AuraArt = 'first' | 'second' | 'last' | 'final';

/** 커스텀 개조실에서 정하는 값. 비워 두면 해방 단계의 오라가 원래 색으로 나온다 */
export interface AuraStyle {
    off?: boolean;
    art?: AuraArt;
    color?: string;
}

export const AURA_LIST: Array<{ id: AuraArt; rank: number; tier: string; label: string; file: string }> = [
    { id: 'first', rank: 1, tier: '퍼스트', label: '푸른 불꽃', file: 'aura_first.webp' },
    { id: 'second', rank: 2, tier: '세컨드', label: '보랏빛 나선', file: 'aura_second.webp' },
    { id: 'last', rank: 3, tier: '라스트', label: '진홍의 업화', file: 'aura_last.webp' },
    { id: 'final', rank: 4, tier: '파이널', label: '황금의 성광', file: 'aura_final.webp' }
];

export const AURA_OFF_KEY = 'game_disable_aura';
export const isAuraDisabled = () => typeof localStorage !== 'undefined' && localStorage.getItem(AURA_OFF_KEY) === 'true';

export const classRank = (tier?: ClassTier | string): number =>
    tier === ClassTier.FINAL ? 4 : tier === ClassTier.LAST ? 3 : tier === ClassTier.SECOND ? 2 : tier === ClassTier.FIRST ? 1 : 0;

/** 지금 보여 줄 오라. 해방 전이거나 꺼 두었으면 null */
export const resolveAura = (entity: any): { art: AuraArt; color?: string; rank: number } | null => {
    const rank = classRank(entity?.classTier);
    const style: AuraStyle = entity?.auraStyle || {};
    if (!rank || style.off || isAuraDisabled()) return null;
    const picked = AURA_LIST.find(a => a.id === style.art && a.rank <= rank) || AURA_LIST[rank - 1];
    return { art: picked.id, color: style.color, rank };
};

const tinted = new Map<string, HTMLCanvasElement>();

/** 색을 바꾼 그림은 한 번만 만들어 둔다. 아직 불러오는 중이면 null */
export const getAuraImage = (art: AuraArt, color?: string): HTMLImageElement | HTMLCanvasElement | null => {
    const base = getStageArt(AURA_LIST.find(a => a.id === art)!.file);
    if (!base || !color) return base;
    const key = `${art}|${color}`;
    let canvas = tinted.get(key);
    if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.width = base.width / 2;
        canvas.height = base.height / 2;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(base, 0, 0, canvas.width, canvas.height);
        // 밝기는 그대로 두고 색만 입히므로 검은 바탕은 검게 남는다
        ctx.globalCompositeOperation = 'color';
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        tinted.set(key, canvas);
    }
    return canvas;
};

/** (x, footY)에 선 인물 뒤에 높이 h의 오라를 그린다 */
export const drawAura = (ctx: CanvasRenderingContext2D, image: HTMLImageElement | HTMLCanvasElement, x: number, footY: number, h: number, now: number, alpha = 1) => {
    const pulse = 1 + Math.sin(now * 0.006) * 0.035;
    const w = (image.width / image.height) * h;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = alpha;
    // 그림 속 발밑 마법진이 아래에서 약 13% 위에 있다
    ctx.drawImage(image, x - (w * pulse) / 2, footY + h * 0.13 - h * pulse, w * pulse, h * pulse);
    ctx.restore();
};
