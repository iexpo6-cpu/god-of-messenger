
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


/**
 * [NEW] 플레이어 인벤토리 크기 계산기
 */
export const calculateInventorySize = (stats: Stats): number => {
    return 100 + Math.floor((stats.str || 0) * 0.05);
};

/**
 * [NEW] 기지 창고 총 용량 계산기
 * 모든 창고 시설의 레벨 합산 및 배치된 인원의 STR 보너스 합산
 */
export const calculateTotalStorageCapacity = (base: any, inactiveCompanions: Companion[]): number => {
    if (!base) return 500;
    const storageInstances = base.layout?.filter((inst: any) => 
        inst.type === 'storage' && !inst.underConstruction && (inst.level || 0) > 0
    ) || [];
    const storageLv = storageInstances.reduce((sum: number, inst: any) => sum + (inst.level || 0), 0);
    
    let totalStrBonus = 0;
    storageInstances.forEach((inst: any) => {
        const assigneeId = base.assignments?.[inst.id];
        const assignee = inactiveCompanions?.find(c => c.id === assigneeId);
        if (assignee) {
            const workerStats = calculateFinalStats(assignee).finalStats;
            totalStrBonus += workerStats.str;
        }
    });

    // 기본 500 + (총 레벨 * 100) + 총 STR 보너스
    return 500 + (storageLv * 100) + totalStrBonus;
};

/**
 * [NEW] 동료가 바빠질 때(배치, 파견, 활성 파티 합류 등) 전투 훈련소 목록에서 자동으로 제거하는 헬퍼
 */
export const unassignFromTraining = (character: Character, companionId: string): Character => {
    const newChar = { ...character };
    if (!newChar.base || !newChar.base.combatTraining) return newChar;

    const combatTraining = { ...newChar.base.combatTraining };
    let changed = false;

    Object.keys(combatTraining).forEach(instId => {
        const data = combatTraining[instId];
        if (data && data.trainees && data.trainees.some(t => t.companionId === companionId)) {
            combatTraining[instId] = {
                ...data,
                trainees: data.trainees.filter(t => t.companionId !== companionId)
            };
            changed = true;
        }
    });

    if (changed) {
        newChar.base = {
            ...newChar.base,
            combatTraining
        };
    }
    return newChar;
};

/**
 * [NEW] 기지 전투 훈련소 목록을 정리하여 파티(Active Companions)에 속해 있거나 대기명단에 없는 동료들을 자동으로 제외
 */
export const sanitizeCombatTrainingTrainees = (character: Character): Character => {
    if (!character.base || !character.base.combatTraining) return character;

    const activeIds = new Set((character.companions || []).map(c => c.id));
    const inactiveIds = new Set((character.inactiveCompanions || []).map(c => c.id));

    let changed = false;
    const combatTraining = { ...character.base.combatTraining };

    Object.keys(combatTraining).forEach(instId => {
        const data = combatTraining[instId];
        if (data && data.trainees && data.trainees.length > 0) {
            const filteredTrainees = data.trainees.filter(t => {
                // 대기명단(inactiveCompanions)에 존재하고, 활성 파티(companions)에 없어야 함
                return inactiveIds.has(t.companionId) && !activeIds.has(t.companionId);
            });
            if (filteredTrainees.length !== data.trainees.length) {
                combatTraining[instId] = {
                    ...data,
                    trainees: filteredTrainees
                };
                changed = true;
            }
        }
    });

    if (changed) {
        return {
            ...character,
            base: {
                ...character.base,
                combatTraining
            }
        };
    }
    return character;
};

/**
 * [NEW] 주택 종류별 정보 및 건설 비용/효과 설정
 */
export const HOUSE_TYPE_CONFIG: Record<HouseType, {
    type: HouseType;
    name: string;
    capacity: number;
    cost: { gold: number; wood: number; stone: number; iron?: number; manaStone?: number };
    description: string;
    specialEffect?: string;
}> = {
    [HouseType.MY_HOME]: {
        type: HouseType.MY_HOME,
        name: "나의 집",
        capacity: 4,
        cost: { gold: 0, wood: 0, stone: 0 },
        description: "기지 첫 보금자리. 주인공 및 가족/연인이 함께 거주합니다.",
    },
    [HouseType.HOUSE_1F]: {
        type: HouseType.HOUSE_1F,
        name: "1층 주택",
        capacity: 2,
        cost: { gold: 500, wood: 10, stone: 10 },
        description: "2인이 편안하게 거주할 수 있는 아담한 단층 주택.",
    },
    [HouseType.HOUSE_2F]: {
        type: HouseType.HOUSE_2F,
        name: "2층 주택",
        capacity: 4,
        cost: { gold: 1500, wood: 30, stone: 30 },
        description: "4인이 넉넉히 주거할 수 있는 깔끔한 2층 주택.",
    },
    [HouseType.VILLA]: {
        type: HouseType.VILLA,
        name: "빌라",
        capacity: 10,
        cost: { gold: 50000, wood: 1000, stone: 1000 },
        description: "10인이 정답게 어우러져 생활하는 쾌적한 빌라.",
    },
    [HouseType.APARTMENT]: {
        type: HouseType.APARTMENT,
        name: "아파트",
        capacity: 50,
        cost: { gold: 200000, wood: 3000, stone: 3000, iron: 1000 },
        description: "50인까지 많은 인원을 편안히 수용하는 대형 공동 아파트.",
    },
    [HouseType.LUXURY]: {
        type: HouseType.LUXURY,
        name: "초호화 주택",
        capacity: 10,
        cost: { gold: 500000, wood: 5000, stone: 5000, manaStone: 1000 },
        description: "10인이 거주하는 웅장하고 최첨단 편의시설을 갖춘 대저택.",
        specialEffect: "최고급 시설 효과로 거주자의 충성도와 호감도가 지속 최대 상승!",
    },
};

