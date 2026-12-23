/**
 * 인공인간 — 연금술 실험실 Lv5에서 만드는 커스텀 동료.
 *  - 이름·성별·외형(초상화/도트)·성격·대사·전투 계열·능력 배분을 직접 정한다.
 *  - 만들면 동료(파티 6명 미만이면 파티, 아니면 기지 거주)로 합류하고, 시설 담당으로도 배치할 수 있다.
 *  - 육성은 기존 동료 성장 화면을 그대로 쓰고, 여기서는 '코어 조율'(등급 1→5, 능력치 ×1.10)만 더한다.
 */
import {
    ArtificialData, BattleRole, Character, ClassTier, CombatStyle, Companion, JobType, LpcAppearance, Skill, SkillType, Stats
} from '../types';

export const ARTIFICIAL_UNLOCK_LEVEL = 5;
export const ARTIFICIAL_RACE = '인공인간';
export const CORE_MAX_GRADE = 5;
export const CORE_TUNE_MULT = 1.10;
export const ARTIFICIAL_APPEARANCE_CHANGE_GOLD = 20000;

export const ARTIFICIAL_CREATE_COST = { gold: 500000, manaCrystal: 50, magicCrystal: 20 } as const;

/** 처음 능력 배분: 모든 능력치 기본값 + 자유 포인트 */
export const ARTIFICIAL_STAT_BASE = 2;
export const ARTIFICIAL_FREE_POINTS = 15;

export type ArtificialStatKey = 'str' | 'int' | 'wis' | 'def' | 'agi' | 'ctrl';
export const ARTIFICIAL_STAT_KEYS: { key: ArtificialStatKey; label: string }[] = [
    { key: 'str', label: '힘' },
    { key: 'int', label: '지능' },
    { key: 'wis', label: '지혜' },
    { key: 'def', label: '방어' },
    { key: 'agi', label: '민첩' },
    { key: 'ctrl', label: '제어' }
];

export const ARTIFICIAL_COMBAT_STYLES: CombatStyle[] = [
    CombatStyle.SWORDSMAN, CombatStyle.SPEARMAN, CombatStyle.BERSERKER, CombatStyle.BOXER, CombatStyle.ARCHER,
    CombatStyle.ROGUE, CombatStyle.GUNNER, CombatStyle.MAGE, CombatStyle.ENERGIZER
];

export const ARTIFICIAL_ROLES: { role: BattleRole; label: string }[] = [
    { role: BattleRole.TANKER, label: '탱커' },
    { role: BattleRole.DEALER, label: '딜러' },
    { role: BattleRole.SUPPORTER, label: '서포터' }
];

export const ARTIFICIAL_PERSONALITIES = [
    '차분하고 논리적임', '다정하고 헌신적임', '장난기 많고 호기심 넘침', '과묵하고 충직함', '당당하고 자신만만함', '수줍고 신중함'
];

export type ArtificialLines = NonNullable<ArtificialData['lines']>;
export const ARTIFICIAL_LINE_FIELDS: { key: keyof ArtificialLines; label: string; hint: string }[] = [
    { key: 'greet', label: '인사', hint: '기지에서 마주쳤을 때' },
    { key: 'battleStart', label: '전투 시작', hint: '싸움이 시작될 때' },
    { key: 'victory', label: '승리', hint: '이겼을 때' },
    { key: 'hurt', label: '피격', hint: '크게 다쳤을 때' },
    { key: 'bond', label: '유대', hint: '마음을 열었을 때' }
];

const DEFAULT_LINES: Record<string, ArtificialLines> = {
    '차분하고 논리적임': { greet: '상태 양호. 오늘의 일정을 확인하겠습니다.', battleStart: '전투 개시. 최적 경로를 계산합니다.', victory: '목표 달성. 손실 없음.', hurt: '손상 감지. 아직 가동 가능합니다.', bond: '당신 곁에서의 판단이 가장 정확합니다.' },
    '다정하고 헌신적임': { greet: '오셨어요? 차 한 잔 준비해 둘게요.', battleStart: '제가 지켜 드릴게요!', victory: '다치신 데는 없으세요?', hurt: '괜찮아요… 저보다 당신이 먼저예요.', bond: '만들어진 마음이라도, 이건 진짜예요.' },
    '장난기 많고 호기심 넘침': { greet: '어, 왔네! 오늘은 뭐 재밌는 거 없어?', battleStart: '좋았어, 한번 놀아 볼까!', victory: '봤지? 나 좀 하지?', hurt: '아야! 그건 반칙이잖아!', bond: '있잖아, 네 옆이 제일 재밌어.' },
    '과묵하고 충직함': { greet: '…왔는가.', battleStart: '명령을.', victory: '…끝났습니다.', hurt: '…아직 서 있습니다.', bond: '이 몸은 당신의 것입니다.' },
    '당당하고 자신만만함': { greet: '이 몸을 만나러 온 거지? 현명한 선택이야.', battleStart: '비켜라, 내가 나간다!', victory: '당연한 결과다.', hurt: '흥, 이 정도로는 안 쓰러져.', bond: '네 곁이라면… 뭐, 나쁘지 않군.' },
    '수줍고 신중함': { greet: '아, 안녕하세요… 저, 방해 안 됐죠?', battleStart: '무, 무서워도… 할게요.', victory: '이, 이겼나요? 다행이에요.', hurt: '으… 괜찮아요, 정말로요.', bond: '곁에 있어도 되죠? 계속요.' }
};

