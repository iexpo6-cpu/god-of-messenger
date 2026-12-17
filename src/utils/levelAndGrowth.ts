/**
 * 경험치·레벨업·스킬 레벨업·초월 해방·숙련도 등 성장 처리.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Companion, MercenaryRank, ClassTier, SkillType, Character, Base, MonsterStage, BaseResources, Stats, WeaponType } from '../types';
import { NATION_DATA, TRANSCENDENCE_SANCTUARY_STEP_PER_FACILITY_LEVEL, CLASS_BASE_MAX_LEVEL, TRANSCENDENCE_SANCTUARY_UNLOCK_STEP, MONSTER_STAGE_MAX_LEVEL, WEAPON_MASTERY_MAX_LEVEL } from '../constants';
import { generateName, getStatPointsPerLevel } from './npcGeneration';
import { getReputationRangeByRank } from '../mercenaryRankUp';
import { assignRandomCombatStyle } from './combatStyleUtils';
import { getLevelUpMpReductionBonus } from '../services/aoeSkillEnhanceService';
import { calculateFinalStats } from './statCalculation';
import { processAutomaticGrowth } from '../services/companionGrowthService';

export const getPeerAge = (playerAgeStr: string) => {
    const ageNum = parseInt(String(playerAgeStr ?? '').replace(/[^0-9]/g, ''), 10);
    if (isNaN(ageNum)) return `${Math.floor(Math.random() * 10) + 20}세`; 
    if (ageNum >= 11 && ageNum <= 13) return `${Math.floor(Math.random() * 3) + 11}세`;
    if (ageNum >= 14 && ageNum <= 16) return `${Math.floor(Math.random() * 3) + 14}세`;
    if (ageNum >= 17 && ageNum <= 19) return `${Math.floor(Math.random() * 3) + 17}세`;
    return `${Math.floor(Math.random() * 15) + 20}세`;
};

export const getRequiredExp = (lvl: number) => {
    if (lvl < 30) return lvl * 100;
    if (lvl < 100) return lvl * 200; 
    if (lvl < 200) return lvl * 500; 
    if (lvl < 300) return lvl * 1000;
    if (lvl < 400) return lvl * 1500;
    if (lvl < 500) return lvl * 2000;
    if (lvl < 600) return lvl * 3000;
    if (lvl < 700) return lvl * 4000;
    if (lvl < 800) return lvl * 5000;
    if (lvl < 900) return lvl * 6000;
    if (lvl < 1000) return lvl * 7500;
    if (lvl < 1500) return lvl * 10000;
    if (lvl < 2000) return lvl * 15000;
    if (lvl < 3000) return lvl * 16000;
    if (lvl < 5000) return lvl * 18000;
    return lvl * 20000;
};

/**
 * 초반 몬스터 경험치 상한.
 * 레벨 10까지는 같은 레벨 몬스터 약 5마리(보스는 1마리)를 잡아야 1레벨이 오르도록 묶고,
 * 레벨 100까지 2.8마리로 천천히 풀어 준다 (100레벨의 원래 보상 비율과 이어지게).
 * 100레벨부터는 원래 보상 그대로.
 */
export const capEarlyMonsterExp = (monsterLevel: number, exp: number, isBoss = false): number => {
    const lv = Math.max(1, Math.floor(monsterLevel || 1));
    if (lv >= 100) return exp;
    const t = lv <= 10 ? 0 : (lv - 10) / 90;
    const killsPerLevel = 5 - t * 2.2;
    // 보스: 10레벨까지 1마리 ≈ 1레벨, 99레벨엔 1마리 ≈ 3.6레벨로 늘려 100레벨 원래 보상(레벨×1800 ÷ 필요치 500×레벨)과 이어지게
    const bossMult = 5 + t * 5.08;
    const cap = Math.round((getRequiredExp(lv) / killsPerLevel) * (isBoss ? bossMult : 1));
    return Math.min(exp, Math.max(10, cap));
};

