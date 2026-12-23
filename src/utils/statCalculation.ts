/**
 * 캐릭터·동료·적의 최종 능력치와 파생 능력치(공격력·방어력 등) 계산.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Stats, Character, Companion, Enemy, Item, BattleRole, SecondaryBattleRole, SkillType, ActiveStatus, WeaponType, Skill, BattlePosition, CombatStyle, DerivedStats, MythicOptionType, MagyeOptionType } from '../types';
import { getWeaponTypeFromItem, getEnhancedStatValue, hasCombatStyleSpecialtyEquipped } from './weaponRequirements';
import { WEAPON_MASTERY_WEAPON_STAT_PER_LEVEL, COMBAT_STYLE_CONFIG, SELL_PRICES, SHOP_BUYBACK_RATE, SHINRYOKU_TYPES_LIST, WEAPON_MASTERY_ACCURACY_PER_LEVEL } from '../constants';
import { getCachedFinalStats } from '../services/combatPerformanceService';
import { calculateMountFinalStatBonus } from '../services/mountStatService';
import { TITLES } from '../titles';
import { getUnlockedCombatStylesList } from './combatStyleUtils';
import { getCombatStyleSkillSet } from '../combatStyleSkills';
import { calculateClassTierStatBonus, getDerivedDefenseMultiplierForClassTier } from '../services/classTierDefenseService';
import { refreshBuffDiminishingStatus } from '../services/buffDiminishingManager';
import { calculateBossSetEffects } from '../services/bossSetEffectService';
import { calculateControlPenetration, calculateControlResistance } from '../services/controlCombatService';

const STAT_PATTERNS: Record<string, keyof Stats> = {
    'STR': 'str', '힘': 'str', 'STRENGTH': 'str',
    'INT': 'int', '지력': 'int', 'INTELLIGENCE': 'int',
    'WIS': 'wis', '지능': 'wis', 'WISDOM': 'wis',
    'DEF': 'def', '방어': 'def', '방어력': 'def', 'DEFENSE': 'def',
    'AGI': 'agi', '민첩': 'agi', 'AGILITY': 'agi',
    'CTRL': 'ctrl', '제어': 'ctrl', '제어력': 'ctrl', 'CONTROL': 'ctrl',
    'HP': 'maxHp', 'MAXHP': 'maxHp', '체력': 'maxHp', '생명력': 'maxHp', 'MAX HP': 'maxHp',
    'MP': 'maxMp', 'MAXMP': 'maxMp', '마나': 'maxMp', '마력': 'maxMp', 'MAX MP': 'maxMp'
};


// 능력치 이름마다 정규식을 한 번만 만든다 (예전에는 옵션 하나, 이름 하나마다 새로 만들어 전투 중 계산이 매우 느렸다)
const STAT_REGEXES: Array<{ regex: RegExp; statKey: keyof Stats }> = Object.entries(STAT_PATTERNS).map(([pattern, statKey]) => ({
    regex: new RegExp(`(?:^|\\s)${pattern.replace(/\s+/g, '\\s*')}(?:\\s*[:+ ]\\s*|\\s+)([+-]?\\d+)(?![\\d%])`, 'i'),
    statKey,
}));
const ALL_STAT_REGEX = /(?:ALL|모든|전체)\s*(?:STATS?|스탯|능력치)(?:\s*[:+ ]\s*|\s+)([+-]?\d+)(?!\s*%)/i;

interface OptionBonus {
    /** 모든 능력치에 더하는 값 (없으면 null) */
    all: number | null;
    /** 능력치별로 더하는 값 */
    per: Array<[keyof Stats, number]>;
}
const NO_OPTION_BONUS: OptionBonus = { all: null, per: [] };
const optionBonusCache = new Map<string, OptionBonus>();

/** 장비 보조옵션 글 하나가 능력치에 더하는 값을 읽는다. 물리·마법 옵션은 여기서 다루지 않는다 */
const parseOptionBonus = (opt: string): OptionBonus => {
    const cached = optionBonusCache.get(opt);
    if (cached) return cached;
    const cleanOpt = opt.replace(/[\[\]\(\)]/g, ' ').toUpperCase();
    let result: OptionBonus;
    if (cleanOpt.includes('물리') || cleanOpt.includes('마법') || cleanOpt.includes('PHYSICAL') || cleanOpt.includes('MAGIC')) {
        result = NO_OPTION_BONUS;
    } else {
        let all: number | null = null;
        const allMatch = cleanOpt.match(ALL_STAT_REGEX);
        if (allMatch) {
            const v = parseInt(allMatch[1]);
            if (!isNaN(v)) all = v;
        }
        const per: Array<[keyof Stats, number]> = [];
        for (const { regex, statKey } of STAT_REGEXES) {
            const m = cleanOpt.match(regex);
            if (m) {
                const v = parseInt(m[1]);
                if (!isNaN(v)) per.push([statKey, v]);
            }
        }
        result = all === null && !per.length ? NO_OPTION_BONUS : { all, per };
    }
    if (optionBonusCache.size > 4000) optionBonusCache.clear();
    optionBonusCache.set(opt, result);
    return result;
};

export const calculateTotalStats = (character: Character | Companion | Enemy): { total: Stats, bonus: Partial<Stats> } => {
    const defaultStats: Stats = { hp: 100, maxHp: 100, mp: 50, maxMp: 50, str: 10, int: 10, wis: 10, def: 10, agi: 10, ctrl: 10 };
    
    if (!character) {
        return { total: defaultStats, bonus: {} };
    }

    let baseStats: Stats = { ...defaultStats };
    
    if ('stats' in character && character.stats) {
        baseStats = { ...character.stats };
    }
    
    // [FIX] Character나 Companion은 stats 내의 hp/mp가 원본이므로 top-level 속성을 무시함 (Enemy만 사용)
    if (!('equipment' in character)) {
        if ('hp' in character && typeof character.hp === 'number') {
            baseStats.hp = character.hp;
        }
        if ('maxHp' in character && typeof character.maxHp === 'number') {
            baseStats.maxHp = character.maxHp;
        }
    }
    
    (Object.keys(defaultStats) as Array<keyof Stats>).forEach(key => {
        if (baseStats[key] === undefined || isNaN(Number(baseStats[key]))) {
            baseStats[key] = defaultStats[key];
        } else {
            baseStats[key] = Number(baseStats[key]);
        }
    });

    const bonusStats: any = { str: 0, int: 0, wis: 0, def: 0, agi: 0, ctrl: 0, hp: 0, mp: 0, maxHp: 0, maxMp: 0 };
    
    if ('equipment' in character && character.equipment) {
        const masteryTable = (character as any).weaponMastery as Record<string, { level?: number }> | undefined;
        Object.entries(character.equipment).forEach(([equipSlot, item]) => {
            const it = item as Item | undefined;
            if (it) {
                if (it.stats) {
                    const enhancementLevel = it.enhancement || 0;

                    // [무기숙련도 확장] 무기/보조무기는 해당 종류 숙련도에 비례해 '무기 자체 능력치'가 곱연산으로 증가
                    let weaponStatMult = 1;
                    if (masteryTable && (equipSlot === 'weapon' || equipSlot === 'subWeapon')) {
                        const wType = getWeaponTypeFromItem(it);
                        const mLevel = wType ? (masteryTable[wType]?.level || 0) : 0;
                        if (mLevel > 0) weaponStatMult = 1 + mLevel * WEAPON_MASTERY_WEAPON_STAT_PER_LEVEL;
                    }

                    Object.entries(it.stats).forEach(([key, val]) => {
                        const numVal = Number(val);
                        if (!isNaN(numVal)) {
                            let finalVal = getEnhancedStatValue(numVal, enhancementLevel, key);
                            if (weaponStatMult !== 1 && finalVal > 0) finalVal = Math.floor(finalVal * weaponStatMult);
                            const effectiveKey = (key === 'hp' ? 'maxHp' : key === 'mp' ? 'maxMp' : key) as keyof Stats;
                            bonusStats[effectiveKey] = (bonusStats[effectiveKey] || 0) + finalVal;
                            (baseStats as any)[effectiveKey] = ((baseStats as any)[effectiveKey] || 0) + finalVal;
                        }
                    });
                }

                if (it.secondaryOptions) {
                    it.secondaryOptions.forEach(opt => {
                        // 옵션 글 하나를 읽는 일(정규식 수십 개)은 같은 글이면 한 번만 한다
                        const parsed = parseOptionBonus(opt);
                        if (parsed.all !== null) {
                            const val = parsed.all;
                            const allKeys: (keyof Stats)[] = ['str', 'int', 'wis', 'def', 'agi', 'ctrl', 'maxHp', 'maxMp'];
                            allKeys.forEach(k => {
                                bonusStats[k] = (bonusStats[k] || 0) + val;
                                (baseStats as any)[k] = ((baseStats as any)[k] || 0) + val;
                            });
                        }
                        for (const [statKey, val] of parsed.per) {
                            bonusStats[statKey] = (bonusStats[statKey] || 0) + val;
                            (baseStats as any)[statKey] = ((baseStats as any)[statKey] || 0) + val;
                        }
                    });
                }
            }
        });
    }

    return { total: baseStats, bonus: bonusStats };
};

/**
 * [NEW] 역할 숙련도 100 달성 여부를 검증하여 유효한 전투 역할을 반환합니다.
 * 숙련도 100 미만일 경우 '역할없음' (BattleRole.NONE)으로 처리됩니다.
 */
