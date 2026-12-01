/**
 * LPC 파츠 목록(assets/lpc/manifest.json) 로더와 조회 도우미.
 * manifest는 scripts/lpc/build_lpc_parts.py 가 만든다. 용량이 커서(약 400KB) 번들에 넣지 않고 필요할 때 불러온다.
 */
import type { LpcAppearance, LpcBodyType, LpcPartSelection } from '../types';

export type LpcSlot =
    | 'body' | 'head' | 'race' | 'face' | 'hair' | 'beard'
    | 'torso' | 'armor' | 'hands' | 'legs' | 'feet'
    | 'head_gear' | 'cape' | 'accessory' | 'weapon' | 'shield';

export interface LpcLayer {
    zPos: number;
    files: Partial<Record<LpcBodyType, Record<string, string>>>; // 체형 -> (색 이름 -> 상대 경로)
}

export interface LpcPart {
    id: string;
    slot: LpcSlot;
    lpcType: string;
    name: string;
    bodyTypes: LpcBodyType[];
    layers: LpcLayer[];
    tintable: boolean;
    material: string | null;
    credits: string[];
}

export interface LpcCredit {
    id: string;
    file: string;
    authors: string[];
    licenses: string[];
    urls: string[];
    notes: string;
}

export interface LpcManifest {
    version: number;
    source: string;
    frame: { width: number; height: number; cols: number; rows: number };
    parts: LpcPart[];
    credits: LpcCredit[];
}

/** 화면에 보여줄 슬롯 순서와 이름 */
export const LPC_SLOTS: { slot: LpcSlot; label: string; optional: boolean; multi?: boolean }[] = [
    { slot: 'head', label: '얼굴형', optional: false },
    { slot: 'hair', label: '헤어', optional: true },
    { slot: 'face', label: '눈썹', optional: true },
    { slot: 'beard', label: '수염', optional: true },
    { slot: 'race', label: '종족 특징', optional: true, multi: true },
    { slot: 'torso', label: '상의', optional: true },
    { slot: 'armor', label: '갑옷', optional: true },
    { slot: 'hands', label: '손', optional: true },
    { slot: 'legs', label: '하의', optional: true },
    { slot: 'feet', label: '신발', optional: true },
    { slot: 'head_gear', label: '모자·투구', optional: true },
    { slot: 'cape', label: '망토', optional: true },
    { slot: 'accessory', label: '장신구', optional: true },
    { slot: 'weapon', label: '무기', optional: true },
    { slot: 'shield', label: '방패', optional: true },
];

export const MAX_RACE_PARTS = 4;

export const SKIN_COLOR_PRESETS = ['#f9d5ba', '#eebd9a', '#d9a07a', '#b97a55', '#8d5a3c', '#5c3a26', '#c9d6df', '#9fbf8f', '#b3a1d9'];
export const HAIR_COLOR_PRESETS = ['#1f1a17', '#4a2f1f', '#7c4526', '#b5652d', '#e0a84a', '#f1d98a', '#d9d4cc', '#8b1e2d', '#2f5fa8', '#3f7d4a'];

const assetBase = (): string => {
    const base = (import.meta as any).env?.BASE_URL || './';
    return base.endsWith('/') ? base : `${base}/`;
};

export const getLpcAssetUrl = (relPath: string): string => `${assetBase()}assets/lpc/${relPath}`;

let manifestPromise: Promise<LpcManifest> | null = null;
let manifestCache: LpcManifest | null = null;
let partIndex: Map<string, LpcPart> | null = null;

export const loadLpcManifest = (): Promise<LpcManifest> => {
    if (manifestCache) return Promise.resolve(manifestCache);
    if (!manifestPromise) {
        manifestPromise = fetch(getLpcAssetUrl('manifest.json'))
            .then(res => {
                if (!res.ok) throw new Error(`LPC 파츠 목록을 불러오지 못했습니다 (${res.status})`);
                return res.json() as Promise<LpcManifest>;
            })
            .then(m => {
                manifestCache = m;
                partIndex = new Map(m.parts.map(p => [p.id, p]));
                return m;
            })
            .catch(err => {
                manifestPromise = null; // 다음에 다시 시도
                throw err;
            });
    }
    return manifestPromise;
};

