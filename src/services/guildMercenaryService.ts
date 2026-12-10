/**
 * 용병 길드에 머무는 용병들
 *  - 도시마다 매달 새로 뽑히고, 길드 캔버스에서 돌아다니며 길드 창의 명단과도 같은 사람들이다
 *  - 능력·등급·고용비는 예전 「용병 고용 담당」의 명단 갱신 규칙을 그대로 쓴다
 *  - 교류로 호감도를 올리면 성향과 상관없이 설득할 수 있고, 영입하면 명단에서 빠진다
 */
import { Character, ClassTier, Companion, GuildMercenaryRoster, JobType, MercenaryRank } from '../types';
import { getHumanoidClassByTier, SHINRYOKU_TYPES_LIST } from '../constants';
import { getReputationRangeByRank } from '../mercenaryRankUp';
import {
    assignRandomCombatStyle,
    findAvailableBattlePosition,
    generateCompanionStats,
    generateDefaultVisualUrl,
    generateLevelByRank,
    generateName,
    getYear
} from '../utils';
import { determineRecruitClassTier } from './classLiberationHelper';
import { checkAndInitializeLiberationEligibility } from './companionGrowthService';
import { hasMercenaryInParty } from './mercenaryAccess';

const RANK_ORDER: MercenaryRank[] = [
    MercenaryRank.F, MercenaryRank.E, MercenaryRank.D, MercenaryRank.C,
    MercenaryRank.B, MercenaryRank.A, MercenaryRank.S, MercenaryRank.SS, MercenaryRank.SSS
];

/** 한 달에 길드에 머무는 용병 수 */
export const GUILD_MERCENARY_COUNT = 6;
const MAX_PARTY = 5;
export const DRINK_COST = 1000;
export const DRINK_AFFECTION = 25;
export const CHAT_AFFECTION = 5;
/** 이 호감도부터는 성향과 상관없이 설득이 통한다 */
export const TRUST_AFFECTION = 60;

const PERSONALITIES = ['호전적', '신중함', '욕심많은', '고독한', '미스터리', '성실함'];
const APPEARANCES = ['상처가 많은 전사', '망토를 두른 노련한 모험가', '화려한 갑옷의 용병', '후드를 쓴 암살자 풍의 인물', '거구의 중장갑 보병'];

const monthOf = (char: Character) => (char.currentDate || '2000-01-01').substring(0, 7);
const dayOf = (char: Character) => (char.currentDate || '2000-01-01').substring(0, 10);
const rosterKey = (nation: string, city: string) => `${nation}_${city}`;
const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

