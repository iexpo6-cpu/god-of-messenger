/**
 * 중급학교(1~3학년) 행사
 *  - 교외 현장 실습: 교사 인솔로 외곽 사냥터에서 실전 과제 (월 1회, 그달 수업 1회로 인정)
 *  - 동아리 대항전: 동아리 부원 2명과 3인 파티로 같은 나라 다른 도시 학교와 겨루는 토너먼트 (학기당 1회)
 */
import { Character, ClubType, Item, ItemRarity, MiddleSchoolEventRecord, SimpleStudent } from '../types';
import { WORLD_GEOGRAPHY } from '../constants';
import { generateClassmates } from '../utils';
import { recordSchoolActivity } from './schoolMonthlyTaskService';

export const isMiddleTier = (char: Character): boolean => {
    const sd = char.schoolData;
    if (!sd || sd.isGraduated) return false;
    return sd.tier === 'Middle' || sd.tier === '중급';
};

const monthKey = (char: Character) => (char.currentDate || '2000-03-02').slice(0, 7);
const leagueKey = (char: Character) => `${char.schoolData?.grade || 1}-${char.schoolData?.semester || 1}`;

export const getMiddleEventState = (char: Character) => {
    const rec: MiddleSchoolEventRecord = char.schoolData?.middleEvents || {};
    const joinedClub = char.clubData?.joinedClub || ClubType.NONE;
    return {
        visible: isMiddleTier(char),
        fieldPracticeDone: rec.lastFieldPracticeMonth === monthKey(char),
        leagueDone: Boolean(rec.clubLeague?.[leagueKey(char)]),
        hasClub: joinedClub !== ClubType.NONE,
        joinedClub,
        record: rec
    };
};

const patchMiddle = (char: Character, patch: (r: MiddleSchoolEventRecord) => MiddleSchoolEventRecord): Character =>
    char.schoolData ? { ...char, schoolData: { ...char.schoolData, middleEvents: patch(char.schoolData.middleEvents || {}) } } : char;

const addStats = (char: Character, gains: Record<string, number>): Character => {
    const prev = (char.stats || {}) as any;
    const next: any = { ...prev };
    Object.entries(gains).forEach(([k, v]) => { next[k] = (prev[k] || 10) + v; });
    return { ...char, stats: next };
};

const statLabel = (gains: Record<string, number>) =>
    Object.entries(gains).map(([k, v]) => `${k.toUpperCase()} +${v}`).join(', ');

// ───────────────────────── 교외 현장 실습 ─────────────────────────

export interface FieldPracticeOutcome {
    kills: number;
    killTarget: number;
    herbs: number;
    herbTarget: number;
    scouted: boolean;
    knockedOut: boolean;
}

export const fieldPracticeTasksDone = (o: FieldPracticeOutcome) =>
    (o.kills >= o.killTarget ? 1 : 0) + (o.herbs >= o.herbTarget ? 1 : 0) + (o.scouted ? 1 : 0);

export const applyFieldPracticeResult = (char: Character, o: FieldPracticeOutcome): { nextChar: Character; summary: string; grade: string } => {
    const done = fieldPracticeTasksDone(o);
    const grade = done >= 3 && !o.knockedOut ? '우수' : done >= 2 ? '양호' : '미흡';
    const gains: Record<string, number> = grade === '우수' ? { str: 1, agi: 1, def: 1 } : grade === '양호' ? { str: 1, agi: 1 } : { def: 1 };
    const rep = grade === '우수' ? 12 : grade === '양호' ? 8 : 3;
    const gold = grade === '우수' ? 2000 : grade === '양호' ? 1200 : 500;

    let next = addStats({ ...char, money: (char.money || 0) + gold }, gains);
    next = next.schoolData ? { ...next, schoolData: { ...next.schoolData, reputation: (next.schoolData.reputation || 0) + rep } } : next;
    next = patchMiddle(next, r => ({ ...r, lastFieldPracticeMonth: monthKey(char), fieldPracticeCount: (r.fieldPracticeCount || 0) + 1 }));
    // 그달 수업 1회로 인정 (담임 월간 과제)
    const counted = recordSchoolActivity(next, 'class' as any);
    next = counted.character;

    const summary = `현장 실습 ${grade} (과제 ${done}/3) · ${statLabel(gains)} · 평판 +${rep} · +${gold.toLocaleString()}G · 수업 1회 인정`;
    return { nextChar: next, summary, grade };
};

// ───────────────────────── 동아리 대항전 ─────────────────────────

export type LeagueStage = 'quarter' | 'semi' | 'final';
export type LeagueResult = 'champion' | 'runnerup' | 'semifinal' | 'quarterfinal';
export const LEAGUE_STAGES: Array<{ stage: LeagueStage; label: string }> = [
    { stage: 'quarter', label: '8강' },
    { stage: 'semi', label: '4강' },
    { stage: 'final', label: '결승' }
];

export interface RivalSchoolTeam {
    schoolName: string;
    city: string;
    members: SimpleStudent[]; // 3명, 0번이 주장
    power: number; // 1 ~ 3 (라운드가 오를수록 강함)
}

