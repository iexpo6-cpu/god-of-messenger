
import LZString from 'lz-string';
import { Character, Companion, Stats, Item, ItemRarity, MythicOptionType, MagyeOptionType, Skill, BondSkill, SkillType, Enemy, DerivedStats, ClassTier, ActiveStatus, WeaponType, SimpleStudent,BlacksmithRank, AlchemistRank, TrainerRank, TrainerBranch, TRAINER_RANK_CONFIG, CapturedMonster, MonsterStage, Base, BaseResources, SchoolTier, TournamentMatch, MercenaryRank, JobType, MilitaryRank, RelationType, BattlePosition, CombatStyle, BattleRole, SecondaryBattleRole, CombatStyleProgressData, HousekeeperRank, HOUSEKEEPER_RANK_CONFIG, HouseType, HouseBuilding, ChefRank, CHEF_RANK_CONFIG, Location, GameLocation } from './types';
import { SELL_PRICES, SHINRYOKU_AFFINITY, BASE_MONSTERS,MILITARY_RANK_ORDER, MONSTER_PREFIXES, SHINRYOKU_TYPES_LIST, NATION_NAMES, HUMANOID_CLASSES, ENEMY_SKILL_POOL, WEAPON_KEYWORDS, WEAPON_MASTERY_CONFIG, WEAPON_MASTERY_MAX_LEVEL, NATION_DATA, WORLD_GEOGRAPHY, MILITARY_RANK_THRESHOLD, STATUS_AILMENTS_DATA, STATUS_AILMENTS_LIST, COMBAT_STYLE_SPECIALTIES, COMBAT_STYLE_CONFIG, COMBAT_STYLE_TIER_REQUIREMENTS, CombatStyleTrainingReq, WEAPON_TYPE_KOREAN, getHumanoidClassByTier, CLASS_BASE_MAX_LEVEL, MONSTER_STAGE_MAX_LEVEL, TRANSCENDENCE_SANCTUARY_UNLOCK_STEP, TRANSCENDENCE_SANCTUARY_STEP_PER_FACILITY_LEVEL } from './constants';
import { getCombatStyleSkillSet, COMBAT_STYLE_SKILL_DATA } from './combatStyleSkills';
import { WEAPON_MASTERY_WEAPON_STAT_PER_LEVEL, WEAPON_MASTERY_ACCURACY_PER_LEVEL, WEAPON_MASTERY_EQUIP_REQUIREMENT } from './constants';
import { WORLD_LOOT_TABLES, findItemDataInWorldTables, getChanceByRarity } from './monsterLootTable';
import { getReputationRangeByRank, MERCENARY_RANK_THRESHOLD } from './mercenaryRankUp';
import { TITLES } from './titles';
import { ITEM_PREFIXES, ITEM_MATERIALS, OPTION_TEMPLATES, RARITY_VALUE_RANGE } from './itemPools';
import { RARITY_CONFIG } from './components/WorkshopModal';
import { getMonsterInfo } from './monsterfield';
import { DIVINE_MONSTER_IMAGE_MAP } from './divinemonsterfield';
import { DIVINE_MONSTER_LOOT } from './divinemonsterloot';
import { CHARACTER_PRESETS } from './appearance';
import { processAutomaticGrowth, ensureLiberationPotential, checkAndInitializeLiberationEligibility, TIER_RANK } from './services/companionGrowthService';
import { handleCookedFoodConsumption } from './recipes';
import { areSiblings, isHalfSibling } from './services/siblingService';
import { isMythicSeasonalBoss } from './mythicbossmonsters';
import { elixirRealtimeService } from './services/elixirRealtimeService';
import { isAttackSkillWithBuff } from './utils/finalClassSkillHelper';
import { calculateDotDamage } from './services/dotDamageService';
import { getCachedFinalStats, buildEntityStatsSignature } from './services/combatPerformanceService';
import { processBossDetailedLoot, ensureBossLootProcessed } from './services/bossLootBoostService';
import { calculateBossSetEffects } from './services/bossSetEffectService';
import { calculateControlPenetration, calculateControlResistance, getEffectiveDefenseWithControl, adjustDebuffRateWithControl } from './services/controlCombatService';
import { refreshBuffDiminishingStatus } from './services/buffDiminishingManager';
import { getLevelUpMpReductionBonus } from './services/aoeSkillEnhanceService';
import { calculateMountFinalStatBonus } from './services/mountStatService';
import { calculateClassTierStatBonus, getDerivedDefenseMultiplierForClassTier } from './services/classTierDefenseService';
import { computeRefinedCombatPower } from './services/combatPowerCalculator';
export * from './utils/researcherUtils';
export * from './utils/personLocation';
import { compressDataSync, decompressDataSync } from './utils/saveDataCompression';
export * from './utils/saveDataCompression';
import { getYear } from './utils/dateFormat';
export * from './utils/dateFormat';
import { getWeaponTypeFromItem, hasCombatStyleSpecialtyEquipped, getCombatStyleBonusPercent, getEnhancedStatValue } from './utils/weaponRequirements';
export * from './utils/weaponRequirements';
import { getBondBonus, generateNpcSkills, extractElementalType } from './utils/itemOptionsAndLocalGen';
export * from './utils/itemOptionsAndLocalGen';
import { assignRandomCombatStyle, getUnlockedCombatStylesList } from './utils/combatStyleUtils';
export * from './utils/combatStyleUtils';
import { getDropRateMultiplier } from './utils/rewardMultipliers';
export * from './utils/rewardMultipliers';
import { calculateTotalStats, getEffectiveBattleRole, getEffectiveSecondaryBattleRole, calculateFinalStats, calculateDerivedStats } from './utils/statCalculation';
export * from './utils/statCalculation';
import { calculateStatusChance } from './utils/damageCalculation';
export * from './utils/damageCalculation';
import { calculateCombatPower } from './utils/combatPower';
export * from './utils/combatPower';
import { generateProceduralEnemy, generateDefaultVisualUrl, generateCompanionStats } from './utils/enemyGeneration';
export * from './utils/enemyGeneration';
import { getTierByLevel, getStatPointsPerLevel, generateName } from './utils/npcGeneration';
export * from './utils/npcGeneration';
import { getRequiredExp, getMonsterStageByLevel } from './utils/levelAndGrowth';
export * from './utils/levelAndGrowth';
export * from './utils/shareCodes';
export * from './utils/socialNetwork';
export * from './utils/consumableEffects';
export * from './utils/trainerUtils';
export * from './utils/baseFacilityCapacity';
export { isWarSuppliesItem, isLivingFoodItem, getLivingEconomyPricing } from './services/livingWorldEngine';