export const migrateCompanion =(comp: any, baseLevel?: number, playerAgeStr?: string, currentYear?: number): Companion => {
    let level = comp.level || 1;
    if (baseLevel && (level === 1 || !comp.level)) level = Math.max(1, Math.floor(Math.random() * baseLevel) + 1);
    
    let stats = comp.stats || { hp: 100, maxHp: 100, mp: 50, maxMp: 50, str: 10, int: 10, wis: 10, def: 10, agi: 10, ctrl: 10 };
    const baseKeys = ['str', 'int', 'wis', 'def', 'agi', 'ctrl'];
    let currentTotalPoints = baseKeys.reduce((sum, key) => sum + (stats[key] || 0), 0) + Math.floor((stats.maxHp || 100) / 10) + Math.floor((stats.maxMp || 50) / 10);
    const targetTotalPoints = level * 10;
    if (currentTotalPoints < targetTotalPoints) {
        let diff = targetTotalPoints - currentTotalPoints;
        while(diff > 0) {
            const roll = Math.random();
            if (roll < 0.7) { const rKey = baseKeys[Math.floor(Math.random() * baseKeys.length)]; stats[rKey] = (stats[rKey] || 0) + 1; } 
            else if (roll < 0.85) { stats.maxHp = (stats.maxHp || 0) + 10; stats.hp = stats.maxHp; } 
            else { stats.maxMp = (stats.maxMp || 0) + 10; stats.mp = stats.maxMp; }
            diff--;
        }
    }

    if (!stats.maxHp || stats.maxHp < 100) { stats.maxHp = Math.max(100, level * 200); stats.hp = stats.maxHp; }
    if (!stats.maxMp || stats.maxMp < 50) { stats.maxMp = Math.max(50, level * 200); stats.mp = stats.maxMp; }

    const genders = ["남성", "여성"];
    const finalGender = comp.gender && comp.gender !== "알 수 없음" ? comp.gender : genders[Math.floor(Math.random() * genders.length)];
    const modernNations = Object.keys(NATION_DATA);
    let finalNation = comp.nation;
    if (!finalNation || finalNation === "알 수 없음" || finalNation === "국적 불명") { 
        finalNation = "대한민국"; 
    }

    let finalRace = comp.race || "인간";
    if (finalRace.length > 10 || finalRace.includes("\n") || finalRace.includes(",")) finalRace = "인간"; 

    let finalName = comp.name;
    const isDefaultName = !finalName || finalName === "이름 없음" || finalName === "Unknown";
    if (isDefaultName) { 
        const genderParam = finalGender === "남성" ? "male" : "female";
        finalName = generateName(finalNation, genderParam);
    }

    const currentYr = currentYear || 2000;
    const hasValidBirthYear = typeof comp.birthYear === 'number' && !Number.isNaN(comp.birthYear);
    let finalBirthYear: number;
    let finalAgeStr: string;

    if (hasValidBirthYear) {
        finalBirthYear = comp.birthYear;
        finalAgeStr = `${Math.max(0, currentYr - finalBirthYear)}세`;
    } else {
        const rawAgeStr = (comp.age && comp.age !== "알 수 없음")
            ? comp.age
            : (playerAgeStr ? getPeerAge(playerAgeStr) : `${Math.floor(Math.random() * 10) + 20}세`);
        const ageMatch = String(rawAgeStr ?? '').match(/\d+/);
        const ageNum = ageMatch ? parseInt(ageMatch[0], 10) : 20;
        finalBirthYear = currentYr - ageNum;
        finalAgeStr = `${ageNum}세`;
    }

    const mercenaryRank = comp.mercenaryRank || MercenaryRank.F;
    const reputationRange = getReputationRangeByRank(mercenaryRank);
    const reputation = comp.reputation || Math.floor(Math.random() * (reputationRange.max - reputationRange.min + 1)) + reputationRange.min;

    let finalClassTier = comp.classTier || ClassTier.NONE;
    if (!comp.isCustom) {
        if (level < 30 && finalClassTier !== ClassTier.NONE && finalClassTier !== ClassTier.F) {
            finalClassTier = ClassTier.NONE;
        } else if (level < 100 && (finalClassTier === ClassTier.SECOND || finalClassTier === ClassTier.LAST || finalClassTier === ClassTier.FINAL)) {
            finalClassTier = ClassTier.FIRST;
        } else if (level < 300 && (finalClassTier === ClassTier.LAST || finalClassTier === ClassTier.FINAL)) {
            finalClassTier = ClassTier.SECOND;
        } else if (level < 1000 && finalClassTier === ClassTier.FINAL) {
            finalClassTier = ClassTier.LAST;
        }
    }

    const res: Companion = {
        ...comp, 
        id: comp.id || Math.random().toString(36).substring(2, 9), 
        name: finalName, 
        stats: stats, 
        skills: comp.skills || [], 
        statusEffects: comp.statusEffects || [], 
        equipment: comp.equipment || {}, 
        inventory: comp.inventory || [], 
        weaponMastery: comp.weaponMastery || {}, 
        statPoints: comp.statPoints ?? 0, 
        currentExp: comp.currentExp || 0, 
        maxExp: getRequiredExp(level), 
        classTier: finalClassTier, 
        level: level, 
        age: finalAgeStr, 
        birthYear: finalBirthYear, 
        gender: finalGender, 
        race: finalRace, 
        nation: finalNation, 
        appearance: comp.appearance && comp.appearance !== "정보 없음" ? comp.appearance : "평범한 복장을 하고 있다.", 
        personality: comp.personality && comp.personality !== "알 수 없음" ? comp.personality : "신중함 (ISTJ)", 
        classType: comp.classType || "동료", 
        affection: comp.affection || 50, 
        loyalty: comp.loyalty ?? 50, 
        chatHistory: comp.chatHistory || [], 
        isLover: comp.isLover || false, 
        breakupWarning: comp.breakupWarning || false, 
        isDead: comp.isDead || false, 
        isCustom: comp.isCustom ?? false,
        combatStyle: comp.combatStyle,
        currentTactics: comp.currentTactics || "자유 행동",
        mercenaryRank: mercenaryRank,
        reputation: reputation
    };
    return assignRandomCombatStyle(res, false, true);
};