/**
 * [NEW] 건설 가능한 최대 주택 수 계산기
 * 공식: (숙소 레벨 * 5 * 숙소 갯수) + (담당 하우스키퍼의 숙련계수)
 */
export const calculateMaxHousingCount = (base: any, inactiveCompanions: Companion[] = []): { maxCount: number; housingLv: number; housingCount: number; housekeeperCoef: number; housekeeperName?: string; housekeeperRank?: string } => {
    if (!base) return { maxCount: 5, housingLv: 1, housingCount: 1, housekeeperCoef: 0 };

    const housingInstances = base.layout?.filter((inst: any) => inst.type === 'housing') || [];
    const housingLv = housingInstances.reduce((sum: number, inst: any) => sum + (inst.level || 1), 0) || 1;
    const housingCount = Math.max(1, housingInstances.length);

    let housekeeperCoef = 0;
    let housekeeperName: string | undefined = undefined;
    let housekeeperRankStr: string | undefined = undefined;

    const allComps = inactiveCompanions || [];
    // 1. 숙소 시설 담당자 중 하우스키퍼
    housingInstances.forEach((inst: any) => {
        const assigneeId = base.assignments?.[inst.id];
        const assignee = allComps.find(c => c.id === assigneeId);
        if (assignee && (assignee.job === JobType.HOUSEKEEPER || (assignee.job as string) === '하우스 키퍼' || (assignee.job as string) === '하우스키퍼' || assignee.job === JobType.SLAVE || (assignee.job as string) === '노예')) {
            const rank = assignee.housekeeperRank || HousekeeperRank.BEGINNER;
            const cfg = HOUSEKEEPER_RANK_CONFIG[rank];
            if (cfg && cfg.coef > housekeeperCoef) {
                housekeeperCoef = cfg.coef;
                housekeeperName = assignee.name;
                housekeeperRankStr = rank;
            }
        }
    });

    // 2. 전체 대기/파티 동료 중 하우스키퍼
    if (housekeeperCoef === 0) {
        const housekeepers = allComps.filter(c => c.job === JobType.HOUSEKEEPER || (c.job as string) === '하우스 키퍼' || (c.job as string) === '하우스키퍼' || c.job === JobType.SLAVE || (c.job as string) === '노예');
        housekeepers.forEach(hk => {
            const rank = hk.housekeeperRank || HousekeeperRank.BEGINNER;
            const cfg = HOUSEKEEPER_RANK_CONFIG[rank];
            if (cfg && cfg.coef > housekeeperCoef) {
                housekeeperCoef = cfg.coef;
                housekeeperName = hk.name;
                housekeeperRankStr = rank;
            }
        });
    }

    const baseHousingLimit = housingLv * 5 * housingCount;
    const maxCount = baseHousingLimit + housekeeperCoef;

    return {
        maxCount,
        housingLv,
        housingCount,
        housekeeperCoef,
        housekeeperName,
        housekeeperRank: housekeeperRankStr
    };
};

/**
 * [NEW] 개별 주택의 하우스키퍼 보너스 포함 실질 수용 정원 계산기
 * HousingModal / HousingInteriorPanel / facilityInteriorEngine 공통 사용
 */
export const getHouseEffectiveCapacity = (house: any, companions: Companion[] = []): number => {
    if (!house) return 0;
    if (house.underConstruction && (!house.level || house.level === 0)) {
        return 0;
    }
    let houseCap = house.capacity || 2;
    if (house.assignedHousekeeperId) {
        const hk = companions.find(c => c.id === house.assignedHousekeeperId);
        if (hk && (hk.job === JobType.HOUSEKEEPER || (hk.job as string) === '하우스 키퍼' || (hk.job as string) === '하우스키퍼' || hk.job === JobType.SLAVE || (hk.job as string) === '노예')) {
            const rank = hk.housekeeperRank || HousekeeperRank.BEGINNER;
            const cfg = HOUSEKEEPER_RANK_CONFIG[rank];
            if (cfg) {
                houseCap += cfg.coef;
            }
        }
    }
    return houseCap;
};

/**
 * [NEW] 기지 숙소 총 용량(수용 인원) 계산기
 * 모든 주택 건물들(base.houses)의 수용 인원 합산
 */
