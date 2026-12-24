import { Character, Companion, GrandArenaState, JobType, TournamentBracketTree, TournamentEntrant, TournamentState, TranscendentArenaState } from '../types';
import { NATION_DATA, WORLD_GEOGRAPHY } from '../constants';
import { TRANSCENDENT_NATION_POOL } from '../transcendentArena';
import { generateName } from '../utils/npcGeneration';
import { generateEnemyStats } from '../utils/enemyGeneration';
import { calculateCombatPower } from '../utils/combatPower';

/**
 * 토너먼트 대진표 (학교 토너먼트 · 그랜드 아레나 · 초월 그랜드 아레나 공용)
 * - 참가자 전원의 명단과 라운드별 승자를 저장해 대회 전체의 진행을 보여 준다.
 * - 플레이어는 항상 0번 자리. 플레이어가 한 경기를 치르면 같은 라운드의 다른 경기도 함께 끝난다.
 * - 학교 토너먼트에는 반 친구와, 이미 동료가 된 학생도 선수로 나온다.
 */

const PLAYER = 0;
/** 전투력 비율에 거듭제곱하는 값. 클수록 강한 쪽이 거의 항상 이긴다 (6: 1.2배 강하면 약 75%, 1.5배면 약 92%) */
const POWER_EXPONENT = 6;

const BASE_POWER: Record<string, number> = { elementary: 14, middle: 34, high_school: 52, high_national: 70, high_world: 90 };

const SCHOOL_ID = /^(student_|stu_plaza_|campus_|plaza_mate_|dorm_mate_|npc_stu)/;

/** 학교 토너먼트 우승 보상 */
export const SCHOOL_TOURNAMENT_REWARDS: Record<string, { exp: number; gold: number }> = {
    elementary: { exp: 10000, gold: 30000 },
    middle: { exp: 30000, gold: 60000 },
    high_school: { exp: 70000, gold: 120000 },
    high_national: { exp: 180000, gold: 300000 },
    high_world: { exp: 400000, gold: 700000 }
};

/** 보상을 올리기 전에 참가 신청한 대회도 새 보상을 받는다 */
export const getSchoolTournamentReward = (t: TournamentState): { exp: number; gold: number } =>
    SCHOOL_TOURNAMENT_REWARDS[t.key] || t.reward || { exp: 0, gold: 0 };

export const stripEntrantName = (fullName: string): string => fullName.replace(/\[.*?\]/g, '').trim();

const toGender = (g?: string): TournamentEntrant['gender'] => (g && /^(남|male$|m$)/i.test(g) ? '남성' : '여성');

/** 학교에서 영입한 동료 (파티와 대기 명단 모두) */
export const getStudentCompanions = (char: Character): Companion[] => {
    const classmateIds = new Set((char.schoolData?.classmates || []).map(c => c?.id).filter(Boolean));
    return [...(char.companions || []), ...(char.inactiveCompanions || [])].filter(
        c =>
            c &&
            !c.isMonster &&
            !c.isDead &&
            c.classType !== '교사' &&
            (c.job === JobType.STUDENT || classmateIds.has(c.id) || SCHOOL_ID.test(String(c.id || '')))
    );
};

const shuffle = <T,>(list: T[]): T[] => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
};

/** 강한 선수일수록 플레이어와 늦게 만나는 자리 순서 (반대편 → 같은 편의 먼 조 → …) */
const seedSlots = (size: number): number[] => {
    const slots: number[] = [];
    const visit = (lo: number, len: number) => {
        if (len < 2) return;
        slots.push(lo + len / 2);
        visit(lo, len / 2);
    };
    visit(0, size);
    // 1번 자리(첫 상대)는 남겨 두고, 나머지 구역에도 고르게 나눈다
    for (let len = size / 2; len >= 4; len /= 2) {
        for (let lo = size / 2; lo < size; lo += len) {
            const s = lo + len / 2;
            if (!slots.includes(s)) slots.push(s);
        }
    }
    return slots.filter(s => s > 1);
};

/** 시드 선수를 먼저 앉히고 남은 자리를 나머지 선수로 채운다 */
const seatEntrants = (player: TournamentEntrant, seeds: TournamentEntrant[], others: TournamentEntrant[], size: number): TournamentEntrant[] => {
    const seats: Array<TournamentEntrant | undefined> = new Array(size).fill(undefined);
    seats[PLAYER] = player;
    const slots = seedSlots(size);
    const rest = [...others];
    [...seeds].sort((a, b) => b.power - a.power).forEach((s, i) => {
        if (i < slots.length) seats[slots[i]] = s;
        else rest.unshift(s);
    });
    const pool = shuffle(rest.slice(0, seats.filter(s => !s).length));
    return seats.map(s => s || (pool.pop() as TournamentEntrant));
};

