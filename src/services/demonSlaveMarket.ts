/**
 * 마인 제국 노예 시장: 명단 생성과 구매. 감옥 화면(SlaveMarketCanvas)과 마인 도시 창(DemonCityModal)이 함께 쓴다.
 */
import { CHARACTER_PRESETS } from '../appearance';
import { MAX_PARTY_SIZE, NATION_NAMES } from '../constants';
import { Character, ClassTier, Companion, JobType } from '../types';
import { assignRandomCombatStyle, generateCompanionStats, generateName } from '../utils';

/** 감방 8칸에 채우는 인원 */
export const DEMON_SLAVE_STOCK = 12;
export const DEMON_SLAVE_REQUIRED_REPUTATION = 50;

const RACES = ['인간', '인간', '수인', '엘프', '마인'];
const RACE_NATION: Record<string, string> = { 엘프: '미르탈 숲연합', 마인: '네크로디움 제국', 수인: '레오니스 투기국' };
const RACE_PRESET: Record<string, string> = { 엘프: '엘프', 마인: '마계', 수인: '수인', 인간: '오세아니아' };

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

export const getDemonSlavePrice = (slave: Companion): number => (slave as any).purchasePrice || 20000;

export const generateDemonSlaveList = (count: number = DEMON_SLAVE_STOCK): Companion[] =>
    Array.from({ length: count }, (_, i) => {
        const level = Math.floor(Math.random() * 29) + 1;
        const race = pick(RACES);
        const gender = pick(['남성', '여성']);
        const nation = race === '인간' ? pick(NATION_NAMES) : RACE_NATION[race] || '없음';
        const presets = (CHARACTER_PRESETS as any)[RACE_PRESET[race]] || (CHARACTER_PRESETS as any)['기타'];
        // 초상화 이름표가 '남성/여성', '남자/여자', '수컷/암컷'으로 제각각이라 여성 낱말로 가른다
        const sameGender = presets.filter((p: any) => /여|암컷/.test(p.label) === (gender === '여성'));
        const preset = pick<any>(sameGender.length > 0 ? sameGender : presets);

        const raw = generateCompanionStats(level);
        const weak = (v: number | undefined, min: number) => Math.max(min, Math.floor((v || min) * 0.8));
        return {
            id: `slave_market_${i}_${Math.random().toString(36).substring(2, 9)}`,
            name: generateName(nation, gender === '남성' ? 'male' : 'female'),
            age: `${15 + Math.floor(Math.random() * 15)}세`,
            gender,
            race,
            nation,
            appearance: `${race} 종족의 노예입니다. 쇠사슬에 묶여 있습니다.`,
            personality: '위축됨',
            classType: '노예',
            job: JobType.SLAVE,
            level,
            currentExp: 0,
            maxExp: level * 100,
            statPoints: 0,
            classTier: ClassTier.NONE,
            stats: {
                hp: weak(raw.hp, 50),
                maxHp: weak(raw.maxHp || raw.hp, 50),
                mp: weak(raw.mp, 20),
                maxMp: weak(raw.maxMp || raw.mp, 20),
                str: weak(raw.str, 1),
                int: weak(raw.int, 1),
                wis: weak(raw.wis, 1),
                def: weak(raw.def, 1),
                agi: weak(raw.agi, 1),
                ctrl: weak(raw.ctrl, 1)
            },
            skills: [],
            equipment: {},
            inventory: [],
            affection: 0,
            loyalty: 10,
            purchasePrice: level * 5000 + 20000,
            visualUrl: preset?.url
        } as any as Companion;
    });

export type BuyDemonSlaveResult =
    | { ok: true; character: Character; price: number }
    | { ok: false; reason: string };

/** 파티에 자리가 있으면 파티로, 없으면 기지 대기 인원으로 들인다 */
export const buyDemonSlave = (character: Character, slave: Companion): BuyDemonSlaveResult => {
    const price = getDemonSlavePrice(slave);
    if (character.money < price) return { ok: false, reason: '골드가 부족합니다.' };

    const partyFull = character.companions.length >= MAX_PARTY_SIZE;
    const baseCapacity = (character.base?.facilityLevels?.['housing'] || 1) * 20 + 20;
    if (partyFull && (character.inactiveCompanions?.length || 0) >= baseCapacity) {
        return { ok: false, reason: '파티와 기지가 모두 가득 찼습니다.' };
    }

    const bought = assignRandomCombatStyle(slave, true, true);
    const next: Character = {
        ...character,
        money: character.money - price,
        infamy: (character.infamy || 0) + 5,
        companions: partyFull ? character.companions : [...character.companions, bought],
        inactiveCompanions: partyFull ? [...(character.inactiveCompanions || []), bought] : character.inactiveCompanions,
        availableDemonSlaves: (character.availableDemonSlaves || []).filter(s => s.id !== slave.id)
    };
    return { ok: true, character: next, price };
};