export const getDefaultArtificialLines = (personality: string): ArtificialLines =>
    ({ ...(DEFAULT_LINES[personality] || DEFAULT_LINES['차분하고 논리적임']) });

export interface ArtificialForm {
    name: string;
    gender: '남성' | '여성';
    ageYears: number;
    combatStyle: CombatStyle;
    battleRole: BattleRole;
    personality: string;
    persona: string;
    lines: ArtificialLines;
    visualUrl?: string;
    lpcAppearance?: LpcAppearance | null;
    alloc: Record<ArtificialStatKey, number>;
}

export const makeEmptyArtificialForm = (): ArtificialForm => ({
    name: '',
    gender: '여성',
    ageYears: 20,
    combatStyle: CombatStyle.SWORDSMAN,
    battleRole: BattleRole.DEALER,
    personality: ARTIFICIAL_PERSONALITIES[0],
    persona: '',
    lines: {},
    visualUrl: undefined,
    lpcAppearance: null,
    alloc: { str: 0, int: 0, wis: 0, def: 0, agi: 0, ctrl: 0 }
});

export const getAllocUsed = (alloc: Record<ArtificialStatKey, number>): number =>
    ARTIFICIAL_STAT_KEYS.reduce((s, k) => s + (alloc[k.key] || 0), 0);

/** 실험실 레벨 (여러 개면 가장 높은 것) */
export const getAlchemyLabLevel = (character: Character): number => {
    const layout = character.base?.layout || [];
    let best = 0;
    for (const f of layout) {
        if (f.type === 'alchemy' && !f.underConstruction) best = Math.max(best, f.level || 1);
    }
    return best || (character.base?.facilityLevels?.['alchemy'] || 0);
};

const resource = (c: Character, key: 'manaCrystal' | 'magicCrystal'): number => (c.base?.resources as any)?.[key] || 0;

export type CostLike = { gold: number; manaCrystal: number; magicCrystal: number };

export const getMissingCost = (character: Character, cost: CostLike): string | null => {
    if (character.money < cost.gold) return `골드가 부족합니다. (필요 ${cost.gold.toLocaleString()}G)`;
    if (resource(character, 'manaCrystal') < cost.manaCrystal) return `마정석이 부족합니다. (필요 ${cost.manaCrystal}개, 보유 ${resource(character, 'manaCrystal')}개)`;
    if (resource(character, 'magicCrystal') < cost.magicCrystal) return `마법 결정이 부족합니다. (필요 ${cost.magicCrystal}개, 보유 ${resource(character, 'magicCrystal')}개)`;
    return null;
};

const payCost = (character: Character, cost: CostLike): Character => ({
    ...character,
    money: character.money - cost.gold,
    base: character.base
        ? {
            ...character.base,
            resources: {
                ...character.base.resources,
                manaCrystal: (character.base.resources.manaCrystal || 0) - cost.manaCrystal,
                magicCrystal: (character.base.resources.magicCrystal || 0) - cost.magicCrystal
            }
        }
        : character.base
});

/** 코어 등급 grade → grade+1 에 드는 재료 */
export const getCoreTuneCost = (grade: number): CostLike => ({
    gold: grade * 200000,
    manaCrystal: grade * 30,
    magicCrystal: grade * 10
});

export const isArtificialCompanion = (c: Companion | undefined | null): boolean => Boolean(c?.artificialData);

export const listArtificialCompanions = (character: Character): Companion[] =>
    [...(character.companions || []), ...(character.inactiveCompanions || [])].filter(isArtificialCompanion);

