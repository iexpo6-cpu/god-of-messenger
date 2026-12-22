/**
 * 스킬 이펙트 기본 연출 프리셋: 신력 계통 × 연출형(클래스 성격).
 * 그림(8프레임)은 /assets/visuals/fx/presets/<계통>_<연출형>_<번호>.webp 에 있고,
 * 연구소에서 한 번 누르면 프레임·위치·크기가 한꺼번에 적용된다.
 */
import { JobType, type SkillFrameAnimation } from '../types';

export type FxPresetElement =
    | 'fire' | 'ice' | 'lightning' | 'light' | 'dark'
    | 'earth' | 'ocean' | 'wind' | 'steel' | 'sun' | 'moon' | 'flora' | 'weapon' | 'body';
export type FxPresetForm = 'slash' | 'bolt' | 'burst' | 'buff';

export interface FxElementInfo {
    id: FxPresetElement;
    label: string;
    /** 게임의 신력 계통 이름 (SHINRYOKU_AFFINITY 키) */
    shinryoku: string;
    /** 어울리는 사자 클래스 (전용 사자 클래스가 없는 계통은 설명 글) */
    job: JobType | string;
    color: string;
    /** 검은 배경 위 어두운 이펙트는 합성 모드를 normal로 해야 보인다 */
    blend: 'screen' | 'normal';
}

export interface FxFormInfo {
    id: FxPresetForm;
    label: string;
    /** 어떤 클래스에 어울리는지 */
    classHint: string;
    desc: string;
    frameMs: number;
    anchor: 'target' | 'caster' | 'travel' | 'beam';
    facingDeg?: number;
}

export const FX_PRESET_ELEMENTS: FxElementInfo[] = [
    { id: 'fire', label: '화염', shinryoku: '화염계', job: JobType.FIRE_MESSENGER, color: '#fb923c', blend: 'screen' },
    { id: 'ice', label: '빙결', shinryoku: '빙결계', job: JobType.ICE_MESSENGER, color: '#7dd3fc', blend: 'screen' },
    { id: 'lightning', label: '전격', shinryoku: '전격계', job: JobType.ELECTRIC_MESSENGER, color: '#fde047', blend: 'screen' },
    { id: 'light', label: '광휘', shinryoku: '광휘계', job: JobType.RADIANT_MESSENGER, color: '#fcd34d', blend: 'screen' },
    { id: 'dark', label: '암흑', shinryoku: '암흑계', job: JobType.DARK_MESSENGER, color: '#c084fc', blend: 'normal' },
    { id: 'earth', label: '대지', shinryoku: '대지계', job: JobType.EARTH_MESSENGER, color: '#c08457', blend: 'screen' },
    { id: 'ocean', label: '해수', shinryoku: '해수계', job: JobType.SEA_MESSENGER, color: '#2dd4bf', blend: 'screen' },
    { id: 'wind', label: '질풍', shinryoku: '질풍계', job: JobType.GALE_MESSENGER, color: '#86efac', blend: 'screen' },
    { id: 'steel', label: '강철', shinryoku: '강철계', job: JobType.STEEL_MESSENGER, color: '#cbd5e1', blend: 'screen' },
    { id: 'sun', label: '태양', shinryoku: '태양계', job: JobType.SOLAR_MESSENGER, color: '#f59e0b', blend: 'screen' },
    { id: 'moon', label: '월광', shinryoku: '월광계', job: JobType.MOONLIGHT_MESSENGER, color: '#a5b4fc', blend: 'screen' },
    { id: 'flora', label: '초화', shinryoku: '초화계', job: JobType.NATURE_MESSENGER, color: '#4ade80', blend: 'screen' },
    { id: 'weapon', label: '무기강화', shinryoku: '무기강화계', job: '무기강화 계열 사자', color: '#94a3b8', blend: 'screen' },
    { id: 'body', label: '신체강화', shinryoku: '신체강화계', job: '신체강화 계열 사자', color: '#f43f5e', blend: 'screen' }
];

export const FX_PRESET_FORMS: FxFormInfo[] = [
    { id: 'slash', label: '근접 베기', classHint: '검·창·도끼 등 근접 클래스', desc: '대상 위에서 크게 베어 냅니다', frameMs: 60, anchor: 'target' },
    { id: 'bolt', label: '원거리 탄', classHint: '활·총·마법탄 등 원거리 클래스', desc: '시전자 손에서 대상까지 날아갑니다 (닿을 때 데미지)', frameMs: 70, anchor: 'travel', facingDeg: 0 },
    { id: 'burst', label: '범위 폭발', classHint: '광역 마법·폭발 클래스', desc: '대상(범위 중심) 위에서 크게 터집니다', frameMs: 75, anchor: 'target' },
    { id: 'buff', label: '버프·치유', classHint: '지원·치유·강화 클래스', desc: '시전자(아군) 몸 위에서 솟아오릅니다', frameMs: 90, anchor: 'caster' }
];

export interface SkillFxPreset {
    id: string;
    element: FxPresetElement;
    form: FxPresetForm;
    label: string;
    frameCount: number;
    /** 목록에 보여 줄 대표 프레임 */
    thumbUrl: string;
}

const FRAME_COUNT = 8;
const presetDir = '/assets/visuals/fx/presets';

export const FX_PRESETS: SkillFxPreset[] = FX_PRESET_ELEMENTS.flatMap(el =>
    FX_PRESET_FORMS.map(form => ({
        id: `${el.id}_${form.id}`,
        element: el.id,
        form: form.id,
        label: `${el.label} ${form.label}`,
        frameCount: FRAME_COUNT,
        thumbUrl: `${presetDir}/${el.id}_${form.id}_5.webp`
    }))
);

/** 프리셋을 스킬의 프레임 이펙트로 바꾼다. 위치·타이밍 설정도 프리셋 값으로 맞춘다 */
export const buildPresetAnimation = (preset: SkillFxPreset): SkillFrameAnimation => {
    const el = FX_PRESET_ELEMENTS.find(e => e.id === preset.element)!;
    const form = FX_PRESET_FORMS.find(f => f.id === preset.form)!;
    const anim: SkillFrameAnimation = {
        enabled: true,
        frames: Array.from({ length: preset.frameCount }, (_, i) => ({
            id: `${preset.id}_${i + 1}`,
            imageUrl: `${presetDir}/${preset.id}_${i + 1}.webp`,
            x: 0,
            y: 0,
            width: 256,
            height: 256,
            duration: form.frameMs,
            blendMode: el.blend
        })),
        loopCount: 1,
        playbackSpeed: 1,
        playMode: 'target',
        renderMode: 'frame_only',
        anchor: form.anchor,
        combined: false
    };
    if (typeof form.facingDeg === 'number') anim.facingDeg = form.facingDeg;
    return anim;
};