export const calculateTotalHousingCapacity = (base: any, companions: Companion[] = []): number => {
    if (!base) return 20;

    if (base.houses && Array.isArray(base.houses) && base.houses.length > 0) {
        return base.houses.reduce((sum: number, house: any) => {
            return sum + getHouseEffectiveCapacity(house, companions);
        }, 0);
    }

    const housingInstances = base.layout?.filter((inst: any) => 
        inst.type === 'housing' && (!inst.underConstruction || (inst.level || 0) > 0)
    ) || [];
    const housingLv = housingInstances.reduce((sum: number, inst: any) => sum + (inst.level || 0), 0) || 1;
    return 20 * housingLv;
};

/**
 * [NEW] 기지 몬스터 사육소 총 수용량 계산기
 */
export const calculateTotalMonsterCapacity = (base: any): number => {
    if (!base) return 0;
    const monsterFarmInstances = base.layout?.filter((inst: any) => 
        inst.type === 'monster_farm' && (!inst.underConstruction || (inst.level || 0) > 0)
    ) || [];
    const totalFacilityLevel = monsterFarmInstances.reduce((sum: number, inst: any) => sum + (inst.level || 0), 0);
    return totalFacilityLevel * 4;
};

/**
 * [NEW] 기지 인큐베이터(알) 총 수용량 계산기
 */
export const calculateTotalIncubatorCapacity = (base: any, inactiveCompanions: Companion[]): number => {
    if (!base) return 0;
    const monsterFarmInstances = base.layout?.filter((inst: any) => 
        inst.type === 'monster_farm' && (!inst.underConstruction || (inst.level || 0) > 0)
    ) || [];
    const totalFacilityLevel = monsterFarmInstances.reduce((sum: number, inst: any) => sum + (inst.level || 0), 0);
    
    let totalCtrlBonus = 0;
    monsterFarmInstances.forEach((inst: any) => {
        const assigneeId = base.assignments?.[inst.id];
        const assignee = inactiveCompanions?.find(c => c.id === assigneeId);
        if (assignee) {
            const workerStats = calculateFinalStats(assignee).finalStats;
            totalCtrlBonus += Math.floor(workerStats.ctrl * 0.01);
        }
    });

    return Math.floor(totalFacilityLevel * 1 + totalCtrlBonus);
};

/**
 * [NEW] 기지 파견소 총 수용량 계산기
 * 모든 파견소 시설의 레벨 합산 및 배치된 인원의 WIS 보너스 합산
 */
export const calculateTotalDispatchCapacity = (base: any, inactiveCompanions: Companion[]): number => {
    if (!base) return 1;
    const dispatchInstances = base.layout?.filter((inst: any) => inst.type === 'dispatch') || [];
    const totalFacilityLevel = dispatchInstances.reduce((sum: number, inst: any) => sum + inst.level, 0) || 1;
    
    let totalWisBonus = 0;
    dispatchInstances.forEach((inst: any) => {
        const assigneeId = base.assignments?.[inst.id];
        const assignee = inactiveCompanions?.find(c => c.id === assigneeId);
        if (assignee) {
            const workerStats = calculateFinalStats(assignee).finalStats;
            totalWisBonus += Math.floor(workerStats.wis * 0.1);
        }
    });

    return (totalFacilityLevel * 1) + totalWisBonus;
};

/**
 * [NEW] 기지 연금술 실험실 총 생산량 및 비용 계산기
 */
export const getProfessionRank = (level: number): string => {
    if (level < 10) return '초급';
    if (level < 30) return '중급';
    if (level < 50) return '고급';
    if (level < 80) return '장인';
    if (level < 100) return '대성';
    return '신화';
};

/**
 * [NEW] 연금술 숙련도 레벨에 따른 AlchemistRank Enum 변환 (AlchemyModal 기준)
 */
export const getAlchemistRankFromLevel = (level: number): AlchemistRank => {
    if (level >= 100) return AlchemistRank.GRANDMASTER;
    if (level >= 80) return AlchemistRank.MASTER;
    if (level >= 50) return AlchemistRank.ADVANCED;
    if (level >= 20) return AlchemistRank.INTERMEDIATE;
    return AlchemistRank.BEGINNER;
};

/**
 * [NEW] 연금술 숙련도 레벨에 따른 등급 명칭 변환 (AlchemyModal 기준)
 */
export const getAlchemyRankLabel = (level: number): string => {
    if (level >= 100) return '대현자';
    if (level >= 80) return '최상급 연금술사';
    if (level >= 50) return '고급(상급) 연금술사';
    if (level >= 20) return '중급 연금술사';
    return '초급 연금술사';
};

export const calculateTotalAlchemyProduction = (base: any, inactiveCompanions: Companion[]) => {
    if (!base) return { yield: 0, costIron: 0, costManaStone: 0, labCount: 0 };
    const alchemyInstances = base.layout?.filter((inst: any) => inst.type === 'alchemy') || [];
    
    let totalYield = 0;
    let totalCostIron = 0;
    let totalCostManaStone = 0;

    alchemyInstances.forEach((inst: any) => {
        const alcLv = inst.level || 1;
        const workerIds = base.multiAssignments?.[inst.id] || [];
        const workers = inactiveCompanions?.filter(c => workerIds.includes(c.id)) || [];
        
        totalCostIron += 1 * alcLv;
        totalCostManaStone += 1 * alcLv;

        let masteryYieldBonus = 0;

        workers.forEach(worker => {
            if (worker.job === '연금술사') {
                const alchemyLevel = worker.professions?.alchemy?.level || 1;
                masteryYieldBonus += alchemyLevel + 1; // 연금술사 수(+1) + 숙련도 레벨
            }
        });
        
        const finalYieldAmt = Math.max(1, alcLv + masteryYieldBonus);

        totalYield += finalYieldAmt;
    });

    return { yield: totalYield, costIron: totalCostIron, costManaStone: totalCostManaStone, labCount: alchemyInstances.length };
};

