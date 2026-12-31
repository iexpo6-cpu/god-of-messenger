/**
 * 여관의 "이달의 방랑 인물": 같은 달·같은 나라에서는 누구나 똑같은 사람이 나온다.
 * 여관 맵(DistrictRpgCanvas)이 이름표·대사에 쓰고, 여관 창(InnModal)이 술 대접·영입에 같은 사람을 쓴다.
 */
import { Character, Companion, JobType } from '../types';
import { generateName, generateCompanionStats, generateDefaultVisualUrl } from '../utils';
import { getPlayerFame } from './raceRecruitService';
import { getWandererLook } from './recruitLook';

const WANDERER_CLASSES = ['검사', '창술사', '마법사', '궁수', '도적', '권사', '버서커', '거너', '에너지술사'];

const hashString = (s: string): number => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
};

/** 같은 씨앗이면 같은 순서로 수가 나오는 난수 (mulberry32) */
const seededRandom = (seed: number) => {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

export const getInnWandererMonth = (character: Character): string =>
    character.currentDate ? character.currentDate.substring(0, 7) : '2000-01';

/** 이번 달 방랑 인물을 이미 만났으면 null */
export const getInnWanderer = (character: Character): Companion | null => {
    const month = getInnWandererMonth(character);
    if ((character as any).lastInnWandererDate === month) return null;
    const nation = character.currentLocation?.nation || '대한민국';
    const rand = seededRandom(hashString(`${month}|${nation}|inn_wanderer`));
    // 이름·초상화 뽑기는 Math.random을 쓰므로, 만드는 동안만 같은 씨앗의 난수로 바꿔 항상 같은 사람이 나오게 한다
    const originalRandom = Math.random;
    Math.random = rand;
    try {
        return buildWanderer(character, month, nation, rand);
    } finally {
        Math.random = originalRandom;
    }
};

const buildWanderer = (character: Character, month: string, nation: string, rand: () => number): Companion => {
    const year = character.currentDate ? parseInt(character.currentDate.split('-')[0], 10) : 2000;
    const level = Math.floor(rand() * 100) + 1;
    const genderSeed = (month + nation).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const gender = genderSeed % 2 === 0 ? '남성' : '여성';
    const name = generateName(nation, gender === '남성' ? 'male' : 'female');
    const age = 20 + Math.floor(rand() * 15);
    const classType = WANDERER_CLASSES[Math.floor(rand() * WANDERER_CLASSES.length)];

    const person = {
        id: `inn_wanderer_${month}_${nation}`,
        name,
        age: String(age),
        birthYear: year - age,
        gender,
        race: '인간',
        nation,
        level,
        currentExp: 0,
        maxExp: level * 100,
        job: JobType.UNEMPLOYED,
        classType,
        firstClassName: classType,
        classTier: '1차',
        stats: generateCompanionStats(level),
        statPoints: 0,
        skills: [],
        equipment: {},
        affection: 20,
        loyalty: 50,
        isCustom: false,
        defaultVisualUrl: generateDefaultVisualUrl(name, nation, '인간', gender),
        metYear: year,
        personality: '방랑자',
        appearance: '여관 술집 한구석에서 모험의 열기를 간직한 채 술잔을 기울이는 방랑자.'
    } as unknown as Companion;
    // 명성은 레벨에 비례. 이름·초상화를 뽑은 뒤에 굴려야 같은 달의 인물이 바뀌지 않는다
    person.reputation = Math.floor(rand() * level * 20);
    // 여관 지도에 서 있던 모습 그대로 영입된다
    person.rpgSpriteKey = getWandererLook(name, gender, classType, nation).key;
    return person;
};

/** 주인공보다 레벨이나 명성이 높은 사람은 영입할 수 없다. 걸리는 것이 없으면 null */
export const getRecruitBlockReason = (character: Character, target: Companion): string | null => {
    const reasons: string[] = [];
    const myLevel = character.level || 1;
    const myFame = getPlayerFame(character);
    if ((target.level || 1) > myLevel) reasons.push(`레벨 ${target.level} (내 레벨 ${myLevel})`);
    if ((target.reputation || 0) > myFame) reasons.push(`명성 ${(target.reputation || 0).toLocaleString()} (내 명성 ${myFame.toLocaleString()})`);
    return reasons.length ? reasons.join(', ') : null;
};

/** 여관 맵에서 방랑 인물이 건네는 말 (직업에 맞는 한마디) */
export const getInnWandererGreeting = (w: Companion): string => {
    const lines: Record<string, string> = {
        '검사': '검 한 자루로 여기까지 떠돌았소. 술 한잔 사 주면 무용담이라도 들려주지.',
        '창술사': '창끝이 닿는 곳이 내 집이오. 마침 빈 잔이 하나 있는데… 한잔 어떻소?',
        '마법사': '마력이 술보다 먼저 바닥나는 밤이군. 같이 한잔하며 이야기나 나눕시다.',
        '궁수': '먼 곳을 보는 눈은 좋지만 외로움은 못 보겠더군. 한잔 같이 하겠소?',
        '도적': '쉿, 소문이 궁금하면 술부터 한잔 사시오. 그럼 이것저것 털어놓지.',
        '권사': '주먹으로 먹고사는 몸이라 술값이 늘 모자라오. 한잔 사 주면 신세 지겠소.',
        '버서커': '크하하, 좋은 때 왔군! 마시고 싸우고 웃는 게 내 낙이오. 한잔 받으시오!',
        '거너': '총은 돈이 들고 술도 돈이 들지. 한잔 사 주면 탄환 값보다 좋은 이야기를 주겠소.',
        '에너지술사': '기운이 흐트러지는 밤엔 술이 약이오. 마주 앉아 한잔하지 않겠소?'
    };
    const base = lines[w.classType || ''] || '여기까지 흘러온 길손이오. 마주 앉아 한잔하지 않겠소?';
    return `나는 ${w.name}, 떠돌이 ${w.classType || '모험가'}라 하오. ${base}`;
};
