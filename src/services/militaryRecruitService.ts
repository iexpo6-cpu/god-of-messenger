/**
 * 군대 부대원 소집
 *  - 한 달에 한 번 충원관에게 부탁하면 후보 병사들이 기지로 와서 일렬로 선다
 *  - 능력·계급·배속 조건은 예전 「명단 갱신」 규칙 그대로 (지휘관보다 낮은 계급만, 비용 없음)
 *  - 부대에 배속하거나 돌려보내면 기지에서 사라진다. 군대 캔버스와 군대 창이 같은 명단을 쓴다
 */
import { Character, ClassTier, Companion, JobType, MilitaryData, MilitaryRank } from '../types';
import { getHumanoidClassByTier, MILITARY_RANK_ORDER, MILITARY_RANK_THRESHOLD, SHINRYOKU_TYPES_LIST } from '../constants';
import {
    assignRandomCombatStyle,
    generateCompanionStats,
    generateDefaultVisualUrl,
    generateMilitaryLevelByRank,
    generateName,
    getYear
} from '../utils';
import { determineRecruitClassTier } from './classLiberationHelper';
import { checkAndInitializeLiberationEligibility } from './companionGrowthService';

/** 한 번에 소집되는 후보 수 */
export const SUMMON_COUNT = 3;
export const MAX_SQUAD = 5;

const MBTI_OPTIONS = [
    'ISTJ (신중하고 성실함)', 'ISFJ (용감하고 온화함)', 'INFJ (통찰력 있고 신비함)', 'INTJ (용의주도한 전략가)',
    'ISTP (만능 재주꾼)', 'ISFP (호기심 많은 예술가)', 'INFP (열정적인 중재자)', 'INTP (논리적인 사색가)',
    'ESTP (모험을 즐기는 사업가)', 'ESFP (자유로운 영혼)', 'ENFP (재기발랄한 활동가)', 'ENTP (뜨거운 논쟁을 즐김)',
    'ESTJ (엄격한 관리자)', 'ESFJ (사교적인 외교관)', 'ENFJ (정의로운 사회운동가)', 'ENTJ (대담한 통솔자)'
];

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const monthOf = (char: Character) => (char.currentDate || '2000-01-01').substring(0, 7);

/** 플레이어와 동료 중 이 나라 군에서 계급이 가장 높은 사람 */
export const getRecruitCommander = (char: Character, nation: string): { name: string; rank: MilitaryRank; rankIdx: number } | null => {
    const soldiers = [
        ...(char.job === JobType.SOLDIER && char.nation === nation ? [{ name: char.name, rank: char.militaryRank || MilitaryRank.PVT }] : []),
        ...[...(char.companions || []), ...(char.inactiveCompanions || [])]
            .filter(c => !c.isDead && c.job === JobType.SOLDIER && c.nation === nation && c.militaryRank)
            .map(c => ({ name: c.name, rank: c.militaryRank! }))
    ].map(s => ({ ...s, rankIdx: Math.max(0, MILITARY_RANK_ORDER.indexOf(s.rank)) }));
    return soldiers.sort((a, b) => b.rankIdx - a.rankIdx)[0] || null;
};

/** 이 기지에 정렬해 기다리는 후보 병사들 (이미 동료가 된 사람 제외) */
export const getWaitingRecruits = (char: Character, nation: string, city: string): Companion[] => {
    const data = char.militaryData;
    if (data?.recruitCity && data.recruitCity !== city) return [];
    const joined = new Set([...(char.companions || []), ...(char.inactiveCompanions || [])].map(c => c.id));
    return (data?.availableRecruits || []).filter(r => r.nation === nation && !joined.has(r.id));
};

export type SummonStatus = { canSummon: boolean; message: string };

/** 지금 소집할 수 있는지와 충원관의 안내 말 */
export const getSummonStatus = (char: Character, nation: string, city: string): SummonStatus => {
    const commander = getRecruitCommander(char, nation);
    if (!commander || commander.rankIdx === 0) {
        return { canSummon: false, message: '이등병 계급에는 부대원을 소집할 권한이 없습니다. 일병부터 부탁하실 수 있습니다.' };
    }
    const waiting = getWaitingRecruits(char, nation, city).length;
    const data = char.militaryData;
    if (data?.lastRecruitRefreshDate === monthOf(char)) {
        if (waiting > 0) return { canSummon: false, message: `소집한 대원 ${waiting}명이 정렬해 기다리고 있습니다. 한 명씩 말을 걸어 살펴보십시오.` };
        if (data.recruitCity && data.recruitCity !== city && (data.availableRecruits || []).length > 0) {
            return { canSummon: false, message: `이번 달에 소집한 대원들은 ${data.recruitCity} 기지에서 기다리고 있습니다.` };
        }
        return { canSummon: false, message: '이번 달 소집은 이미 끝났습니다. 다음 달에 다시 부탁해 주십시오.' };
    }
    return {
        canSummon: true,
        message: waiting > 0
            ? `지난번 대원 ${waiting}명이 아직 대기 중입니다. 새로 소집하면 이들은 원대 복귀시키겠습니다.`
            : `${commander.name} ${commander.rank}님, 명하시면 후보 대원 ${SUMMON_COUNT}명을 바로 소집하겠습니다. 소집은 한 달에 한 번입니다.`
    };
};