const currentRow = (tree: TournamentBracketTree): number[] => tree.rounds[tree.rounds.length - 1];

/** 능력치 정보가 없는 선수는 그 레벨의 표준 능력치로 전투력을 어림한다 */
const powerOfLevel = (level: number): number => {
    const lv = Math.max(1, Math.round(level));
    return calculateCombatPower({ level: lv, stats: generateEnemyStats(lv) } as Companion);
};

/** 동료·반 친구는 본인 능력치로, 능력치가 비어 있으면 레벨로 */
const powerOfPerson = (person: { level?: number; stats?: object }): number => {
    const stats = person.stats as { str?: number } | undefined;
    return (stats?.str ? calculateCombatPower(person as Companion) : 0) || powerOfLevel(person.level || 1);
};

/**
 * 선수의 전투력을 지금 상태로 맞춘다.
 * 동료·반 친구는 대회 중에도 성장하므로 매번 다시 재고, 그 밖의 선수는 예전 저장 대진표일 때만 새로 어림한다.
 */
const refreshPower = (char: Character, tree: TournamentBracketTree, legacyLevel: number): TournamentBracketTree => {
    const people = [...(char.companions || []), ...(char.inactiveCompanions || []), ...(char.schoolData?.classmates || [])];
    const entrants = tree.entrants.map(e => {
        if (e.kind === 'player' || e.kind === 'clone') return e;
        const person = e.refId ? people.find(p => p?.id === e.refId) : undefined;
        if (person) return { ...e, power: powerOfPerson(person) };
        return tree.cpBased ? e : { ...e, power: powerOfLevel(legacyLevel + Math.random() * 10) };
    });
    // 지난 시즌의 분신은 결승에서 만나도록 남은 누구보다 강하게 둔다
    const top = Math.max(1, ...entrants.filter(e => e.kind !== 'clone').map(e => e.power));
    return { ...tree, cpBased: true, entrants: entrants.map(e => (e.kind === 'clone' ? { ...e, power: top * 3 } : e)) };
};

const playRound = (tree: TournamentBracketTree, playerWins: boolean): TournamentBracketTree => {
    const row = currentRow(tree);
    const next: number[] = [];
    for (let i = 0; i < row.length; i += 2) {
        const a = row[i];
        const b = row[i + 1];
        if (a === PLAYER) {
            next.push(playerWins ? a : b);
            continue;
        }
        const ratio = Math.max(1, tree.entrants[b].power) / Math.max(1, tree.entrants[a].power);
        const chance = 1 / (1 + Math.pow(ratio, POWER_EXPONENT));
        next.push(Math.random() < chance ? a : b);
    }
    return { ...tree, rounds: [...tree.rounds, next] };
};

/** 플레이어의 경기 결과를 반영한다. 졌다면 남은 경기를 끝까지 진행해 우승자를 정한다 */
export const advanceBracket = (tree: TournamentBracketTree, playerWon: boolean): TournamentBracketTree => {
    if (currentRow(tree).length < 2 || currentRow(tree)[0] !== PLAYER) return tree;
    let next = playRound(tree, playerWon);
    while (!playerWon && currentRow(next).length > 1) next = playRound(next, false);
    return next;
};

export const getBracketOpponent = (tree?: TournamentBracketTree): TournamentEntrant | undefined => {
    if (!tree) return undefined;
    const row = currentRow(tree);
    return row.length > 1 && row[0] === PLAYER ? tree.entrants[row[1]] : undefined;
};

export const getBracketChampion = (tree?: TournamentBracketTree): TournamentEntrant | undefined => {
    if (!tree) return undefined;
    const row = currentRow(tree);
    return row.length === 1 ? tree.entrants[row[0]] : undefined;
};

export const entrantFullName = (e: TournamentEntrant): string => (e.rep ? `${e.name} [${e.rep}]` : e.name);

/** 이미 진행 중이던(대진표가 없던) 대회라면 지난 라운드를 이긴 것으로 맞추고 예정된 상대 이름을 지킨다 */
const fastForward = (tree: TournamentBracketTree, currentRound: number, opponentName?: string): TournamentBracketTree => {
    let next = tree;
    const target = Math.max(2, currentRound);
    while (currentRow(next).length > target) next = playRound(next, true);
    const name = opponentName ? stripEntrantName(opponentName) : '';
    if (!name || next.entrants.some(e => e.name === name)) return next;
    const idx = currentRow(next)[1];
    const rep = opponentName?.match(/\[(.+?)\]/)?.[1];
    return {
        ...next,
        entrants: next.entrants.map((e, i) => (i === idx ? { ...e, kind: 'other', refId: undefined, name, rep } : e))
    };
};