/**
 * [NEW] 로컬 아이템 이름 생성기
 */
export const generateLocalItemName = (category: string, subType: string, rarity: ItemRarity): string => {
    const prefixes = ITEM_PREFIXES[rarity];
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    
    const materials = ITEM_MATERIALS[category] || ITEM_MATERIALS["Weapon"];
    const material = materials[Math.floor(Math.random() * materials.length)];
    
    return `${prefix} ${material} ${subType}`;
};

/**
 * [NEW] 전문기술 숙련도 획득 처리 (최적화: 대용량 JSON 직렬화 복제 제거 및 불변 갱신 적용)
 */
export const gainProfessionExp = (character: Character, profession: keyof NonNullable<Character['professions']>, amount: number): { newChar: Character, leveledUp: boolean, oldLevel: number, newLevel: number } => {
    const defaultProfessions = {
        cooking: { level: 1, exp: 0, maxExp: 100 },
        mining: { level: 1, exp: 0, maxExp: 100 },
        farming: { level: 1, exp: 0, maxExp: 100 },
        research: { level: 1, exp: 0, maxExp: 100 },
        alchemy: { level: 1, exp: 0, maxExp: 100 },
        crafting: { level: 1, exp: 0, maxExp: 100 },
        taming: { level: 1, exp: 0, maxExp: 100 },
        breeding: { level: 1, exp: 0, maxExp: 100 },
    };

    const existingProfessions = character.professions || defaultProfessions;
    const targetProf = existingProfessions[profession] || { level: 1, exp: 0, maxExp: 100 };
    const oldLevel = targetProf.level || 1;
    let maxExp = (!targetProf.maxExp || targetProf.maxExp <= 0) ? 100 : targetProf.maxExp;
    let exp = (targetProf.exp || 0) + amount;
    let newLevel = oldLevel;
    let leveledUp = false;

    while (exp >= maxExp) {
        exp -= maxExp;
        newLevel += 1;
        maxExp = Math.floor(maxExp * 1.2);
        leveledUp = true;
    }

    const newChar: Character = {
        ...character,
        professions: {
            ...existingProfessions,
            [profession]: {
                level: newLevel,
                exp,
                maxExp
            }
        }
    };

    return { newChar, leveledUp, oldLevel, newLevel };
};