const createRecruit = (char: Character, nation: string, commanderIdx: number): Companion => {
    const rank = MILITARY_RANK_ORDER[Math.floor(Math.random() * commanderIdx)];
    const level = generateMilitaryLevelByRank(rank);
    const tier = determineRecruitClassTier(level);
    const gender = Math.random() < 0.5 ? '남성' : '여성';
    const name = generateName(nation, gender === '남성' ? 'male' : 'female');
    const age = 20 + Math.floor(Math.random() * 20);
    const shinryokuType = tier !== ClassTier.NONE ? pick(SHINRYOKU_TYPES_LIST) : '미개방';
    const currentTierClass = tier !== ClassTier.NONE ? getHumanoidClassByTier(shinryokuType, tier) : '정예 훈련병';

    // 도달한 단계까지의 클래스 이름·설명을 채운다
    const tierSteps = [
        { tier: ClassTier.FIRST, key: 'firstClass', desc: '계통의 1차 클래스 각성' },
        { tier: ClassTier.SECOND, key: 'secondClass', desc: '계통의 2차 클래스 심화' },
        { tier: ClassTier.LAST, key: 'lastClass', desc: '계통의 3차 클래스 극의' },
        { tier: ClassTier.FINAL, key: 'finalClass', desc: '계통의 궁극 클래스 도달' }
    ];
    const classFields: Record<string, string> = {};
    tierSteps.slice(0, tierSteps.findIndex(s => s.tier === tier) + 1).forEach(s => {
        classFields[`${s.key}Name`] = s.tier === tier ? currentTierClass : getHumanoidClassByTier(shinryokuType, s.tier);
        classFields[`${s.key}Description`] = `${shinryokuType} ${s.desc}`;
    });

    // 영입 스탯 밸런스 조정 (80%)
    const raw = generateCompanionStats(level);
    const scale = (v: number | undefined, min: number) => Math.max(min, Math.floor((v || 1) * 0.8));
    const recruit: Companion = assignRandomCombatStyle({
        id: `mil_rec_${Math.random().toString(36).substring(2, 10)}`,
        name,
        age: `${age}세`,
        birthYear: getYear(char.currentDate || '2000-01-01') - age,
        gender,
        race: '인간',
        appearance: '군복을 갖춰 입은 정예 군인',
        personality: pick(MBTI_OPTIONS),
        classType: `${currentTierClass} (${rank})`,
        job: JobType.SOLDIER,
        militaryRank: rank,
        level,
        currentExp: 0,
        maxExp: level * 100,
        statPoints: 0,
        classTier: tier,
        shinryokuType,
        ...classFields,
        visualUrl: generateDefaultVisualUrl(name, nation, '인간', gender),
        stats: {
            hp: scale(raw.hp, 50),
            maxHp: scale(raw.maxHp || raw.hp, 50),
            mp: scale(raw.mp, 20),
            maxMp: scale(raw.maxMp || raw.mp, 20),
            str: scale(raw.str, 1),
            int: scale(raw.int, 1),
            wis: scale(raw.wis, 1),
            def: scale(raw.def, 1),
            agi: scale(raw.agi, 1),
            ctrl: scale(raw.ctrl, 1)
        },
        skills: [],
        equipment: {},
        inventory: [],
        affection: 50,
        loyalty: 100,
        merit: (MILITARY_RANK_THRESHOLD[rank] || 0) + Math.floor(Math.random() * 20),
        nation
    }, true);
    checkAndInitializeLiberationEligibility(recruit, 0);
    return recruit;
};

const withMilitary = (char: Character, patch: Partial<MilitaryData>): Character => ({
    ...char,
    militaryData: {
        ...(char.militaryData || { rank: MilitaryRank.PVT, enlistedDate: '', merit: 0, completedMissions: 0, availableMissions: [], activeMissions: [] }),
        ...patch
    }
});

/** 후보 병사를 소집한다. 소집할 수 없으면 null */
export const summonRecruits = (char: Character, nation: string, city: string): Character | null => {
    const commander = getRecruitCommander(char, nation);
    if (!commander || !getSummonStatus(char, nation, city).canSummon) return null;
    return withMilitary(char, {
        availableRecruits: Array.from({ length: SUMMON_COUNT }, () => createRecruit(char, nation, commander.rankIdx)),
        lastRecruitRefreshDate: monthOf(char),
        recruitCity: city
    });
};

/** 돌려보내기 — 명단에서 빼기만 하고 불이익은 없다 */
export const sendBackRecruits = (char: Character, ids: string[]): Character =>
    withMilitary(char, { availableRecruits: (char.militaryData?.availableRecruits || []).filter(r => !ids.includes(r.id)) });

/** 배속할 수 없는 이유. 없으면 null */
export const getAssignBlockReason = (char: Character, recruit: Companion): string | null => {
    const playerRep = char.mercenaryData?.reputation ?? 0;
    const playerMerit = char.militaryData?.merit ?? 0;
    const targetRep = recruit.reputation ?? 0;
    const targetMerit = recruit.merit ?? 0;
    if (targetMerit > playerMerit) return `나보다 공적치가 높아 배속할 수 없습니다. (대원 ${targetMerit.toLocaleString()} / 나 ${playerMerit.toLocaleString()})`;
    if (targetRep > playerRep) return `나보다 명성이 높아 배속할 수 없습니다. (대원 ${targetRep.toLocaleString()} / 나 ${playerRep.toLocaleString()})`;
    if ((char.companions || []).length >= MAX_SQUAD) return `분대가 가득 찼습니다. (최대 ${MAX_SQUAD}명)`;
    return null;
};

/** 부대 배속 — 파티에 넣고 기지 명단에서 뺀다 */
export const assignRecruit = (char: Character, recruit: Companion): Character => {
    const next = sendBackRecruits(char, [recruit.id]);
    return { ...next, companions: [...(char.companions || []), assignRandomCombatStyle({ ...recruit }, true)] };
};