/** 같은 나라 다른 도시의 학교 3곳과 대표 3인을 만든다 */
export const buildLeagueBracket = (char: Character): RivalSchoolTeam[] => {
    const loc = char.currentLocation;
    const nation = loc?.nation || (char as any).nation || '대한민국';
    const region = loc?.region || '아시아';
    const geo = WORLD_GEOGRAPHY[region]?.[nation];
    const cities = (geo?.cities || []).filter(c => c !== loc?.city);
    const shuffled = [...cities].sort(() => Math.random() - 0.5);
    const year = parseInt((char.currentDate || '2000').slice(0, 4), 10) || 2000;
    const grade = char.schoolData?.grade || 1;
    return [0, 1, 2].map(i => {
        const city = shuffled[i] || `${nation} 제${i + 2}`;
        const members = generateClassmates(nation, 3, 'Middle', grade, [], 1, undefined, true, year).map((m, j) => ({
            ...m,
            id: `league_${Date.now()}_${i}_${j}`,
            affection: 0
        }));
        return { schoolName: `${city} 중급학교`, city, members, power: i + 1 };
    });
};

const CLUB_TROPHY: Record<string, { name: string; stats: Record<string, number>; desc: string }> = {
    [ClubType.MELEE]: { name: '근접 무기부 우승 완장', stats: { str: 4, def: 2 }, desc: '동아리 대항전 우승 기념 완장. 근접 무기부의 자부심이 깃들어 있다.' },
    [ClubType.RANGED]: { name: '원거리 무기부 우승 깃털 장식', stats: { agi: 4, ctrl: 2 }, desc: '동아리 대항전 우승 기념 깃털 장식. 바람의 흐름이 손끝에 느껴진다.' },
    [ClubType.MAGIC_ENG]: { name: '마법 공학부 우승 회로 브로치', stats: { int: 4, ctrl: 2 }, desc: '동아리 대항전 우승 기념 브로치. 작은 신력 증폭 회로가 박혀 있다.' },
    [ClubType.COUNCIL]: { name: '학생회 교류전 금배지', stats: { wis: 3, def: 2 }, desc: '동아리 대항전 우승 기념 금배지. 학생 대표의 품격을 상징한다.' },
    [ClubType.DISCIPLINARY]: { name: '선도부 우승 은호루라기', stats: { def: 4, str: 2 }, desc: '동아리 대항전 우승 기념 호루라기. 한 번 불면 질서가 선다.' }
};

export const getClubTrophyName = (club: ClubType | string) => CLUB_TROPHY[club]?.name || '동아리 우승 기념 배지';

export const applyClubLeagueResult = (
    char: Character,
    params: { reached: LeagueStage; championship: boolean; partnerIds: string[]; friend?: SimpleStudent | null }
): { nextChar: Character; summary: string; result: LeagueResult } => {
    const club = char.clubData?.joinedClub || ClubType.NONE;
    const result: LeagueResult = params.championship ? 'champion' : params.reached === 'final' ? 'runnerup' : params.reached === 'semi' ? 'semifinal' : 'quarterfinal';
    const contrib = result === 'champion' ? 40 : result === 'runnerup' ? 25 : result === 'semifinal' ? 12 : 8;
    const rep = result === 'champion' ? 30 : result === 'runnerup' ? 18 : result === 'semifinal' ? 8 : 5;
    const gold = result === 'champion' ? 5000 : result === 'runnerup' ? 2500 : result === 'semifinal' ? 1000 : 600;
    const aff = result === 'champion' ? 15 : 10;

    // 함께 뛴 동아리 부원 호감도
    const idSet = new Set(params.partnerIds);
    const clampA = (v: number) => Math.min(100, Math.max(-100, v));
    let next: Character = {
        ...char,
        money: (char.money || 0) + gold,
        clubData: char.clubData
            ? {
                ...char.clubData,
                contribution: (char.clubData.contribution || 0) + contrib,
                clubMembers: (char.clubData.clubMembers || []).map(m => (idSet.has(m.id) ? { ...m, affection: clampA((m.affection || 0) + aff) } : m))
            }
            : char.clubData
    };
    next = next.schoolData ? { ...next, schoolData: { ...next.schoolData, reputation: (next.schoolData.reputation || 0) + rep } } : next;
    next = patchMiddle(next, r => ({
        ...r,
        clubLeague: { ...(r.clubLeague || {}), [leagueKey(char)]: { result, club: String(club), date: char.currentDate || '' } },
        clubLeagueWins: (r.clubLeagueWins || 0) + (result === 'champion' ? 1 : 0)
    }));

    // 우승 전용 장비
    let trophyText = '';
    if (result === 'champion') {
        const t = CLUB_TROPHY[club] || { name: '동아리 우승 기념 배지', stats: { str: 2, agi: 2 }, desc: '동아리 대항전 우승 기념 배지.' };
        const item: Item = {
            id: `club_trophy_${Date.now()}`,
            name: t.name,
            type: 'Accessory',
            rarity: ItemRarity.RARE,
            description: t.desc,
            stats: t.stats as any,
            quantity: 1
        };
        next = { ...next, inventory: [...((next as any).inventory || []), item] } as Character;
        trophyText = ` · 🎖 ${t.name} 획득`;
    }

    // 다른 학교 친구
    let friendText = '';
    if (params.friend && !(next.socialNetwork || []).some(s => s.id === params.friend!.id)) {
        const f: SimpleStudent = {
            ...params.friend,
            affection: 15,
            memories: [...(params.friend.memories || []), `${char.currentDate || ''} 동아리 대항전에서 ${char.name}와 겨룬 뒤 친구가 되었다.`]
        };
        next = { ...next, socialNetwork: [...(next.socialNetwork || []), f] };
        friendText = ` · 다른 학교 친구 ${f.name}`;
    }

    const label = result === 'champion' ? '우승' : result === 'runnerup' ? '준우승' : result === 'semifinal' ? '4강' : '8강';
    const summary = `동아리 대항전 ${label}! 동아리 기여도 +${contrib} · 평판 +${rep} · +${gold.toLocaleString()}G · 부원 호감도 +${aff}${trophyText}${friendText}`;
    return { nextChar: next, summary, result };
};
