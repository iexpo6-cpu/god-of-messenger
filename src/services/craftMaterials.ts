/**
 * 제작·강화·승급에 쓰는 지정 전리품과 제작법의 보장 옵션.
 * 재료를 바꾸려면 아래 표의 이름만 바꾸면 된다(전리품 이름과 똑같아야 한다).
 */
import { Item, ItemRarity, Stats } from '../types';
import { ASIA_MONSTER_LOOT } from '../asiamonsterfield';
import { EUROPE_MONSTER_LOOT } from '../europemonsterfield';
import { AMERICA_MONSTER_LOOT } from '../americamonsterfield';
import { AFRICA_MONSTER_LOOT } from '../africamonsterfield';
import { MAGYE_MONSTER_LOOT } from '../magyemonsterfield';
import { DIVINE_MONSTER_LOOT } from '../divinemonsterfield';
import { ELF_MONSTER_LOOT } from '../elfmonsterloot';
import { BEAST_MONSTER_LOOT } from '../beastmonsterloot';
import { DEMON_MONSTER_LOOT } from '../demonmonsterloot';
import { EUROPE_BOSSES } from '../europeBossMonsters';
import { AMERICA_BOSSES } from '../americabossmonster';
import { ASIA_BOSSES } from '../asiabossmonster';
import { AFRICA_BOSSES } from '../africabossmonster';
import { SEASONAL_BOSSES, SEASONAL_BOSS_CONFIG } from '../mythicbossmonsters';

export interface Material { name: string; count: number; }
type Group = 'Weapon' | 'SubWeapon' | 'Armor' | 'Accessory';

export interface GearRecipe {
    materials: string[];
    /** 반드시 붙는 옵션. {v} 는 등급별 수치 */
    options: string[];
}

const RANK: Record<string, number> = {
    [ItemRarity.NORMAL]: 1, [ItemRarity.MAGIC]: 2, [ItemRarity.RARE]: 3, [ItemRarity.EPIC]: 4,
    [ItemRarity.UNIQUE]: 5, [ItemRarity.LEGENDARY]: 6, [ItemRarity.MYTHTIC]: 7
};
export const rarityRank = (r?: ItemRarity | string) => RANK[r as string] || 1;

/** 보장 옵션의 기본 수치. 무작위 옵션 최고치보다 높다. 대장장이 숙련도가 여기에 곱해진다 */
const OPTION_VALUE: Record<number, number> = { 3: 18, 4: 28, 5: 40, 6: 70, 7: 150 };

const R = (materials: string[], options: string[]): GearRecipe => ({ materials, options });