const createMercenary = (char: Character, nation: string): Companion => {
    const playerRank = char.mercenaryData?.rank || MercenaryRank.F;
    const rank = RANK_ORDER[Math.floor(Math.random() * (RANK_ORDER.indexOf(playerRank) + 1))];
    const repRange = getReputationRangeByRank(rank);
    const gender = Math.random() < 0.5 ? '남성' : '여성';
    const name = generateName(nation, gender === '남성' ? 'male' : 'female');
    const level = generateLevelByRank(rank);
    const tier = determineRecruitClassTier(level);
    const ageNum = 20 + Math.floor(Math.random() * 10);
    const shinryokuType = tier !== ClassTier.NONE ? pick(SHINRYOKU_TYPES_LIST) : undefined;
    const typeLabel = shinryokuType || '무';
    const currentTierClass = tier !== ClassTier.NONE ? getHumanoidClassByTier(shinryokuType, tier) : '견습 모험가';

    // 도달한 단계까지의 클래스 이름·설명을 채운다
    const tierSteps = [
        { tier: ClassTier.FIRST, key: 'firstClass', desc: '계통의 1차 클래스 각성' },
        { tier: ClassTier.SECOND, key: 'secondClass', desc: '계통의 2차 클래스 심화' },
        { tier: ClassTier.LAST, key: 'lastClass', desc: '계통의 3차 클래스 극의' },
        { tier: ClassTier.FINAL, key: 'finalClass', desc: '계통의 궁극 클래스 도달' }
    ];
    const classFields: Record<string, string> = {};
    const reached = tierSteps.findIndex(s => s.tier === tier);
    tierSteps.slice(0, reached + 1).forEach(s => {
        classFields[`${s.key}Name`] = s.tier === tier ? currentTierClass : getHumanoidClassByTier(shinryokuType, s.tier);
        classFields[`${s.key}Description`] = `${typeLabel} ${s.desc}`;
    });

    // 영입 스탯 밸런스 조정 (HP 50%, 나머지 80%)
    const raw = generateCompanionStats(level);
    const scale = (v: number | undefined, rate: number, min: number) => Math.max(min, Math.floor((v || 1) * rate));
    const stats = {
        hp: scale(raw.hp, 0.5, 50),
        maxHp: scale(raw.maxHp || raw.hp, 0.5, 50),
        mp: scale(raw.mp, 0.8, 20),
        maxMp: scale(raw.maxMp || raw.mp, 0.8, 20),
        str: scale(raw.str, 0.8, 1),
        int: scale(raw.int, 0.8, 1),
        wis: scale(raw.wis, 0.8, 1),
        def: scale(raw.def, 0.8, 1),
        agi: scale(raw.agi, 0.8, 1),
        ctrl: scale(raw.ctrl, 0.8, 1)
    };

    const merc: Companion = assignRandomCombatStyle({
        id: `gmerc_${Math.random().toString(36).substring(2, 10)}`,
        name,
        age: `${ageNum}세`,
        birthYear: getYear(char.currentDate || '2000-01-01') - ageNum,
        gender,
        race: '인간',
        appearance: pick(APPEARANCES),
        personality: pick(PERSONALITIES),
        classType: currentTierClass,
        job: JobType.MERCENARY,
        level,
        currentExp: 0,
        maxExp: level * 100,
        statPoints: 0,
        classTier: tier,
        shinryokuType,
        ...classFields,
        stats,
        skills: [],
        equipment: {},
        inventory: [],
        affection: 30,
        loyalty: 30,
        mercenaryRank: rank,
        reputation: Math.floor(repRange.min + Math.random() * (repRange.max - repRange.min + 1)),
        visualUrl: generateDefaultVisualUrl(name, nation, '인간', gender)
    }, true, true);
    checkAndInitializeLiberationEligibility(merc, 0);
    return merc;
};

const currentRoster = (char: Character, nation: string, city: string): GuildMercenaryRoster | undefined => {
    const roster = char.guildMercenaries?.[rosterKey(nation, city)];
    return roster && roster.month === monthOf(char) ? roster : undefined;
};

/** 이번 달 이 도시 길드에 있는 용병들 (이미 동료가 된 사람 제외) */
export const getGuildMercenaries = (char: Character, nation: string, city: string): Companion[] => {
    const joined = new Set([...(char.companions || []), ...(char.inactiveCompanions || [])].map(c => c.id));
    return (currentRoster(char, nation, city)?.list || []).filter(m => !joined.has(m.id));
};

/** 이번 달 명단이 없으면 새로 뽑은 캐릭터를, 있으면 null을 돌려준다 (지난달 명단은 지운다) */
export const refreshGuildMercenaries = (char: Character, nation: string, city: string): Character | null => {
    if (currentRoster(char, nation, city)) return null;
    const month = monthOf(char);
    const kept = Object.fromEntries(Object.entries(char.guildMercenaries || {}).filter(([, r]) => r.month === month));
    const list = Array.from({ length: GUILD_MERCENARY_COUNT }, () => createMercenary(char, nation));
    return { ...char, guildMercenaries: { ...kept, [rosterKey(nation, city)]: { month, list } } };
};

const patchRoster = (char: Character, nation: string, city: string, change: (r: GuildMercenaryRoster) => GuildMercenaryRoster): Character => {
    const roster = currentRoster(char, nation, city);
    if (!roster) return char;
    return { ...char, guildMercenaries: { ...char.guildMercenaries, [rosterKey(nation, city)]: change(roster) } };
};

const raiseAffection = (r: GuildMercenaryRoster, id: string, amount: number): GuildMercenaryRoster => ({
    ...r,
    list: r.list.map(m => (m.id === id ? { ...m, affection: Math.min(100, (m.affection || 0) + amount) } : m))
});

export const hasChattedToday = (char: Character, nation: string, city: string, id: string) =>
    currentRoster(char, nation, city)?.chatDays?.[id] === dayOf(char);
export const hasTreatedThisMonth = (char: Character, nation: string, city: string, id: string) =>
    Boolean(currentRoster(char, nation, city)?.treatedIds?.includes(id));

