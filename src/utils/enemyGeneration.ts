/**
 * 적(몬스터·인간형) 생성, 전리품 생성, 기본 외형 이미지, 동료 능력치 생성.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Stats, Enemy, ClassTier, Skill, SkillType, Character, Item, ItemRarity, WeaponType } from '../types';
import { BASE_MONSTERS, MONSTER_PREFIXES, SHINRYOKU_TYPES_LIST, NATION_NAMES, HUMANOID_CLASSES, ENEMY_SKILL_POOL, WORLD_GEOGRAPHY } from '../constants';
import { getMonsterInfo } from '../monsterfield';
import { DIVINE_MONSTER_IMAGE_MAP } from '../divinemonsterfield';
import { DIVINE_MONSTER_LOOT } from '../divinemonsterloot';
import { getDropRateMultiplier } from './rewardMultipliers';
import { processBossDetailedLoot, ensureBossLootProcessed } from '../services/bossLootBoostService';
import { findItemDataInWorldTables, getChanceByRarity, WORLD_LOOT_TABLES } from '../monsterLootTable';
import { extractElementalType } from './itemOptionsAndLocalGen';
import { getWeaponTypeFromItem } from './weaponRequirements';
import { CHARACTER_PRESETS } from '../appearance';

export const generateEnemyStats = (level: number, type: 'normal' | 'elite' | 'boss' = 'normal'): Stats => {
    
    const lvl = level || 1;
    let tierMultiplier = 1;
    if (lvl > 10000) tierMultiplier = 250;
    else if (lvl > 8500) tierMultiplier = 200;
    else if (lvl > 7000) tierMultiplier = 150;
    else if (lvl > 6000) tierMultiplier = 120;
    else if (lvl > 5000) tierMultiplier = 100;
    else if (lvl > 3000) tierMultiplier = 90;
    else if (lvl > 2500) tierMultiplier = 80;
    else if (lvl > 1500) tierMultiplier = 65;
    else if (lvl > 1000) tierMultiplier = 60;
    else if (lvl > 850) tierMultiplier = 55;
    else if (lvl > 700) tierMultiplier = 50;
    else if (lvl > 650) tierMultiplier = 45;
    else if (lvl > 600) tierMultiplier = 40;
    else if (lvl > 550) tierMultiplier = 35;
    else if (lvl > 500) tierMultiplier = 30;
    else if (lvl > 480) tierMultiplier = 25;
    else if (lvl > 450) tierMultiplier = 20;
    else if (lvl > 420) tierMultiplier = 19;
    else if (lvl > 400) tierMultiplier = 17.5;
    else if (lvl > 350) tierMultiplier = 15;
    else if (lvl > 300) tierMultiplier = 13;
    else if (lvl > 250) tierMultiplier = 11;
    else if (lvl > 200) tierMultiplier = 10;
    else if (lvl > 175) tierMultiplier = 9;
    else if (lvl > 150) tierMultiplier = 8;
    else if (lvl > 125) tierMultiplier = 7;
    else if (lvl > 100) tierMultiplier = 6.5;
    else if (lvl > 80) tierMultiplier = 6;
    else if (lvl > 60) tierMultiplier = 5.5;
    else if (lvl > 50) tierMultiplier = 5;
    else if (lvl > 40) tierMultiplier = 4;
    else if (lvl > 30) tierMultiplier = 3;
    else if (lvl > 20) tierMultiplier = 2;
    else if (lvl > 10) tierMultiplier = 1.5;

    let typeMultiplier = 1;
    if (type === 'elite') typeMultiplier = 2;
    if (type === 'boss') typeMultiplier = 4;

    const statMultiplier = (Math.floor(Math.random() * 5) + 10) * typeMultiplier; 
    const totalStatPoints = lvl * (statMultiplier*tierMultiplier/2);
  
    const statsArray = [0, 0, 0, 0, 0, 0]; 
    for (let i = 0; i < totalStatPoints; i++) {
        const rnd = Math.floor(Math.random() * 6);
        statsArray[rnd]++;
    }
    
    const str = Math.max(1, statsArray[0]);
    const int = Math.max(1, statsArray[1]);
    const wis = Math.max(1, statsArray[2]);
    const def = Math.max(1, statsArray[3]);
    const agi = Math.max(1, statsArray[4]);
    const ctrl = Math.max(1, statsArray[5]);

   
    const hpMultiplier = Math.floor(Math.random() * 10) + 20;
    const baseHp = 4*(lvl * hpMultiplier) + (totalStatPoints * 2);
    let calculatedHp = Math.floor(baseHp * tierMultiplier);
    
    // 저렙구간 몬스터의 HP수치 보정 (레벨 100 미만일 때 부드럽게 스케일링하여 초반 전투 피로도 감소)
    if (lvl < 100) {
        const lowLevelScale = 0.3 + 0.4 * (lvl / 100);
        calculatedHp = Math.floor(calculatedHp * lowLevelScale);
    }
    // 갓 시작한 캐릭터는 한 번에 몇 점밖에 못 깎는다: 10레벨까지는 HP 절반, 20레벨까지 서서히 원래대로
    if (lvl < 20) {
        calculatedHp = Math.floor(calculatedHp * (0.5 + 0.5 * Math.max(0, lvl - 10) / 10));
    }

    const calculatedMp = lvl * 20;

    return {
        hp: calculatedHp,
        maxHp: calculatedHp,
        mp: calculatedMp,
        maxMp: calculatedMp,
        str,
        int,
        wis,
        def,
        agi,
        ctrl
    };
};

export const generateProceduralEnemy = (playerLevel: number, monsterName?: string): Enemy => {
    let baseMonster = BASE_MONSTERS.find(m => m.name === monsterName);
    if (!baseMonster) {
        // 전투용 몬스터만 필터링하여 무작위로 선택 (가축 제외)
        const combatMonsters = BASE_MONSTERS.filter(m => m.shinryokuType !== "가축");
        baseMonster = combatMonsters.length > 0 
            ? combatMonsters[Math.floor(Math.random() * combatMonsters.length)]
            : BASE_MONSTERS[0];
    }
    
    const prefix = MONSTER_PREFIXES[Math.floor(Math.random() * MONSTER_PREFIXES.length)];
    const level = Math.max(1,playerLevel);
    const baseStats = generateEnemyStats(level);
    
    if (prefix.statMod.all) {
        Object.keys(baseStats).forEach(k => {
            if (k !== 'hp' && k !== 'maxHp' && k !== 'mp' && k !== 'maxMp') {
                baseStats[k as keyof Stats] = Math.floor(baseStats[k as keyof Stats] * prefix.statMod.all!);
            }
        });
    } else {
        if (prefix.statMod.str) baseStats.str = Math.floor(baseStats.str * prefix.statMod.str);
        if (prefix.statMod.int) baseStats.int = Math.floor(baseStats.int * prefix.statMod.int);
        if (prefix.statMod.wis) baseStats.wis = Math.floor(baseStats.wis * prefix.statMod.wis);
        if (prefix.statMod.def) baseStats.def = Math.floor(baseStats.def * prefix.statMod.def);
        if (prefix.statMod.agi) baseStats.agi = Math.floor(baseStats.agi * prefix.statMod.agi);
        if (prefix.statMod.ctrl) baseStats.ctrl = Math.floor(baseStats.ctrl * prefix.statMod.ctrl);
    }

    baseStats.maxHp = Math.floor(baseStats.maxHp * prefix.hpMod);
    baseStats.hp = baseStats.maxHp;
    if (prefix.statMod.mp) {
        baseStats.maxMp = Math.floor(baseStats.maxMp * prefix.statMod.mp);
        baseStats.mp = baseStats.maxMp;
    }

    const finalName = monsterName || baseMonster.name || "슬라임";
    const monsterInfo = getMonsterInfo(finalName);
    let type = monsterInfo.shinryokuType || baseMonster.shinryokuType || SHINRYOKU_TYPES_LIST[Math.floor(Math.random() * SHINRYOKU_TYPES_LIST.length)];
    if (type === "가축") {
        type = monsterInfo.shinryokuType || SHINRYOKU_TYPES_LIST[Math.floor(Math.random() * SHINRYOKU_TYPES_LIST.length)];
    }

    // divine 몬스터 체력 10배 적용
    const isDivineMonster = Boolean(
        (typeof DIVINE_MONSTER_IMAGE_MAP !== 'undefined' && DIVINE_MONSTER_IMAGE_MAP[finalName]) ||
        (typeof DIVINE_MONSTER_LOOT !== 'undefined' && DIVINE_MONSTER_LOOT[finalName]) ||
        finalName.includes("신성") || finalName.includes("성소") || finalName.includes("디바인") ||
        finalName.includes("Divine") || finalName.includes("천사") || finalName.includes("메타트론") ||
        finalName.includes("엘라핌") || finalName.includes("성휘") || finalName.includes("신수")
    );

    if (isDivineMonster) {
        baseStats.maxHp = Math.floor(baseStats.maxHp * 10);
        baseStats.hp = baseStats.maxHp;
    }

    return {
        name: `${finalName}`,
        level: level,
        hp: baseStats.hp,
        maxHp: baseStats.maxHp,
        stats: baseStats,
        statusEffects: [],
        shinryokuType: type,
        description: `${finalName}입니다.`,
        skills: baseMonster.skills || [],
        visualUrl: monsterInfo.visualUrl
    };
};



export const generateHumanoidEnemy = (playerLevel: number): Enemy => {
    const races = ["인간", "엘프", "수인", "드워프", "마인"];
    const race = races[Math.floor(Math.random() * races.length)];
    const nationKeys = Object.keys(NATION_NAMES);
    const nation = nationKeys[Math.floor(Math.random() * nationKeys.length)];
    const nameList = NATION_NAMES[nation] || NATION_NAMES["대한민국"];
    const name = nameList[Math.floor(Math.random() * nameList.length)];
    const level = Math.max(1, playerLevel + Math.floor(Math.random() * 4) - 1);
    const stats = generateEnemyStats(level);
    const type = SHINRYOKU_TYPES_LIST[Math.floor(Math.random() * SHINRYOKU_TYPES_LIST.length)];
    
    let tier = ClassTier.FIRST;
    let tierIdx = 0;
    if (level >= 30) { tier = ClassTier.FIRST; tierIdx = 0; }
    if (level >= 100) { tier = ClassTier.SECOND; tierIdx = 1; }
    if (level >= 200) { tier = ClassTier.LAST; tierIdx = 2; }
    if (level >= 500) { tier = ClassTier.FINAL; tierIdx = 3; }

    const classOptions = HUMANOID_CLASSES[type] || HUMANOID_CLASSES['무기강화계'];
    const classIdx = Math.min(classOptions.length - 1, tierIdx);
    const className = classOptions[classIdx];

    const skillPool = [...(ENEMY_SKILL_POOL[type] || []), ...(ENEMY_SKILL_POOL['일반'] || [])];
    const numSkills = Math.floor(level / 20) + 1;
    const skills: Skill[] = [];
    
    for (let i = 0; i < numSkills; i++) {
        if (skillPool.length === 0) break;
        const sIdx = Math.floor(Math.random() * skillPool.length);
        const s = skillPool[sIdx];
        skills.push({
            name: s.name!,
            description: s.description || "강력한 공격",
            type: s.type || SkillType.PHYSICAL,
            tier: tier, 
            mpCost: s.mpCost || 10,
            level: Math.floor(level / 10) + 1,
            maxLevel: 10,
            currentMastery: 0,
            effectFormula: s.effectFormula || "STR*1.5",
            powerRatio: s.powerRatio || 100,
            targetType: s.targetType || 'single'
        });
    }

    return {
        name: `${race} ${className} ${name}`,
        level: level,
        hp: stats.hp,
        maxHp: stats.maxHp,
        stats: stats,
        statusEffects: [],
        shinryokuType: type,
        description: `${nation} 출신의 ${race} ${className}입니다.`,
        skills: skills,
    };
};

export const generateLoot = (enemy: Enemy, nation?: string, character?: Character): Item[] => {
    const drops: Item[] = [];
    const droppedNames = new Set<string>();
    
    const dropMultiplier = getDropRateMultiplier(character);
    
    // [MODIFIED] 보스 등의 고유/부스트된 전리품 정보(detailedLoot)가 있는 경우, 명시된 확률(chance) 또는 등급별 확률에 따라 롤링
    const isBossEnemy =
        Boolean((enemy as any).isBoss) ||
        Boolean(enemy.id && (enemy.id.startsWith('boss_') || enemy.id.startsWith('instant_'))) ||
        (enemy.name || '').includes('[BOSS]');

    if (enemy.detailedLoot) {
        const loots = (Array.isArray(enemy.detailedLoot) ? enemy.detailedLoot : [enemy.detailedLoot]).filter(Boolean) as Item[];
        const pushDetailed = (item: Item) => {
            try {
                const processedItem = processBossDetailedLoot(item, findItemDataInWorldTables);
                drops.push(processedItem);
                droppedNames.add(processedItem.name);
            } catch (e) {
                drops.push({ ...item });
                droppedNames.add(item.name);
            }
        };
        const chanceOf = (item: Item) => (typeof (item as any).chance === 'number' ? (item as any).chance : getChanceByRarity(item.rarity));
        loots.forEach(item => {
            if (Math.random() <= chanceOf(item) * dropMultiplier) pushDetailed(item);
        });
    }

    // 보스는 노말·매직 등급 장비(잡템)를 떨어뜨리지 않는다 (재료·소모품은 그대로)
    const GEAR_TYPES = ['Equipment', 'Weapon', 'SubWeapon', 'Head', 'Body', 'Feet', 'Hand', 'Accessory'];
    const isBossJunkGear = (entry: any) =>
        isBossEnemy &&
        GEAR_TYPES.includes(entry.type) &&
        (!entry.rarity || entry.rarity === ItemRarity.NORMAL || entry.rarity === ItemRarity.MAGIC);

    let foundPrimaryLoot = false;
    const lowerName = (enemy.name || "").toLowerCase();
    const enemyId = enemy.id; // ✅ Enemy에 고유 ID가 있다고 가정
    
    const hasDetailedLoot = Boolean(enemy.detailedLoot && (Array.isArray(enemy.detailedLoot) ? enemy.detailedLoot.length > 0 : true));
    if (nation && WORLD_LOOT_TABLES[nation]) {
        const regionalTable = WORLD_LOOT_TABLES[nation];
        regionalTable.forEach((entry: any) => {
            if (isBossJunkGear(entry)) return;
            // 보스 고유 detailedLoot가 이미 1차 롤링된 경우 BOSS_EXCLUSIVE_LOOT 중복 롤링 스킵
            if (hasDetailedLoot && isBossEnemy && entry.droppedBy && entry.droppedBy.length > 0) return;
            const finalChance = entry.chance * dropMultiplier;
            if ((enemy.level || 1) >= entry.minLvl && Math.random() < finalChance) {
                // ✅ 기존 이름 기반 로직 유지 + ID 존재 시 우선 체크
                let isDroppedByThisEnemy = true;
                if (entry.droppedBy && entry.droppedBy.length > 0) {
                    if (enemyId) {
                        isDroppedByThisEnemy = entry.droppedBy.includes(enemyId);
                    } else {
                        isDroppedByThisEnemy = entry.droppedBy.some((name: string) =>
                            name && lowerName.includes(name.toLowerCase())
                        );
                    }
                }

                if (isDroppedByThisEnemy) {
                    const itemName = entry.item || entry.name;
                    // 이미 보장 보스 전리품(detailedLoot)으로 드롭되었다면 중복 생성 스킵
                    if (!droppedNames.has(itemName)) {
                        const secondaryOptions = entry.secondaryOptions || entry.options || [];
                        const newItem: Item = {
                            name: itemName,
                            type: entry.type,
                            weaponType: entry.weaponType,
                            // [MODIFIED] 옵션을 분석하여 자동으로 속성 설정
                            elementalType: entry.elementalType || extractElementalType(secondaryOptions),
                            rarity: entry.rarity,
                            description: entry.description,
                            stats: entry.stats || {},
                            secondaryOptions: secondaryOptions,
                            enhancement: 0,
                            imageUrl: entry.imageUrl,
                            mythicOption: entry.mythicOption || undefined
                        };
                        const processedDrop = ensureBossLootProcessed(newItem, findItemDataInWorldTables, enemy);
                        drops.push(processedDrop);
                        droppedNames.add(itemName);
                    }
                }
            }
        });
    }

    // [MODIFIED] 지역 전리품 획득 여부와 관계없이 공통 전리품 테이블 체크
    // 단, nation이 존재하면 이미 regionalTable에 genericLoot가 포함되어 있으므로 중복 체크 방지
    let tableKey = 'generic';
    const isBoss = (enemyId && (enemyId.startsWith('boss_') || enemyId.startsWith('instant_'))) || lowerName.includes('보스') || lowerName.includes('boss');

    if (lowerName.includes('늑대') || lowerName.includes('wolf')) tableKey = 'beast';
    else if (lowerName.includes('슬라임') || lowerName.includes('slime')) tableKey = 'slime';
    else if (lowerName.includes('고블린') || lowerName.includes('goblin')) tableKey = 'goblin';
    else if (lowerName.includes('오크') || lowerName.includes('orc')) tableKey = 'orc';
    else if (lowerName.includes('스켈레톤') || lowerName.includes('skeleton') || lowerName.includes('해골') || lowerName.includes('좀비') || lowerName.includes('zombie')) tableKey = 'undead';
    
    const tablesToProcess = [tableKey];
    if (isBoss && tableKey !== 'boss') tablesToProcess.push('boss');

    tablesToProcess.forEach(key => {
        const table = WORLD_LOOT_TABLES[key];

        // nation이 있고 key가 'generic'이면 이미 위에서 체크했으므로 스킵
        if (table && !(nation && key === 'generic')) {
            table.forEach(entry => {
            if (isBossJunkGear(entry)) return;
            const finalChance = entry.chance * dropMultiplier;
            if ((enemy.level || 1) >= entry.minLvl && Math.random() < finalChance) {
                let equipStats: Partial<Stats> = {};
                if (entry.type === 'Equipment' || entry.type === 'Weapon' || entry.type === 'Body' || entry.type === 'Accessory') {
                    const statKeys = ['str', 'int', 'def', 'agi', 'wis', 'ctrl'];
                    const mainStat = statKeys[Math.floor(Math.random() * statKeys.length)];
                    equipStats[mainStat as keyof Stats] = Math.floor((enemy.level || 1) * 0.5) + 1;
                }

                let finalType: Item['type'];
                let wType: WeaponType | undefined;
                let elType: string | undefined;

                const itemName = entry.item || entry.name;
                if (entry.type === 'Equipment') {
                    if (itemName.includes('검') || itemName.includes('창') || itemName.includes('도끼')) finalType = 'Weapon';
                    else if (itemName.includes('방패') || itemName.includes('보주') || itemName.includes('보조무기')) finalType = 'SubWeapon';
                    else if (itemName.includes('갑옷') || itemName.includes('로브')) finalType = 'Body';
                    else if (itemName.includes('장갑')) finalType = 'Hand';
                    else if (itemName.includes('신발') || itemName.includes('부츠')) finalType = 'Feet';
                    else if (itemName.includes('장신구') || itemName.includes('반지') || itemName.includes('목걸이')) finalType = 'Accessory';
                    else {
                        const slots = ['Weapon', 'SubWeapon', 'Head', 'Body', 'Feet', 'Hand', 'Accessory'] as const;
                        finalType = slots[Math.floor(Math.random() * slots.length)];
                    }
                } else {
                    finalType = entry.type;
                }

                const tempItem: Item = { name: itemName, type: finalType, rarity: entry.rarity || ItemRarity.NORMAL, description: '', enhancement: 0 };
                wType = getWeaponTypeFromItem(tempItem);

                const secondaryOptions = entry.secondaryOptions || entry.options || [];
                elType = entry.elementalType || extractElementalType(secondaryOptions);

                if (finalType === 'Weapon' || finalType === 'SubWeapon') {
                    if (!elType && Math.random() < 0.3) {
                        elType = SHINRYOKU_TYPES_LIST[Math.floor(Math.random() * SHINRYOKU_TYPES_LIST.length)];
                    }
                }

                if (!drops.some(d => d.name === itemName)) {
                    const tempBossDrop: Item = {
                        name: itemName,
                        type: finalType,
                        weaponType: wType,
                        elementalType: elType,
                        rarity: entry.rarity || ItemRarity.NORMAL,
                        description: entry.description || `${enemy.name}에게서 얻은 ${itemName}입니다.${elType ? ` [${elType}]` : ''}`,
                        stats: Object.keys(equipStats).length > 0 ? equipStats : undefined,
                        enhancement: 0,
                        secondaryOptions:secondaryOptions,
                        imageUrl: entry.imageUrl,
                        mythicOption: entry.mythicOption || undefined
                    };
                    const finalBossDrop = ensureBossLootProcessed(tempBossDrop, findItemDataInWorldTables, enemy);
                    drops.push(finalBossDrop);
                }
            }
            });
        }
    });

    const eggChance = 0.01 * dropMultiplier;
    if (Math.random() < eggChance) {
        let rank = 'C';
        const lvl = enemy.level || 1;
        if (lvl > 250) rank = 'SS';
        else if (lvl > 200) rank = 'S';
        else if (lvl > 150) rank = 'A';
        else if (lvl > 100) rank = 'B';
        
        if (Math.random() < 0.1) {
             if (rank === 'C') rank = 'B';
             else if (rank === 'B') rank = 'A';
             else if (rank === 'A') rank = 'S';
             else if (rank === 'S') rank = 'SS';
             else if (rank === 'SS') rank = 'SSS';
        }

        drops.push({
            name: `${rank}등급 몬스터 알`,
            type: 'Etc',
            rarity: rank === 'SSS' ? ItemRarity.LEGENDARY : rank === 'SS' ? ItemRarity.UNIQUE : rank === 'S' ? ItemRarity.EPIC : rank === 'A' ? ItemRarity.RARE : rank === 'B' ? ItemRarity.MAGIC : ItemRarity.NORMAL,
            description: `미지의 몬스터가 잠들어 있는 알입니다. (등급: ${rank})`,
            imageUrl: rank === 'SSS' ? "https://i.ibb.co/jv7bSzRm/Gemini-Generated-Image-6qnybq6qnybq6qny.png" : rank === 'SS' ? "https://i.ibb.co/1kf25Qp/Gemini-Generated-Image-3plb8i3plb8i3plb.png" : rank === 'S' ? "https://i.ibb.co/M570N0mF/Gemini-Generated-Image-6fkojd6fkojd6fko.png" : 
            rank === 'A'? "https://i.ibb.co/3ymr285G/Gemini-Generated-Image-uprbi2uprbi2uprb.png" : rank === 'B'? "https://i.ibb.co/WvmwscKc/Gemini-Generated-Image-o0eqp2o0eqp2o0eq.png" : "https://i.ibb.co/Z6sv5bk5/Gemini-Generated-Image-d7nxord7nxord7nx.png",
            enhancement: 0
        });
    }

    return drops;
};

const NATION_TO_CONTINENT: Record<string, string> = (() => {
    const map: Record<string, string> = {};
    Object.entries(WORLD_GEOGRAPHY).forEach(([region, data]) => {
        Object.keys(data).forEach(nationName => {
            map[nationName] = region;
        });
    });
    return map;
})();

// 학생에게는 배정하지 않는 노인·중년 초상화 (그림을 보고 고른 목록). 같은 그림이 여러 번호에 올라 있어 그림 파일로 비교한다
const OLDER_PORTRAIT_IDS = new Set(['asia_m45','asia_m106','asia_f302','asia_m109','asia_m110','asia_m112','asia_f309','asia_m116','asia_m118','euro_m27','euro_m35','euro_m122','euro_m49','euro_m52','euro_m53','euro_m54','euro_m55','euro_f38','euro_f39','euro_f40','euro_f41','euro_m124','euro_f54','euro_m125','euro_f55','euro_m126','euro_m129','euro_m130','euro_f59','euro_m131','euro_f60','euro_m134','euro_m135','euro_m137','euro_m138','afri_m32','afri_m33','afri_m34','afri_f35','afri_m37','afri_m38','afri_m40','afri_m42','afri_f44','afri_m45','magye_m9','magye_f10','magye_m12','magye_m15','elf_m13','elf_f15','beast_m9']);
const portraitKey = (url: string): string => url.match(/i\.ibb\.co\/([A-Za-z0-9]+)\/|portraits\/([\w-]+)\.jpg/)?.slice(1).find(Boolean) || url;
let olderPortraitKeys: Set<string> | undefined;
export const isOlderPortrait = (url: string): boolean => {
    olderPortraitKeys ??= new Set(Object.values(CHARACTER_PRESETS).flat().filter(p => OLDER_PORTRAIT_IDS.has(p.id)).map(p => portraitKey(p.url)));
    return olderPortraitKeys.has(portraitKey(url));
};

/** 학생 초상화: 저장된 것이 있으면 쓰고, 없거나 노인·중년 얼굴이면 다시 고른다 */
export const getStudentVisualUrl = (s: { visualUrl?: string; name: string; nation?: string; race?: string; gender?: string }): string =>
    s.visualUrl && !isOlderPortrait(s.visualUrl)
        ? s.visualUrl
        : generateDefaultVisualUrl(s.name, s.nation || '아시아', s.race || '인간', s.gender || '남성', true);