const citiesOf = (nation: string): string[] => {
    for (const region in WORLD_GEOGRAPHY) {
        const found = WORLD_GEOGRAPHY[region][nation];
        if (found?.cities?.length) return found.cities;
    }
    return ['수도', '동부', '서부', '남부', '북부'];
};

const pickOne = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

const makeNameFactory = (used: Set<string>) => (nation: string, gender: 'male' | 'female'): string => {
    for (let i = 0; i < 40; i++) {
        const name = generateName(nation, gender);
        if (name && !used.has(name)) {
            used.add(name);
            return name;
        }
    }
    // 이름이 겹치면 선수를 구분할 수 없으므로 번호를 붙인다
    const name = `${generateName(nation, gender)} ${used.size}`;
    used.add(name);
    return name;
};

const buildSchoolTree = (char: Character, t: TournamentState): TournamentBracketTree => {
    const school = char.schoolData;
    const homeNation = (school?.schoolLocation as any)?.nation || char.currentLocation?.nation || char.nation || '대한민국';
    const nation = NATION_DATA[homeNation] ? homeNation : '대한민국';
    const base = BASE_POWER[t.key] || 52;
    const isNational = t.key === 'high_national';
    const isWorld = t.key === 'high_world';
    const homeRep = isWorld ? `${nation} 대표` : isNational ? `${(school?.schoolLocation as any)?.city || char.currentLocation?.city || citiesOf(nation)[0]} 대표` : undefined;

    const used = new Set<string>([char.name]);
    const take = <T extends { name: string }>(list: T[], max: number): T[] => {
        const out: T[] = [];
        for (const p of list) {
            if (out.length >= max) break;
            if (!p.name || used.has(p.name)) continue;
            used.add(p.name);
            out.push(p);
        }
        return out;
    };

    // 이미 동료가 된 학생: 교내 대회는 거의 모두, 큰 대회는 강한 순서로 일부만 대표로 나온다
    const mates = getStudentCompanions(char).sort((a, b) => (b.level || 1) - (a.level || 1));
    const seeds: TournamentEntrant[] = take(mates, isWorld ? 3 : isNational ? 4 : Math.min(12, t.maxRound / 2)).map(c => ({
        name: c.name,
        kind: 'companion',
        refId: c.id,
        gender: toGender(c.gender),
        nation: c.nation || nation,
        rep: homeRep,
        power: powerOfPerson(c)
    }));

    const others: TournamentEntrant[] = [];
    if (!isNational && !isWorld) {
        const students = (school?.classmates || []).filter(s => s && !s.isDead && !s.isPurged);
        take(students.filter(s => s.isRival || s.isEternalRival), 2).forEach(s =>
            seeds.push({ name: s.name, kind: 'rival', refId: s.id, gender: toGender(s.gender), nation: s.nation || nation, power: powerOfPerson(s) })
        );
        take(shuffle(students), Math.max(2, Math.floor(t.maxRound * 0.45))).forEach(s =>
            others.push({ name: s.name, kind: 'classmate', refId: s.id, gender: toGender(s.gender), nation: s.nation || nation, power: powerOfPerson(s) })
        );
    }

    const newName = makeNameFactory(used);
    const nations = Object.keys(NATION_DATA);
    const cities = citiesOf(nation);
    while (others.length + seeds.length + 1 < t.maxRound) {
        const gender = Math.random() < 0.5 ? 'male' : 'female';
        const from = isWorld ? pickOne(nations) : nation;
        others.push({
            name: newName(from, gender),
            kind: 'other',
            gender: toGender(gender),
            nation: from,
            rep: isWorld ? `${from} 대표` : isNational ? `${pickOne(cities)} 대표` : undefined,
            power: powerOfLevel(base + Math.random() * 12)
        });
    }

    const player: TournamentEntrant = { name: char.name, kind: 'player', gender: toGender(char.gender), nation, rep: homeRep, power: 0 };
    const entrants = seatEntrants(player, seeds, others, t.maxRound);
    return fastForward({ entrants, rounds: [entrants.map((_, i) => i)], cpBased: true }, t.currentRound, t.opponentName);
};

/** 대진표가 있는 대회 상태를 돌려준다. 예전에 저장된 진행 중 대회라면 지금 라운드에 맞춰 새로 만든다 */
export const ensureSchoolBracket = (char: Character, t: TournamentState): TournamentState => {
    if (t.tree || !t.isActive || t.currentRound < 2) return t;
    const tree = buildSchoolTree(char, t);
    const opp = getBracketOpponent(tree);
    return { ...t, tree, opponentName: opp ? entrantFullName(opp) : t.opponentName };
};

