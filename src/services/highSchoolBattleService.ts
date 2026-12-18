/**
 * 고급 레귤러스 학교 실전 과제
 *  - 합동 던전 토벌 (기말고사 과제): 원하는 학생 최대 3명과 팀(딜러·탱커·서포터)을 이뤄 시험 던전 2층을 탐사하고 보스 토벌 (학기당 1회)
 *  - 팀 전투 수행평가: 3학년이 리더가 되어 1·2학년과 팀을 이뤄 3웨이브를 BG3 전투로 격파
 *    · 고급학교 진급(졸업) 조건: 그 학년에 수행평가 B등급 이상 1회. 합격할 때까지 교무실에서 언제든 재응시
 *  전투는 BG3 전투장(Bg3ArenaCanvas)에서 한다.
 */
import { Character, Item, ItemRarity, SimpleStudent } from '../types';
import { generateClassmates } from '../utils';
import { isHighTier } from './highSchoolEventService';

export type BattleGrade = 'S' | 'A' | 'B' | 'C';
export const gradeOf = (score: number): BattleGrade => (score >= 85 ? 'S' : score >= 65 ? 'A' : score >= 45 ? 'B' : 'C');

const semKey = (char: Character) => `${char.schoolData?.grade || 1}-${char.schoolData?.semester || 1}`;

export const getHighBattleState = (char: Character) => {
    const rec = char.schoolData?.highEvents || {};
    const grade = char.schoolData?.grade || 1;
    return {
        visible: isHighTier(char),
        grade,
        isSenior: grade >= 3,
        dungeonDone: Boolean(rec.dungeonExam?.[semKey(char)]),
        teamBattleDone: teamBattlePassedForGrade(char.schoolData),
        teamBattleTried: Object.keys(rec.teamBattle || {}).some(k => k.startsWith(`${grade}-`))
    };
};

/** 팀 전투용 후배(1·2학년) 후보 또는 3학년 선배 리더 생성 */
export const generateSchoolmates = (char: Character, grade: number, count: number): SimpleStudent[] => {
    const nation = char.currentLocation?.nation || (char as any).nation || '대한민국';
    const year = parseInt((char.currentDate || '2000').slice(0, 4), 10) || 2000;
    return generateClassmates(nation, count, 'High', grade, [], 1, undefined, true, year).map((s, i) => ({
        ...s,
        id: `hs_${grade}_${Date.now()}_${i}`,
        affection: 0,
        memories: [`레귤러스 고급학교 ${grade}학년`]
    }));
};

const clampA = (v: number) => Math.min(100, Math.max(-100, v));

const bumpAffection = (char: Character, ids: string[], delta: number): Character => {
    if (!ids.length) return char;
    const set = new Set(ids);
    return {
        ...char,
        schoolData: char.schoolData
            ? { ...char.schoolData, classmates: (char.schoolData.classmates || []).map(c => (set.has(c.id) ? { ...c, affection: clampA((c.affection || 0) + delta) } : c)) }
            : char.schoolData,
        socialNetwork: (char.socialNetwork || []).map(s => (set.has(s.id) ? { ...s, affection: clampA((s.affection || 0) + delta) } : s))
    };
};

const addStats = (char: Character, gains: Record<string, number>): Character => {
    const prev = (char.stats || {}) as any;
    const next: any = { ...prev };
    Object.entries(gains).forEach(([k, v]) => { next[k] = (prev[k] || 10) + v; });
    return { ...char, stats: next };
};
const statText = (g: Record<string, number>) => Object.entries(g).map(([k, v]) => `${k.toUpperCase()} +${v}`).join(', ');

const addRepGold = (char: Character, rep: number, gold: number): Character => ({
    ...char,
    money: (char.money || 0) + gold,
    schoolData: char.schoolData ? { ...char.schoolData, reputation: (char.schoolData.reputation || 0) + rep } : char.schoolData
});

const addContact = (char: Character, s: SimpleStudent | null | undefined, affection: number, memory: string): Character => {
    if (!s || (char.socialNetwork || []).some(x => x.id === s.id) || (char.schoolData?.classmates || []).some(x => x.id === s.id)) return char;
    return { ...char, socialNetwork: [...(char.socialNetwork || []), { ...s, affection, memories: [...(s.memories || []), memory] }] };
};

// ───────── 합동 던전 토벌 ─────────
export interface DungeonOutcome {
    battlesWon: number; // 이긴 전투 수 (보스 제외)
    bossDown: boolean;
    survivors: number; // 끝까지 서 있던 팀원 수
    markers: number; // 교관이 숨겨 둔 평가 표식 (보물 상자 자리)
    knockedOut: boolean; // 전멸·후퇴로 중단
}

export const scoreDungeon = (o: DungeonOutcome) =>
    Math.max(0, Math.round(Math.min(100, Math.min(30, o.battlesWon * 8) + (o.bossDown ? 40 : 0) + o.survivors * 5 + Math.min(10, o.markers * 5)) - (o.knockedOut ? 10 : 0)));