// [NEW] 스킬 숙련도 레벨업 결과 인터페이스 및 개별 유닛 스킬 레벨업 독립 함수
export interface SkillLevelUpResult {
    skillName: string;
    oldLevel: number;
    newLevel: number;
}

export const processSkillLevelUp = (entity: any): { updated: boolean; leveledSkills: SkillLevelUpResult[] } => {
    if (!entity || !entity.skills) return { updated: false, leveledSkills: [] };
    let anyUpdated = false;
    const leveledSkills: SkillLevelUpResult[] = [];

    entity.skills.forEach((skill: any) => {
        if (skill.type === SkillType.PASSIVE && skill.effectFormula?.includes('SPECIAL')) return;
        
        const initialLevel = skill.level;
        while (skill.level < (skill.maxLevel || 10)) {
            const required = 20 * (skill.level + 4);
            if (skill.currentMastery < required) break;
            
            skill.currentMastery -= required;
            skill.level += 1;
            // MP 소모 감소 (클래스 티어별 차등 감소: 퍼스트 10, 세컨드 20, 라스트 50, 파이널 100 + 스킬 강화 보너스)
            const bonusMpReduction = getLevelUpMpReductionBonus(skill);
            if (skill.type !== SkillType.DEBUFF) {
                const tier = skill.tier || skill.baseTier || skill.minClassTier;
                let reduction = 10;
                if (tier === ClassTier.FINAL || tier === '파이널 클래스' || tier === 'FINAL') reduction = 100;
                else if (tier === ClassTier.LAST || tier === '라스트 클래스' || tier === 'LAST') reduction = 50;
                else if (tier === ClassTier.SECOND || tier === '세컨드 클래스' || tier === 'SECOND') reduction = 20;
                else if (tier === ClassTier.FIRST || tier === '퍼스트 클래스' || tier === 'FIRST') reduction = 10;
                skill.mpCost = Math.max(1, (skill.mpCost || 10) - (reduction + bonusMpReduction));
            } else if (bonusMpReduction > 0) {
                skill.mpCost = Math.max(1, (skill.mpCost || 10) - bonusMpReduction);
            }
        }
        // 최대 레벨 달성 시 초과 숙련도는 최대 필요 숙련도 상한으로 제한
        if (skill.level >= (skill.maxLevel || 10)) {
            const maxCap = 20 * (skill.level + 4);
            if (skill.currentMastery > maxCap) {
                skill.currentMastery = maxCap;
            }
        }
        if (skill.level > initialLevel) {
            anyUpdated = true;
            leveledSkills.push({
                skillName: skill.name,
                oldLevel: initialLevel,
                newLevel: skill.level
            });
        }
    });

    return { updated: anyUpdated, leveledSkills };
};