export const getEffectiveBattleRole = (entity: any): BattleRole => {
    if (!entity) return BattleRole.NONE;
    const role = entity.battleRole;
    if (!role || role === BattleRole.NONE) return BattleRole.NONE;
    if (role === BattleRole.ALLROUNDER) {
        const dealerProf = entity.roleProficiency?.[BattleRole.DEALER] || 0;
        const tankerProf = entity.roleProficiency?.[BattleRole.TANKER] || 0;
        const supporterProf = entity.roleProficiency?.[BattleRole.SUPPORTER] || 0;
        const allProf = entity.roleProficiency?.[BattleRole.ALLROUNDER] || 0;
        if ((dealerProf >= 100 && tankerProf >= 100 && supporterProf >= 100) || allProf >= 100) {
            return BattleRole.ALLROUNDER;
        }
        return BattleRole.NONE;
    }
    const prof = entity.roleProficiency?.[role] || 0;
    if (prof >= 100) return role;
    return BattleRole.NONE;
};

export const getEffectiveSecondaryBattleRole = (entity: any): SecondaryBattleRole => {
    if (!entity) return SecondaryBattleRole.NONE;
    const secRole = entity.secondaryBattleRole;
    if (!secRole || secRole === SecondaryBattleRole.NONE) return SecondaryBattleRole.NONE;
    if (secRole === SecondaryBattleRole.ALLROUNDER) {
        const dealerProf = entity.roleProficiency?.[BattleRole.DEALER] || 0;
        const tankerProf = entity.roleProficiency?.[BattleRole.TANKER] || 0;
        const supporterProf = entity.roleProficiency?.[BattleRole.SUPPORTER] || 0;
        if (dealerProf >= 100 && tankerProf >= 100 && supporterProf >= 100) {
            return SecondaryBattleRole.ALLROUNDER;
        }
        return SecondaryBattleRole.NONE;
    }
    const prof = entity.secondaryRoleProficiency?.[secRole] || 0;
    if (prof >= 100) return secRole;
    return SecondaryBattleRole.NONE;
};

/**
 * 버프 효과 중첩 시 50% 반감 적용 계산 함수
 * 동일 스탯 계열의 여러 양수 버프가 중첩될 때 수치가 높은 순으로 정렬하여:
 * 1번째: 100% (val * 1.0)
 * 2번째 이상: 50% (val * 0.5, 원본 수치의 50%만 반영)
 * (음수 디버프는 감쇠 없이 100% 온전히 합산)
 */
export const calculateDiminishingBuffSum = (values: number[]): number => {
    if (!values || values.length === 0) return 0;
    const positives = values.filter(v => v > 0);
    const negatives = values.filter(v => v < 0);
    const positiveTotal = positives.reduce((sum, v) => sum + v, 0);
    const negativeTotal = negatives.reduce((sum, v) => sum + v, 0);
    const isDecimal = negatives.length > 0 && negatives.every(v => Math.abs(v) <= 2.5);
    const cappedNegativeTotal = Math.max(isDecimal ? -0.9 : -90, negativeTotal);
    return positiveTotal + cappedNegativeTotal;
};