/**
 * [NEW] 기지 제작소 총 의뢰 수용량 계산기
 * 모든 제작소 시설의 레벨 합산
 */
export const calculateTotalWorkshopCapacity = (base: any): number => {
    if (!base) return 1;
    const workshopInstances = base.layout?.filter((inst: any) => 
        inst && (inst.type === 'workshop' || inst.id?.includes('workshop')) && !inst.underConstruction && (inst.level || 0) > 0
    ) || [];
    const layoutMax = workshopInstances.reduce((max: number, inst: any) => Math.max(max, Number(inst.level) || 0), 0);
    const layoutSum = workshopInstances.reduce((sum: number, inst: any) => sum + (Number(inst.level) || 0), 0);
    const dictLevel = Number(base.facilityLevels?.['workshop']) || Number(base.facilityLevels?.['제작소']) || 0;
    return Math.max(1, layoutMax, layoutSum, dictLevel);
};

/**
 * [NEW] 기지 연구소 총 레벨 계산기
 * 모든 연구소 시설의 레벨 합산 및 facilityLevels/base.level 완벽 연동
 */
export const calculateTotalLabLevel = (base: any): number => {
    if (!base) return 1;
    
    // 1. Check all layout instances
    const labInstances = base.layout?.filter((inst: any) => 
        inst && (
            inst.type === 'lab' || 
            inst.type === 'research_lab' || 
            inst.type === 'researchLab' || 
            inst.type === 'skill_lab' ||
            inst.type === 'skillLab' ||
            inst.id?.includes('lab') || 
            inst.id?.includes('research')
        ) && !inst.underConstruction && (inst.level || 0) > 0
    ) || [];
    
    const layoutMax = labInstances.reduce((max: number, inst: any) => Math.max(max, Number(inst.level) || 0), 0);
    const layoutSum = labInstances.reduce((sum: number, inst: any) => sum + (Number(inst.level) || 0), 0);
    
    // 2. Check facilityLevels dictionary
    const dictLevels = [
        base.facilityLevels?.['lab'],
        base.facilityLevels?.['research_lab'],
        base.facilityLevels?.['researchLab'],
        base.facilityLevels?.['skill_lab'],
        base.facilityLevels?.['skillLab'],
        base.facilityLevels?.['연구소'],
        base.facilityLevels?.['스킬 연구소'],
        base.facilityLevels?.['기지 연구소']
    ].map(v => Number(v)).filter(v => typeof v === 'number' && !isNaN(v) && v > 0);
    const dictMax = dictLevels.length > 0 ? Math.max(...dictLevels) : 0;
    
    // 3. Fallback to base.level
    const baseLevel = typeof base.level === 'number' && !isNaN(base.level) ? base.level : 0;
    
    return Math.max(1, layoutMax, layoutSum, dictMax, baseLevel);
};

/**
 * [NEW] 기지 훈련장 총 레벨 계산기 (타입별)
 */
export const calculateTotalTrainingLevel = (base: any, type: 'training_exp' | 'training_stat' | 'training_mastery'): number => {
    if (!base) return 0;
    const instances = base.layout?.filter((inst: any) => 
        inst.type === type && !inst.underConstruction && (inst.level || 0) > 0
    ) || [];
    const totalLevel = instances.reduce((sum: number, inst: any) => sum + (inst.level || 0), 0);
    return totalLevel;
};

/**
 * [NEW] 동료의 요리사 등급 정보 조회
 */
export const getCompanionChefRank = (comp: Companion): { rank: ChefRank; level: number; label: string; config: typeof CHEF_RANK_CONFIG[ChefRank] } => {
    const level = comp.professions?.cooking?.level || (comp.job === JobType.CHEF || (comp.job as string) === '요리사' ? 1 : 1);
    let rank = ChefRank.APPRENTICE;
    if (level >= 100) rank = ChefRank.LEGEND;
    else if (level >= 80) rank = ChefRank.MASTER;
    else if (level >= 60) rank = ChefRank.ARTISAN;
    else if (level >= 40) rank = ChefRank.SKILLED;
    else if (level >= 20) rank = ChefRank.NORMAL;
    
    return {
        rank,
        level,
        label: CHEF_RANK_CONFIG[rank].label,
        config: CHEF_RANK_CONFIG[rank]
    };
};

/**
 * [NEW] 요리사의 숙소 전담 배치 가능 여부 판정
 * 견습, 일반 -> 1층 주택
 * 숙련, 장인 -> 2층 주택
 * 명인 -> 빌라
 * 전설 -> 아파트
 */