// [NEW] 캐릭터 및 전체 동료 대상 실시간 스킬 숙련도 레벨업 검사 및 알림 도출
export const checkAndApplySkillLevelUp = (char: Character): { updatedChar: Character; notifications: string[] } => {
    let updatedChar = { ...char, skills: char.skills ? char.skills.map(s => ({ ...s })) : [] };
    const notifications: string[] = [];

    const charRes = processSkillLevelUp(updatedChar);
    if (charRes.updated) {
        charRes.leveledSkills.forEach(ls => {
            notifications.push(`[스킬 레벨업] ${char.name}의 스킬 [${ls.skillName}]이(가) Lv.${ls.newLevel}(으)로 상승했습니다!`);
        });
    }

    if (updatedChar.companions && updatedChar.companions.length > 0) {
        updatedChar.companions = updatedChar.companions.map(comp => {
            const cCopy = { ...comp, skills: comp.skills ? comp.skills.map(s => ({ ...s })) : [] };
            const compRes = processSkillLevelUp(cCopy);
            if (compRes.updated) {
                compRes.leveledSkills.forEach(ls => {
                    notifications.push(`[동료 스킬 레벨업] ${comp.name}의 스킬 [${ls.skillName}]이(가) Lv.${ls.newLevel}(으)로 상승했습니다!`);
                });
            }
            return cCopy;
        });
    }

    return { updatedChar, notifications };
};

export const getTranscendenceSanctuaryLevel = (base?: Base | null): number => {
    const inst = base?.layout?.find(f => f.type === 'transcendence_sanctuary');
    const rawLevel = inst ? (inst.level || 1) : ((base as any)?.facilityLevels?.['transcendence_sanctuary'] || 1);
    return Math.max(1, rawLevel);
};

export const getTranscendenceUnlockStep = (base?: Base | null): number => {
    return getTranscendenceSanctuaryLevel(base) * TRANSCENDENCE_SANCTUARY_STEP_PER_FACILITY_LEVEL;
};

export const getCharacterMaxLevel = (
    actor?: { classTier?: ClassTier | string; currentClass?: ClassTier | string; levelCapUnlockCount?: number; levelCapUnlockBonus?: number } | null,
    _base?: Base | null
): number => {
    const tier = (actor?.classTier || actor?.currentClass || ClassTier.NONE) as ClassTier;
    const baseCap = CLASS_BASE_MAX_LEVEL[tier] ?? 100;
    const unlockBonus = actor?.levelCapUnlockBonus !== undefined
        ? Math.max(0, actor.levelCapUnlockBonus)
        : Math.max(0, actor?.levelCapUnlockCount || 0) * TRANSCENDENCE_SANCTUARY_UNLOCK_STEP;
    return baseCap + unlockBonus;
};

export const getMonsterMaxLevel = (
    monster?: { evolutionStage?: MonsterStage | string; stage?: MonsterStage | string; levelCapUnlockCount?: number; levelCapUnlockBonus?: number } | null,
    _base?: Base | null
): number => {
    const stage = (monster?.evolutionStage || monster?.stage || MonsterStage.CHILD) as MonsterStage;
    const stageCap = MONSTER_STAGE_MAX_LEVEL[stage] ?? 50;
    const unlockBonus = monster?.levelCapUnlockBonus !== undefined
        ? Math.max(0, monster.levelCapUnlockBonus)
        : Math.max(0, monster?.levelCapUnlockCount || 0) * TRANSCENDENCE_SANCTUARY_UNLOCK_STEP;
    return stageCap + unlockBonus;
};

export interface TranscendenceResourceItem {
    key: keyof BaseResources;
    label: string;
    amount: number;
    icon: string;
}

