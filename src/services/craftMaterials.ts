/**
 * 제작 재료: 여러 대륙의 전리품과 보스 전리품.
 * - 지역 재료: 서로 다른 대륙의 사냥터 전리품
 * - 보스 재료: 전설 제작에 필요한 보스의 전설 전리품
 * - 신화 재료: 신화 제작에 필요한 신화 보스의 신화 전리품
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
import { DETAILED_BOSSES } from '../bossMonsters';
import { EUROPE_BOSSES } from '../europeBossMonsters';
import { AMERICA_BOSSES } from '../americabossmonster';
import { ASIA_BOSSES } from '../asiabossmonster';
import { AFRICA_BOSSES } from '../africabossmonster';
import { FANTASY_BOSSES } from '../fantasybossmonster';
import { DIVINE_REALM_BOSSES } from '../divineRealmbossmonsters';
import { SEASONAL_BOSSES } from '../mythicbossmonsters';

export type SlotKind = 'region' | 'boss' | 'mythic';
export interface MaterialSlot { kind: SlotKind; min: ItemRarity; }

interface LootInfo { regions: Set<string>; boss: boolean; mythic: boolean; }

const RANK: Record<string, number> = {
    [ItemRarity.NORMAL]: 1, [ItemRarity.MAGIC]: 2, [ItemRarity.RARE]: 3, [ItemRarity.EPIC]: 4,
    [ItemRarity.UNIQUE]: 5, [ItemRarity.LEGENDARY]: 6, [ItemRarity.MYTHTIC]: 7
};
export const rarityRank = (r?: ItemRarity | string) => RANK[r as string] || 1;

let catalog: Map<string, LootInfo> | null = null;
const lootCatalog = (): Map<string, LootInfo> => {
    if (catalog) return catalog;
    const map = new Map<string, LootInfo>();
    const get = (name: string) => {
        let info = map.get(name);
        if (!info) { info = { regions: new Set(), boss: false, mythic: false }; map.set(name, info); }
        return info;
    };
    const fields: Array<[string, Record<string, any[]>]> = [
        ['아시아', ASIA_MONSTER_LOOT as any], ['유럽', EUROPE_MONSTER_LOOT as any], ['아메리카', AMERICA_MONSTER_LOOT as any],
        ['아프리카', AFRICA_MONSTER_LOOT as any], ['마계', MAGYE_MONSTER_LOOT as any], ['신계', DIVINE_MONSTER_LOOT as any],
        ['엘프령', ELF_MONSTER_LOOT as any], ['수인령', BEAST_MONSTER_LOOT as any], ['마족령', DEMON_MONSTER_LOOT as any]
    ];
    fields.forEach(([region, table]) => Object.values(table || {}).forEach(list => (list || []).forEach((e: any) => {
        const name = e?.item || e?.name;
        if (name) get(name).regions.add(region);
    })));
    const bosses = [DETAILED_BOSSES, EUROPE_BOSSES, AMERICA_BOSSES, ASIA_BOSSES, AFRICA_BOSSES, FANTASY_BOSSES, DIVINE_REALM_BOSSES, SEASONAL_BOSSES];
    const addBoss = (boss: any, mythic: boolean) => {
        const loot = boss?.detailedLoot;
        (Array.isArray(loot) ? loot : loot ? [loot] : []).forEach((e: any) => {
            const name = e?.name || e?.item;
            if (!name) return;
            const info = get(name);
            info.boss = true;
            if (mythic) info.mythic = true;
        });
    };
    bosses.forEach(source => Object.values(source as Record<string, any>).forEach((entry: any) => {
        // 계절 신화 보스는 바로, 지역 보스는 나라 > 도시 > 보스 순서로 담겨 있다
        if (source === (SEASONAL_BOSSES as any)) addBoss(entry, true);
        else Object.values(entry || {}).forEach(boss => addBoss(boss, false));
    }));
    catalog = map;
    return map;
};

const region = (min: ItemRarity, n: number): MaterialSlot[] => Array.from({ length: n }, () => ({ kind: 'region' as const, min }));

export const workshopSlots = (rarity: ItemRarity): MaterialSlot[] => {
    switch (rarity) {
        case ItemRarity.RARE: return region(ItemRarity.RARE, 2);
        case ItemRarity.EPIC: return region(ItemRarity.EPIC, 2);
        case ItemRarity.UNIQUE: return region(ItemRarity.UNIQUE, 3);
        case ItemRarity.LEGENDARY: return [{ kind: 'boss', min: ItemRarity.LEGENDARY }, ...region(ItemRarity.EPIC, 3)];
        case ItemRarity.MYTHTIC: return [{ kind: 'mythic', min: ItemRarity.MYTHTIC }, ...region(ItemRarity.UNIQUE, 3)];
        default: return [];
    }
};

export const potionSlots = (rarity: ItemRarity): MaterialSlot[] => {
    switch (rarity) {
        case ItemRarity.RARE: return region(ItemRarity.MAGIC, 1);
        case ItemRarity.EPIC: return region(ItemRarity.RARE, 2);
        case ItemRarity.UNIQUE: return region(ItemRarity.EPIC, 2);
        case ItemRarity.LEGENDARY: return [{ kind: 'boss', min: ItemRarity.LEGENDARY }, ...region(ItemRarity.EPIC, 2)];
        case ItemRarity.MYTHTIC: return [{ kind: 'mythic', min: ItemRarity.MYTHTIC }, ...region(ItemRarity.UNIQUE, 2)];
        default: return [];
    }
};

const GEAR = ['Weapon', 'SubWeapon', 'Head', 'Body', 'Feet', 'Hand', 'Accessory', 'Equipment'];
/** 제작소가 따로 개수를 정해 쓰는 재료 */
const RESERVED = new Set(['마력의 정수', '수인족의 가죽', '성역의 나뭇가지', '태초의 빛', '세계수의 정수', '신의 눈물 결정', '천상의 면류관 조각', '천사의 날개깃']);
const fits = (item: Item, slot: MaterialSlot): boolean => {
    if (RESERVED.has(item.name)) return false;
    const info = lootCatalog().get(item.name);
    if (!info || rarityRank(item.rarity) < rarityRank(slot.min)) return false;
    if (slot.kind === 'mythic') return info.mythic;
    // 신화 아이템이 전설 제작이나 지역 재료 칸에서 소모되지 않게 한다
    if (item.rarity === ItemRarity.MYTHTIC) return false;
    if (slot.kind === 'boss') return info.boss;
    return info.regions.size > 0;
};

