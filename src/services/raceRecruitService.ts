/**
 * 종족 도시(엘프·수인·마계)의 영입 명단: 생성·매달 자동 갱신·영입 처리.
 * 종족 도시 창(ElfCityModal·BeastCityModal·DemonCityModal)과 계약소 화면(RaceContractHallCanvas)이 함께 쓴다.
 */
import { Character, Companion, ClassTier, JobType, Stats } from '../types';
import { CHARACTER_PRESETS } from '../appearance';
import { MAX_PARTY_SIZE, getHumanoidClassByTier } from '../constants';
import { generateName, generateCompanionStats, assignRandomCombatStyle } from '../utils';
import { determineRecruitClassTier } from './classLiberationHelper';
import { checkAndInitializeLiberationEligibility } from './companionGrowthService';

export type RaceRecruitKind = 'elf' | 'beast' | 'demon';

/** 명단에 한 번에 올라오는 인원 */
export const RACE_RECRUIT_COUNT = 3;

interface RaceRecruitConfig {
    nation: string;
    presetKey: string;
    types: string[];
    defaultClass: string;
    idPrefix: string;
    baseAffection: number;
    loyalty: number;
    /** 영입에 필요한 평판 */
    minRep: number;
    repField: 'elfReputation' | 'beastReputation' | 'demonReputation';
    listField: 'availableElfRecruits' | 'availableBeastRecruits' | 'availableDemonRecruits';
    dateField: 'lastElfRecruitRefreshDate' | 'lastBeastRecruitRefreshDate' | 'lastDemonRecruitRefreshDate';
    logPrefix: string;
    refreshLog: string;
}

const CONFIG: Record<RaceRecruitKind, RaceRecruitConfig> = {
    elf: {
        nation: '미르탈 숲연합', presetKey: '엘프',
        types: ['초화계', '빙결계', '광휘계', '월광계', '질풍계'],
        defaultClass: '숲의 파수꾼', idPrefix: 'elf_recruit', baseAffection: 30, loyalty: 60, minRep: 30,
        repField: 'elfReputation', listField: 'availableElfRecruits', dateField: 'lastElfRecruitRefreshDate',
        logPrefix: '엘프 영입', refreshLog: '[엘프 성역] 숲의 전사 모집 명단이 새로 올라왔습니다.'
    },
    beast: {
        nation: '레오니스 투기국', presetKey: '수인',
        types: ['신체강화계', '무기강화계', '화염계', '대지계', '질풍계'],
        defaultClass: '수인 투사', idPrefix: 'beast_recruit', baseAffection: 20, loyalty: 50, minRep: 40,
        repField: 'beastReputation', listField: 'availableBeastRecruits', dateField: 'lastBeastRecruitRefreshDate',
        logPrefix: '수인 영입', refreshLog: '[수인 투기국] 수인 전사 모집 명단이 새로 올라왔습니다.'
    },
    demon: {
        nation: '네크로디움 제국', presetKey: '마계',
        types: ['암흑계', '월광계', '빙결계', '화염계', '전격계'],
        defaultClass: '마계 전사', idPrefix: 'demon_recruit', baseAffection: 10, loyalty: 40, minRep: 50,
        repField: 'demonReputation', listField: 'availableDemonRecruits', dateField: 'lastDemonRecruitRefreshDate',
        logPrefix: '마인 영입', refreshLog: '[마인 제국] 마인 용병 모집 명단이 새로 올라왔습니다.'
    }
};

/** 영입 후보의 명성: 레벨 1당 이만큼. 플레이어 명성이 이보다 낮으면 영입할 수 없다 */
export const RECRUIT_FAME_PER_LEVEL = 5;

/** 플레이어의 명성 (용병 길드 명성이 있으면 그것, 없으면 일반 명성) */
export const getPlayerFame = (character: Character): number => character.mercenaryData?.reputation || character.fame || 0;
/** 이 후보를 영입하려면 필요한 명성 */
export const getRecruitRequiredFame = (member: Companion): number => Math.floor((member.level || 1) * RECRUIT_FAME_PER_LEVEL);

export interface RecruitBlock {
    reason: 'level' | 'fame';
    title: string;
    message: string;
    items: Array<{ label: string; after: string }>;
}

/** 플레이어가 후보보다 레벨이 낮거나 명성이 낮으면 영입할 수 없다. 영입할 수 있으면 null */
export const checkRecruitEligibility = (character: Character, member: Companion): RecruitBlock | null => {
    if ((character.level || 1) < (member.level || 1)) {
        return {
            reason: 'level', title: '레벨 부족',
            message: `${member.name}: "나보다 약한 자를 따를 수는 없다. 더 강해져서 오라."`,
            items: [{ label: '후보 레벨', after: `Lv.${member.level}` }, { label: '내 레벨', after: `Lv.${character.level}` }]
        };
    }
    const need = getRecruitRequiredFame(member);
    const fame = getPlayerFame(character);
    if (fame < need) {
        return {
            reason: 'fame', title: '명성 부족',
            message: `${member.name}: "당신의 이름을 아직 잘 모릅니다. 더 이름을 떨친 뒤에 찾아오세요."`,
            items: [{ label: '필요 명성', after: need.toLocaleString() }, { label: '내 명성', after: fame.toLocaleString() }]
        };
    }
    return null;
};