export const getTranscendenceUnlockCost = (
    currentUnlockCount: number,
    currentMaxLevel: number = 100,
    sanctuaryLevel: number = 5,
    currentUnlockBonus?: number
) => {
    const step = currentUnlockBonus !== undefined
        ? Math.floor(Math.max(0, currentUnlockBonus) / TRANSCENDENCE_SANCTUARY_UNLOCK_STEP) + 1
        : Math.max(1, (currentUnlockCount || 0) + 1);
    const costRatio = Math.min(1, Math.max(0.2, (sanctuaryLevel || 1) * 0.2));
    const scaleCost = (amount: number) => (amount <= 0 ? 0 : Math.max(1, Math.round(amount * costRatio)));

    const gold = scaleCost(Math.round(500000 * Math.pow(1.5, Math.min(step - 1, 20))));
    const manaCrystal = scaleCost(30 * step);
    const wood = scaleCost(100 * step);
    const stone = scaleCost(100 * step);
    const iron = scaleCost(100 * step);
    let crystalType: 'rareCrystal' | 'epicCrystal' | 'legendaryCrystal' = 'rareCrystal';
    let crystalLabel = '희귀 결정';
    let rawCrystalCount = 10 * step;
    if (step > 15) {
        crystalType = 'legendaryCrystal';
        crystalLabel = '전설 결정';
        rawCrystalCount = 2 * (step - 15);
    } else if (step > 5) {
        crystalType = 'epicCrystal';
        crystalLabel = '영웅 결정';
        rawCrystalCount = 5 * (step - 5);
    }
    const crystalCount = scaleCost(rawCrystalCount);

    // 다양한 작물·광물 순환 요구 (단일 작물 의존 방지)
    const baseCrops: Array<{ key: keyof BaseResources; label: string; icon: string; unit: number }> = [
        { key: 'mana_fruit', label: '마력 열매', icon: '🫐', unit: 3 },
        { key: 'ginseng', label: '인삼', icon: '🌿', unit: 2 },
        { key: 'mandrake', label: '만드라고라', icon: '🪴', unit: 2 },
    ];
    const pickedBaseCrop = baseCrops[(step - 1) % baseCrops.length];
    const baseCropReq: TranscendenceResourceItem = {
        key: pickedBaseCrop.key,
        label: pickedBaseCrop.label,
        icon: pickedBaseCrop.icon,
        amount: scaleCost(pickedBaseCrop.unit * Math.min(step, 10))
    };

    const baseMinerals: Array<{ key: keyof BaseResources; label: string; icon: string; unit: number }> = [
        { key: 'silver_ore', label: '은광석', icon: '🪨', unit: 3 },
        { key: 'gold_ore', label: '금광석', icon: '🪙', unit: 2 },
    ];
    const pickedBaseMineral = baseMinerals[(step - 1) % baseMinerals.length];
    const baseMineralReq: TranscendenceResourceItem = {
        key: pickedBaseMineral.key,
        label: pickedBaseMineral.label,
        icon: pickedBaseMineral.icon,
        amount: scaleCost(pickedBaseMineral.unit * Math.min(step, 10))
    };

    const extraRequirements: TranscendenceResourceItem[] = [baseCropReq, baseMineralReq];

    if (currentMaxLevel >= 1000) {
        const tierAmt = scaleCost(Math.max(1, 1 + Math.floor((currentMaxLevel - 1000) / 300)));
        const highCrops: Array<{ key: keyof BaseResources; label: string; icon: string }> = [
            { key: 'shinryoku_flower', label: '신력꽃', icon: '🌸' },
            { key: 'golden_apple', label: '황금 사과', icon: '🍎' },
            { key: 'world_tree_branch', label: '세계수의 가지', icon: '🌳' },
        ];
        const pickedHighCrop = highCrops[(step - 1) % highCrops.length];
        extraRequirements.push({
            key: pickedHighCrop.key,
            label: `${pickedHighCrop.label} (Lv.1,000+)`,
            icon: pickedHighCrop.icon,
            amount: tierAmt
        });

        const highMinerals: Array<{ key: keyof BaseResources; label: string; icon: string }> = [
            { key: 'ruby', label: '루비', icon: '♦️' },
            { key: 'sapphire', label: '사파이어', icon: '🔷' },
            { key: 'emerald', label: '에메랄드', icon: '❇️' },
            { key: 'diamond', label: '다이아몬드', icon: '💎' },
            { key: 'holy_stone', label: '신성석', icon: '✨' },
        ];
        const pickedHighMineral = highMinerals[(step - 1) % highMinerals.length];
        extraRequirements.push({
            key: pickedHighMineral.key,
            label: `${pickedHighMineral.label} (Lv.1,000+)`,
            icon: pickedHighMineral.icon,
            amount: tierAmt
        });
    }

    return { step, costRatio, gold, manaCrystal, wood, stone, iron, crystalType, crystalLabel, crystalCount, extraRequirements };
};

