/**
 * LPC 파츠 목록(assets/lpc/manifest.json) 로더와 조회 도우미.
 * manifest는 scripts/lpc/build_lpc_parts.py 가 만든다. 용량이 커서(약 400KB) 번들에 넣지 않고 필요할 때 불러온다.
 */
import type { LpcAppearance, LpcBodyType, LpcPartSelection } from '../types';

export type LpcSlot =
    | 'body' | 'head' | 'race' | 'face' | 'hair' | 'beard'
    | 'torso' | 'armor' | 'hands' | 'legs' | 'feet'
    | 'head_gear' | 'cape' | 'accessory' | 'weapon' | 'shield' | 'etc';

export interface LpcLayer {
    zPos: number;
    files: Partial<Record<LpcBodyType, Record<string, string>>>; // 체형 -> (색 이름 -> "atlas/....webp#열,행,총열,총행")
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
    /** 나중에 더해진 파츠. 직접 고를 수만 있고 NPC 무작위 조합에는 쓰지 않는다 */
    extra?: boolean;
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
    { slot: 'face', label: '눈·표정', optional: true },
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
    { slot: 'etc', label: '기타', optional: true },
];

export const LPC_BODY_TYPES: { id: LpcBodyType; label: string }[] = [
    { id: 'male', label: '남성형' },
    { id: 'female', label: '여성형' },
    { id: 'muscular', label: '근육형' },
    { id: 'teen', label: '청소년' },
    { id: 'pregnant', label: '임신부' },
    { id: 'child', label: '어린이' },
];

/** 그림 주소의 "#열,행,총열,총행" 을 푼다 */
export const parseLpcCell = (url: string) => {
    const [src, frag = '0,0,1,1'] = url.split('#');
    const [col, row, cols, rows] = frag.split(',').map(Number);
    return { src, col, row, cols, rows };
};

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

/** 미리보기 썸네일용: 맨 위 겹의 아래쪽 정지 자세만 보이는 배경 모양 (48px 칸) */
export const getLpcPartThumbnailStyle = (part: LpcPart, bodyType: LpcBodyType, variant?: string) => {
    const layer = [...part.layers].sort((a, b) => b.zPos - a.zPos).find(l => l.files[bodyType]);
    const files = layer?.files[bodyType];
    if (!files) return null;
    const rel = (variant && files[variant]) || files.default || Object.values(files)[0];
    if (!rel) return null;
    const { src, col, row, cols, rows } = parseLpcCell(rel);
    return {
        backgroundImage: `url(${getLpcAssetUrl(src)})`,
        backgroundSize: `${cols * 144}px ${rows * 192}px`,
        backgroundPosition: `-${col * 144 + 48}px -${row * 192}px`,
        imageRendering: 'pixelated' as const
    };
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
    return list.find(p => !p.extra) || list[0];
};

/** 성별에 맞는 기본 외형 (몸 + 사람 얼굴 + 헤어 + 상의 + 하의 + 신발) */
export const createDefaultLpcAppearance = (manifest: LpcManifest, gender?: string): LpcAppearance => {
    const g = (gender || '').trim();
    const bodyType: LpcBodyType = LPC_BODY_TYPES.some(b => b.id === g) ? (g as LpcBodyType) : g === '여성' || g === '여' ? 'female' : 'male';
    const parts: LpcPartSelection[] = [];
    const add = (slot: LpcSlot, preferred: string[], color?: string) => {
        const p = pickFirst(manifest, slot, bodyType, preferred);
        if (!p) return;
        const variants = getLpcPartVariants(p, bodyType);
        parts.push({ partId: p.id, variant: variants.includes('default') ? undefined : variants[0], color: p.tintable ? color : undefined });
    };
    add('body', ['body']);
    add('head', bodyType === 'child' ? ['heads_human_child'] : [bodyType === 'male' || bodyType === 'muscular' ? 'heads_human_male' : 'heads_human_female']);
    add('hair', bodyType === 'female' ? ['hair_long', 'hair_ponytail', 'hair_bob'] : ['hair_plain', 'hair_messy1', 'hair_parted']);
    add('torso', bodyType === 'female' ? ['torso_clothes_blouse_longsleeve', 'torso_clothes_longsleeve'] : ['torso_clothes_longsleeve', 'torso_clothes_shortsleeve'], '#3b5b8c');
    add('legs', ['legs_pants', 'legs_formal', 'legs_hose'], '#4a3a2c');
    add('feet', ['feet_boots_basic', 'feet_shoes'], '#3a2a20');
    return { bodyType, skinColor: SKIN_COLOR_PRESETS[0], hairColor: HAIR_COLOR_PRESETS[2], parts };
};