const buildStats = (alloc: Record<ArtificialStatKey, number>): Stats => {
    const s = (k: ArtificialStatKey) => ARTIFICIAL_STAT_BASE + Math.max(0, Math.floor(alloc[k] || 0));
    const total = ARTIFICIAL_STAT_KEYS.reduce((sum, k) => sum + s(k.key), 0);
    const maxHp = 20 + Math.floor(total / 2) + s('def') * 2;
    const maxMp = 20 + s('wis');
    return { hp: maxHp, maxHp, mp: maxMp, maxMp, str: s('str'), int: s('int'), wis: s('wis'), def: s('def'), agi: s('agi'), ctrl: s('ctrl') };
};

const coreSkill = (): Skill => ({
    id: 'artificial_core_burst',
    name: '코어 방출',
    type: SkillType.PHYSICAL,
    tier: ClassTier.FIRST,
    description: '체내 마도 코어의 출력을 순간적으로 높여 강하게 타격한다.',
    mpCost: 12,
    level: 1,
    maxLevel: 1,
    currentMastery: 100,
    powerRatio: 130,
    effectFormula: 'STR*1.3'
} as unknown as Skill);

export const validateArtificialForm = (character: Character, form: ArtificialForm): string | null => {
    if (getAlchemyLabLevel(character) < ARTIFICIAL_UNLOCK_LEVEL) return `연금술 실험실 Lv.${ARTIFICIAL_UNLOCK_LEVEL}부터 인공인간을 만들 수 있습니다.`;
    if (!form.name.trim()) return '이름을 입력해 주세요.';
    const existing = [...(character.companions || []), ...(character.inactiveCompanions || [])].some(c => c.name === form.name.trim());
    if (existing) return '같은 이름의 동료가 이미 있습니다. 다른 이름을 써 주세요.';
    if (getAllocUsed(form.alloc) > ARTIFICIAL_FREE_POINTS) return '능력 포인트를 초과했습니다.';
    return getMissingCost(character, ARTIFICIAL_CREATE_COST);
};

export interface ArtificialResult { character: Character; companion: Companion; joinedParty: boolean; }