const GEAR_RECIPES: Partial<Record<ItemRarity, Record<Group, GearRecipe>>> = {
    [ItemRarity.RARE]: {
        Weapon: R(['오니의 뿔', '서리 거인의 이빨'], ['물리 공격력 +{v}%', '치명타 확률 +{v}%']),
        SubWeapon: R(['바스테트의 조각상', '나가의 비늘'], ['마법 공격력 +{v}%', '상태이상 저항 +{v}%']),
        Armor: R(['번입의 가죽', '흑철석 결정'], ['물리 방어력 +{v}%', '마법 방어력 +{v}%']),
        Accessory: R(['아마존 비취 원석', '사막 장미'], ['골드 획득량 +{v}%', '경험치 획득량 +{v}%'])
    },
    [ItemRarity.EPIC]: {
        Weapon: R(['해태의 앞발톱', '코뿔소의 뿔', '드라큘라의 낡은 송곳니'], ['물리 공격력 +{v}%', '치명타 피해량 +{v}%']),
        SubWeapon: R(['오시리스의 유물', '디진의 램프 파편', '영혼의 촛대'], ['마법 공격력 +{v}%', '마법 명중률 +{v}%']),
        Armor: R(['베헤모스의 가죽 조각', '강철의 성벽 거인 파편', '황금 마스크 조관'], ['물리 방어력 +{v}%', '상태이상 저항 +{v}%']),
        Accessory: R(['산호의 심장', '황금 코끼리 조각상', '자유의 여신상 파편'], ['치명타 확률 +{v}%', '모든 속성 피해 +{v}%'])
    },
    [ItemRarity.UNIQUE]: {
        Weapon: R(['불가사리의 쇠조각', '에이리언 합금 조각', '심연의 흑철괴'], ['물리 공격력 +{v}%', '치명타 피해량 +{v}%', '모든 속성 피해 +{v}%']),
        SubWeapon: R(['옥황상제의 인장', '유니콘의 뿔 조각', '아즈텍 황금 달력'], ['마법 공격력 +{v}%', 'WIS +{v}%', '모든 속성 피해 +{v}%']),
        Armor: R(['백금 너겟', '루시모어의 바위 심장', '사자왕의 황금 갈기'], ['물리 방어력 +{v}%', '마법 방어력 +{v}%', '모든 속성 저항 +{v}%']),
        Accessory: R(['다이아몬드 원석', '정령의 눈물', '다빈치의 설계도 파편'], ['치명타 확률 +{v}%', '치명타 피해량 +{v}%', 'CTRL +{v}%'])
    },
    [ItemRarity.LEGENDARY]: {
        Weapon: R(['칸의 질풍 대도', '체르노보그의 심장 파편', '희망봉의 별 원석'], ['최종 능력치 +{v}%', '물리 공격력 +{v}%', '치명타 피해량 +{v}%']),
        SubWeapon: R(['아테나의 이지스', '케찰코아틀의 비늘', '체르노보그의 심장 파편'], ['최종 능력치 +{v}%', '마법 공격력 +{v}%', '모든 속성 피해 +{v}%']),
        Armor: R(['대장군의 붉은 망토', '케찰코아틀의 비늘', '희망봉의 별 원석'], ['최종 능력치 +{v}%', '물리 방어력 +{v}%', '모든 속성 저항 +{v}%']),
        Accessory: R(['궁니르의 눈', '엘 도라도의 황금 가루', '체르노보그의 심장 파편'], ['최종 능력치 +{v}%', '치명타 확률 +{v}%', '모든 속성 피해 +{v}%'])
    },
    [ItemRarity.MYTHTIC]: {
        Weapon: R(['환웅의 검', '7대 죄악의 인장', '불가사리의 쇠조각'], ['최종 능력치 +{v}%', '물리 공격력 +{v}%', '마법 공격력 +{v}%', '치명타 피해량 +{v}%']),
        SubWeapon: R(['성좌의 방패', '카오스의 잔영', '옥황상제의 인장'], ['최종 능력치 +{v}%', '마법 공격력 +{v}%', '모든 속성 피해 +{v}%', '모든 속성 저항 +{v}%']),
        Armor: R(['아르헨티움 아머', '7대 죄악의 인장', '사자왕의 황금 갈기'], ['최종 능력치 +{v}%', '물리 방어력 +{v}%', '마법 방어력 +{v}%', '모든 속성 저항 +{v}%']),
        Accessory: R(['라의 눈', '정령의 눈물', '다빈치의 설계도 파편'], ['최종 능력치 +{v}%', '치명타 피해량 +{v}%', '모든 속성 피해 +{v}%', 'CTRL +{v}%'])
    }
};

/** 포션·주문서: 회복(HP·MP·피로), 강화(버프·해제·복합), 도구(주문서·그물) */
const POTION_RECIPES: Partial<Record<ItemRarity, Record<'heal' | 'buff' | 'tool', string[]>>> = {
    [ItemRarity.RARE]: { heal: ['번입의 가죽'], buff: ['푸른 라피스 라줄리'], tool: ['마법공학 실리콘 칩'] },
    [ItemRarity.EPIC]: { heal: ['세계수 유그드라실의 가지', '태양룡의 비늘'], buff: ['기린의 비늘', '무지개 뱀의 비늘'], tool: ['잉카의 태양 석판', '켈피의 고삐'] },
    [ItemRarity.UNIQUE]: { heal: ['유니콘의 뿔 조각', '정령의 눈물'], buff: ['옥황상제의 인장', '마야의 흑요석 심장'], tool: ['어둠의 비기 서적', '빅 벤의 태엽'] },
    [ItemRarity.LEGENDARY]: { heal: ['위그드라실의 씨앗', '케찰코아틀의 비늘'], buff: ['심연의 흑진주', '희망봉의 별 원석'], tool: ['천문시계 태엽', '엘 도라도의 황금 가루'] },
    [ItemRarity.MYTHTIC]: { heal: ['절대 신의 영약', '유니콘의 뿔 조각'], buff: ['태초의 빛', '7대 죄악의 인장'], tool: ['종말의 파편', '카오스의 잔영'] }
};