/** 낮은 값부터: 재료·소모품, 낮은 등급, 강화하지 않은 것 */
const cost = (item: Item) => (GEAR.includes(item.type) ? 1000 : 0) + rarityRank(item.rarity) * 10 + (item.enhancement || 0) * 10000;

/** 잠금·즐겨찾기한 물건은 재료로 쓰지 않는다 */
export const candidatesFor = (inventory: Item[], slot: MaterialSlot): number[] =>
    inventory.map((item, i) => ({ item, i }))
        .filter(({ item }) => item && !item.locked && !item.favorite && fits(item, slot))
        .sort((a, b) => cost(a.item) - cost(b.item))
        .map(x => x.i);

export const regionsOf = (name: string): string[] => [...(lootCatalog().get(name)?.regions || [])];

export interface MaterialPlan {
    /** 칸마다 고른 인벤토리 위치 (없으면 null) */
    picks: (number | null)[];
    complete: boolean;
}

/**
 * 칸마다 넣을 재료를 정한다. 지역 재료는 서로 다른 대륙이어야 한다.
 * chosen 은 사용자가 직접 고른 인벤토리 위치. 강화한 장비는 직접 고를 때만 쓴다
 */
export const planMaterials = (inventory: Item[], slots: MaterialSlot[], chosen: (number | null)[] = [], left?: number[]): MaterialPlan => {
    const remain = left || inventory.map(item => item?.quantity || 1);
    const usedRegions = new Set<string>();
    const picks: (number | null)[] = slots.map(() => null);
    const take = (s: number, i: number): boolean => {
        if (remain[i] < 1) return false;
        if (slots[s].kind === 'region') {
            const free = regionsOf(inventory[i].name).find(r => !usedRegions.has(r));
            if (!free) return false;
            usedRegions.add(free);
        }
        remain[i] -= 1;
        picks[s] = i;
        return true;
    };
    slots.forEach((slot, s) => {
        const i = chosen[s];
        if (i != null && inventory[i] && candidatesFor(inventory, slot).includes(i)) take(s, i);
    });
    slots.forEach((slot, s) => {
        if (picks[s] != null) return;
        // 여러 대륙에 걸친 재료는 아껴 두고, 한 대륙뿐인 것부터
        const list = candidatesFor(inventory, slot).filter(i => !(inventory[i].enhancement || 0));
        if (slot.kind === 'region') list.sort((a, b) => cost(inventory[a]) - cost(inventory[b]) || regionsOf(inventory[a].name).length - regionsOf(inventory[b].name).length);
        list.some(i => take(s, i));
    });
    return { picks, complete: picks.every(p => p != null) };
};