export const getLoadedLpcManifest = (): LpcManifest | null => manifestCache;

export const getLpcPart = (id: string): LpcPart | undefined => partIndex?.get(id);

export const listLpcParts = (manifest: LpcManifest, slot: LpcSlot, bodyType: LpcBodyType): LpcPart[] =>
    manifest.parts.filter(p => p.slot === slot && p.bodyTypes.includes(bodyType));

/** 파츠의 체형별 색 이름 목록 (첫 번째 레이어 기준) */
export const getLpcPartVariants = (part: LpcPart, bodyType: LpcBodyType): string[] => {
    const files = part.layers.find(l => l.files[bodyType])?.files[bodyType];
    return files ? Object.keys(files) : [];
};

/** 미리보기 썸네일용: 첫 번째 레이어의 파일 경로 */
export const getLpcPartThumbnailUrl = (part: LpcPart, bodyType: LpcBodyType, variant?: string): string | null => {
    const layer = [...part.layers].sort((a, b) => b.zPos - a.zPos).find(l => l.files[bodyType]);
    const files = layer?.files[bodyType];
    if (!files) return null;
    const rel = (variant && files[variant]) || files.default || Object.values(files)[0];
    return rel ? getLpcAssetUrl(rel) : null;
};

/** 피부색을 입히는 파츠인가 */
export const usesSkinColor = (part: LpcPart): boolean =>
    part.slot === 'body' || (part.slot === 'head' && part.tintable) || part.material === 'body';

/** 머리색을 입히는 파츠인가 */
export const usesHairColor = (part: LpcPart): boolean => part.material === 'hair';

/** 파츠에 실제로 입힐 색 (없으면 원본색) */
export const getLpcPartTint = (part: LpcPart, sel: LpcPartSelection, appearance: LpcAppearance): string | undefined => {
    if (!part.tintable) return undefined;
    if (usesSkinColor(part)) return appearance.skinColor;
    if (usesHairColor(part)) return sel.color || appearance.hairColor;
    return sel.color;
};

const pickFirst = (manifest: LpcManifest, slot: LpcSlot, bodyType: LpcBodyType, preferred: string[]): LpcPart | undefined => {
    const list = listLpcParts(manifest, slot, bodyType);
    for (const id of preferred) {
        const hit = list.find(p => p.id === id);
        if (hit) return hit;
    }
    return list[0];
};

/** 성별에 맞는 기본 외형 (몸 + 사람 얼굴 + 헤어 + 상의 + 하의 + 신발) */
export const createDefaultLpcAppearance = (manifest: LpcManifest, gender?: string): LpcAppearance => {
    const g = (gender || '').trim();
    const bodyType: LpcBodyType = g === '여성' || g === 'female' || g === '여' ? 'female' : 'male';
    const parts: LpcPartSelection[] = [];
    const add = (slot: LpcSlot, preferred: string[], color?: string) => {
        const p = pickFirst(manifest, slot, bodyType, preferred);
        if (!p) return;
        const variants = getLpcPartVariants(p, bodyType);
        parts.push({ partId: p.id, variant: variants.includes('default') ? undefined : variants[0], color: p.tintable ? color : undefined });
    };
    add('body', ['body']);
    add('head', [bodyType === 'female' ? 'heads_human_female' : 'heads_human_male']);
    add('hair', bodyType === 'female' ? ['hair_long', 'hair_ponytail', 'hair_bob'] : ['hair_plain', 'hair_messy1', 'hair_parted']);
    add('torso', bodyType === 'female' ? ['torso_clothes_blouse_longsleeve', 'torso_clothes_longsleeve'] : ['torso_clothes_longsleeve', 'torso_clothes_shortsleeve'], '#3b5b8c');
    add('legs', ['legs_pants', 'legs_formal', 'legs_hose'], '#4a3a2c');
    add('feet', ['feet_boots_basic', 'feet_shoes'], '#3a2a20');
    return { bodyType, skinColor: SKIN_COLOR_PRESETS[0], hairColor: HAIR_COLOR_PRESETS[2], parts };
};