export const canChefManageHouse = (comp: Companion, houseType: HouseType): { allowed: boolean; reason?: string } => {
    const isChef = comp.job === JobType.CHEF || (comp.job as string) === '요리사' || !!comp.professions?.cooking;
    if (!isChef) {
        return { allowed: false, reason: '요리사 직업 또는 요리 숙련도를 보유한 동료만 전담 배치할 수 있습니다.' };
    }
    const chefInfo = getCompanionChefRank(comp);
    const allowed = chefInfo.config.allowedHouses.includes(houseType);
    if (!allowed) {
        let requiredTitle = '숙련 요리사';
        if (houseType === HouseType.APARTMENT) requiredTitle = '전설 요리사';
        else if (houseType === HouseType.VILLA || houseType === HouseType.LUXURY) requiredTitle = '명인 요리사';
        else if (houseType === HouseType.HOUSE_2F) requiredTitle = '숙련 요리사';

        return {
            allowed: false,
            reason: `해당 주택은 [${requiredTitle}] 이상의 등급이 필요합니다. (현재: ${chefInfo.label} Lv.${chefInfo.level})`
        };
    }
    return { allowed: true };
};

/**
 * [NEW] 기지 일일 식량 소모량 계산기
 * - 거주자 총 인원수 기반
 * - 전담 요리사가 배치된 주택의 거주자는 식량 소모 0
 * - 요리시설에 요리사가 담당으로 배치되어 있다면 전체 식량 소모량 50% 절반 감소
 */
export const calculateDailyFoodConsumption = (base: any, allCompanions: Companion[]) => {
    if (!base) return { totalResidents: 0, exemptResidents: 0, hungryResidents: 0, hasFacilityChef: false, dailyFoodNeed: 0 };

    const houses: HouseBuilding[] = base.houses || [];
    const houseAssignments: Record<string, string> = base.houseAssignments || {};
    const validHouseIds = new Set(houses.map(h => h.id));

    const allValidComps = allCompanions.filter(c => !c.isMonster && !c.isDead);
    let totalResidents = 0;
    let exemptResidents = 0;
    let hungryResidents = 0;

    houses.forEach(house => {
        const residents = allValidComps.filter(c => houseAssignments[c.id] === house.id);
        if (residents.length === 0) return;

        totalResidents += residents.length;
        
        // 전담 요리사 확인 (등급 충족 요리사인지 검증)
        const chef = house.assignedChefId ? allValidComps.find(c => c.id === house.assignedChefId) : undefined;
        const isChefValid = chef && canChefManageHouse(chef, house.type).allowed;

        if (isChefValid) {
            exemptResidents += residents.length;
        } else {
            hungryResidents += residents.length;
        }
    });

    // 요리 시설에 요리사 배치 여부 확인
    const cookingInstances = base.layout?.filter((inst: any) => inst.type === 'cooking') || [];
    let hasFacilityChef = false;
    cookingInstances.forEach((inst: any) => {
        const workerIds: string[] = base.multiAssignments?.[inst.id] || (base.assignments?.[inst.id] ? [base.assignments[inst.id]] : []);
        const workers = allValidComps.filter(c => workerIds.includes(c.id));
        const chefWorker = workers.find(w => w.job === JobType.CHEF || (w.job as string) === '요리사' || (w.professions?.cooking?.level || 0) > 0);
        if (chefWorker) {
            hasFacilityChef = true;
        }
    });

    const dailyFoodNeed = hasFacilityChef ? Math.ceil(hungryResidents * 0.5) : hungryResidents;

    return {
        totalResidents,
        exemptResidents,
        hungryResidents,
        hasFacilityChef,
        dailyFoodNeed
    };
};

export const getBaseDailyFoodConsumption = calculateDailyFoodConsumption;

export interface ProfessionRankConfig {
    rankLevel: number; // 요구 레벨
    reqStr?: number;   // 농부/광부 필요 STR
    reqWis?: number;   // 하우스키퍼 필요 WIS
    label: string;
    bg: string;
    color: string;
}

export const FARMER_RANK_CONFIGS: ProfessionRankConfig[] = [
    { rankLevel: 1, reqStr: 0, label: '견습 농부', color: 'text-slate-400', bg: 'bg-slate-700/30' },
    { rankLevel: 10, reqStr: 30, label: '일반 농부', color: 'text-blue-400', bg: 'bg-blue-400/10' },
    { rankLevel: 20, reqStr: 60, label: '숙련 농부', color: 'text-green-400', bg: 'bg-green-400/10' },
    { rankLevel: 50, reqStr: 120, label: '장인 농부', color: 'text-red-400', bg: 'bg-red-400/10' },
    { rankLevel: 80, reqStr: 250, label: '명인 농부', color: 'text-orange-400', bg: 'bg-orange-400/10' },
    { rankLevel: 100, reqStr: 500, label: '전설 농부', color: 'text-amber-400', bg: 'bg-amber-400/10' },
];