export const calculateFinalStats = (character: Character | Companion | Enemy, options?: { excludeTemporaryBuffs?: boolean }): { finalStats: Stats, baseTotal: Stats, buffBonus: Partial<Stats>, passiveBonus?: Partial<Stats>, equipPercentBonus: Partial<Stats>, mountBonus: Partial<Stats>, combatStyleBonus: Partial<Stats>, activeSets?: { name: string; count: number; description: string }[] } => {
    return getCachedFinalStats(character, options, () => {
    const { total: baseTotal, bonus: flatEquipBonus} = calculateTotalStats(character);
    const finalStats = { ...baseTotal };
    const buffBonus: Partial<Stats> = { str: 0, int: 0, wis: 0, def: 0, agi: 0, ctrl: 0, maxHp: 0, maxMp: 0 };
    const passiveBonus: Partial<Stats> = { str: 0, int: 0, wis: 0, def: 0, agi: 0, ctrl: 0, maxHp: 0, maxMp: 0 };
    const equipPercentBonus: Partial<Stats> = { str: 0, int: 0, wis: 0, def: 0, agi: 0, ctrl: 0, maxHp: 0, maxMp: 0 };
    const mountBonus: Partial<Stats> = { str: 0, int: 0, wis: 0, def: 0, agi: 0, ctrl: 0, maxHp: 0, maxMp: 0 };
    const combatStyleBonus: Partial<Stats> = { str: 0, int: 0, wis: 0, def: 0, agi: 0, ctrl: 0, maxHp: 0, maxMp: 0 };
    
    let allStatMultiplier = 0;

    if ('equipment' in character && character.equipment) {
        Object.values(character.equipment).forEach((item: Item | undefined) => {
            if (item && item.secondaryOptions) {
                item.secondaryOptions.forEach(opt => {
                    const cleanOpt = opt.replace(/[\[\]\(\)]/g, ' ').replace(/([+-])\s+(\d)/g, '$1$2').toUpperCase();
                    const allStatMatch = cleanOpt.match(/(?:최종|전체|모든|ALL|FINAL|TOTAL)\s*(?:능력치|스탯|STATS?|ATTRIBUTES?)(?:\s*[:+ ]\s*|\s+)?([+-]?\d+(?:\.\d+)?)%/i);
                    if (allStatMatch) {
                        allStatMultiplier += parseFloat(allStatMatch[1]);
                    }
                    const statPercentRegex = /(STR|INT|WIS|DEF|AGI|CTRL|HP|MP|MAXHP|최대 MP|최대 HP|MAXMP)\s*([+-]?\d+(?:\.\d+)?)%/i;
const statMatch = cleanOpt.match(statPercentRegex);

if (statMatch) {
    const raw = statMatch[1].toUpperCase();

let key: keyof Stats | undefined;

if (raw === "STR") key = "str";
else if (raw === "INT") key = "int";
else if (raw === "WIS") key = "wis";
else if (raw === "DEF") key = "def";
else if (raw === "AGI") key = "agi";
else if (raw === "CTRL") key = "ctrl";
else if (raw === "HP" || raw === "MAXHP" || raw === "최대 HP") key = "maxHp";
else if (raw === "MP" || raw === "MAXMP" || raw === "최대 MP") key = "maxMp";
 if (key) {
    const percent = parseFloat(statMatch[2]);
    const baseVal = baseTotal[key] || 0;
    const added = Math.floor(baseVal * (percent / 100));

    equipPercentBonus[key] = (equipPercentBonus[key] || 0) + added;
    finalStats[key] += added;
}
}
                });
            }
        });
    }

    if (allStatMultiplier > 0) {
        const factor = allStatMultiplier / 100;
        const keys: (keyof Stats)[] = ['str', 'int', 'wis', 'def', 'agi', 'ctrl', 'maxHp', 'maxMp'];
        keys.forEach(k => {
            const added = Math.max(1, Math.floor(baseTotal[k] * factor)); 
            equipPercentBonus[k] = (equipPercentBonus[k] || 0) + added;
            finalStats[k] += added;
        });
    }

    // [NEW] 탈것(몬스터) 장착 보너스 적용 (능력치의 10% / 동일 신력 계통 매칭 시 +5% 추가 공명 보너스)
    let mount: any = null;
    if ('mountedMonster' in character && character.mountedMonster) {
        mount = character.mountedMonster;
    } else if ('mountedMonsterId' in character && character.mountedMonsterId) {
        if ((character as any).base?.capturedMonsters) {
            mount = (character as any).base.capturedMonsters.find((m: any) => m.id === character.mountedMonsterId);
        }
        if (!mount && (character as any).companions) {
            mount = (character as any).companions.find((c: any) => c.id === character.mountedMonsterId);
        }
    }
    
    if (mount && mount.stats) {
        const bonusResult = calculateMountFinalStatBonus(character as any, mount, calculateFinalStats as any);
        Object.entries(bonusResult.mountBonus).forEach(([key, val]) => {
            const k = key as keyof Stats;
            if (typeof val === 'number') {
                mountBonus[k] = (mountBonus[k] || 0) + val;
                finalStats[k] = (finalStats[k] || 0) + val;
            }
        });
    }

    // [MODIFIED] 패시브 스킬을 상태 이상(액티브 버프)보다 먼저 적용하며, finalStats를 기준으로 계산 (복리 적용)
    if ('skills' in character && character.skills) {
        let equippedWeaponTypes: string[] = [];
        if ('equipment' in character && character.equipment) {
            if (character.equipment.weapon) {
                const type = getWeaponTypeFromItem(character.equipment.weapon);
                if (type) equippedWeaponTypes.push(type);
            }
            if (character.equipment.subWeapon) {
                const type = getWeaponTypeFromItem(character.equipment.subWeapon);
                if (type) equippedWeaponTypes.push(type);
            }
        }
        if ((character as any).weaponMastery) {
            Object.keys((character as any).weaponMastery).forEach(wmKey => {
                if (!equippedWeaponTypes.includes(wmKey)) equippedWeaponTypes.push(wmKey);
            });
        }

        const hasNoEquip = !('equipment' in character) || !character.equipment || !character.equipment.weapon;

        character.skills.forEach(skill => {
            const isPassive = skill.type === SkillType.PASSIVE || 
                String(skill.type).toUpperCase() === 'PASSIVE' || 
                String(skill.type) === '패시브' || 
                Boolean((skill as any).isPassive);

            if (isPassive && skill.effectFormula) {
                // 패시브 스킬 무기 착용 조건 확인 (공통 COND 태그)
                const globalCondMatch = skill.effectFormula.match(/\[COND:\s*(.+?)\]/);
                const skillCondition = globalCondMatch ? globalCondMatch[1].trim() : undefined;
                if (skillCondition && !equippedWeaponTypes.includes(skillCondition) && !hasNoEquip) {
                    return; // 착용 조건 미달 시 패시브 스킬 미적용 (단, 장비 미착용 상태 순수 스탯 계산 시에는 패시브 스킬 인정)
                }

                const regex = /\[([\s\w가-힣:]+)\] \+(\d+(?:\.\d+)?)% \(\+(\d+(?:\.\d+)?)% per Lv\)/g;
                let match;
                while ((match = regex.exec(skill.effectFormula)) !== null) {
                    const target = match[1]; 
                    const basePercent = parseFloat(match[2]);
                    const scalePercent = parseFloat(match[3]);

                    let key: keyof Stats | undefined;
                    const upperTarget = target.toUpperCase();
                    if (upperTarget === 'STR') key = 'str'; 
                    else if (upperTarget === 'INT') key = 'int';
                    else if (upperTarget === 'WIS') key = 'wis';
                    else if (upperTarget === 'DEF') key = 'def';
                    else if (upperTarget === 'AGI') key = 'agi';
                    else if (upperTarget === 'CTRL') key = 'ctrl';
                    else if (upperTarget === 'MAXHP' || upperTarget === 'HP') key = 'maxHp';
                    else if (upperTarget === 'MAXMP' || upperTarget === 'MP') key = 'maxMp';

                    if (key) {
                        const level = skill.level || 1;
                        const totalPercent = basePercent + (scalePercent * level);
                        const baseVal = baseTotal[key] || 0;
                        const bonus = Math.floor(baseVal * (totalPercent / 100));

                        if (bonus > 0) {
                            passiveBonus[key] = (passiveBonus[key] || 0) + bonus;
                            finalStats[key] = (finalStats[key] || 0) + bonus;
                        }
                    }
                }
            }
        });
    }
    
    // [NEW] 칭호 보너스 적용
    if (character.equippedTitleId && TITLES[character.equippedTitleId]) {
      const title = TITLES[character.equippedTitleId];
      if (title.stats) {
        Object.entries(title.stats).forEach(([k, v]) => {
          const key = k as keyof Stats;
          finalStats[key] += Number(v);
        });
      }
      if (title.statMultipliers) {
        Object.entries(title.statMultipliers).forEach(([k, v]) => {
          const key = k as keyof Stats;
          const bonus = Math.floor((baseTotal[key] || 0) * Number(v));
          finalStats[key] += bonus;
        });
      }
    }
    // [NEW] 전투 계열 보너스 적용
    const combatStyle = (character as any).combatStyle;
    if (combatStyle && COMBAT_STYLE_CONFIG[combatStyle]) {
        const styleInfo = COMBAT_STYLE_CONFIG[combatStyle];
        if (styleInfo.bonuses) {
            const keys: (keyof Stats)[] = ['str', 'int', 'wis', 'def', 'agi', 'ctrl', 'maxHp', 'maxMp'];
            keys.forEach(k => {
                if (styleInfo.bonuses[k]) {
                    const bonus = Math.floor(baseTotal[k] * styleInfo.bonuses[k]);
                    combatStyleBonus[k] = (combatStyleBonus[k] || 0) + bonus;
                    finalStats[k] += bonus;
                }
            });
        }
    }

    // [NEW] 전투 계열 습득 보유 패시브 (Learned Passives) 누적 적용
    const unlockedStyles = getUnlockedCombatStylesList(character as any);
    unlockedStyles.forEach(style => {
        const styleSkillSet = getCombatStyleSkillSet(style, COMBAT_STYLE_CONFIG[style]?.tier || 1);
        if (styleSkillSet?.learnedPassive?.statBonus) {
            const bonus = styleSkillSet.learnedPassive.statBonus;
            if (bonus.str) { finalStats.str += bonus.str; combatStyleBonus.str = (combatStyleBonus.str || 0) + bonus.str; }
            if (bonus.int) { finalStats.int += bonus.int; combatStyleBonus.int = (combatStyleBonus.int || 0) + bonus.int; }
            if (bonus.wis) { finalStats.wis += bonus.wis; combatStyleBonus.wis = (combatStyleBonus.wis || 0) + bonus.wis; }
            if (bonus.def) { finalStats.def += bonus.def; combatStyleBonus.def = (combatStyleBonus.def || 0) + bonus.def; }
            if (bonus.agi) { finalStats.agi += bonus.agi; combatStyleBonus.agi = (combatStyleBonus.agi || 0) + bonus.agi; }
            if (bonus.ctrl) { finalStats.ctrl += bonus.ctrl; combatStyleBonus.ctrl = (combatStyleBonus.ctrl || 0) + bonus.ctrl; }
            if (bonus.maxHp) { finalStats.maxHp += bonus.maxHp; finalStats.hp += bonus.maxHp; combatStyleBonus.maxHp = (combatStyleBonus.maxHp || 0) + bonus.maxHp; }
            if (bonus.maxMp) { finalStats.maxMp += bonus.maxMp; finalStats.mp += bonus.maxMp; combatStyleBonus.maxMp = (combatStyleBonus.maxMp || 0) + bonus.maxMp; }
        }
    });

    // [NEW] 클래스 해방 단계에 따른 방어력 및 최대 체력 보정 (1번, 2번 개선책)
    const classDefenseBonus = calculateClassTierStatBonus(character, baseTotal.def, baseTotal.maxHp, (character as any).skills);
    if (classDefenseBonus.addedDef > 0) {
        finalStats.def += classDefenseBonus.addedDef;
    }
    if (classDefenseBonus.addedHp > 0) {
        finalStats.maxHp += classDefenseBonus.addedHp;
        finalStats.hp += classDefenseBonus.addedHp;
    }

    // [MODIFIED] 액티브 상태 이상 및 버프(statusEffects)를 합연산 방식으로 적용 (복리 방지)
    if (!options?.excludeTemporaryBuffs && character.statusEffects) {
        refreshBuffDiminishingStatus(character.statusEffects, (character as any).shinryokuType);
        const statConfig: { aliases: string[]; key: keyof Stats }[] = [
            { aliases: ['MaxHP', '최대 HP', '최대HP', 'HP', '체력'], key: 'maxHp' },
            { aliases: ['MaxMP', '최대 MP', '최대MP', 'MP', '마력'], key: 'maxMp' },
            { aliases: ['STR', '힘', '근력'], key: 'str' },
            { aliases: ['INT', '지능'], key: 'int' },
            { aliases: ['WIS', '지혜', '정신', '신앙'], key: 'wis' },
            { aliases: ['DEF', '방어', '방어력'], key: 'def' },
            { aliases: ['AGI', '민첩', '순발력', '속도'], key: 'agi' },
            { aliases: ['CTRL', '제어', '통제'], key: 'ctrl' },
        ];

        // 버프 적용 전 기준 스탯 스냅샷 (합연산 기준값)
        const statBaseBeforeBuffs: Record<keyof Stats, number> = {
            str: finalStats.str || 0,
            int: finalStats.int || 0,
            wis: finalStats.wis || 0,
            def: finalStats.def || 0,
            agi: finalStats.agi || 0,
            ctrl: finalStats.ctrl || 0,
            maxHp: finalStats.maxHp || 0,
            maxMp: finalStats.maxMp || 0,
            hp: finalStats.hp || 0,
            mp: finalStats.mp || 0
        };

        const percentBonusMap: Partial<Record<keyof Stats, number[]>> = {};
        const totalFlatBonus: Partial<Record<keyof Stats, number>> = {};

        character.statusEffects.forEach(effect => {
            const effectStr = effect.effect || "";
            statConfig.forEach(({ aliases, key }) => {
                for (const alias of aliases) {
                    const percentRegex = new RegExp(`(?:^|[^a-zA-Z가-힣])${alias.replace('.', '\\.')}\\s*([+-]\\d+(\\.\\d+)?)%`, 'i');
                    const percentMatch = effectStr.match(percentRegex);
                    if (percentMatch) {
                        const percent = parseFloat(percentMatch[1]);
                        if (!percentBonusMap[key]) percentBonusMap[key] = [];
                        percentBonusMap[key]!.push(percent);
                        break;
                    } else {
                        const flatRegex = new RegExp(`(?:^|[^a-zA-Z가-힣])${alias.replace('.', '\\.')}\\s*([+-]?\\d+)(?!%|\\s*%)`, 'i');
                        const flatMatch = effectStr.match(flatRegex);
                        if (flatMatch) {
                            const flatVal = parseInt(flatMatch[1]);
                            totalFlatBonus[key] = (totalFlatBonus[key] || 0) + flatVal;
                            break;
                        }
                    }
                }
            });
        });

        // 합산된 퍼센트(동일 스탯 버프 중첩 시 50% 반감 점감 적용) 및 고정치를 기준 스탯에 합연산으로 일괄 적용
        statConfig.forEach(({ key }) => {
            const totalPercent = calculateDiminishingBuffSum(percentBonusMap[key] || []);
            const totalFlat = totalFlatBonus[key] || 0;
            const baseVal = statBaseBeforeBuffs[key] || 0;
            const percentBonus = Math.floor(baseVal * (totalPercent / 100));
            const combinedBonus = percentBonus + totalFlat;

            if (combinedBonus !== 0) {
                buffBonus[key] = (buffBonus[key] || 0) + combinedBonus;
                finalStats[key] = Math.max(1, (finalStats[key] || 0) + combinedBonus);
            }
        });
    }

    // [NEW] 임신 중 디버프 (모든 능력치 70% 감소) - 최종 스탯의 70%로 만듦 (30% 감소)
    if ('pregnancy' in character && character.pregnancy?.isPregnant) {
        const statKeys: (keyof Stats)[] = ['str', 'int', 'wis', 'def', 'agi', 'ctrl', 'maxHp', 'maxMp'];
        statKeys.forEach(key => {
            if (finalStats[key]) {
                finalStats[key] = Math.floor(finalStats[key] * 0.7);
            }
        });
    }

    // [NEW] 피로도 80% 이상 서서히 능력치 감소 디버프 (80%에서 0% 감소 시작 ~ 100%에서 50% 감소)
    const currentFatigue = ('fatigue' in character && typeof (character as any).fatigue === 'number') ? (character as any).fatigue : 0;
    if (currentFatigue >= 80) {
        const clampedFatigue = Math.min(100, currentFatigue);
        const penaltyRatio = ((clampedFatigue - 80) / 20) * 0.5; // 80 -> 0, 100 -> 0.5 (50% 감소)
        const mult = 1 - penaltyRatio;
        const statKeys: (keyof Stats)[] = ['str', 'int', 'wis', 'def', 'agi', 'ctrl', 'maxHp', 'maxMp'];
        statKeys.forEach(key => {
            if (finalStats[key]) {
                finalStats[key] = Math.max(1, Math.floor(finalStats[key] * mult));
            }
        });
    }

    // [MODIFIED] 보스 전리품 세트 효과 및 보스부스트 증폭 계산 (services/bossSetEffectService)
    const setResults = calculateBossSetEffects(character);
    const setKeys: (keyof Stats)[] = ['str', 'int', 'wis', 'def', 'agi', 'ctrl', 'maxHp', 'maxMp', 'hp', 'mp'];
    setKeys.forEach(k => {
        if (setResults.statBonus[k]) {
            finalStats[k] = (finalStats[k] || 0) + setResults.statBonus[k];
        }
    });
    if (setResults.finalStatMultiplier > 1.0) {
        setKeys.forEach(k => {
            finalStats[k] = Math.floor((finalStats[k] || 0) * setResults.finalStatMultiplier);
        });
    }
    const activeSets = setResults.activeSets;

    return { finalStats, baseTotal, buffBonus, passiveBonus, equipPercentBonus, mountBonus, combatStyleBonus, activeSets };
    });
};