export const getRaceRecruitMinRep = (kind: RaceRecruitKind): number => CONFIG[kind].minRep;
export const getRaceRecruitRep = (character: Character, kind: RaceRecruitKind): number => character[CONFIG[kind].repField] || 0;
export const getRaceRecruitList = (character: Character, kind: RaceRecruitKind): Companion[] => character[CONFIG[kind].listField] || [];

const currentMonthOf = (character: Character) => character.currentDate?.substring(0, 7) || '2000-01';

/** 달이 바뀌어 명단을 새로 채워야 하는가 */
export const needsRaceRecruitRefresh = (character: Character, kind: RaceRecruitKind): boolean =>
    character[CONFIG[kind].dateField] !== currentMonthOf(character);

export interface RaceRecruitCityOpts {
    /** 수인 도시: 수도(레오폴리스)면 사자·호랑이, 하울가르면 늑대, 그 밖에는 곰 */
    isCapital?: boolean;
    isHowlgar?: boolean;
}

const pickBeastRace = (opts: RaceRecruitCityOpts): string => {
    if (opts.isCapital) return Math.random() < 0.5 ? '수인(사자)' : '수인(호랑이)';
    if (opts.isHowlgar) return '수인(늑대)';
    return '수인(곰)';
};

/** 영입 후보 한 명 */
const makeRecruit = (kind: RaceRecruitKind, character: Character, opts: RaceRecruitCityOpts): Companion => {
    const cfg = CONFIG[kind];
    const rep = getRaceRecruitRep(character, kind);

    // 플레이어 레벨보다 낮게, 최대 레벨 한계는 250~300 사이
    const maxCap = 250 + Math.floor(Math.random() * 51);
    const maxLevelAllowed = Math.max(1, Math.min(character.level - 1, maxCap));
    const minLevelAllowed = Math.max(1, Math.floor(maxLevelAllowed * 0.3));
    const finalLevel = Math.floor(minLevelAllowed + Math.random() * (maxLevelAllowed - minLevelAllowed + 1));

    const gender = Math.random() < 0.5 ? '남성' : '여성';
    const name = generateName(cfg.nation, gender === '남성' ? 'male' : 'female');
    const tier = determineRecruitClassTier(finalLevel);
    const shinryoku = cfg.types[Math.floor(Math.random() * cfg.types.length)];
    const currentTierClass = tier !== ClassTier.NONE ? getHumanoidClassByTier(shinryoku, tier) : cfg.defaultClass;

    const presets = CHARACTER_PRESETS[cfg.presetKey] || [];
    // 수인 초상화 이름표는 '수컷/암컷'이라 id로 성별을 고른다
    const genderPresets = kind === 'beast'
        ? presets.filter(p => p.id.includes(gender === '남성' ? '_m' : '_f'))
        : presets.filter(p => p.label.includes(gender));
    const pool = genderPresets.length > 0 ? genderPresets : presets;
    const preset = pool[Math.floor(Math.random() * pool.length)];

    const classes: Partial<Companion> = {};
    if (tier === ClassTier.FIRST || tier === ClassTier.SECOND || tier === ClassTier.LAST || tier === ClassTier.FINAL) {
        classes.firstClassName = tier === ClassTier.FIRST ? currentTierClass : getHumanoidClassByTier(shinryoku, ClassTier.FIRST);
        classes.firstClassDescription = `${shinryoku} 계통의 1차 클래스 각성`;
    }
    if (tier === ClassTier.SECOND || tier === ClassTier.LAST || tier === ClassTier.FINAL) {
        classes.secondClassName = tier === ClassTier.SECOND ? currentTierClass : getHumanoidClassByTier(shinryoku, ClassTier.SECOND);
        classes.secondClassDescription = `${shinryoku} 계통의 2차 클래스 심화`;
    }
    if (tier === ClassTier.LAST || tier === ClassTier.FINAL) {
        classes.lastClassName = tier === ClassTier.LAST ? currentTierClass : getHumanoidClassByTier(shinryoku, ClassTier.LAST);
        classes.lastClassDescription = `${shinryoku} 계통의 3차 클래스 극의`;
    }
    if (tier === ClassTier.FINAL) {
        classes.finalClassName = currentTierClass;
        classes.finalClassDescription = `${shinryoku} 계통의 궁극 클래스 도달`;
    }

    const raw = generateCompanionStats(finalLevel);
    const stats: Stats = {
        hp: Math.max(50, Math.floor(raw.hp * 0.8)),
        maxHp: Math.max(50, Math.floor((raw.maxHp || raw.hp) * 0.8)),
        mp: Math.max(20, Math.floor(raw.mp * 0.8)),
        maxMp: Math.max(20, Math.floor((raw.maxMp || raw.mp) * 0.8)),
        str: Math.max(1, Math.floor(raw.str * 0.8)),
        int: Math.max(1, Math.floor(raw.int * 0.8)),
        wis: Math.max(1, Math.floor((raw.wis || 1) * 0.8)),
        def: Math.max(1, Math.floor(raw.def * 0.8)),
        agi: Math.max(1, Math.floor(raw.agi * 0.8)),
        ctrl: Math.max(1, Math.floor((raw.ctrl || 1) * 0.8))
    };

    const race = kind === 'elf' ? '엘프' : kind === 'demon' ? '마인' : pickBeastRace(opts);
    const age = kind === 'elf' ? `${100 + Math.floor(Math.random() * 200)}세`
        : kind === 'demon' ? `${100 + Math.floor(Math.random() * 900)}세`
        : `${20 + Math.floor(Math.random() * 30)}세`;
    const appearance = kind === 'elf' ? '가늘고 긴 귀와 투명한 피부를 가진 고결한 외모의 엘프입니다.'
        : kind === 'demon' ? '창백한 피부와 보라색 안광, 화려한 귀족 예복을 입은 마인입니다.'
        : `야성미 넘치는 체구와 맹수의 눈빛을 지닌 긍지 높은 ${race} 전사입니다.`;
    const elfPersonalities = ['사색적인', '숲의 파수꾼', '신비로운', '냉철한', '고결한'];
    const personality = kind === 'elf' ? elfPersonalities[Math.floor(Math.random() * elfPersonalities.length)]
        : kind === 'demon' ? '냉철함' : '용맹한';

    const recruit: Companion = assignRandomCombatStyle({
        id: `${cfg.idPrefix}_${Math.random().toString(36).substring(7)}`,
        name,
        age,
        gender,
        race,
        nation: cfg.nation,
        appearance,
        personality,
        classType: currentTierClass,
        job: JobType.UNEMPLOYED,
        level: finalLevel,
        currentExp: 0, maxExp: finalLevel * 100, statPoints: 0, classTier: tier,
        shinryokuType: shinryoku,
        ...classes,
        stats,
        skills: [], equipment: {}, inventory: [], affection: cfg.baseAffection + rep / 2, loyalty: cfg.loyalty,
        visualUrl: preset?.url
    } as Companion, true, true);
    checkAndInitializeLiberationEligibility(recruit, 0);
    return recruit;
};