export interface RandomLpcOptions {
    seed?: string;
    gender?: string;
    race?: string;
    role?: string;
    region?: string;
}

const CLOTHING_PALETTE = [
    '#3b5b8c', '#8c3b3b', '#3b7a57', '#6b4c8c', '#8c6d3b',
    '#4a5568', '#2d3748', '#9b2c2c', '#2b6cb0', '#2f855a',
    '#744210', '#553c9a', '#822727', '#285e61', '#718096'
];

const createRng = (seed?: string): (() => number) => {
    if (!seed) return Math.random;
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
        h ^= seed.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    let state = (h >>> 0) || 1;
    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

/** 시드·성별·종족·역할에 맞춰 LPC 파츠를 무작위 조합한 외형을 생성한다 */
export const createRandomLpcAppearance = (
    manifest: LpcManifest,
    options: RandomLpcOptions = {}
): LpcAppearance => {
    const rng = createRng(options.seed);
    const pick = <T,>(arr: T[]): T | undefined => (arr.length > 0 ? arr[Math.floor(rng() * arr.length)] : undefined);

    const g = (options.gender || '').trim().toLowerCase();
    const bodyType: LpcBodyType = g === '여성' || g === 'female' || g === '여' ? 'female' : 'male';
    const raceStr = `${options.race || ''} ${options.region || ''}`.toLowerCase();
    const roleStr = (options.role || '').toLowerCase();

    const isElf = raceStr.includes('엘프') || raceStr.includes('elf') || raceStr.includes('실바나르');
    const isBeast = raceStr.includes('수인') || raceStr.includes('beast') || raceStr.includes('페랄디아');
    const isDemon = raceStr.includes('마족') || raceStr.includes('demon') || raceStr.includes('아비살론') || raceStr.includes('마계');
    const isAngel = raceStr.includes('천사') || raceStr.includes('신족') || raceStr.includes('신계');
    const isElder = /원로|장로|현자|노인|교수|대현자/.test(roleStr);
    const isCombat = /경비|기사|병사|수호|전사|장교|용병|결투|모험가|순찰|호위|암살|사냥/.test(roleStr);
    const isCaster = /마법|현자|사제|신관|주술|성녀|교황|귀족|왕|단장|학자|도서관/.test(roleStr);
    const isStudent = /학생|수련생|입학생/.test(roleStr);

    // 피부색·머리색 결정
    const skinPool = isDemon
        ? ['#c9d6df', '#b3a1d9', '#d9a07a', '#8d5a3c']
        : isBeast
            ? ['#eebd9a', '#d9a07a', '#b97a55', '#8d5a3c', '#9fbf8f']
            : isElf || isAngel
                ? SKIN_COLOR_PRESETS.slice(0, 4)
                : SKIN_COLOR_PRESETS.slice(0, 6);
    const skinColor = pick(skinPool) || SKIN_COLOR_PRESETS[0];
    const hairColor = pick(HAIR_COLOR_PRESETS) || HAIR_COLOR_PRESETS[0];

    const parts: LpcPartSelection[] = [];
    const addPart = (part: LpcPart | undefined, forcedColor?: string) => {
        if (!part) return;
        const variants = getLpcPartVariants(part, bodyType);
        const variant = variants.length > 0
            ? (variants.includes('default') && rng() < 0.35 ? undefined : pick(variants))
            : undefined;
        const color = part.tintable ? (forcedColor || pick(CLOTHING_PALETTE)) : undefined;
        parts.push({ partId: part.id, variant, color });
    };

    const baseParts = (slot: LpcSlot) => listLpcParts(manifest, slot, bodyType).filter(p => !p.extra);

    const pickFromSlot = (slot: LpcSlot, filter?: (p: LpcPart) => boolean): LpcPart | undefined => {
        const list = baseParts(slot);
        const filtered = filter ? list.filter(filter) : list;
        return pick(filtered.length > 0 ? filtered : list);
    };

    // 1. 기본 몸체
    addPart(pickFromSlot('body'));

    // 2. 얼굴형 (종족·연령대 반영)
    const headList = baseParts('head');
    let pickedHead: LpcPart | undefined;
    if (isBeast && rng() < 0.45) {
        pickedHead = pick(headList.filter(p => /wolf|rabbit|boar|minotaur/.test(p.id)));
    } else if (isDemon && rng() < 0.35) {
        pickedHead = pick(headList.filter(p => /vampire|orc|goblin/.test(p.id)));
    } else if (isElder) {
        pickedHead = pick(headList.filter(p => p.id.includes(`human_${bodyType}_elderly`) || p.id.includes('human_elderly')));
    }
    if (!pickedHead) {
        pickedHead = headList.find(p => p.id === `heads_human_${bodyType}`)
            || pick(headList.filter(p => p.id.startsWith('heads_human_')))
            || pick(headList);
    }
    addPart(pickedHead);

    // 3. 눈썹
    if (rng() < 0.65) {
        addPart(pickFromSlot('face'));
    }

    // 4. 종족 특징 파츠 (최대 2개)
    const raceList = baseParts('race');
    if (isElf) {
        addPart(pick(raceList.filter(p => /elven|ears_long|ears_medium/.test(p.id))));
        if (rng() < 0.2) addPart(pick(raceList.filter(p => /wings_pixie/.test(p.id))));
    } else if (isBeast) {
        addPart(pick(raceList.filter(p => /tail_wolf|tail_cat/.test(p.id))));
        if (!pickedHead?.id.includes('wolf')) {
            addPart(pick(raceList.filter(p => /ears_avyon|ears_lykon|ears_zabos/.test(p.id))));
        }
    } else if (isDemon) {
        addPart(pick(raceList.filter(p => /horns/.test(p.id))));
        if (rng() < 0.45) addPart(pick(raceList.filter(p => /wings_bat|wings_lizard/.test(p.id))));
    } else if (isAngel && rng() < 0.6) {
        addPart(pick(raceList.filter(p => /wings_feathered|wings_lunar|hat_accessory_wings/.test(p.id))));
    }

    // 5. 헤어 & 수염
    const hairPart = pickFromSlot('hair', p => isElder ? true : !p.id.includes('balding'));
    addPart(hairPart, hairColor);

    if (bodyType === 'male' && !isStudent && (isElder ? rng() < 0.6 : rng() < 0.25)) {
        addPart(pickFromSlot('beard'), hairColor);
    }

    // 6. 상의 (역할별 필터)
    const torsoPart = pickFromSlot('torso', p => {
        if (p.id.includes('santa')) return false;
        if (isCaster) return /robe|tunic|formal|jacket|collared|blouse|dress/.test(p.id);
        if (isCombat) return /tunic|longsleeve|jacket|tabard|shortsleeve/.test(p.id);
        return true;
    });
    addPart(torsoPart);

    // 7. 하의 & 신발
    const legsPart = pickFromSlot('legs', p => {
        if (bodyType === 'male' && p.id.includes('skirt') && !p.id.includes('legion')) return false;
        if (isCombat) return /pants|armour|formal|hose|leggings/.test(p.id);
        return true;
    });
    addPart(legsPart);
    addPart(pickFromSlot('feet', p => isCombat ? /boots|armour/.test(p.id) : !p.id.includes('hoofs')));

    // 8. 갑옷 / 손 / 모자 / 망토 / 장신구 / 무기 / 방패 (역할 기반 확률 배치)
    if (isCombat) {
        if (rng() < 0.8) addPart(pickFromSlot('armor'));
        if (rng() < 0.6) addPart(pickFromSlot('hands'));
        if (rng() < 0.45) addPart(pickFromSlot('head_gear', p => /helm|hood|cap|visor|armour/.test(p.id)));
        if (rng() < 0.7) addPart(pickFromSlot('weapon', p => !p.id.startsWith('tool_')));
        if (rng() < 0.4) addPart(pickFromSlot('shield'));
        if (rng() < 0.25) addPart(pickFromSlot('cape'));
    } else if (isCaster) {
        if (rng() < 0.45) addPart(pickFromSlot('cape'));
        if (rng() < 0.4) addPart(pickFromSlot('head_gear', p => /hood|hat|crown|circlet|tiara/.test(p.id)));
        if (rng() < 0.6) addPart(pickFromSlot('accessory'));
        if (rng() < 0.4) addPart(pickFromSlot('weapon', p => /magic|cane/.test(p.id)));
    } else {
        if (rng() < 0.22) addPart(pickFromSlot('head_gear', p => /cap|hat|hood|bowler|bandana/.test(p.id)));
        if (rng() < 0.35) addPart(pickFromSlot('accessory'));
        if (rng() < 0.15) addPart(pickFromSlot('hands'));
    }

    return { bodyType, skinColor, hairColor, parts };
};