export const getUnlockedSkillSlotsBreakdown = (char: Character): Record<string, number> => {
    const level = char?.level || 1;
    const tierOrder = [ClassTier.NONE, ClassTier.FIRST, ClassTier.SECOND, ClassTier.LAST, ClassTier.FINAL];
    const currentTierIdx = tierOrder.indexOf(char?.classTier || ClassTier.NONE);
    const isPotLockedCustom = Boolean((char as any)?.isPotentialLocked) && Boolean((char as any)?.isCustom);
    const potStr = String((char as any)?.liberationPotential || '');
    const potMap: Record<string, number> = {
        [ClassTier.NONE]: 0,
        '노비스': 0,
        [ClassTier.FIRST]: 1,
        '1차': 1,
        [ClassTier.SECOND]: 2,
        '2차': 2,
        [ClassTier.LAST]: 3,
        '라스트': 3,
        [ClassTier.FINAL]: 4,
        '파이널': 4
    };
    const potTierIdx = potMap[potStr] ?? 0;
    const hasBonus = (tierIdx: number) => isPotLockedCustom && tierIdx <= potTierIdx && tierIdx < 4;

    const noneSlots =
        level < 10 ? 0 : level < 20 ? 1 : 2 + (hasBonus(0) ? Math.floor((level - 20) / 100) : 0);
    const firstSlots =
        currentTierIdx < 1 && level < 30
            ? 0
            : level < 30 ? 0 : level < 50 ? 1 : level < 70 ? 2 : level < 90 ? 3 : 4 + (hasBonus(1) ? Math.floor((level - 90) / 100) : 0);
    const secondSlots =
        currentTierIdx < 2 && level < 100
            ? 0
            : level < 100 ? 0 : level < 140 ? 1 : level < 180 ? 2 : level < 220 ? 3 : level < 260 ? 4 : 5 + (hasBonus(2) ? Math.floor((level - 260) / 100) : 0);
    const lastSlots =
        currentTierIdx < 3 && level < 300
            ? 0
            : level < 300 ? 0 : level < 400 ? 1 : level < 500 ? 2 : level < 600 ? 3 : level < 700 ? 4 : level < 800 ? 5 : level < 900 ? 6 : 7 + (hasBonus(3) ? Math.floor((level - 900) / 100) : 0);
    const finalSlots =
        level < 1000 && char?.classTier !== ClassTier.FINAL && !char?.finalClassName
            ? 0
            : Math.max(1, 1 + Math.floor((Math.max(1000, level) - 1000) / 200));

    return {
        [ClassTier.NONE]: noneSlots,
        [ClassTier.FIRST]: firstSlots,
        [ClassTier.SECOND]: secondSlots,
        [ClassTier.LAST]: lastSlots,
        [ClassTier.FINAL]: finalSlots
    };
};