/** 재료 여러 벌 (포션 대량 제작) */
export const planSets = (inventory: Item[], slots: MaterialSlot[], sets: number) => {
    const left = inventory.map(item => item?.quantity || 1);
    const used: number[] = [];
    const core: number[] = [];
    let complete = true;
    for (let n = 0; n < (slots.length ? sets : 0); n++) {
        const plan = planMaterials(inventory, slots, [], left);
        if (!plan.complete) complete = false;
        plan.picks.forEach((i, s) => { if (i != null) { used.push(i); if (slots[s].kind !== 'region') core.push(i); } });
    }
    return { used, core, complete };
};

/** 고른 재료를 인벤토리에서 뺀다 (묶음은 개수만 줄인다) */
export const consumeMaterials = (inventory: Item[], used: number[]): Item[] => {
    const count = new Map<number, number>();
    used.forEach(i => count.set(i, (count.get(i) || 0) + 1));
    return inventory.flatMap((item, i) => {
        const n = count.get(i);
        if (!n) return [item];
        const rest = (item.quantity || 1) - n;
        return rest > 0 ? [{ ...item, quantity: rest }] : [];
    });
};

/** 고른 재료 이름 묶음: "철갑 조각 ×2, 용의 비늘" */
export const materialNames = (inventory: Item[], used: number[]): string => {
    const count = new Map<string, number>();
    used.forEach(i => count.set(inventory[i].name, (count.get(inventory[i].name) || 0) + 1));
    return [...count].map(([name, n]) => n > 1 ? `${name} ×${n}` : name).join(', ');
};

export const slotLabel = (slot: MaterialSlot): string =>
    slot.kind === 'mythic' ? '신화 보스의 신화 전리품'
        : slot.kind === 'boss' ? '보스의 전설 전리품'
            : `${slot.min} 이상 지역 전리품`;

/** 포션은 5개마다 재료 한 벌 */
export const potionSets = (quantity: number) => Math.ceil(Math.max(1, quantity) / 5);

const STAT_KEYS = ['str', 'int', 'def', 'agi', 'wis', 'ctrl'] as const;
const statSum = (item: Item) => STAT_KEYS.reduce((sum, k) => sum + (Number((item.stats as any)?.[k]) || 0), 0);
/** 능력치가 없는 재료(광석·가죽 등)가 보태는 값 */
const FLAT: Record<number, number> = { 1: 2, 2: 4, 3: 10, 4: 24, 5: 50, 6: 100, 7: 250 };

/** 재료에서 물려받는 것. 보스·신화 재료는 그 능력치의 120%, 지역 재료는 50%가 제작품에 더해진다 */
export const materialBonus = (materials: Item[], slots: MaterialSlot[]) => {
    let power = 0;
    let core: Item | undefined;
    materials.forEach((item, i) => {
        if (slots[i]?.kind !== 'region') { core = item; power += Math.max(statSum(item) * 1.2, (FLAT[rarityRank(item.rarity)] || 0) * 4); }
        else power += Math.max(statSum(item) * 0.5, FLAT[rarityRank(item.rarity)] || 0);
    });
    const inherit: string[] = core ? (core as any).secondaryOptions || (core as any).options || [] : [];
    const count = core?.rarity === ItemRarity.MYTHTIC ? 3 : 2;
    return {
        power: Math.round(power),
        options: inherit.slice(0, count),
        elementalType: core?.elementalType,
        mythicOption: core?.mythicOption
    };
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