export const MINER_RANK_CONFIGS: ProfessionRankConfig[] = [
    { rankLevel: 1, reqStr: 0, label: '견습 광부', color: 'text-slate-400', bg: 'bg-slate-700/30' },
    { rankLevel: 10, reqStr: 40, label: '일반 광부', color: 'text-blue-400', bg: 'bg-blue-400/10' },
    { rankLevel: 20, reqStr: 80, label: '숙련 광부', color: 'text-green-400', bg: 'bg-green-400/10' },
    { rankLevel: 50, reqStr: 150, label: '장인 광부', color: 'text-red-400', bg: 'bg-red-400/10' },
    { rankLevel: 80, reqStr: 300, label: '명인 광부', color: 'text-orange-400', bg: 'bg-orange-400/10' },
    { rankLevel: 100, reqStr: 600, label: '전설 광부', color: 'text-amber-400', bg: 'bg-amber-400/10' },
];

export const HOUSEKEEPER_PROMOTION_WIS_REQ: Record<HousekeeperRank, number> = {
    [HousekeeperRank.BEGINNER]: 0,
    [HousekeeperRank.INTERMEDIATE]: 50,    // 중급: WIS 50 이상 (Lv.21 이상)
    [HousekeeperRank.ADVANCED]: 120,       // 고급: WIS 120 이상 (Lv.41 이상)
    [HousekeeperRank.SUPERIOR]: 250,       // 최고급: WIS 250 이상 (Lv.61 이상)
    [HousekeeperRank.PROFESSIONAL]: 500,   // 전문: WIS 500 이상 (Lv.81 이상)
    [HousekeeperRank.MASTER]: 1000,        // 마스터: WIS 1000 이상 (Lv.91 이상)
    [HousekeeperRank.LEGEND]: 2000         // 레전드: WIS 2000 이상 (Lv.100)
};