export const checkAndApplyLevelUp = (char: Character, options?: { skipInactive?: boolean }): { updatedChar: Character, leveledUp: boolean, oldLevel: number, leveledUpCompanions: { companion: Companion, oldLevel: number }[] } => {
    let updatedChar = {
        ...char,
        stats: { ...char.stats },
        skills: Array.isArray(char.skills) ? char.skills.map(s => ({ ...s })) : char.skills,
        base: char.base ? { ...char.base } : char.base
    };
    let leveledUp = false;
    let oldLevel = char.level;

    processSkillLevelUp(updatedChar);
    if (!updatedChar.stats.maxHp) updatedChar.stats.maxHp = updatedChar.level * 20;
    if (!updatedChar.stats.maxMp) updatedChar.stats.maxMp = updatedChar.level * 20;

    const playerMaxLevel = getCharacterMaxLevel(updatedChar, updatedChar.base);
    updatedChar.maxExp = getRequiredExp(updatedChar.level);

    while (updatedChar.currentExp >= updatedChar.maxExp && updatedChar.level < playerMaxLevel) {
        leveledUp = true;
        updatedChar.currentExp -= updatedChar.maxExp;
        updatedChar.level += 1;
        updatedChar.maxExp = getRequiredExp(updatedChar.level);
        updatedChar.statPoints += getStatPointsPerLevel(updatedChar);
        updatedChar.stats.maxHp += 20;
        updatedChar.stats.maxMp += 20;
        
        const { finalStats } = calculateFinalStats(updatedChar);
        updatedChar.stats.hp = finalStats.maxHp;
        updatedChar.stats.mp = finalStats.maxMp;
    }

    if (updatedChar.level >= playerMaxLevel) {
        updatedChar.currentExp = Math.min(updatedChar.currentExp, Math.max(0, updatedChar.maxExp - 1));
    }

    const applyLevelUpToCompanions = (comps: Companion[], isMonsterUnit = false) => {
        const leveledUpCompanions: { companion: Companion, oldLevel: number }[] = [];
        const updatedComps = comps.map(comp => {
            let c = {
                ...comp,
                stats: { ...comp.stats },
                skills: Array.isArray(comp.skills) ? comp.skills.map(s => ({ ...s })) : comp.skills
            };
            const oldLevel = c.level;
            processSkillLevelUp(c); // 동료 스킬 체크
            if (!c.stats.maxHp) c.stats.maxHp = c.level * 20;
            if (!c.stats.maxMp) c.stats.maxMp = c.level * 20;
            
            const unitMaxLevel = isMonsterUnit
                ? getMonsterMaxLevel(c as any, updatedChar.base)
                : getCharacterMaxLevel(c, updatedChar.base);
            c.maxExp = getRequiredExp(c.level);

            let leveled = false;
            while (c.currentExp >= c.maxExp && c.level < unitMaxLevel) {
                leveled = true;
                c.currentExp -= c.maxExp;
                c.level += 1;
                c.maxExp = getRequiredExp(c.level);
                c.statPoints += getStatPointsPerLevel(c);
                c.stats.maxHp += 20;
                c.stats.maxMp += 20;
                
                const { finalStats: compFinal } = calculateFinalStats(c);
                c.stats.hp = compFinal.maxHp;
                c.stats.mp = compFinal.maxMp;
                
                // [FIX] 하위 호환성 및 스탯 복리 방지를 위해 탑레벨 hp/mp 제거
                delete (c as any).hp;
                delete (c as any).maxHp;
                delete (c as any).mp;
                delete (c as any).maxMp;
            }

            if (c.level >= unitMaxLevel) {
                c.currentExp = Math.min(c.currentExp, Math.max(0, c.maxExp - 1));
            }
            
            if (leveled) leveledUpCompanions.push({ companion: c, oldLevel });

            // [NEW] 레벨업 시점 또는 마일스톤 도달 시 자동 성장(스킬 습득 등) 처리
            c = processAutomaticGrowth(c);

            return c;
        });
        return { updatedComps, leveledUpCompanions };
    };
    
    const compResult = applyLevelUpToCompanions(updatedChar.companions);
    updatedChar.companions = compResult.updatedComps;
    const leveledUpCompanions = [...compResult.leveledUpCompanions];

    if (!options?.skipInactive && updatedChar.inactiveCompanions) {
        const inactiveCompResult = applyLevelUpToCompanions(updatedChar.inactiveCompanions);
        updatedChar.inactiveCompanions = inactiveCompResult.updatedComps;
        leveledUpCompanions.push(...inactiveCompResult.leveledUpCompanions);
    }

    // [NEW] 장착된 탈것 몬스터 레벨업 체크 (진화 단계별 상한 적용)
    if (updatedChar.mountedMonster) {
        const mountResult = applyLevelUpToCompanions([updatedChar.mountedMonster], true);
        updatedChar.mountedMonster = mountResult.updatedComps[0];
        leveledUpCompanions.push(...mountResult.leveledUpCompanions);
    }
    if (updatedChar.companions) {
        updatedChar.companions = updatedChar.companions.map(c => {
            if (c.mountedMonster) {
                const cMountResult = applyLevelUpToCompanions([c.mountedMonster], true);
                leveledUpCompanions.push(...cMountResult.leveledUpCompanions);
                return { ...c, mountedMonster: cMountResult.updatedComps[0] };
            }
            return c;
        });
    }

    if (!options?.skipInactive && updatedChar.base?.capturedMonsters) {
        updatedChar.base.capturedMonsters = updatedChar.base.capturedMonsters.map(monster => {
            let m = { ...monster };
            if (!m.maxExp) m.maxExp = (m.level || 1) * 100;
            const monsterMaxLevel = getMonsterMaxLevel(m, updatedChar.base);
            let monsterLeveled = false;
            while ((m.currentExp || 0) >= (m.maxExp || 100) && (m.level || 1) < monsterMaxLevel) {
                monsterLeveled = true;
                m.currentExp = (m.currentExp || 0) - (m.maxExp || 100);
                m.level = (m.level || 1) + 1;
                m.maxExp = (m.level || 1) * 100;
                m.statPoints = (m.statPoints || 0) + getStatPointsPerLevel({ ...m, level: m.level || 1 });
            }
            if ((m.level || 1) >= monsterMaxLevel) {
                m.currentExp = Math.min(m.currentExp || 0, Math.max(0, (m.maxExp || 100) - 1));
            }
            if (monsterLeveled) {
                const currentMaxHp = m.stats?.maxHp || m.maxHp || 100;
                const currentMaxMp = m.stats?.maxMp || 50;
                const hpGain = 10 + Math.floor((m.stats?.str || 1) * 2);
                const mpGain = 5 + Math.floor((m.stats?.int || 1) * 1.5);
                const newMaxHp = currentMaxHp + hpGain;
                const newMaxMp = currentMaxMp + mpGain;
                m.maxHp = newMaxHp;
                m.hp = newMaxHp;
                if (m.stats) {
                    m.stats = {
                        ...m.stats,
                        maxHp: newMaxHp,
                        hp: newMaxHp,
                        maxMp: newMaxMp,
                        mp: newMaxMp
                    };
                }
            }
            return m;
        });
    }

    return { updatedChar, leveledUp, oldLevel, leveledUpCompanions };
};