export const applyDungeonResult = (char: Character, o: DungeonOutcome, teamIds: string[]) => {
    const score = Math.max(0, scoreDungeon(o));
    const g = gradeOf(score);
    const table: Record<BattleGrade, { rep: number; gold: number; stats: Record<string, number>; aff: number }> = {
        S: { rep: 25, gold: 6000, stats: { str: 2, agi: 1, def: 2 }, aff: 15 },
        A: { rep: 16, gold: 4000, stats: { str: 1, agi: 1, def: 1 }, aff: 12 },
        B: { rep: 10, gold: 2500, stats: { str: 1, def: 1 }, aff: 10 },
        C: { rep: 4, gold: 1000, stats: { def: 1 }, aff: 6 }
    };
    const r = table[g];
    let next = addRepGold(addStats(char, r.stats), r.rep, r.gold);
    next = bumpAffection(next, teamIds, r.aff);
    let itemText = '';
    if (g === 'S') {
        const item: Item = {
            id: `dungeon_exam_${Date.now()}`, name: '레귤러스 토벌 우수 휘장', imageUrl: 'https://i.ibb.co/GEN0025/generated.png', type: 'Accessory', rarity: ItemRarity.RARE,
            description: '고급 레귤러스 학교 기말 합동 토벌에서 S 평가를 받은 팀에게 주는 휘장.', stats: { str: 3, def: 3 } as any, quantity: 1
        };
        next = { ...next, inventory: [...((next as any).inventory || []), item] } as Character;
        itemText = ' · 🎖 레귤러스 토벌 우수 휘장';
    }
    if (next.schoolData) {
        const he = next.schoolData.highEvents || {};
        next = { ...next, schoolData: { ...next.schoolData, highEvents: { ...he, dungeonExam: { ...(he.dungeonExam || {}), [semKey(char)]: { grade: g, score, date: char.currentDate || '' } } } } };
    }
    const summary = `합동 던전 토벌 ${g}등급(${score}점) · ${statText(r.stats)} · 평판 +${r.rep} · +${r.gold.toLocaleString()}G · 팀원 호감도 +${r.aff}${itemText}`;
    return { nextChar: next, summary, grade: g, score };
};

// ───────── 팀 전투 수행평가 ─────────
/** 고급학교 진급 조건: 현재 학년에 수행평가 B등급 이상을 받았는가 (고급학교가 아니면 항상 true) */
export const teamBattlePassedForGrade = (school: Character['schoolData'] | undefined): boolean => {
    if (!school || school.tier !== 'High') return true;
    const g = school.grade || 1;
    return Object.entries(school.highEvents?.teamBattle || {}).some(([k, v]: [string, any]) => k.startsWith(`${g}-`) && v && v.grade !== 'C');
};

export interface TeamBattleOutcome { wavesCleared: number; survivors: number; teamwork: number; knockedOut: boolean }

export const scoreTeamBattle = (o: TeamBattleOutcome) =>
    Math.max(0, Math.round(Math.min(100, o.wavesCleared * 25 + o.survivors * 3 + Math.min(16, o.teamwork)) - (o.knockedOut ? 10 : 0)));

export const applyTeamBattleResult = (
    char: Character,
    o: TeamBattleOutcome,
    params: { role: 'leader' | 'member'; teamIds: string[]; contact: SimpleStudent | null }
) => {
    const score = scoreTeamBattle(o);
    const g = gradeOf(score);
    const leader = params.role === 'leader';
    const table: Record<BattleGrade, { rep: number; gold: number; stats: Record<string, number> }> = leader
        ? { S: { rep: 22, gold: 4000, stats: { wis: 2, str: 1, def: 1 } }, A: { rep: 15, gold: 2800, stats: { wis: 1, str: 1 } }, B: { rep: 9, gold: 1800, stats: { wis: 1 } }, C: { rep: 4, gold: 800, stats: { def: 1 } } }
        : { S: { rep: 18, gold: 3500, stats: { agi: 2, str: 1 } }, A: { rep: 12, gold: 2400, stats: { agi: 1, str: 1 } }, B: { rep: 8, gold: 1500, stats: { agi: 1 } }, C: { rep: 3, gold: 700, stats: { def: 1 } } };
    // 불합격(C) 뒤 재응시에서 또 C면 보상 없음 (반복 보상 방지)
    const retry = Object.keys(char.schoolData?.highEvents?.teamBattle || {}).some(k => k.startsWith(`${char.schoolData?.grade || 1}-`));
    const r = retry && g === 'C' ? { rep: 0, gold: 0, stats: {} as Record<string, number> } : table[g];
    let next = addRepGold(addStats(char, r.stats), r.rep, r.gold);
    next = bumpAffection(next, params.teamIds, 10);
    const who = leader ? '후배' : '선배';
    next = addContact(next, params.contact, 25, `${char.currentDate || ''} 팀 전투 수행평가에서 ${char.name}와 한 팀이었다 (${who}).`);
    if (next.schoolData) {
        const he = next.schoolData.highEvents || {};
        next = { ...next, schoolData: { ...next.schoolData, highEvents: { ...he, teamBattle: { ...(he.teamBattle || {}), [semKey(char)]: { grade: g, score, role: params.role, date: char.currentDate || '' } } } } };
    }
    const passText = g === 'C' ? ' · ❌ 불합격(B등급 이상 필요, 교무실에서 재응시)' : ' · ✅ 진급 조건 충족';
    const summary = `팀 전투 수행평가(${leader ? '리더' : '팀원'}) ${g}등급(${score}점)${passText}${r.gold ? ` · ${statText(r.stats)} · 평판 +${r.rep} · +${r.gold.toLocaleString()}G` : ''}${params.contact ? ` · ${who} ${params.contact.name}와 친해짐` : ''}`;
    return { nextChar: next, summary, grade: g, score };
};