/** 강화(+6부터)와 승급에 쓰는 전리품 */
const UPGRADE_LOOT: Partial<Record<ItemRarity, Record<'Weapon' | 'Armor' | 'Accessory', string>>> = {
    [ItemRarity.RARE]: { Weapon: '도깨비 방망이 조각', Armor: '두정갑 파편', Accessory: '용맥의 돌' },
    [ItemRarity.EPIC]: { Weapon: '마신의 부러진 뿔', Armor: '태양룡의 비늘', Accessory: '봉황의 깃털 조각' },
    [ItemRarity.UNIQUE]: { Weapon: '카오스의 잔영', Armor: '마야의 흑요석 심장', Accessory: '기사 작위 임명장' },
    [ItemRarity.LEGENDARY]: { Weapon: '체르노보그의 심장 파편', Armor: '케찰코아틀의 비늘', Accessory: '엘 도라도의 황금 가루' },
    [ItemRarity.MYTHTIC]: { Weapon: '희망봉의 별 원석', Armor: '케찰코아틀의 비늘', Accessory: '엘 도라도의 황금 가루' }
};

export const gearRecipe = (rarity: ItemRarity, category: string): GearRecipe | undefined =>
    GEAR_RECIPES[rarity]?.[category as Group];

export const gearMaterials = (rarity: ItemRarity, category: string): Material[] =>
    (gearRecipe(rarity, category)?.materials || []).map(name => ({ name, count: 1 }));

/** 포션은 5개마다 재료 한 벌 */
export const potionSets = (quantity: number) => Math.ceil(Math.max(1, quantity) / 5);

export const potionMaterials = (rarity: ItemRarity, category: string, quantity = 1): Material[] => {
    const group = ['HP', 'MP', 'FATIGUE'].includes(category) ? 'heal' : ['BUFF', 'CURE', 'MIX'].includes(category) ? 'buff' : 'tool';
    return (POTION_RECIPES[rarity]?.[group] || []).map(name => ({ name, count: potionSets(quantity) }));
};

const gearGroup = (type: string): 'Weapon' | 'Armor' | 'Accessory' =>
    type === 'Weapon' || type === 'SubWeapon' ? 'Weapon' : type === 'Accessory' ? 'Accessory' : 'Armor';

/** 현재 +N 장비를 한 번 더 강화할 때 드는 전리품 (+6부터, 5단계마다 하나씩 늘어남) */
export const enhanceMaterials = (item: Item): Material[] => {
    const target = (item.enhancement || 0) + 1;
    const name = UPGRADE_LOOT[item.rarity]?.[gearGroup(item.type)];
    return name && target >= 6 ? [{ name, count: 1 + Math.floor((target - 6) / 5) }] : [];
};

/** 다음 등급으로 승급할 때 드는 전리품 */
export const promoteMaterials = (item: Item, next: ItemRarity): Material[] => {
    const name = UPGRADE_LOOT[next]?.[gearGroup(item.type)];
    return name ? [{ name, count: 2 }] : [];
};

/** 잠금·즐겨찾기·강화한 물건은 재료로 쓰지 않는다 */
const usable = (item: Item, name: string) => Boolean(item && item.name === name && !item.locked && !item.favorite && !item.enhancement);

export const ownedCount = (inventory: Item[], name: string) =>
    inventory.reduce((sum, item) => sum + (usable(item, name) ? item.quantity || 1 : 0), 0);

/** 모자란 재료를 "이름 n개" 로 알려 준다 */
export const missingMaterials = (inventory: Item[], materials: Material[]): string[] =>
    materials.flatMap(m => {
        const short = m.count - ownedCount(inventory, m.name);
        return short > 0 ? [`${m.name} ${short}개`] : [];
    });

