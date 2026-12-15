/**
 * 클래스를 해방한 인물을 감싸는 오라. 신의 사자 · 마계 제너럴 · 마신은 직업 전용 오라가 기본이다. 모습만 바꾸며 능력치에는 영향이 없다.
 * 그림은 검은 바탕이라 'screen'으로 겹치면 빛만 남는다.
 */
import { ClassTier } from '../types';
import { getStageArt } from '../utils/stageCanvasKit';
import type { FxArt } from './customFx';

export type AuraArt =
    | 'first' | 'second' | 'last' | 'final'
    | 'solar' | 'fire' | 'radiant' | 'moon' | 'thunder' | 'earth' | 'gale' | 'ice' | 'sea' | 'steel' | 'abyss' | 'bloom' | 'void'
    | 'general' | 'demongod';

/** 커스텀 개조실에서 정하는 값. 비워 두면 해방 단계의 오라가 원래 색으로 나온다 */
export interface AuraStyle {
    off?: boolean;
    art?: AuraArt;
    color?: string;
}

export interface AuraInfo {
    id: AuraArt;
    rank: number;
    tier: string;
    label: string;
    file: string;
    /** 있으면 그 직업만 쓰는 오라 */
    job?: string;
}

export const AURA_LIST: AuraInfo[] = [
    { id: 'first', rank: 1, tier: '퍼스트', label: '푸른 불꽃', file: 'aura_first.webp' },
    { id: 'second', rank: 2, tier: '세컨드', label: '보랏빛 나선', file: 'aura_second.webp' },
    { id: 'last', rank: 3, tier: '라스트', label: '진홍의 업화', file: 'aura_last.webp' },
    { id: 'final', rank: 4, tier: '파이널', label: '황금의 성광', file: 'aura_final.webp' },
    { id: 'solar', rank: 5, tier: '태양의 사자', label: '황금의 코로나', file: 'aura_solar.webp', job: '태양의 사자' },
    { id: 'fire', rank: 5, tier: '화염의 사자', label: '불사조의 화염', file: 'aura_fire.webp', job: '화염의 사자' },
    { id: 'radiant', rank: 5, tier: '광휘의 사자', label: '백금의 광휘', file: 'aura_radiant.webp', job: '광휘의 사자' },
    { id: 'moon', rank: 5, tier: '월광의 사자', label: '초승달의 은빛', file: 'aura_moon.webp', job: '월광의 사자' },
    { id: 'thunder', rank: 5, tier: '전격의 사자', label: '자청색 뇌전', file: 'aura_thunder.webp', job: '전격의 사자' },
    { id: 'earth', rank: 5, tier: '지령의 사자', label: '호박빛 암석', file: 'aura_earth.webp', job: '지령의 사자' },
    { id: 'gale', rank: 5, tier: '질풍의 사자', label: '비취색 회오리', file: 'aura_gale.webp', job: '질풍의 사자' },
    { id: 'ice', rank: 5, tier: '빙결의 사자', label: '서리의 결정', file: 'aura_ice.webp', job: '빙결의 사자' },
    { id: 'sea', rank: 5, tier: '해수의 사자', label: '푸른 파도', file: 'aura_sea.webp', job: '해수의 사자' },
    { id: 'steel', rank: 5, tier: '강철의 사자', label: '백은의 검진', file: 'aura_steel.webp', job: '강철의 사자' },
    { id: 'abyss', rank: 5, tier: '암연의 사자', label: '심연의 보랏불', file: 'aura_abyss.webp', job: '암연의 사자' },
    { id: 'bloom', rank: 5, tier: '초화의 사자', label: '꽃피는 덩굴', file: 'aura_bloom.webp', job: '초화의 사자' },
    { id: 'void', rank: 5, tier: '무의 사자', label: '무(無)의 일원', file: 'aura_void.webp', job: '무의 사자' },
    { id: 'general', rank: 5, tier: '마계 제너럴', label: '핏빛 사슬', file: 'aura_general.webp', job: '제너럴' },
    { id: 'demongod', rank: 6, tier: '마신', label: '일식의 여섯 날개', file: 'aura_demongod.webp', job: '마신' }
];

export const AURA_OFF_KEY = 'game_disable_aura';
export const isAuraDisabled = () => typeof localStorage !== 'undefined' && localStorage.getItem(AURA_OFF_KEY) === 'true';

export const classRank = (tier?: ClassTier | string): number =>
    tier === ClassTier.FINAL ? 4 : tier === ClassTier.LAST ? 3 : tier === ClassTier.SECOND ? 2 : tier === ClassTier.FIRST ? 1 : 0;

/** 직업 전용 오라. 해당 없으면 undefined */
export const getJobAura = (job?: string): AuraInfo | undefined => {
    if (!job) return undefined;
    const key = job.startsWith('마계') && job.includes('제너럴') ? '제너럴' : job;
    return AURA_LIST.find(a => a.job === key);
};

/** 이 인물의 개조실에 보여 줄 오라 목록 (해방 단계 4종 + 내 직업 전용) */
export const getAuraChoices = (entity: any): Array<AuraInfo & { locked: boolean }> => {
    const rank = classRank(entity?.classTier);
    const own = getJobAura(entity?.job);
    return [
        ...AURA_LIST.filter(a => !a.job).map(a => ({ ...a, locked: a.rank > rank })),
        ...(own ? [{ ...own, locked: false }] : [])
    ];
};

/** 켜고 끄기와 상관없이 지금 고른(또는 기본) 오라. 해방 전이고 전용 직업도 아니면 undefined */
export const pickAura = (entity: any): AuraInfo | undefined => {
    const choices = getAuraChoices(entity).filter(a => !a.locked);
    const style: AuraStyle = entity?.auraStyle || {};
    return choices.find(a => a.id === style.art) || getJobAura(entity?.job) || choices[choices.length - 1];
};

/** 지금 보여 줄 오라. 없거나 꺼 두었으면 null */
export const resolveAura = (entity: any): { art: AuraArt; color?: string; rank: number; custom?: FxArt } | null => {
    const picked = pickAura(entity);
    const style: AuraStyle = entity?.auraStyle || {};
    // 올린 오라는 클래스를 해방하기 전에도 보인다
    const custom: FxArt | undefined = entity?.customAura;
    if ((!picked && !custom) || style.off || isAuraDisabled()) return null;
    const rank = Math.max(classRank(entity?.classTier), getJobAura(entity?.job)?.rank || 0);
    return { art: picked?.id || 'first', color: style.color, rank: rank || 1, custom };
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

/** 올린 오라: 인물 뒤에 높이 h로. 여러 칸이면 차례로 되풀이한다 */
export const drawCustomAura = (ctx: CanvasRenderingContext2D, art: FxArt, x: number, footY: number, h: number, now: number, alpha = 1) => {
    const image = getStageArt(art.url);
    if (!image) return;
    const pulse = 1 + Math.sin(now * 0.006) * 0.035;
    const fw = image.width / art.frames;
    const w = (fw / image.height) * h * pulse;
    ctx.save();
    if (art.blend === 'screen') ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, (Math.floor(now / 110) % art.frames) * fw, 0, fw, image.height, x - w / 2, footY + h * 0.13 - h * pulse, w, h * pulse);
    ctx.restore();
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