export const calculateItemPrice = (item: Item): number => {
    if (!item) return 0;
    // 상점에서 산 물건은 실제로 치른 값의 일부만 돌려받는다 (할인 구매 후 정가 판매 같은 차익 방지)
    if (item.purchasePrice !== undefined && item.purchasePrice > 0) {
        return Math.max(1, Math.floor(item.purchasePrice * SHOP_BUYBACK_RATE));
    }
    if (item.price !== undefined && item.price > 0) {
        return item.price;
    }
    const basePrice = SELL_PRICES[item.rarity] || 10;
    const enhance = item.enhancement || 0;
    const enhanceMult = 1 + (enhance * 0.5);
    const type = item.type ? (item.type || "").toLowerCase() : "";
    
    let typeMult = 1.0;
    if (type.includes('weapon') || type.includes('무기')) typeMult = 1.5;
    if (type.includes('accessory') || type.includes('장신구')) typeMult = 2.0;

    return Math.floor(basePrice * enhanceMult * typeMult);
};

export const calculateDerivedStats = (
    stats: Stats, 
    statusEffects: ActiveStatus[] = [], 
    weaponMastery?: { level: number, type: WeaponType },
    subMastery?: { level: number, type: WeaponType },
    elementalSynergy: boolean = false,
    skills?: Skill[],
    equipment?: any,
    shinryokuType?: string, // [NEW] 캐릭터의 속성 정보 추가
    affection?: number, // [NEW]
    bondBonus?: number, // [NEW]
    elementalDamageBoosts?: Record<string, number>, // [NEW]
    elementalResistanceBoosts?: Record<string, number>, // [NEW]
    battlePosition?: BattlePosition, // [NEW] 위치 기반 보너스
    combatStyle?: CombatStyle, // [NEW] 전투 계열
    battleRole?: BattleRole, // [NEW] 전투 역할 보너스
    secondaryBattleRole?: SecondaryBattleRole // [NEW] 2차 전투 역할 보너스
): DerivedStats => {
    const s = (key: keyof Stats) => Number(stats[key]) || 0;
        const ctrl = s('ctrl');
    let modPAtk = 1.0;
    let modMAtk = 1.0;
    // [NEW] 클래스 해방 단계에 따른 전투 중 물리/마법 방어력 계수 보정
    const classDefMultiplier = getDerivedDefenseMultiplierForClassTier({ shinryokuType }, skills);
    let modPDef = 1.0 + classDefMultiplier;
    let modMDef = 1.0 + classDefMultiplier;
    let modAgi = 1.0;
    let modCrit = 0; 
    let modResist = 0; 
    
    let bonusAcc = 0;
    let bonusEva = 0;
    let bonusMAcc = 0;
    let bonusMEva = 0;
    let bonusCritDmg = 0;
    let bonusCritDmgResist = 0;
    let bonusCritResist = 0;

    // [NEW] 장비 파싱용 수치
    let flatPAtk = 0;
    let flatMAtk = 0;
    let flatPDef = 0;
    let flatMDef = 0;

    // [NEW] 전투 계열 특화 무기 장착 시 물리 및 마법 공격력 증가 & 2~4차 특화 보너스 적용
    let combatStyleBonusApplied = false;
    let combatStyleBonusValue = 0;
    
    // 2~4차 특화 속성용 임시 변수
    let styleBonuses: any = {};

    if (combatStyle) {
        const styleInfo = COMBAT_STYLE_CONFIG[combatStyle];
        const styleSkillSet = getCombatStyleSkillSet(combatStyle, styleInfo?.tier || 1);

        // 1) 전투 계열 장착 전용 패시브 (Equipped Passive) 상시 적용
        if (styleSkillSet?.equippedPassive?.statBonus) {
            const eqBonus = styleSkillSet.equippedPassive.statBonus;
            if (eqBonus.pAtkRate) modPAtk += eqBonus.pAtkRate;
            if (eqBonus.mAtkRate) modMAtk += eqBonus.mAtkRate;
            if (eqBonus.pDefRate) modPDef += eqBonus.pDefRate;
            if (eqBonus.mDefRate) modMDef += eqBonus.mDefRate;
            if (eqBonus.agiRate) modAgi += eqBonus.agiRate;
            if (eqBonus.critRate) modCrit += (eqBonus.critRate * 100);
            if (eqBonus.critDmg) bonusCritDmg += eqBonus.critDmg;
            if (eqBonus.critDmgResist) bonusCritDmgResist += eqBonus.critDmgResist;
            if (eqBonus.accRate) bonusAcc += (eqBonus.accRate * 100);
            if (eqBonus.mAccRate) bonusMAcc += (eqBonus.mAccRate * 100);
            if (eqBonus.evaRate) bonusEva += (eqBonus.evaRate * 100);
            if (eqBonus.mEvaRate) bonusMEva += (eqBonus.mEvaRate * 100);
        }

        // 1-1) 해금된 전투 계열의 보유 패시브 (Learned Passive) 비율 및 명중 보너스 상시 적용
        const stylesToApply = combatStyle ? [combatStyle] : [];
        stylesToApply.forEach(st => {
            const stInfo = COMBAT_STYLE_CONFIG[st];
            const stSet = getCombatStyleSkillSet(st, stInfo?.tier || 1);
            if (stSet?.learnedPassive?.statBonus) {
                const lpBonus = stSet.learnedPassive.statBonus;
                if (lpBonus.pAtkRate) modPAtk += lpBonus.pAtkRate;
                if (lpBonus.mAtkRate) modMAtk += lpBonus.mAtkRate;
                if (lpBonus.pDefRate) modPDef += lpBonus.pDefRate;
                if (lpBonus.mDefRate) modMDef += lpBonus.mDefRate;
                if (lpBonus.critRate) modCrit += (lpBonus.critRate * 100);
                if (lpBonus.critDmg) bonusCritDmg += lpBonus.critDmg;
                if (lpBonus.critDmgResist) bonusCritDmgResist += lpBonus.critDmgResist;
                if (lpBonus.accRate) bonusAcc += (lpBonus.accRate * 100);
                if (lpBonus.mAccRate) bonusMAcc += (lpBonus.mAccRate * 100);
                if (lpBonus.evaRate) bonusEva += (lpBonus.evaRate * 100);
                if (lpBonus.mEvaRate) bonusMEva += (lpBonus.mEvaRate * 100);
            }
        });

        // 1-2) 도적 계열 전용 회피율 패시브 특화 증대
        if (styleInfo && (styleInfo.rootStyle === CombatStyle.ROGUE || combatStyle === CombatStyle.ROGUE)) {
            const rogueTier = styleInfo.tier || 1;
            const extraRogueEva = 15 + (rogueTier * 5); // 1차: +20%, 2차: +25%, 3차: +30%, 4차: +35%
            bonusEva += extraRogueEva;
            bonusMEva += extraRogueEva;
        }

        // 2) 특화 무기 장착 시 추가 시너지 및 승급 보너스 적용
        if (equipment && hasCombatStyleSpecialtyEquipped(combatStyle, equipment)) {
            if (styleInfo) {
                switch(styleInfo.tier) {
                    case 1: combatStyleBonusValue = 0.10; break;
                    case 2: combatStyleBonusValue = 0.20; break;
                    case 3: combatStyleBonusValue = 0.35; break;
                    case 4: combatStyleBonusValue = 0.50; break;
                    default: combatStyleBonusValue = 0.10; break;
                }
                modPAtk += combatStyleBonusValue;
                modMAtk += combatStyleBonusValue;
                combatStyleBonusApplied = true;
                
                if (styleInfo.bonuses) {
                    styleBonuses = styleInfo.bonuses as any;
                    if (styleBonuses.pAtk) modPAtk += styleBonuses.pAtk;
                    if (styleBonuses.mAtk) modMAtk += styleBonuses.mAtk;
                    if (styleBonuses.pDef) modPDef += styleBonuses.pDef;
                    if (styleBonuses.mDef) modMDef += styleBonuses.mDef;
                    if (styleBonuses.crit !== undefined) {
                        const critVal = styleBonuses.crit < 1 ? styleBonuses.crit * 100 : styleBonuses.crit;
                        modCrit += critVal;
                    }
                    if (styleBonuses.critDmg !== undefined) {
                        const critDmgVal = styleBonuses.critDmg >= 1 ? styleBonuses.critDmg : styleBonuses.critDmg * 100;
                        bonusCritDmg += critDmgVal;
                    }
                    if (styleBonuses.critDmgResist !== undefined) {
                        const resistVal = styleBonuses.critDmgResist >= 1 ? styleBonuses.critDmgResist : styleBonuses.critDmgResist * 100;
                        bonusCritDmgResist += resistVal;
                    }
                    if (styleBonuses.acc !== undefined) {
                        const accVal = Math.abs(styleBonuses.acc) <= 1 ? styleBonuses.acc * 100 : styleBonuses.acc;
                        bonusAcc += accVal;
                    }
                    if (styleBonuses.eva !== undefined) {
                        const evaVal = Math.abs(styleBonuses.eva) <= 1 ? styleBonuses.eva * 100 : styleBonuses.eva;
                        bonusEva += evaVal;
                    }
                    if (styleBonuses.mAcc !== undefined) {
                        const mAccVal = Math.abs(styleBonuses.mAcc) <= 1 ? styleBonuses.mAcc * 100 : styleBonuses.mAcc;
                        bonusMAcc += mAccVal;
                    }
                    if (styleBonuses.mEva !== undefined) {
                        const mEvaVal = Math.abs(styleBonuses.mEva) <= 1 ? styleBonuses.mEva * 100 : styleBonuses.mEva;
                        bonusMEva += mEvaVal;
                    }
                    if (styleBonuses.resist) modResist += styleBonuses.resist;
                }
            }
        }
    }

    // [NEW] Affection bonus
    if (affection !== undefined) {
        // 100 affection = 5% bonus to Atk
        const affectionBonus = Math.floor(affection / 100) * 0.05;
        modPAtk += affectionBonus;
        modMAtk += affectionBonus;
    }

    // [NEW] Bond bonus
    if (bondBonus !== undefined) {
        modPAtk += bondBonus;
        modMAtk += bondBonus;
    }

 // [NEW] 속성 Atk/Res 초기값 및 CTRL 보정치 계산 (기본 1.0 + Math.min(1, CTRL/10000))
    const ctrlBonusScale = Math.min(1, ctrl / 10000);
    const elementalBase = 1.0 + ctrlBonusScale;
    
    const elemental: Record<string, { atk: number; res: number }> = {};
    SHINRYOKU_TYPES_LIST.forEach(type => {
        const dmgBoost = elementalDamageBoosts?.[type] || 0;
        const resBoost = elementalResistanceBoosts?.[type] || 0;
        
        let styleAtkBonus = 0;
        let styleResBonus = 0;
        if (styleBonuses['atk_' + type]) styleAtkBonus += styleBonuses['atk_' + type];
        if (styleBonuses['res_' + type]) styleResBonus += styleBonuses['res_' + type];

        const shortType = type.replace('계', '');
        if (styleBonuses['atk_' + shortType]) styleAtkBonus += styleBonuses['atk_' + shortType];
        if (styleBonuses['res_' + shortType]) styleResBonus += styleBonuses['res_' + shortType];
        
        if ((styleBonuses['atk_원소'] || styleBonuses['atk_모든속성']) && ['불', '물', '바람', '대지', '화염계', '해수계', '질풍계', '대지계'].includes(type)) {
            styleAtkBonus += (styleBonuses['atk_원소'] || 0);
        }
        if ((styleBonuses['res_원소'] || styleBonuses['res_모든속성']) && ['불', '물', '바람', '대지', '화염계', '해수계', '질풍계', '대지계'].includes(type)) {
            styleResBonus += (styleBonuses['res_원소'] || 0);
        }

        if (styleBonuses['atk_모든속성']) styleAtkBonus += styleBonuses['atk_모든속성'];
        if (styleBonuses['res_모든속성']) styleResBonus += styleBonuses['res_모든속성'];
        
        elemental[type] = { 
            atk: elementalBase + dmgBoost + styleAtkBonus, 
            res: elementalBase + resBoost + styleResBonus 
        };
    });

    if (shinryokuType && styleBonuses.shinryoku_atk && elemental[shinryokuType]) {
        elemental[shinryokuType].atk += styleBonuses.shinryoku_atk;
    }
    if (shinryokuType && styleBonuses.shinryoku_res && elemental[shinryokuType]) {
        elemental[shinryokuType].res += styleBonuses.shinryoku_res;
    }
    if (styleBonuses['atk_에너지']) {
        modMAtk += styleBonuses['atk_에너지'];
    }

    // [MODIFIED] 보스 전리품 세트 효과 및 보스부스트 증폭 연동 (services/bossSetEffectService)
    if (equipment) {
        const setEffects = calculateBossSetEffects({ equipment } as any);
        if (setEffects.pAtkPercent > 0) modPAtk += (setEffects.pAtkPercent / 100);
        if (setEffects.mAtkPercent > 0) modMAtk += (setEffects.mAtkPercent / 100);
        if (setEffects.pDefPercent > 0) modPDef += (setEffects.pDefPercent / 100);
        if (setEffects.mDefPercent > 0) modMDef += (setEffects.mDefPercent / 100);
        if (setEffects.critChanceBonus > 0) modCrit += setEffects.critChanceBonus;
        if (setEffects.statusResistBonus > 0) modResist += setEffects.statusResistBonus;
        if (setEffects.accuracyBonus > 0) { bonusAcc += setEffects.accuracyBonus; bonusMAcc += setEffects.accuracyBonus; }
        if (setEffects.evasionBonus > 0) { bonusEva += setEffects.evasionBonus; bonusMEva += setEffects.evasionBonus; }

        Object.entries(setEffects.elementalAtkBonus).forEach(([type, boost]) => {
            if (type === '모든속성') {
                Object.keys(elemental).forEach(t => { elemental[t].atk += boost; });
            } else if (elemental[type]) {
                elemental[type].atk += boost;
            }
        });
        Object.entries(setEffects.elementalResBonus).forEach(([type, boost]) => {
            if (type === '모든속성') {
                Object.keys(elemental).forEach(t => { elemental[t].res += boost; });
            } else if (elemental[type]) {
                elemental[type].res += boost;
            }
        });
    }

    const mythicOptions: (MythicOptionType | MagyeOptionType)[] = [];
    if (equipment && (equipment as any).mythicOptions && Array.isArray((equipment as any).mythicOptions)) {
        mythicOptions.push(...(equipment as any).mythicOptions);
    }
    if (equipment && (equipment as any).mythicOption) {
        mythicOptions.push((equipment as any).mythicOption);
    }
    if (statusEffects && Array.isArray(statusEffects)) {
        statusEffects.forEach((st: any) => {
            if (st && st.mythicOptions && Array.isArray(st.mythicOptions)) {
                mythicOptions.push(...st.mythicOptions);
            }
        });
    }
    if (equipment) {
        Object.values(equipment).forEach((item: any) => {
            if (item && item.mythicOption) {
                mythicOptions.push(item.mythicOption);
            }
            if (item && item.secondaryOptions) {
                item.secondaryOptions.forEach((opt: string) => {
                    const match = opt.match(/([+-]?\d+(?:\.\d+)?)\s*(%?)/);
                    const upper = opt.toUpperCase();
                    // 공백 제거 버전 (인식 정확도)
                    const clean = opt.replace(/\s+/g, '').toUpperCase();
                    
                    if (match) {
                        const val = parseFloat(match[1]);
                        const floatVal = parseFloat(match[1]);
                        const isPercent = match[2] === '%';

                        // [NEW] 물리/마법 공격력 및 방어력 파싱 로직 추가
                        if (clean.includes("물리공격력") || clean.includes("PHYSICALATTACK")) {
                            if (isPercent) modPAtk += (floatVal / 100); else flatPAtk += floatVal;
                        }
                        else if (clean.includes("마법공격력") || clean.includes("MAGICATTACK")) {
                            if (isPercent) modMAtk += (floatVal / 100); else flatMAtk += floatVal;
                        }
                        else if (clean.includes("물리방어력") || clean.includes("PHYSICALDEFENSE")) {
                            if (isPercent) modPDef += (floatVal / 100); else flatPDef += floatVal;
                        }
                        else if (clean.includes("마법방어력") || clean.includes("MAGICDEFENSE")) {
                            if (isPercent) modMDef += (floatVal / 100); else flatMDef += floatVal;
                        }
                        else if (clean.includes("치명타율") || clean.includes("치명타확률") || clean.includes("CRITICALCHANCE")) {
                            modCrit += floatVal; // e.g. +5% -> 5% 추가
                        }
                        else if (clean.includes("상태이상저항") || clean.includes("STATUSRESIST")) {
                            modResist += floatVal;
                        }
                        else if (clean.includes("상태이상면역")) {
                            modResist += 100;
                        }

                        // [NEW] 모든 속성 통합 파싱 로직 추가
                        if (upper.includes("모든 속성") || upper.includes("전체 속성") || upper.includes("ALL ATTR") || upper.includes("ALL ELEMENT")) {
                            if (upper.includes("피해") || upper.includes("ATTACK") || upper.includes("ATK")) {
                                 SHINRYOKU_TYPES_LIST.forEach(t => elemental[t].atk += floatVal / 100);
                            } else if (upper.includes("저항") || upper.includes("RESIST") || upper.includes("RES")) {
                                 SHINRYOKU_TYPES_LIST.forEach(t => elemental[t].res += floatVal / 100);
                            }
                        }
                        if (upper.includes("물리 명중률") || upper.includes("PHYSICAL ACCURACY") || clean.includes("물리명중률") || clean.includes("PHYSICALACCURACY")) bonusAcc += floatVal;
                        else if (upper.includes("물리 회피율") || upper.includes("PHYSICAL EVASION") || clean.includes("물리회피율") || clean.includes("PHYSICALEVASION")) bonusEva += floatVal;
                        else if (upper.includes("마법 명중률") || upper.includes("MAGIC ACCURACY") || clean.includes("마법명중률") || clean.includes("MAGICACCURACY")) bonusMAcc += floatVal;
                        else if (upper.includes("마법 회피율") || upper.includes("MAGIC EVASION") || clean.includes("마법회피율") || clean.includes("MAGICEVASION")) bonusMEva += floatVal;
                        else if (clean.includes("명중률") || upper.includes("ACCURACY")) { bonusAcc += floatVal; bonusMAcc += floatVal; }
                        else if (clean.includes("회피율") || upper.includes("EVASION")) { bonusEva += floatVal; bonusMEva += floatVal; }
                        else if (upper.includes("치명타 피해 감소") || upper.includes("CRITICAL DAMAGE REDUCTION")) bonusCritDmgResist += floatVal;
                        else if (upper.includes("치명타 저항") || upper.includes("CRITICAL RESIST") || upper.includes("CRIT RESIST") || clean.includes("치명타저항")) bonusCritResist += floatVal;
                        else if (upper.includes("치명타 피해") || upper.includes("CRITICAL DAMAGE")) bonusCritDmg += floatVal;
                         // [MODIFIED] 속성 피해/저항 장비 보너스 파싱 - 퍼센트 단위 정규화 적용
                        SHINRYOKU_TYPES_LIST.forEach(type => {
                            const typeName = type.replace('계', '');
                            if (upper.includes(typeName) && upper.includes("피해")) {
                                elemental[type].atk += floatVal / 100;
                            } else if (upper.includes(typeName) && upper.includes("저항")) {
                                elemental[type].res += floatVal / 100;
                            }
                        });
                    }
                });
            }
        });
    }


    const rawModPAtkList: number[] = [];
    const rawModMAtkList: number[] = [];
    const rawModPDefList: number[] = [];
    const rawModMDefList: number[] = [];
    const rawModAgiList: number[] = [];
    const rawModCritList: number[] = [];
    const rawBonusAccList: number[] = [];
    const rawBonusMAccList: number[] = [];
    const rawBonusEvaList: number[] = [];
    const rawBonusMEvaList: number[] = [];
    const elementalAtkMap: Record<string, number[]> = {};
    const elementalResMap: Record<string, number[]> = {};

    if (statusEffects && statusEffects.length > 0) {
        refreshBuffDiminishingStatus(statusEffects, shinryokuType);
    }

    statusEffects.forEach(effect => {
        if (effect.name === "감전") { modPDef *= 0.85; modMDef *= 0.85; }
        if (effect.name === "빙결") { modPDef *= 0.95; modMDef *= 0.95; }
        if (effect.name === "암흑") { modAgi *= 0.85; }
        if (effect.name === "공포") { modPAtk *= 0.8; modMAtk *= 0.8; modCrit -= 10; }
        if (effect.name === "속박") { modPDef *= 0.8; modMDef *= 0.8; }
        if (effect.name === "소멸") { modPAtk *= 0.8; modMAtk *= 0.8; modPDef *= 0.75; modMDef *= 0.75; }
        if (effect.name === "파열") { modPDef *= 0.7; modMDef *= 0.7; }
        if (effect.name === "월침") { modPDef *= 0.8; modMDef *= 0.8; modCrit -= 20; }
        if (effect.name === "월암") { modPAtk *= 0.7; modMAtk *= 0.7; modAgi *= 0.7; }
        if (effect.name === "냉기") { modAgi *= 0.5; }
        
        const effectStr = effect.effect || "";
        const buffs = ['STR', 'INT', 'WIS', 'DEF', 'AGI', 'CTRL'];
        buffs.forEach(stat => {
            const regex = new RegExp(`${stat}\\s*([+-]\\d+(\\.\\d+)?)%`, 'i');
            const match = effectStr.match(regex);
            if (match) {
                const val = parseFloat(match[1]) / 100;
                if (stat === 'STR') rawModPAtkList.push(val);
                if (stat === 'INT') rawModMAtkList.push(val);
                if (stat === 'DEF') { rawModPDefList.push(val); rawModMDefList.push(val); }
                if (stat === 'AGI') { rawModAgiList.push(val); rawModPAtkList.push(val * 0.3); }
                if (stat === 'WIS') { rawModMDefList.push(val); rawModMAtkList.push(val * 0.2); }
                if (stat === 'CTRL') rawModCritList.push(val * 10);
            }
        });

        const derivedBuffs = [
            { key: 'P.Atk', var: 'modPAtk' },
            { key: 'M.Atk', var: 'modMAtk' },
            { key: 'P.Def', var: 'modPDef' },
            { key: 'M.Def', var: 'modMDef' },
            { key: 'Acc', var: 'bonusAcc' },
            { key: 'P.Acc', var: 'bonusAcc' },
            { key: 'MAcc', var: 'bonusMAcc' },
            { key: 'M.Acc', var: 'bonusMAcc' },
            { key: 'Eva', var: 'bonusEva' },
            { key: 'P.Eva', var: 'bonusEva' },
            { key: 'MEva', var: 'bonusMEva' },
            { key: 'M.Eva', var: 'bonusMEva' },
            { key: '물리공격력', var: 'modPAtk' },
            { key: '마법공격력', var: 'modMAtk' },
            { key: '물리방어력', var: 'modPDef' },
            { key: '마법방어력', var: 'modMDef' },
            { key: '물리 공격력', var: 'modPAtk' },
            { key: '마법 공격력', var: 'modMAtk' },
            { key: '물리 방어력', var: 'modPDef' },
            { key: '마법 방어력', var: 'modMDef' },
            { key: '물리명중률', var: 'bonusAcc' },
            { key: '마법명중률', var: 'bonusMAcc' },
            { key: '물리회피율', var: 'bonusEva' },
            { key: '마법회피율', var: 'bonusMEva' },
            { key: '물리 명중률', var: 'bonusAcc' },
            { key: '마법 명중률', var: 'bonusMAcc' },
            { key: '물리 회피율', var: 'bonusEva' },
            { key: '마법 회피율', var: 'bonusMEva' },
            { key: 'ATK', var: 'bothAtk' },
            { key: '공격력', var: 'bothAtk' }
        ];

        derivedBuffs.forEach(db => {
            const regex = new RegExp(`(?:^|[^a-zA-Z가-힣])${db.key.replace('.', '\\.')}\\s*([+-]\\d+(\\.\\d+)?)%`, 'i');
            const match = effectStr.match(regex);
            if (match) {
                const val = parseFloat(match[1]);
                if (db.var === 'modPAtk') rawModPAtkList.push(val / 100);
                else if (db.var === 'modMAtk') rawModMAtkList.push(val / 100);
                else if (db.var === 'bothAtk') { rawModPAtkList.push(val / 100); rawModMAtkList.push(val / 100); }
                else if (db.var === 'modPDef') rawModPDefList.push(val / 100);
                else if (db.var === 'modMDef') rawModMDefList.push(val / 100);
                else if (db.var === 'bonusAcc') rawBonusAccList.push(val);
                else if (db.var === 'bonusMAcc') rawBonusMAccList.push(val);
                else if (db.var === 'bonusEva') rawBonusEvaList.push(val);
                else if (db.var === 'bonusMEva') rawBonusMEvaList.push(val);
            }
        });

        // [NEW] 속성 피해/저항 버프 파싱
        SHINRYOKU_TYPES_LIST.forEach(type => {
            const shortType = type.replace('계', '');
            if (effectStr.includes(type) || effectStr.includes(shortType)) {
                const resRegex = new RegExp(`(?:${type}|${shortType})\\s*(?:저항|내성|방어|속성\\s*저항)\\s*([+-]\\d+(\\.\\d+)?)%`, 'i');
                const resMatch = effectStr.match(resRegex);
                if (resMatch) {
                    if (!elementalResMap[type]) elementalResMap[type] = [];
                    elementalResMap[type].push(parseFloat(resMatch[1]) / 100);
                }
                const dmgRegex = new RegExp(`(?:${type}|${shortType})\\s*(?:피해|공격력|데미지|속성\\s*피해)?\\s*([+-]\\d+(\\.\\d+)?)%`, 'i');
                const dmgMatch = effectStr.match(dmgRegex);
                if (dmgMatch && !resMatch) {
                    if (!elementalAtkMap[type]) elementalAtkMap[type] = [];
                    elementalAtkMap[type].push(parseFloat(dmgMatch[1]) / 100);
                }
            }
        });

        // 모든 속성 버프
        const allDmgMatch = effectStr.match(/(?:모든\s*속성|전체\s*속성|원소)\s*(?:피해|데미지|공격력)?\s*([+-]\d+(\\.\\d+)?)%/i);
        if (allDmgMatch) {
            const val = parseFloat(allDmgMatch[1]) / 100;
            SHINRYOKU_TYPES_LIST.forEach(t => { 
                if (!elementalAtkMap[t]) elementalAtkMap[t] = [];
                elementalAtkMap[t].push(val); 
            });
        }
        const allResMatch = effectStr.match(/(?:모든\s*속성|전체\s*속성|원소)\s*(?:저항|내성|방어)\s*([+-]\d+(\\.\\d+)?)%/i);
        if (allResMatch) {
            const val = parseFloat(allResMatch[1]) / 100;
            SHINRYOKU_TYPES_LIST.forEach(t => { 
                if (!elementalResMap[t]) elementalResMap[t] = [];
                elementalResMap[t].push(val); 
            });
        }
    });

    // 동일 스탯/계열 버프 중첩 시 50% 반감 점감 적용 합산
    modPAtk += calculateDiminishingBuffSum(rawModPAtkList);
    modMAtk += calculateDiminishingBuffSum(rawModMAtkList);
    modPDef += calculateDiminishingBuffSum(rawModPDefList);
    modMDef += calculateDiminishingBuffSum(rawModMDefList);
    modAgi += calculateDiminishingBuffSum(rawModAgiList);
    modCrit += calculateDiminishingBuffSum(rawModCritList);
    bonusAcc += calculateDiminishingBuffSum(rawBonusAccList);
    bonusMAcc += calculateDiminishingBuffSum(rawBonusMAccList);
    bonusEva += calculateDiminishingBuffSum(rawBonusEvaList);
    bonusMEva += calculateDiminishingBuffSum(rawBonusMEvaList);

    SHINRYOKU_TYPES_LIST.forEach(t => {
        if (elemental[t]) {
            if (elementalAtkMap[t]) elemental[t].atk += calculateDiminishingBuffSum(elementalAtkMap[t]);
            if (elementalResMap[t]) elemental[t].res += calculateDiminishingBuffSum(elementalResMap[t]);
        }
    });

    let masteryPAtkMult = 1.0;
    let masteryMAtkMult = 1.0;
    let masteryPDefMult = 1.0;
    let masteryMDefMult = 1.0;
    let masteryAccMult = 1.0;
    let masteryMAccMult = 1.0;

    if (weaponMastery && weaponMastery.level > 0) {
        const atkBonus = weaponMastery.level * 0.005; // Lv.100 시 ×1.5배 곱연산
        const criterionBonus = weaponMastery.level * 0.1;
        const accMasteryRate = Math.min(1.0, weaponMastery.level * WEAPON_MASTERY_ACCURACY_PER_LEVEL); // 레벨당 +1%, 최대 +100% (×2.0배 곱연산)
        const magicTypes: WeaponType[] = ['Staff', 'Energy', 'Grimoire'];
        if (magicTypes.includes(weaponMastery.type)) {
            masteryMAtkMult *= (1 + atkBonus);
            masteryMAccMult *= (1 + accMasteryRate);
        } else {
            masteryPAtkMult *= (1 + atkBonus);
            masteryAccMult *= (1 + accMasteryRate);
        }
        modCrit += criterionBonus;
    }

    if (subMastery && subMastery.level > 0) {
        const level = subMastery.level;
        const subAccMasteryRate = Math.min(1.0, level * WEAPON_MASTERY_ACCURACY_PER_LEVEL); // 레벨당 +1%, 최대 +100% (×2.0배 곱연산)
        if (subMastery.type === 'Shield') {
            masteryPDefMult *= (1 + level * 0.005);
            masteryMDefMult *= (1 + level * 0.005);
            masteryAccMult = Math.max(masteryAccMult, 1 + subAccMasteryRate);
            masteryMAccMult = Math.max(masteryMAccMult, 1 + subAccMasteryRate);
        } else if (subMastery.type === 'Orb') {
            masteryMDefMult *= (1 + level * 0.005);
            modCrit += (level * 0.1); 
            masteryMAccMult = Math.max(masteryMAccMult, 1 + subAccMasteryRate);
        } else if (subMastery.type === 'SubSword') {
            masteryPAtkMult *= (1 + level * 0.005);
            modCrit += (level * 0.1); 
            masteryAccMult = Math.max(masteryAccMult, 1 + subAccMasteryRate);
        }
    }

    if (elementalSynergy) {
        const weapon = equipment?.weapon;
        const resMult = 0.5 + (weapon?.divineLevel || 0) * 0.01; // 배율 보정 (기본 1.5배이므로 0.5 더함)
        modPAtk += resMult;
        modMAtk += resMult;
    }

    if (skills) {
        // [MODIFIED] Collect all equipped weapon types
        let equippedWeaponTypes: string[] = [];
        if (equipment) {
            if (equipment.weapon) {
                const type = getWeaponTypeFromItem(equipment.weapon);
                if (type) equippedWeaponTypes.push(type);
            }
            if (equipment.subWeapon) {
                const type = getWeaponTypeFromItem(equipment.subWeapon);
                if (type) equippedWeaponTypes.push(type);
            }
        }
        if (weaponMastery?.type && !equippedWeaponTypes.includes(weaponMastery.type)) {
            equippedWeaponTypes.push(weaponMastery.type);
        }
        if (subMastery?.type && !equippedWeaponTypes.includes(subMastery.type)) {
            equippedWeaponTypes.push(subMastery.type);
        }
        const hasNoEquip = !equipment || (!equipment.weapon && !equipment.subWeapon);

        skills.forEach(skill => {
            const isPassive = skill.type === SkillType.PASSIVE || 
                String(skill.type).toUpperCase() === 'PASSIVE' || 
                String(skill.type) === '패시브' || 
                Boolean((skill as any).isPassive);

            if (isPassive) {
                const formula = skill.effectFormula || ""; 
                const skillName = skill.name || "";
                const skillDesc = skill.description || "";
                const level = skill.level || 1;
                
                const passiveScaleAdd = skill.finalEnhanceData?.passiveScaleBonus || 0;
                
                if (formula.includes('ENHANCE_ATK')) {
                    const boost = 0.5 + (level * (0.01 + (passiveScaleAdd / 100)));
                    modPAtk += boost;
                    modMAtk += boost;
                }
                if (formula.includes('ENHANCE_DEF')) {
                    const boost = 0.5 + (level * (0.01 + (passiveScaleAdd / 100)));
                    modPDef += boost;
                    modMDef += boost;
                }
                if (formula.includes('STEEL_IRON')) {
                    const boost = 50 + (level * (0.1 + (passiveScaleAdd / 10)));
                    modResist += boost;
                }

                // 1. 패시브 전투 슬롯 보너스
                if (skill.finalEnhanceData?.passiveCombatSlot) {
                    const csStat = String(skill.finalEnhanceData.passiveCombatSlot.stat || '');
                    if (csStat.includes('치명타율')) modCrit += 5;
                    else if (csStat.includes('명중률')) { bonusAcc += 5; bonusMAcc += 5; }
                    else if (csStat.includes('회피율')) { bonusEva += 5; bonusMEva += 5; }
                    else if (csStat.includes('상태이상 저항')) modResist += 5;
                    else if (csStat.includes('치명타 피해량')) bonusCritDmg += 15;
                }

                // 2. 신력 및 속성 공명 보너스 (선택한 신력 계통별 적용)
                if (skill.finalEnhanceData?.passiveElementalResonance) {
                    const elData = skill.finalEnhanceData.passiveElementalResonance;
                    const targetEl = elData.element || '모든 속성';
                    const typeStr = elData.type || '속성 피해';
                    const boostVal = (elData.value || 10) / 100;

                    const isAll = targetEl === '모든 속성' || !targetEl;
                    const isAtk = typeStr.includes('피해') || typeStr.includes('&');
                    const isRes = typeStr.includes('저항') || typeStr.includes('&');

                    SHINRYOKU_TYPES_LIST.forEach(t => {
                        if (isAll || t === targetEl || t.includes(targetEl.replace('계',''))) {
                            if (elemental[t]) {
                                if (isAtk) elemental[t].atk += boostVal;
                                if (isRes) elemental[t].res += boostVal;
                            }
                        }
                    });
                }

                // 3. 수치 한계 돌파 시 기본 스탯 보정 (모든 패시브에 대한 보편 적용)
                if (passiveScaleAdd > 0) {
                    const baseScaleBoost = (passiveScaleAdd * level) / 100;
                    modPAtk += baseScaleBoost;
                    modMAtk += baseScaleBoost;
                    modPDef += baseScaleBoost;
                    modMDef += baseScaleBoost;
                }

                // 4. 신력특수개방 계열 스킬 (번개효과, 열기효과, 재생효과 등) 전용 보너스 반영
                const isShinryokuSpecial = skillName.includes('신력') || skillDesc.includes('신력') ||
                    skillName.includes('번개') || skillName.includes('열기') || skillName.includes('재생') ||
                    skillName.includes('독성') || skillName.includes('빙결') || skillName.includes('신성') || skillName.includes('암흑') ||
                    skillDesc.includes('번개효과') || skillDesc.includes('열기효과') || skillDesc.includes('재생효과');

                if (isShinryokuSpecial && passiveScaleAdd > 0) {
                    const specBoost = (passiveScaleAdd * level) / 100;
                    if (skillName.includes('번개') || skillName.includes('뇌전') || skillDesc.includes('번개')) {
                        if (elemental['전격계']) { elemental['전격계'].atk += specBoost; elemental['전격계'].res += specBoost; }
                    }
                    if (skillName.includes('열기') || skillName.includes('화염') || skillDesc.includes('열기')) {
                        if (elemental['화염계']) { elemental['화염계'].atk += specBoost; elemental['화염계'].res += specBoost; }
                    }
                    if (skillName.includes('빙결') || skillName.includes('냉기') || skillDesc.includes('빙결')) {
                        if (elemental['빙결계']) { elemental['빙결계'].atk += specBoost; elemental['빙결계'].res += specBoost; }
                    }
                    if (skillName.includes('독성') || skillName.includes('암흑') || skillDesc.includes('독성')) {
                        if (elemental['암흑계']) { elemental['암흑계'].atk += specBoost; elemental['암흑계'].res += specBoost; }
                    }
                }

                // 5. 정규식 공식 파싱
                const regex = /\[([\s\w가-힣:]+)\] \+(\d+(?:\.\d+)?)% (?: \(\+(\d+(?:\.\d+)?)% per Lv\))?(?: \[COND: (.+)\])?/g;
                let match;
                while ((match = regex.exec(formula)) !== null) {
                    const target = match[1];
                    const basePercent = parseFloat(match[2]);
                    const scalePercent = match[3] ? parseFloat(match[3]) : 1;
                    const condition = match[4];
                    
                    if (!condition || equippedWeaponTypes.includes(condition) || skill.finalEnhanceData?.passiveConditional || hasNoEquip) {
                        const totalPercent = basePercent + ((scalePercent + passiveScaleAdd) * level);
                        
                        // 특정 속성 선택형 패시브 체크
                        const matchedType = SHINRYOKU_TYPES_LIST.find(t => target.includes(t.replace('계','')));
                        if (matchedType) {
                            if (target.includes('저항') || target.includes('Res')) {
                                elemental[matchedType].res += totalPercent / 100;
                            } else if (target.includes('피해') || target.includes('Atk')) {
                                elemental[matchedType].atk += totalPercent / 100;
                            }
                        } else {
                            // 일반 전투 스탯
                            if (target === 'CritChance' || target === '치명타율') modCrit += totalPercent;
                            else if (target === 'StatusResist'|| target === '상태이상 저항' || target === '상태이상저항') modResist += totalPercent;
                            else if (target === 'CritDmgResist' || target === '치명타 피해 감소') bonusCritDmgResist += totalPercent;
                            else if (target === 'CritResist' || target === '치명타 저항' || target === '치명타저항') bonusCritResist += totalPercent;
                            else if (target === 'CritDamage' || target === '치명타 피해량') bonusCritDmg += totalPercent;
                            else if (target === 'Acc' || target === '물리명중률' || target === '물리 명중률' || target === 'P.Acc') bonusAcc += totalPercent;
                            else if (target === 'MAcc' || target === '마법명중률' || target === '마법 명중률' || target === 'M.Acc') bonusMAcc += totalPercent;
                            else if (target === 'Eva' || target === '물리회피율' || target === '물리 회피율' || target === 'P.Eva') bonusEva += totalPercent;
                            else if (target === 'MEva' || target === '마법회피율' || target === '마법 회피율' || target === 'M.Eva') bonusMEva += totalPercent;
                            else if (target === 'P.Atk' || target === 'PAtk' || target === '물리공격력' || target === '물리 공격력' || target === '공격력') modPAtk += totalPercent / 100;
                            else if (target === 'M.Atk' || target === 'MAtk' || target === '마법공격력' || target === '마법 공격력') modMAtk += totalPercent / 100;
                            else if (target === 'P.Def' || target === 'PDef' || target === '물리방어력' || target === '물리 방어력' || target === '방어력') modPDef += totalPercent / 100;
                            else if (target === 'M.Def' || target === 'MDef' || target === '마법방어력' || target === '마법 방어력') modMDef += totalPercent / 100;
                        }
                    }
                }
            }
        });
    }


    // [NEW] 전투 역할 기반 보너스 적용 (1차, 2차 세부 역할, 올라운더)
    if (secondaryBattleRole && secondaryBattleRole !== SecondaryBattleRole.NONE) {
        if (secondaryBattleRole === SecondaryBattleRole.PHYSICAL_DEALER) {
            modPAtk += 0.10;
            bonusAcc += 10;
        } else if (secondaryBattleRole === SecondaryBattleRole.MAGIC_DEALER) {
            modMAtk += 0.10;
            bonusMAcc += 10;
        } else if (secondaryBattleRole === SecondaryBattleRole.PURE_TANKER) {
            modPDef += 0.12;
            modMDef += 0.12;
        } else if (secondaryBattleRole === SecondaryBattleRole.DEALING_TANKER) {
            modPDef += 0.06;
            modMDef += 0.06;
            modPAtk += 0.06;
            bonusAcc += 6;
        } else if (secondaryBattleRole === SecondaryBattleRole.SAVE_TANKER) {
            modPDef += 0.08;
            modMDef += 0.08;
            modResist += 8;
        } else if (secondaryBattleRole === SecondaryBattleRole.HEALER) {
            // 회복 효과 +5% (스킬 회복량 계산 시 roleBonusService.getHealerHealMultiplier 로 반영)
        } else if (secondaryBattleRole === SecondaryBattleRole.BUFFER) {
            modPAtk += 0.02; // 본인 +2% (동료 +2%는 전투 중 roleBonusService.refreshBufferSupport 가 상태로 부여)
            modMAtk += 0.02;
        } else if (secondaryBattleRole === SecondaryBattleRole.DEBUFFER) {
            bonusMAcc += 8; // 마법 명중 및 제어 적중 보정
        } else if (secondaryBattleRole === SecondaryBattleRole.ALLROUNDER) {
            modPAtk += 0.04;
            modMAtk += 0.04;
            modPDef += 0.04;
            modMDef += 0.04;
            bonusAcc += 4;
            bonusMAcc += 4;
        }
    } else if (battleRole) {
        if (battleRole === BattleRole.DEALER) { // 딜러
            modPAtk += 0.08; // 공격력 +8%
            modMAtk += 0.08;
            bonusAcc += 8;   // 명중률 +8%
            bonusMAcc += 8;
        } else if (battleRole === BattleRole.TANKER) { // 탱커
            modPDef += 0.10; // 물리 방어력 +10%
            modMDef += 0.10; // 마법 방어력 +10%
        } else if (battleRole === BattleRole.ALLROUNDER) { // 올라운더
            modPAtk += 0.04;
            modMAtk += 0.04;
            modPDef += 0.04;
            modMDef += 0.04;
            bonusAcc += 4;
            bonusMAcc += 4;
        } else if (battleRole === BattleRole.SUPPORTER) { // 서포터
            // MP 회복량 1%는 라운드 종료 시 MP 회복 로직에서 처리
        }
    }

    const agi = s('agi') * modAgi;
   
    const str = s('str');
    const int = s('int');
    const wis = s('wis');
    const def = s('def');

    // 최종 파생 스탯 계산 (Base + Flat) * Multiplier * WeaponMasteryMultiplier(곱연산)
    const pAtk = ((str * 1.0) + (agi * 0.3) + flatPAtk) * modPAtk * masteryPAtkMult;
    const mAtk = ((int * 1.0) + (wis * 0.3) + flatMAtk) * modMAtk * masteryMAtkMult;
    const pDef = (def * 0.8 + flatPDef) * modPDef * masteryPDefMult;
    const mDef = ((def * 0.4) + (wis * 0.4) + flatMDef) * modMDef * masteryMDefMult;
    
    // [NEW] 치명타 피해량 계산 로직 구현
    // 기본: 1.4 + (CTRL / 1,000,000) * 1.1. CTRL 100만 도달 시 최대 2.5배.
    const statCritDamage = Math.min(2.5, 1.4 + (ctrl / 1000000) * 1.1);
    // 장비 보너스 합산 (예: 치명타 피해량 +20% -> 0.2 더함)
    const critDamage = statCritDamage + (bonusCritDmg / 100);
    const baseCrit = 5 + (ctrl * 0.000001) + (agi * 0.000001);
    const criterionChance = Math.min(100, Math.max(0, baseCrit + modCrit));
    
    const statusResist = Math.min(100, (ctrl / (ctrl + 10000)) * 100 + modResist);

    const comprehensiveBonus = ((stats.str + stats.int + stats.wis + stats.def + stats.agi + stats.ctrl) / 6) * 0.005;
    
    // 기초 명중률 및 회피율 스탯
    const baseAcc = 85 + (stats.agi * 0.01) + (stats.str * 0.005) + comprehensiveBonus;
    const baseEva = (stats.agi * 0.0075) + (stats.wis * 0.0035);
    const baseMAcc = 85 + (stats.wis * 0.01) + (stats.int * 0.005) + comprehensiveBonus;
    const baseMEva = (stats.wis * 0.0075) + (stats.agi * 0.0035);

    // 곱연산 배율 적용 (기초 스탯 × (1 + 명중/회피 보너스% / 100) × 무기숙련도 명중 배율(최대 2배))
    const accuracy = Math.max(1, baseAcc * (1 + (bonusAcc / 100)) * masteryAccMult);
    const evasion = Math.max(0, baseEva * (1 + (bonusEva / 100)));
    const mAccuracy = Math.max(1, baseMAcc * (1 + (bonusMAcc / 100)) * masteryMAccMult);
    const mEvasion = Math.max(0, baseMEva * (1 + (bonusMEva / 100)));
    const critDmgResist = Math.min(95, bonusCritDmgResist); // [NEW] 치명타 피해 감소 (장비 및 특화 등 옵션 전용)
    const critResist = Math.min(100, Math.max(0, bonusCritResist)); // [NEW] 치명타 저항

    return {
        pAtk: isNaN(pAtk) ? 0 : pAtk,
        mAtk: isNaN(mAtk) ? 0 : mAtk,
        pDef: isNaN(pDef) ? 0 : pDef,
        mDef: isNaN(mDef) ? 0 : mDef,
        critChance: isNaN(criterionChance) ? 0 : criterionChance,
        critDamage: isNaN(critDamage) ? 1.4 : critDamage,
        critDmgResist: isNaN(critDmgResist) ? 0 : critDmgResist,
        critResist: isNaN(critResist) ? 0 : critResist,
        statusResist: isNaN(statusResist) ? 0 : statusResist,
        accuracy: isNaN(accuracy) ? 95 : accuracy,
        evasion: isNaN(evasion) ? 0 : evasion,
        mAccuracy: isNaN(mAccuracy) ? 95 : mAccuracy, // [NEW]
        mEvasion: isNaN(mEvasion) ? 0 : mEvasion, 
        elemental, // [NEW] 반환값에 속성 데이터 포함      // [NEW]
        mythicOptions, // [NEW]
        combatStyleBonus: combatStyleBonusApplied, // [NEW]
        ctrlPenetration: calculateControlPenetration(ctrl),
        ctrlResist: calculateControlResistance(ctrl)
    };
};