/** 재료를 뺀다. 앞쪽 칸이 비면 target(강화 중인 장비 위치)도 같이 당겨 준다 */
export const consumeMaterials = (inventory: Item[], materials: Material[], target = -1) => {
    const need = new Map(materials.map(m => [m.name, m.count]));
    const next: Item[] = [];
    const taken: Item[] = [];
    let nextTarget = target;
    inventory.forEach((item, i) => {
        const left = item ? need.get(item.name) || 0 : 0;
        if (!left || i === target || !usable(item, item.name)) { next.push(item); return; }
        const have = item.quantity || 1;
        const n = Math.min(left, have);
        need.set(item.name, left - n);
        taken.push({ ...item, quantity: n });
        if (have > n) next.push({ ...item, quantity: have - n });
        else if (i < target) nextTarget -= 1;
    });
    return { inventory: next, taken, target: nextTarget };
};

export const materialNames = (materials: Material[]): string =>
    materials.map(m => m.count > 1 ? `${m.name} ×${m.count}` : m.name).join(', ');

interface Source { where: string; boss: boolean; }
let sources: Map<string, Source[]> | null = null;
const sourceMap = (): Map<string, Source[]> => {
    if (sources) return sources;
    const map = new Map<string, Source[]>();
    const add = (name: string, source: Source) => {
        const list = map.get(name) || [];
        if (!list.some(s => s.where === source.where)) list.push(source);
        map.set(name, list);
    };
    [ASIA_MONSTER_LOOT, EUROPE_MONSTER_LOOT, AMERICA_MONSTER_LOOT, AFRICA_MONSTER_LOOT, MAGYE_MONSTER_LOOT, DIVINE_MONSTER_LOOT, ELF_MONSTER_LOOT, BEAST_MONSTER_LOOT, DEMON_MONSTER_LOOT]
        .forEach((table: any) => Object.entries(table as Record<string, any[]>).forEach(([nation, list]) => list.forEach(e => {
            const by: string[] = e.droppedBy || [];
            add(e.item || e.name, { boss: false, where: `${nation} ${by.length ? by.slice(0, 2).join('·') : '사냥터 몬스터'}` });
        })));
    [EUROPE_BOSSES, AMERICA_BOSSES, ASIA_BOSSES, AFRICA_BOSSES].forEach((source: any) =>
        Object.entries(source as Record<string, any>).forEach(([nation, cities]) => Object.entries(cities as Record<string, any>).forEach(([city, boss]) =>
            ([] as any[]).concat((boss as any).detailedLoot || []).forEach(e => add(e.name || e.item, { boss: true, where: `${nation} ${city} 보스 ${(boss as any).name}` })))));
    const months = new Map<string, string>();
    Object.entries(SEASONAL_BOSS_CONFIG).forEach(([month, list]) => (list as any[]).forEach(c => {
        if (!months.has(c.bossKey)) months.set(c.bossKey, `${month}월 ${c.nation}`);
    }));
    Object.entries(SEASONAL_BOSSES as Record<string, any>).forEach(([key, boss]) =>
        ([] as any[]).concat(boss.detailedLoot || []).forEach(e => add(e.name, { boss: true, where: `${months.get(key) || '계절'} 신화 보스 ${boss.name}` })));
    sources = map;
    return map;
};

export const sourceOf = (name: string): string =>
    (sourceMap().get(name) || []).slice(0, 2).map(s => s.where).join(' / ') || '';

/** 지정 재료가 모두 실제 전리품에 있는지 (점검용) */
export const unknownMaterials = (): string[] => {
    const names = [
        ...Object.values(GEAR_RECIPES).flatMap(g => Object.values(g!).flatMap(r => r.materials)),
        ...Object.values(POTION_RECIPES).flatMap(g => Object.values(g!).flat()),
        ...Object.values(UPGRADE_LOOT).flatMap(g => Object.values(g!))
    ];
    return [...new Set(names)].filter(n => !sourceMap().has(n));
};

/** 실패하면 보스·신화 전리품은 돌려받는다 */
export const isBossLoot = (name: string) => (sourceMap().get(name) || []).some(s => s.boss);