/** 새 명단 */
export const generateRaceRecruits = (kind: RaceRecruitKind, character: Character, opts: RaceRecruitCityOpts = {}): Companion[] =>
    Array.from({ length: RACE_RECRUIT_COUNT }, () => makeRecruit(kind, character, opts));

/** 명단을 새로 채운 캐릭터 (달이 바뀌면 자동 갱신할 때 쓴다) */
export const refreshRaceRecruits = (character: Character, kind: RaceRecruitKind, opts: RaceRecruitCityOpts = {}): Character => ({
    ...character,
    [CONFIG[kind].listField]: generateRaceRecruits(kind, character, opts),
    [CONFIG[kind].dateField]: currentMonthOf(character)
});

export const getRaceRecruitRefreshLog = (kind: RaceRecruitKind): string => CONFIG[kind].refreshLog;

export type RaceRecruitResult =
    | { ok: true; character: Character; logMsg: string }
    | { ok: false; reason: 'rep' | 'party'; required?: number }
    | { ok: false; reason: 'level' | 'fame'; block: RecruitBlock };

/** 영입: 평판이 모자라거나 파티가 가득 차면 실패 */
export const recruitRaceMember = (character: Character, kind: RaceRecruitKind, member: Companion): RaceRecruitResult => {
    const cfg = CONFIG[kind];
    if (getRaceRecruitRep(character, kind) < cfg.minRep) return { ok: false, reason: 'rep', required: cfg.minRep };
    const block = checkRecruitEligibility(character, member);
    if (block) return { ok: false, reason: block.reason, block };
    if (character.companions.length >= MAX_PARTY_SIZE) return { ok: false, reason: 'party' };
    const list = getRaceRecruitList(character, kind).filter(r => r.id !== member.id);
    const next: Character = {
        ...character,
        companions: [...character.companions, assignRandomCombatStyle(member, true, true)],
        [cfg.listField]: list
    };
    const verb = kind === 'elf' ? '당신의 여정에 합류했습니다.' : kind === 'beast' ? '당신의 힘을 인정하고 동료가 되었습니다.' : '당신과 어둠의 계약을 맺고 동료가 되었습니다.';
    return { ok: true, character: next, logMsg: `[${cfg.logPrefix}] ${member.name}이(가) ${verb}` };
};