/** 이야기 나누기 — 용병마다 하루 한 번 호감도가 오른다 */
export const chatWithMercenary = (char: Character, nation: string, city: string, id: string): Character =>
    patchRoster(char, nation, city, r => ({
        ...raiseAffection(r, id, CHAT_AFFECTION),
        chatDays: { ...r.chatDays, [id]: dayOf(char) }
    }));

/** 술 한잔 대접 — 용병마다 한 달에 한 번 (비용·상승량은 여관의 술 대접과 같다) */
export const treatMercenary = (char: Character, nation: string, city: string, id: string): Character => {
    const next = patchRoster(char, nation, city, r => ({
        ...raiseAffection(r, id, DRINK_AFFECTION),
        treatedIds: [...(r.treatedIds || []), id]
    }));
    return { ...next, money: char.money - DRINK_COST };
};

export const getHireCost = (merc: Companion) => (RANK_ORDER.indexOf(merc.mercenaryRank || MercenaryRank.F) + 1) * 10000;

/** 영입할 수 없는 이유. 없으면 null */
export const getHireBlockReason = (char: Character, merc: Companion): string | null => {
    if (!hasMercenaryInParty(char)) return '용병만 고용 계약을 맺을 수 있습니다. 본인이 용병으로 등록하거나 용병인 동료가 있어야 합니다.';
    const playerRep = char.mercenaryData?.reputation ?? 0;
    const playerMerit = char.militaryData?.merit ?? 0;
    const targetRep = merc.reputation ?? 0;
    const targetMerit = merc.merit ?? 0;
    if (targetRep > playerRep) return `나보다 명성이 높아 영입할 수 없습니다. (상대 ${targetRep.toLocaleString()} / 나 ${playerRep.toLocaleString()})`;
    if (targetMerit > playerMerit) return `나보다 공적이 높아 영입할 수 없습니다. (상대 ${targetMerit.toLocaleString()} / 나 ${playerMerit.toLocaleString()})`;
    if ((char.companions || []).length >= MAX_PARTY) return `파티가 가득 찼습니다. (최대 ${MAX_PARTY}명)`;
    const cost = getHireCost(merc);
    if (char.money < cost) return `고용 비용이 부족합니다. (필요 ${cost.toLocaleString()} G)`;
    return null;
};

/** 영입 — 비용을 내고 파티에 넣고, 길드 명단에서 뺀다 */
export const hireGuildMercenary = (char: Character, nation: string, city: string, merc: Companion): Character => {
    const hired = assignRandomCombatStyle(
        { ...merc, job: JobType.MERCENARY, battlePosition: findAvailableBattlePosition(char, merc.battleRole) },
        true,
        true
    );
    const next = patchRoster(char, nation, city, r => ({ ...r, list: r.list.filter(m => m.id !== merc.id) }));
    return { ...next, money: char.money - getHireCost(merc), companions: [...(char.companions || []), hired] };
};

export type PersuadeKind = 'gold' | 'glory' | 'safety';

export const PERSUADE_OPTIONS: { kind: PersuadeKind; text: string }[] = [
    { kind: 'gold', text: '의뢰비는 공평하게 나누겠네. 함께 돈을 법세.' },
    { kind: 'glory', text: '함께 강력한 마물을 물리치고 명예를 쌓자!' },
    { kind: 'safety', text: '조심해서 나쁠 건 없지. 난 안전한 작전을 선호하네.' }
];

/** 설득 — 성향에 맞는 말이거나, 교류로 충분히 친해졌으면 성공 */
export const persuadeMercenary = (merc: Companion, kind: PersuadeKind): { success: boolean; reply: string } => {
    const p = merc.personality;
    if ((merc.affection || 0) >= TRUST_AFFECTION) {
        return {
            success: true,
            reply: p === '고독한' || p === '미스터리'
                ? '혼자가 편하다고 생각했는데... 당신이라면 등을 맡겨도 되겠군.'
                : '조건은 아무래도 좋아. 당신이라면 함께 갈 수 있지.'
        };
    }
    if (p === '고독한' || p === '미스터리') return { success: false, reply: '혼자 다니는 게 익숙하다. 방해하지 마라.' };
    if (kind === 'gold') {
        if (p === '욕심많은' || p === '성실함') return { success: true, reply: '조건이 좋다면 거절할 이유가 없지. 계약을 맺도록 하지.' };
        return { success: false, reply: p === '호전적' ? '난 돈보다 피 끓는 싸움을 원한다.' : '세상을 너무 돈으로만 보는군.' };
    }
    if (kind === 'glory') {
        if (p === '호전적' || p === '성실함') return { success: true, reply: '뜨거운 전장이 날 기다리는군. 함께 가지!' };
        return { success: false, reply: p === '신중함' ? '무모한 영광보다는 살아남는 게 우선이다.' : '명예? 그건 배를 불려주지 않아.' };
    }
    if (p === '신중함') return { success: true, reply: '믿음직한 동료인 것 같군. 당신과 함께라면 안심되겠어.' };
    return { success: false, reply: p === '호전적' ? '지루한 소리군. 난 좀 더 자극적인 파티를 원한다.' : '너무 소심한 거 아닌가?' };
};