export const calculateBaseDefenseBase = (base: any, companions: any[] = []): number => {
    if (!base) return 0;
    let defense = (base.level || 1) * 100;
    
    // Sum up defense from all defense facilities in layout
    const defenseFacilities = base.layout?.filter((inst: any) => inst.type === 'defense' && !inst.underConstruction && (inst.level || 0) > 0) || [];
    
    defenseFacilities.forEach((inst: any) => {
        const level = inst.level || 1;
        defense += level * 500;
        
        const managerId = base.assignments?.[inst.id];
        if (managerId && Array.isArray(companions)) {
            const manager = companions.find(c => c.id === managerId);
            if (manager) {
                const { finalStats } = calculateFinalStats(manager);
                const totalStats = (finalStats.str || 0) + (finalStats.int || 0) + (finalStats.def || 0) + (finalStats.agi || 0) + (finalStats.wis || 0) + (finalStats.ctrl || 0);
                defense += Math.floor(totalStats * 0.5);
            }
        }
    });

    // 방어 시설 건축 보너스 추가 (완공된 시설만 적용)
    if (base.defenseStructures && Array.isArray(base.defenseStructures)) {
        base.defenseStructures.forEach((struct: any) => {
            if (!struct.underConstruction) {
                defense += struct.defense || 0;
            }
        });
    }

    return defense;
};

export const calculateBaseDefense = (base: any, companions: any[] = []): number => {
    if (!base) return 0;
    const structureDefense = calculateBaseDefenseBase(base, companions);
    
    // 방어 분대 방어력 기여도 계산
    let squadContribution = 0;
    if (base.defenseSquads && Array.isArray(base.defenseSquads)) {
        const roleMultipliers: Record<string, number> = {
            FRONT_LINE: 1.2,
            VANGUARD: 1.15,
            REAR_GUARD: 1.1,
            RESERVE: 1.05
        };

        base.defenseSquads.forEach((squad: any) => {
            if (squad.unlocked && squad.memberIds && squad.memberIds.length > 0) {
                const assignedComps = Array.isArray(companions) ? companions.filter(c => squad.memberIds.includes(c.id)) : [];
                let rawCP = 0;
                assignedComps.forEach(comp => {
                    rawCP += calculateCombatPower(comp);
                });
                const leaderBonus = squad.leaderId && assignedComps.some(c => c.id === squad.leaderId) ? 1.1 : 1.0;
                const fullSquadBonus = assignedComps.length >= 4 ? 1.1 : 1.0;
                const roleMult = roleMultipliers[squad.tacticalRole] || 1.2;

                const totalCP = Math.floor(rawCP * leaderBonus * fullSquadBonus);
                const defContrib = Math.floor(totalCP * 0.10 * roleMult);
                squadContribution += defContrib;
            }
        });
    }

    return structureDefense + squadContribution;
};

export const determineTimePassage = (actionText: string): number => {
    const text = actionText.replace(/\s+/g, '');
    let daysPassed = 0;

    const dayMatch = text.match(/(\d+)일/);
    if (dayMatch) daysPassed += parseInt(dayMatch[1]);

    const weekMatch = text.match(/(\d+)주/);
    if (weekMatch) daysPassed += parseInt(weekMatch[1]) * 7;

    const monthMatch = text.match(/(\d+)(달|개월)/);
    if (monthMatch) daysPassed += parseInt(monthMatch[1]) * 30;

    const yearMatch = text.match(/(\d+)년/);
    if (yearMatch) daysPassed += parseInt(yearMatch[1]) * 365;

    if (text.includes('하루')) daysPassed += 1;
    if (text.includes('이틀')) daysPassed += 2;
    if (text.includes('사흘')) daysPassed += 3;
    if (text.includes('나흘')) daysPassed += 4;
    if (text.includes('일주일')) daysPassed += 7;
    if (text.includes('보름')) daysPassed += 15;
    if (text.includes('한달')) daysPassed += 30;
    if (text.includes('두달')) daysPassed += 60;
    if (text.includes('반년')) daysPassed += 180;
    if (text.includes('일년')) daysPassed += 365;

    if (daysPassed === 0) {
        const lower = text.toLowerCase();
        if (lower.includes('휴식') || lower.includes('잠') || lower.includes('수면') || lower.includes('회복') || lower.includes('자러')) return 1;
        if (lower.includes('여행') || lower.includes('이동')) return 1;
        if (lower.includes('수련') || lower.includes('훈련')) return 1;
        if (lower.includes('연구')) return 1;
        if (lower.includes('제작')) return 1;
    }

    return daysPassed;
}