/** 학교 토너먼트 한 경기의 결과를 대진표에 반영하고 다음 상대를 정한다 */
export const recordSchoolMatch = (char: Character, t: TournamentState, won: boolean): Pick<TournamentState, 'tree' | 'opponentName'> => {
    const ready = ensureSchoolBracket(char, t);
    if (!ready.tree) return { tree: undefined, opponentName: t.opponentName };
    const tree = advanceBracket(refreshPower(char, ready.tree, BASE_POWER[t.key] || 52), won);
    const opp = getBracketOpponent(tree);
    return { tree, opponentName: opp ? entrantFullName(opp) : ready.opponentName };
};

export const ARENA_SIZE = 64;
/** NPC 선수의 전투력을 어림할 때 쓰는 대회별 기준 레벨 */
const ARENA_LEVEL = 100;
const TRANSCENDENT_LEVEL = 2000;

const buildOpenTree = (char: Character, size: number, nations: string[], currentRound: number, baseLevel: number): TournamentBracketTree => {
    const newName = makeNameFactory(new Set<string>([char.name, ...(char.companions || []).map(c => c.name)]));
    const entrants: TournamentEntrant[] = [
        { name: char.name, kind: 'player', gender: toGender(char.gender), nation: char.nation || char.currentLocation?.nation, power: 0 }
    ];
    while (entrants.length < size) {
        const gender = Math.random() < 0.5 ? 'male' : 'female';
        const nation = pickOne(nations);
        entrants.push({ name: newName(nation, gender), kind: 'other', gender: toGender(gender), nation, rep: nation, power: powerOfLevel(baseLevel * (1 + Math.random() * 0.2)) });
    }
    return fastForward({ entrants, rounds: [entrants.map((_, i) => i)], cpBased: true }, currentRound);
};

export const ensureArenaBracket = (char: Character, arena: GrandArenaState): GrandArenaState =>
    arena.tree || arena.isEliminated || arena.currentRound < 1
        ? arena
        : { ...arena, tree: buildOpenTree(char, ARENA_SIZE, Object.keys(NATION_DATA), arena.currentRound, ARENA_LEVEL) };

export const recordArenaMatch = (char: Character, arena: GrandArenaState, won: boolean): TournamentBracketTree | undefined => {
    const tree = ensureArenaBracket(char, arena).tree;
    return tree ? advanceBracket(refreshPower(char, tree, ARENA_LEVEL), won) : undefined;
};

export const TRANSCENDENT_SIZE = 128;

/** 초월 그랜드 아레나. 지난 우승 기록이 있으면 그때의 나(분신)가 반대편에서 결승까지 올라온다 */
export const ensureTranscendentBracket = (char: Character, arena: TranscendentArenaState): TranscendentArenaState => {
    if (arena.tree || arena.isEliminated || arena.currentRound < 2) return arena;
    const tree = buildOpenTree(char, TRANSCENDENT_SIZE, TRANSCENDENT_NATION_POOL, arena.currentRound, TRANSCENDENT_LEVEL);
    const champion = arena.defendingChampionSnapshot;
    if (champion) {
        // 반대편에서 아직 남아 있는 첫 선수를 분신으로 바꾼다
        const row = currentRow(tree);
        tree.entrants[row[row.length / 2]] = {
            name: `${champion.name}의 분신`,
            kind: 'clone',
            gender: toGender(char.gender),
            nation: char.nation,
            rep: '지난 시즌 우승자',
            power: Math.max(...tree.entrants.map(e => e.power)) * 3
        };
    }
    return { ...arena, tree };
};

export const recordTranscendentMatch = (char: Character, arena: TranscendentArenaState, won: boolean): TournamentBracketTree | undefined => {
    const tree = ensureTranscendentBracket(char, arena).tree;
    return tree ? advanceBracket(refreshPower(char, tree, TRANSCENDENT_LEVEL), won) : undefined;
};

/** 이름으로 지금 대회의 선수를 찾는다 */
export const findTournamentEntrant = (char: Character | undefined, fullName: string): TournamentEntrant | undefined => {
    const name = stripEntrantName(fullName);
    const inTree = (tree?: TournamentBracketTree) => tree?.entrants.find(e => e.kind !== 'player' && e.name === name);
    return inTree(char?.schoolData?.currentTournament?.tree) || inTree(char?.mercenaryData?.arenaState?.tree) || inTree(char?.transcendentArenaState?.tree);
};

export const findEntrantCompanion = (char: Character | undefined, entrant?: TournamentEntrant): Companion | undefined =>
    entrant?.kind === 'companion'
        ? [...(char?.companions || []), ...(char?.inactiveCompanions || [])].find(c => c.id === entrant.refId)
        : undefined;

export const roundName = (size: number): string => (size <= 2 ? '결승전' : `${size}강`);