const STORIES: Record<string, string[]> = {
    '호전적': [
        '지난 토벌에선 혼자 셋을 상대했지. 이 흉터가 그때 생긴 거야.',
        '약한 의뢰만 걸려 있으면 몸이 근질거려서 못 견디겠어.',
        '강한 상대를 만나면 웃음이 나온다니까. 이상한가?'
    ],
    '신중함': [
        '던전에 들어가기 전엔 꼭 퇴로부터 확인하지. 그래서 아직 살아 있는 거고.',
        '서두르다 쓰러진 동료를 여럿 봤어. 준비가 실력의 절반이야.',
        '지도는 늘 두 장씩 챙겨 다니는 편이야.'
    ],
    '욕심많은': [
        '이 바닥에선 계약서를 잘 읽는 사람이 부자가 된다고.',
        '돈을 모아서 언젠가 내 이름을 건 상단을 차릴 거야.',
        '보상이 두 배면 위험도 두 배지. 난 그쪽이 좋더라.'
    ],
    '고독한': [
        '...예전엔 나도 파티가 있었지. 지금은 나 혼자 남았고.',
        '사람이 많은 곳은 피곤하군. 그래도 말을 걸어 준 건 고맙다.',
        '밤에 혼자 불을 지키는 시간이 제일 편해.'
    ],
    '미스터리': [
        '내 고향? 글쎄, 지도에는 없는 곳이라고 해 두지.',
        '당신, 오늘 여기 올 줄 알았어. 어떻게 알았는지는 비밀이고.',
        '이름은 진짜야. 나머지는... 친해지면 알려 줄게.'
    ],
    '성실함': [
        '매일 새벽에 검을 천 번씩 휘둘러. 벌써 오 년째야.',
        '고향 가족에게 돈을 부치고 있어. 그래서 의뢰는 절대 거르지 않지.',
        '맡은 일은 끝까지 하는 게 내 신조야.'
    ]
};
const TREAT_LINES: Record<string, string> = {
    '호전적': '하하, 한 잔 받지! 이 기분이면 당장 의뢰 하나 나가도 되겠어!',
    '신중함': '고맙게 마시지. 취하지 않을 만큼만.',
    '욕심많은': '공짜 술이라니, 당신 아주 마음에 드는데?',
    '고독한': '...같이 마시는 술은 오랜만이군. 나쁘지 않아.',
    '미스터리': '후후, 이 술의 향... 좋은 선택이야.',
    '성실함': '감사합니다! 이 신세는 꼭 갚겠습니다.'
};

export const getMercenaryStory = (merc: Companion) => pick(STORIES[merc.personality || ''] || STORIES['성실함']);
export const getTreatLine = (merc: Companion) => TREAT_LINES[merc.personality || ''] || TREAT_LINES['성실함'];
export const getMercenaryGreeting = (merc: Companion) => {
    const a = merc.affection || 0;
    if (a >= TRUST_AFFECTION) return '왔군! 안 그래도 당신 생각을 하고 있었어.';
    if (a > 35) return '또 보는군. 오늘은 무슨 이야기를 할까?';
    return '용건이 있으신가? 내 몸값은 결코 싸지 않지만, 돈값은 충분히 하지.';
};

/** 길드 안에서 용병끼리 주고받는 말풍선 */
export const GUILD_SMALL_TALK: [string, string][] = [
    ['요즘 의뢰 어때?', '영 시원찮아.'],
    ['그 검 좋아 보이는데?', '건드리지 마.'],
    ['한잔할까?', '의뢰 끝나고!'],
    ['어제 마물 봤어?', '도망쳤지, 뭐.'],
    ['같이 나갈 사람?', '보수부터 듣자고.'],
    ['승급 심사 봤어?', '다음 달에 볼 거야.']
];