export const calculateBuffSuccessRate = (stats: Stats): number => {
    const ctrl = stats.ctrl || 0;
    const wis = stats.wis || 0;
    return Math.min(100, Math.floor(50 + (ctrl * 0.5) + (wis * 0.2)));
};

export const addMasteryExp = (char: Character | Companion, weaponType: WeaponType, amount: number = 1): { 
    char: Character | Companion, 
    leveledUp: boolean, 
    levelsGained: number,
    oldLevel: number,
    newLevel: number
} => {
    let updatedChar = { 
        ...char, 
        weaponMastery: { ...(char.weaponMastery || {}) } 
    };
    
    const current = { ...(updatedChar.weaponMastery[weaponType] || { level: 0, currentExp: 0 }) };
    const oldLevel = current.level;
    
    if (current.level >= WEAPON_MASTERY_MAX_LEVEL) {
        return { char: updatedChar, leveledUp: false, levelsGained: 0, oldLevel, newLevel: current.level };
    }

    current.currentExp += amount;
    let leveledUp = false;
    let levelsGained = 0;

    while (current.level < WEAPON_MASTERY_MAX_LEVEL) {
        const requiredExp = (current.level + 4) * 10;
        if (current.currentExp >= requiredExp) {
            current.level += 1;
            current.currentExp -= requiredExp;
            leveledUp = true;
            levelsGained += 1;
        } else {
            break;
        }
    }

    if (current.level >= WEAPON_MASTERY_MAX_LEVEL) {
        current.level = WEAPON_MASTERY_MAX_LEVEL;
        current.currentExp = 0;
    }

    updatedChar.weaponMastery[weaponType] = current;
    return { char: updatedChar, leveledUp, levelsGained, oldLevel, newLevel: current.level };
};

/**
 * 레벨에 따른 몬스터 진화 단계를 반환합니다.
 */
export const getMonsterStageByLevel = (level: number): MonsterStage => {
    if (level >= 1000) return MonsterStage.SUPER_ULTIMATE;
    if (level >= 500) return MonsterStage.ULTIMATE;
    if (level >= 200) return MonsterStage.PERFECT;
    if (level >= 100) return MonsterStage.ADULT;
    if (level >= 30) return MonsterStage.CHILD;
    return MonsterStage.BABY;
};