export const getHousekeeperRankByLevel = (level: number): HousekeeperRank => {
    if (level >= 100) return HousekeeperRank.LEGEND;
    if (level >= 91) return HousekeeperRank.MASTER;
    if (level >= 81) return HousekeeperRank.PROFESSIONAL;
    if (level >= 61) return HousekeeperRank.SUPERIOR;
    if (level >= 41) return HousekeeperRank.ADVANCED;
    if (level >= 21) return HousekeeperRank.INTERMEDIATE;
    return HousekeeperRank.BEGINNER;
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







/**
 * [NEW] 훈련소 시설별 일일 훈련 가능 횟수 계산
 * 공식: 트레이너 등급별 가산치 합산 (최대 10명분 누적, 일일 최대 1,000회)
 * 트레이너 효과: 견습(+1) ➔ 초급(+5) ➔ 중급(+10) ➔ 고급(+15) ➔ 숙련(+25) ➔ 전문(+50) ➔ 마스터(+75) ➔ 레전드(+100회)
 */
export const getFacilityTrainingLimit = (character: Character, facilityType: string): number => {
    const instances = character.base?.layout?.filter(inst => 
        inst.type === facilityType && !inst.underConstruction && (inst.level || 0) > 0
    ) || [];
    if (instances.length === 0) return 0;

    const facilityBonus = instances.length * 1;

    const allActors: (Character | Companion)[] = [
        character,
        ...(character.companions || []),
        ...(character.inactiveCompanions || [])
    ];

    const seenIds = new Set<string>();
    const trainerBonuses: number[] = [];

    const addTrainer = (actor: Character | Companion | undefined, key: string) => {
        if (!actor || seenIds.has(key)) return;
        if ((actor as any).isDead || (actor as any).isMonster || (actor as any).monsterData) return;
        if (actor.job !== JobType.TRAINER) return;

        seenIds.add(key);
        const rank = (actor as any).trainerRank || (actor as any).trainerProfile?.rank || TrainerRank.APPRENTICE;
        const rankCfg = TRAINER_RANK_CONFIG[rank as TrainerRank] || TRAINER_RANK_CONFIG[TrainerRank.APPRENTICE];
        trainerBonuses.push(rankCfg.dailyCount);
    };

    instances.forEach(inst => {
        const assignedIds: string[] = [
            ...(character.base?.multiAssignments?.[inst.id] || []),
            ...(character.base?.assignments?.[inst.id] ? [character.base.assignments[inst.id] as string] : [])
        ];
        assignedIds.forEach(assigneeId => {
            if (!assigneeId) return;
            const trainer = assigneeId === 'player' ? character : allActors.find(c => ('id' in c ? c.id : 'player') === assigneeId);
            addTrainer(trainer, assigneeId);
        });
    });

    trainerBonuses.sort((a, b) => b - a);
    const trainerBonus = trainerBonuses.slice(0, 10).reduce((sum, v) => sum + v, 0);
    return Math.min(1000, Math.max(0, facilityBonus + trainerBonus));
};

/**
 * [NEW] 해당 분과의 활성화된 트레이너(숙련 이상) 존재 여부 확인
 */
export const getActiveTrainerBranchCount = (character: Character, branch: TrainerBranch): number => {
    if (!character || !character.base) return 0;

    let targetTypes: string[] = [];
    if (branch === TrainerBranch.EXP) targetTypes = ['training_exp', 'training'];
    else if (branch === TrainerBranch.STAT) targetTypes = ['training_stat'];
    else if (branch === TrainerBranch.WEAPON_MASTERY) targetTypes = ['training_mastery'];
    else if (branch === TrainerBranch.TACTICAL) targetTypes = ['tactical_training'];
    else if (branch === TrainerBranch.COMBAT_STYLE) targetTypes = ['training_style', 'combat_style_training'];

    if (targetTypes.length === 0) return 0;

    const layout = character.base.layout || [];
    const instances = layout.filter(inst => 
        inst && targetTypes.includes(inst.type) && !inst.underConstruction && (inst.level ?? 1) >= 0
    );

    const allComps: (Character | Companion)[] = [
        character,
        ...(character.companions || []),
        ...(character.inactiveCompanions || [])
    ];

    const norm = (s: any) => (s ? String(s).replace(/\s+/g, '').toLowerCase() : '');
    const targetBranchNorm = norm(branch);

    const assignedBranchTrainers = new Set<string>();

    const checkActor = (actor: any): boolean => {
        if (!actor) return false;
        const isTrainer = actor.job === JobType.TRAINER || actor.job === '트레이너';
        if (!isTrainer) return false;

        const actorBranch = actor.trainerBranch;
        if (!actorBranch) return false;

        const actorBranchNorm = norm(actorBranch);
        if (!actorBranchNorm) return false;

        if (actorBranchNorm === targetBranchNorm) return true;

        if (branch === TrainerBranch.EXP && (actorBranchNorm.includes('경험치') || actorBranchNorm.includes('exp'))) return true;
        if (branch === TrainerBranch.STAT && (actorBranchNorm.includes('스탯') || actorBranchNorm.includes('stat'))) return true;
        if (branch === TrainerBranch.WEAPON_MASTERY && (actorBranchNorm.includes('무기') || actorBranchNorm.includes('숙련') || actorBranchNorm.includes('mastery'))) return true;
        if (branch === TrainerBranch.TACTICAL && (actorBranchNorm.includes('전술') || actorBranchNorm.includes('tactical'))) return true;
        if (branch === TrainerBranch.COMBAT_STYLE && (actorBranchNorm.includes('전투') || actorBranchNorm.includes('스타일') || actorBranchNorm.includes('style'))) return true;

        return false;
    };

    instances.forEach(inst => {
        const assignedIds: string[] = [
            ...(character.base?.multiAssignments?.[inst.id] || []),
            ...(character.base?.assignments?.[inst.id] ? [character.base.assignments[inst.id] as string] : []),
            ...(character.base?.assignments?.[inst.type] ? [character.base.assignments[inst.type] as string] : [])
        ];

        assignedIds.forEach(id => {
            if (!id) return;
            const actor = id === 'player' ? character : allComps.find(c => ('id' in c ? c.id : 'player') === id);
            if (checkActor(actor)) {
                const actorKey = id === 'player' ? 'player' : ((actor as any).id || actor.name);
                assignedBranchTrainers.add(actorKey);
            }
        });
    });

    targetTypes.forEach(tType => {
        const directAssigneeId = character.base?.assignments?.[tType];
        if (directAssigneeId) {
            const actor = directAssigneeId === 'player' ? character : allComps.find(c => ('id' in c ? c.id : 'player') === directAssigneeId);
            if (checkActor(actor)) {
                const actorKey = directAssigneeId === 'player' ? 'player' : ((actor as any).id || actor.name);
                assignedBranchTrainers.add(actorKey);
            }
        }
    });

    return assignedBranchTrainers.size;
};

export const hasActiveTrainerBranch = (character: Character, branch: TrainerBranch): boolean => {
    return getActiveTrainerBranchCount(character, branch) > 0;
};

/**
 * [NEW] 해당 분과의 훈련 배율 획득 (트레이너 1명 시 2배, 2명 시 2.1배, 3명 시 2.2배 ... 인원당 +0.1배)
 */
export const getTrainerBranchMultiplier = (character: Character, branch: TrainerBranch): number => {
    const count = getActiveTrainerBranchCount(character, branch);
    if (count <= 0) return 1;
    const multiplier = 2 + (count - 1) * 0.1;
    return Number(multiplier.toFixed(2));
};

/**
 * [NEW] 트레이너 분과별 승급 조건 검증 함수
 */
export const checkTrainerBranchRequirement = (actor: any): { met: boolean; reason: string } => {
    if (!actor) return { met: true, reason: '' };
    const branch = actor.trainerBranch as TrainerBranch;
    if (!branch) return { met: true, reason: '' };

    const stats = calculateFinalStats(actor).finalStats;

    switch (branch) {
        case TrainerBranch.EXP: {
            // 경험치 트레이너: 일정 CTRL (30 이상)
            const reqCtrl = 300;
            const met = (stats.ctrl || 0) >= reqCtrl;
            return {
                met,
                reason: met ? `통제(CTRL ${stats.ctrl}/${reqCtrl}) 충족` : `통제(CTRL) 스탯 ${reqCtrl} 이상 필요 (현재 ${stats.ctrl || 0})`
            };
        }
        case TrainerBranch.STAT: {
            // 스탯 트레이너: 올 스탯 (STR, AGI, INT, WIS, CTRL 500 이상)
            const reqStat = 500;
            const failedStats: string[] = [];
            if ((stats.str || 0) < reqStat) failedStats.push(`STR(${stats.str || 0})`);
            if ((stats.agi || 0) < reqStat) failedStats.push(`AGI(${stats.agi || 0})`);
            if ((stats.int || 0) < reqStat) failedStats.push(`INT(${stats.int || 0})`);
            if ((stats.wis || 0) < reqStat) failedStats.push(`WIS(${stats.wis || 0})`);
            if ((stats.ctrl || 0) < reqStat) failedStats.push(`CTRL(${stats.ctrl || 0})`);

            const met = failedStats.length === 0;
            return {
                met,
                reason: met ? `올 스탯(${reqStat} 이상) 충족` : `올 스탯 ${reqStat} 이상 필요 (부족: ${failedStats.join(', ')})`
            };
        }
        case TrainerBranch.WEAPON_MASTERY: {
            // 무기숙련도 트레이너: 최소 한 무기 숙련도 100 이상
            const weaponMasteries = actor.weaponMastery || {};
            const maxMastery = Math.max(0, ...Object.values(weaponMasteries).map((v: any) => typeof v === 'number' ? v : (v?.level || 0)));
            const met = maxMastery >= 100;
            return {
                met,
                reason: met ? `무기 숙련도(${maxMastery}/100) 충족` : `최소 한 가지 무기 숙련도 100 이상 필요 (현재 최고: ${maxMastery})`
            };
        }
        case TrainerBranch.TACTICAL: {
            // 전술 트레이너: 최소 한 역할 숙련도 100 이상
            const roleMasteries = actor.roleMastery || actor.tacticalMastery || {};
            const maxRole = Math.max(0, ...Object.values(roleMasteries).map((v: any) => typeof v === 'number' ? v : (v?.level || 0)));
            const met = maxRole >= 100;
            return {
                met,
                reason: met ? `역할 숙련도(${maxRole}/100) 충족` : `최소 한 가지 역할 숙련도 100 이상 필요 (현재 최고: ${maxRole})`
            };
        }
        case TrainerBranch.COMBAT_STYLE: {
            // 전투스타일 트레이너: 최소 4차 전투계열 (CombatStyle tier 4) 보유
            const unlockedStyles = getUnlockedCombatStylesList(actor);
            const hasTier4Style = unlockedStyles.some(style => {
                const config = COMBAT_STYLE_CONFIG[style];
                return config && config.tier === 4;
            });
            return {
                met: hasTier4Style,
                reason: hasTier4Style ? '4차 전투계열 보유 충족' : '최소 4차 전투계열 보유 필요'
            };
        }
        default:
            return { met: true, reason: '' };
    }
};
export const getTrainerRequiredExp = (level: number): number => {
    return Math.floor(100 * Math.pow(1.06, Math.max(0, level - 1)));
};

/**
 * [NEW] 훈련 완료 시 해당 시설에 배치된 트레이너에게 숙련도 경험치 지급 및 레벨업 처리
 */
export const addTrainerExpToAssignedTrainers = (character: Character, facilityType: string, trainingCount: number = 1): Character => {
    const newChar = JSON.parse(JSON.stringify(character)) as Character;
    const instances = newChar.base?.layout?.filter(inst => inst.type === facilityType) || [];
    if (instances.length === 0) return newChar;

    // 훈련 1회당 숙련도 2 EXP 획득 (10회 일괄 훈련 시 20 EXP)
    const expGain = Math.max(1, Math.floor(trainingCount * 2));

    instances.forEach(inst => {
        const assigneeId = newChar.base?.assignments?.[inst.id];
        if (!assigneeId) return;

        let target: any = null;
        if (assigneeId === 'player' && newChar.job === JobType.TRAINER) {
            target = newChar;
        } else {
            target = (newChar.companions || []).find(c => c.id === assigneeId) || (newChar.inactiveCompanions || []).find(c => c.id === assigneeId);
        }

        if (target && target.job === JobType.TRAINER) {
            const currentRank = target.trainerRank || TrainerRank.APPRENTICE;
            const rankCfg = TRAINER_RANK_CONFIG[currentRank] || TRAINER_RANK_CONFIG[TrainerRank.APPRENTICE];
            
            // 기존 데이터 보정: trainerLevel이 없으면 현재 랭크의 기본 요구 레벨로 세팅
            target.trainerLevel = target.trainerLevel || rankCfg.reqLevel || 1;
            target.trainerExp = (target.trainerExp || 0) + expGain;

            let reqExp = getTrainerRequiredExp(target.trainerLevel);
            while (target.trainerLevel < 100 && target.trainerExp >= reqExp) {
                target.trainerExp -= reqExp;
                target.trainerLevel += 1;
                reqExp = getTrainerRequiredExp(target.trainerLevel);
            }

            if (target.trainerLevel >= 100) {
                target.trainerLevel = 100;
                target.trainerExp = 0;
            }
            target.trainerMaxExp = reqExp;
        }
    });

    return newChar;
};