export const generateDefaultVisualUrl = (name: string, nation: string, race: string, gender: string, young = false): string => {
    let category = NATION_TO_CONTINENT[nation] || nation || '기타';
    if (category === '실바나르') category = '엘프';
    else if (category === '페랄디아') category = '수인';
    else if (category === '아비살론') category = '마계';

    if (race === '엘프') category = '엘프';
    else if (race === '수인') category = '수인';
    else if (race === '마인' || race === '마족' || race === '언데드') category = '마계';
    else if (race === '천족' || race === '천사' || race === '신족') category = '신계';
    
    let presets = CHARACTER_PRESETS[category as keyof typeof CHARACTER_PRESETS] || CHARACTER_PRESETS['기타'];
    
    const isMale = gender === '남성' || gender === '남';
    const genderFilter = isMale ? '_m' : '_f';
    
    let filteredPresets = presets.filter(p => p.id.includes(genderFilter));
    if (filteredPresets.length === 0) {
        filteredPresets = presets;
    }
    if (young) {
        const youngPresets = filteredPresets.filter(p => !isOlderPortrait(p.url));
        if (youngPresets.length) filteredPresets = youngPresets;
    }
    
    let hash = 0;
    const safeName = name || 'Unknown';
    for (let i = 0; i < safeName.length; i++) {
        hash = safeName.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % filteredPresets.length;
    
    const preset = filteredPresets[index];
    if (!preset) return CHARACTER_PRESETS['기타'][0].url;
    
    const urlParts = preset.url.split('/');
    if (urlParts.includes('seed')) {
        const seedIndex = urlParts.indexOf('seed') + 1;
        urlParts[seedIndex] = `${urlParts[seedIndex]}_${encodeURIComponent(safeName)}`;
        return urlParts.join('/');
    }
    
    return preset.url;
};

export const generateCompanionStats = (level: number): Stats => {
     const lvl = level || 1;
       let tierMultiplier = 1;
         if (lvl > 10000) tierMultiplier = 20;
         else if (lvl > 7000) tierMultiplier = 17;
         else if (lvl > 5000) tierMultiplier = 15;
         else if (lvl > 2500) tierMultiplier = 13;
         else if (lvl > 1500) tierMultiplier = 11;
         else if (lvl > 1000) tierMultiplier = 10;
         else if (lvl > 850) tierMultiplier = 6.5;
          else if (lvl > 700) tierMultiplier = 6;
        else if (lvl > 600) tierMultiplier = 5.5;
    else if (lvl > 500) tierMultiplier = 5;
    else if (lvl > 400) tierMultiplier = 4.5;
    else if (lvl > 300) tierMultiplier = 4;
    else if (lvl > 200) tierMultiplier = 3.5;
    else if (lvl > 100) tierMultiplier = 3;
    else if (lvl > 50) tierMultiplier = 2.5;
    else if (lvl > 30) tierMultiplier = 2;
    else if (lvl > 10) tierMultiplier = 1.5;

       const statMultiplier = Math.floor(Math.random() * 16) + 10; 
    const totalStatPoints = lvl * (statMultiplier*tierMultiplier);
  
    const statsArray = [0, 0, 0, 0, 0, 0]; 
    for (let i = 0; i < totalStatPoints; i++) {
        const rnd = Math.floor(Math.random() * 6);
        statsArray[rnd]++;
    }
    
    const str = Math.max(1, statsArray[0]);
    const int = Math.max(1, statsArray[1]);
    const wis = Math.max(1, statsArray[2]);
    const def = Math.max(1, statsArray[3]);
    const agi = Math.max(1, statsArray[4]);
    const ctrl = Math.max(1, statsArray[5]);

   
    const hpMultiplier = Math.floor(Math.random() * 10) + 20;
    const baseHp = (lvl * 20) + (totalStatPoints * 1/2);
    const calculatedHp = Math.floor(baseHp * tierMultiplier);
    const calculatedMp = lvl * 20;

    return {
        hp: calculatedHp,
        maxHp: calculatedHp,
        mp: calculatedMp,
        maxMp: calculatedMp,
        str,
        int,
        wis,
        def,
        agi,
        ctrl
    };
};