export const createArtificialHuman = (character: Character, form: ArtificialForm): ArtificialResult | { error: string } => {
    const err = validateArtificialForm(character, form);
    if (err) return { error: err };

    const now = character.currentDate || '2026-01-01';
    const lines: ArtificialLines = { ...getDefaultArtificialLines(form.personality), ...stripEmpty(form.lines) };
    const stats = buildStats(form.alloc);
    const artificialData: ArtificialData = {
        coreGrade: 1,
        createdDate: now,
        persona: form.persona.trim(),
        lines,
        coreTuneCount: 0
    };

    const companion = {
        id: `art_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: form.name.trim(),
        age: `${Math.max(14, Math.min(80, Math.floor(form.ageYears || 20)))}세`,
        gender: form.gender,
        race: ARTIFICIAL_RACE,
        nation: character.currentLocation?.nation || character.base?.location?.nation,
        job: JobType.UNEMPLOYED,
        level: 1,
        currentExp: 0,
        maxExp: 100,
        personality: form.personality,
        appearance: `마도 코어가 가슴에 박힌 인공 신체${form.persona.trim() ? ` · ${form.persona.trim().slice(0, 60)}` : ''}`,
        visualUrl: form.visualUrl,
        lpcAppearance: form.lpcAppearance || undefined,
        stats,
        affection: 30,
        loyalty: 80,
        combatStyle: form.combatStyle,
        battleRole: form.battleRole,
        skills: [coreSkill()],
        equipment: {},
        classType: '인공인간',
        classTier: ClassTier.NONE,
        statPoints: 0,
        statusEffects: [],
        isCustom: true,
        artificialData
    } as unknown as Companion;

    const paid = payCost(character, ARTIFICIAL_CREATE_COST);
    const partyHasRoom = (paid.companions || []).length < 6;
    const next: Character = partyHasRoom
        ? { ...paid, companions: [...(paid.companions || []), companion] }
        : { ...paid, inactiveCompanions: [...(paid.inactiveCompanions || []), companion] };
    return { character: next, companion, joinedParty: partyHasRoom };
};

const stripEmpty = (lines: ArtificialLines): ArtificialLines => {
    const out: ArtificialLines = {};
    (Object.keys(lines) as (keyof ArtificialLines)[]).forEach(k => {
        const v = (lines[k] || '').trim();
        if (v) out[k] = v;
    });
    return out;
};

const mapCompanion = (character: Character, id: string, fn: (c: Companion) => Companion): Character => ({
    ...character,
    companions: (character.companions || []).map(c => (c.id === id ? fn(c) : c)),
    inactiveCompanions: (character.inactiveCompanions || []).map(c => (c.id === id ? fn(c) : c))
});

export interface ArtificialSettingsPatch {
    name?: string;
    personality?: string;
    persona?: string;
    lines?: ArtificialLines;
    visualUrl?: string;
    lpcAppearance?: LpcAppearance | null;
}

/** 이름·성격·대사는 무료. 초상화·도트를 바꾸면 소액 골드가 든다. */
export const updateArtificialSettings = (
    character: Character, id: string, patch: ArtificialSettingsPatch
): { character: Character } | { error: string } => {
    const target = [...(character.companions || []), ...(character.inactiveCompanions || [])].find(c => c.id === id);
    if (!target?.artificialData) return { error: '인공인간을 찾을 수 없습니다.' };

    const newName = patch.name?.trim();
    if (newName && newName !== target.name) {
        const dup = [...(character.companions || []), ...(character.inactiveCompanions || [])].some(c => c.id !== id && c.name === newName);
        if (dup) return { error: '같은 이름의 동료가 이미 있습니다.' };
    }
    const visualChanged = patch.visualUrl !== undefined && patch.visualUrl !== target.visualUrl;
    const lpcChanged = patch.lpcAppearance !== undefined && JSON.stringify(patch.lpcAppearance) !== JSON.stringify(target.lpcAppearance || null);
    const fee = visualChanged || lpcChanged ? ARTIFICIAL_APPEARANCE_CHANGE_GOLD : 0;
    if (fee > 0 && character.money < fee) return { error: `외형을 바꾸려면 ${fee.toLocaleString()}G가 필요합니다.` };

    const next = mapCompanion(character, id, c => ({
        ...c,
        name: newName || c.name,
        personality: patch.personality ?? c.personality,
        visualUrl: patch.visualUrl !== undefined ? patch.visualUrl : c.visualUrl,
        lpcAppearance: patch.lpcAppearance !== undefined ? (patch.lpcAppearance || undefined) : c.lpcAppearance,
        artificialData: {
            ...(c.artificialData as ArtificialData),
            persona: patch.persona !== undefined ? patch.persona.trim() : (c.artificialData as ArtificialData).persona,
            lines: patch.lines ? { ...(c.artificialData as ArtificialData).lines, ...stripEmpty(patch.lines) } : (c.artificialData as ArtificialData).lines
        }
    }));
    return { character: fee > 0 ? { ...next, money: next.money - fee } : next };
};

/** 코어 조율: 등급 +1, 현재 능력치 ×1.10 (한 번에 한 등급) */
export const tuneArtificialCore = (
    character: Character, id: string
): { character: Character; newGrade: number } | { error: string } => {
    const target = [...(character.companions || []), ...(character.inactiveCompanions || [])].find(c => c.id === id);
    const data = target?.artificialData;
    if (!target || !data) return { error: '인공인간을 찾을 수 없습니다.' };
    if (data.coreGrade >= CORE_MAX_GRADE) return { error: '코어가 이미 최고 등급입니다.' };
    const cost = getCoreTuneCost(data.coreGrade);
    const missing = getMissingCost(character, cost);
    if (missing) return { error: missing };

    const up = (n: number) => Math.ceil((n || 0) * CORE_TUNE_MULT);
    const paid = payCost(character, cost);
    const next = mapCompanion(paid, id, c => {
        const s = c.stats;
        return {
            ...c,
            stats: {
                ...s,
                maxHp: up(s.maxHp), hp: up(s.maxHp),
                maxMp: up(s.maxMp), mp: up(s.maxMp),
                str: up(s.str), int: up(s.int), wis: up(s.wis), def: up(s.def), agi: up(s.agi), ctrl: up(s.ctrl)
            },
            artificialData: { ...(c.artificialData as ArtificialData), coreGrade: data.coreGrade + 1, coreTuneCount: data.coreTuneCount + 1 }
        };
    });
    return { character: next, newGrade: data.coreGrade + 1 };
};

/** 인사·소개 등에서 보여 줄 대사 (설정이 비면 성격별 기본 문구) */
export const getArtificialLine = (c: Companion | undefined | null, key: keyof ArtificialLines): string | undefined => {
    const d = c?.artificialData;
    if (!d) return undefined;
    return d.lines?.[key] || getDefaultArtificialLines(c?.personality || '')[key];
};