const STAT_KEYS = ['str', 'int', 'def', 'agi', 'wis', 'ctrl'] as const;
const statSum = (item: Item) => STAT_KEYS.reduce((sum, k) => sum + (Number((item.stats as any)?.[k]) || 0), 0);
/** 능력치가 없는 재료(광석·가죽 등)가 보태는 값 */
const FLAT: Record<number, number> = { 1: 2, 2: 4, 3: 10, 4: 24, 5: 50, 6: 100, 7: 250 };

/** 재료에서 물려받는 것. 보스·신화 전리품은 옵션까지 계승한다 */
export const materialBonus = (materials: Item[]) => {
    let power = 0;
    let core: Item | undefined;
    materials.forEach(item => {
        const flat = FLAT[rarityRank(item.rarity)] || 0;
        if (isBossLoot(item.name)) {
            if (!core || rarityRank(item.rarity) > rarityRank(core.rarity)) core = item;
            power += Math.max(statSum(item) * 1.2, flat * 4);
        } else power += Math.max(statSum(item) * 0.5, flat) * (item.quantity || 1);
    });
    const inherit: string[] = core ? (core as any).secondaryOptions || (core as any).options || [] : [];
    const count = core?.rarity === ItemRarity.MYTHTIC ? 4 : 3;
    return {
        power: Math.round(power),
        options: inherit.slice(0, count),
        elementalType: core?.elementalType,
        mythicOption: core?.mythicOption
    };
};

/** 제작법의 보장 옵션 */
export const recipeOptions = (rarity: ItemRarity, category: string): string[] => {
    const value = OPTION_VALUE[rarityRank(rarity)];
    return (gearRecipe(rarity, category)?.options || []).map(o => o.replace('{v}', String(value)));
};

const optionKey = (option: string) => option.replace(/[+\-]?\s*\d+(\.\d+)?\s*%?.*$/, '').trim() + (option.includes('%') ? '%' : '');

/** 보장 옵션을 먼저 넣고, 남는 칸만 무작위 옵션으로 채운다 */
export const mergeOptions = (fixed: string[], random: string[], count: number): string[] => {
    const used = new Set(fixed.map(optionKey));
    const rest = random.filter(o => !used.has(optionKey(o))).slice(0, Math.max(0, count - fixed.length));
    return [...fixed, ...rest];
};

/** 등급별 제작 기본 수치. 같은 등급의 사냥 전리품보다 조금 낫게 잡는다 */
const CRAFT_BASE: Record<number, number> = { 1: 8, 2: 20, 3: 40, 4: 80, 5: 150, 6: 350, 7: 1500 };

/**
 * 제작품 능력치: 등급 기본값에 대장장이 숙련(레벨당 +2%)을 곱하고 재료의 힘을 장비 종류에 맞게 나눠 더한다.
 * shape 는 어떤 능력치가 붙는 장비인지만 알려 준다
 */
export const craftedStats = (shape: Partial<Stats>, category: string, rarity: ItemRarity, smithLevel: number, power: number): Partial<Stats> => {
    const value = Math.round(CRAFT_BASE[rarityRank(rarity)] * (1 + Math.min(100, Math.max(0, smithLevel)) * 0.02));
    const keys = Object.keys(shape).filter(k => k !== 'hp');
    const main = keys[0] || 'str';
    const stats: any = {};
    keys.forEach(k => { stats[k] = Math.round(value / keys.length); });
    if ((shape as any).hp) stats.hp = value * 10;
    const profile: Array<[string, number]> = category === 'Armor'
        ? [['def', 0.6], ['wis', 0.25], ['agi', 0.15]]
        : category === 'Accessory'
            ? [[main, 0.45], ['wis', 0.3], ['ctrl', 0.25]]
            : [[main, 0.55], [main === 'str' ? 'agi' : 'ctrl', 0.3], ['def', 0.15]];
    const sub = profile.find(([k]) => k !== main)![0];
    stats[sub] = (stats[sub] || 0) + Math.round(value * 0.6);
    profile.forEach(([k, share]) => {
        const add = Math.round(power * share);
        if (add > 0) stats[k] = (stats[k] || 0) + add;
    });
    return stats;
};
