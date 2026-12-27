/**
 * 전리품을 누가 어디서 떨어뜨리는지 모아 준다.
 * 사냥터 전리품은 지역 표에서, 보스 전리품은 보스 정의에서 읽는다.
 */
import { ASIA_MONSTER_LOOT } from '../asiamonsterfield';
import { EUROPE_MONSTER_LOOT } from '../europemonsterfield';
import { AMERICA_MONSTER_LOOT } from '../americamonsterfield';
import { AFRICA_MONSTER_LOOT } from '../africamonsterfield';
import { MAGYE_MONSTER_LOOT } from '../magyemonsterfield';
import { DIVINE_MONSTER_LOOT } from '../divinemonsterfield';
import { ELF_MONSTER_LOOT } from '../elfmonsterloot';
import { BEAST_MONSTER_LOOT } from '../beastmonsterloot';
import { DEMON_MONSTER_LOOT } from '../demonmonsterloot';
import { COMMON_LOOT_TABLES } from '../monsterLootTable';
import { DETAILED_BOSSES } from '../bossMonsters';
import { EUROPE_BOSSES } from '../europeBossMonsters';
import { AMERICA_BOSSES } from '../americabossmonster';
import { ASIA_BOSSES } from '../asiabossmonster';
import { AFRICA_BOSSES } from '../africabossmonster';
import { FANTASY_BOSSES } from '../fantasybossmonster';
import { DIVINE_REALM_BOSSES } from '../divineRealmbossmonsters';
import { SEASONAL_BOSSES, SEASONAL_BOSS_CONFIG } from '../mythicbossmonsters';
import { INSTANT_DUNGEON_BOSS_TEMPLATES } from '../data/instantDungeonBoss';

export interface LootSource {
    kind: 'monster' | 'boss' | 'mythic';
    /** 나라(여럿이면 ·로 묶음) 또는 "몇 월 나라" */
    where: string;
    who: string;
    /** 필요한 적 레벨 */
    minLvl?: number;
}

let cache: Map<string, LootSource[]> | null = null;

const build = (): Map<string, LootSource[]> => {
    if (cache) return cache;
    // 같은 몬스터가 여러 나라에 나오면 한 줄로 묶는다
    const monsters = new Map<string, Map<string, { nations: string[]; minLvl?: number }>>();
    const others = new Map<string, LootSource[]>();
    const addMonster = (name: string, who: string, nation: string, minLvl?: number) => {
        const byWho = monsters.get(name) || new Map();
        const entry = byWho.get(who) || { nations: [], minLvl };
        if (nation && !entry.nations.includes(nation)) entry.nations.push(nation);
        byWho.set(who, entry);
        monsters.set(name, byWho);
    };
    const addOther = (name: string, source: LootSource) => {
        const list = others.get(name) || [];
        if (!list.some(s => s.who === source.who && s.where === source.where)) list.push(source);
        others.set(name, list);
    };

    [ASIA_MONSTER_LOOT, EUROPE_MONSTER_LOOT, AMERICA_MONSTER_LOOT, AFRICA_MONSTER_LOOT, MAGYE_MONSTER_LOOT, DIVINE_MONSTER_LOOT, ELF_MONSTER_LOOT, BEAST_MONSTER_LOOT, DEMON_MONSTER_LOOT]
        .forEach((table: any) => Object.entries(table as Record<string, any[]>).forEach(([nation, list]) => list.forEach(e => {
            const name = e.item || e.name;
            if (name) addMonster(name, (e.droppedBy || []).join(', ') || '사냥터 몬스터 전부', nation, e.minLvl);
        })));

    const commonLabels: Record<string, string> = { generic: '모든 지역의 몬스터', boss: '모든 보스', beast: '야수 계열 몬스터', undead: '언데드 계열 몬스터', slime: '슬라임 계열 몬스터' };
    Object.entries(COMMON_LOOT_TABLES).forEach(([key, list]) => (list || []).forEach((e: any) =>
        addMonster(e.item || e.name, commonLabels[key] || key, '', e.minLvl)));

    const lootOf = (boss: any): any[] => ([] as any[]).concat(boss?.detailedLoot || []);
    [DETAILED_BOSSES, EUROPE_BOSSES, AMERICA_BOSSES, ASIA_BOSSES, AFRICA_BOSSES, FANTASY_BOSSES, DIVINE_REALM_BOSSES].forEach((source: any) =>
        Object.entries(source as Record<string, any>).forEach(([nation, cities]) => Object.entries((cities || {}) as Record<string, any>).forEach(([city, boss]) =>
            lootOf(boss).forEach(e => addOther(e.name || e.item, { kind: 'boss', where: `${nation} ${city}`, who: (boss as any).name })))));

    const months = new Map<string, string[]>();
    Object.entries(SEASONAL_BOSS_CONFIG).forEach(([month, list]) => (list as any[]).forEach(c =>
        months.set(c.bossKey, [...(months.get(c.bossKey) || []), `${month}월 ${c.nation}`])));
    Object.entries(SEASONAL_BOSSES as Record<string, any>).forEach(([key, boss]) => {
        const where = months.get(key);
        // 등장 일정이 없는 보스는 얻을 수 없으므로 빼 둔다
        if (where) lootOf(boss).forEach(e => addOther(e.name || e.item, { kind: 'mythic', where: where.join(', '), who: boss.name }));
    });

    INSTANT_DUNGEON_BOSS_TEMPLATES.forEach((boss: any) => (boss.dropTable || []).forEach((e: any) =>
        addOther(e.name, { kind: 'boss', where: '인스턴트 던전', who: boss.name })));

    const map = new Map<string, LootSource[]>();
    new Set([...monsters.keys(), ...others.keys()]).forEach(name => {
        const fields: LootSource[] = [...(monsters.get(name) || new Map())].map(([who, v]) => ({ kind: 'monster', where: v.nations.length > 4 ? `${v.nations.slice(0, 3).join('·')} 외 ${v.nations.length - 3}곳` : v.nations.join('·'), who, minLvl: v.minLvl }));
        map.set(name, [...(others.get(name) || []), ...fields]);
    });
    cache = map;
    return map;
};

/** 이름이 똑같은 것이 없으면, 수식어가 앞에 붙은 이름으로 보고 뒷부분이 같은 전리품을 찾는다 */
export const lootSourcesOf = (itemName: string): LootSource[] => {
    const map = build();
    const exact = map.get(itemName);
    if (exact) return exact;
    const base = [...map.keys()].filter(key => itemName?.endsWith(' ' + key)).sort((a, b) => b.length - a.length)[0];
    return base ? map.get(base)! : [];
};
