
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


export const getRegionByNation = (nation: string): string => {
    for (const [region, nations] of Object.entries(WORLD_GEOGRAPHY)) {
        if (nations[nation]) return region;
    }
    return "기타";
};

export const updateSocialNetworkGrowth = (network: SimpleStudent[], days: number, currentYear: number): { updatedNetwork: SimpleStudent[], growthLogs: string[] } => {
    if (!network || !Array.isArray(network) || network.length === 0 || days <= 0) return { updatedNetwork: Array.isArray(network) ? network : [], growthLogs: [] };

    const growthLogs: string[] = [];
    const M_RANK_ORDER = [
        MercenaryRank.F, MercenaryRank.E, MercenaryRank.D, MercenaryRank.C,
        MercenaryRank.B, MercenaryRank.A, MercenaryRank.S, MercenaryRank.SS, MercenaryRank.SSS
    ];

    const updatedNetwork = network.map(person => {
        const updated = { ...person } as any;

        // 1. 나이 업데이트 (birthYear 기준)
        if (updated.birthYear) {
            updated.age = (currentYear - updated.birthYear) + "세";
        }

        // 2. 레벨 및 스탯 성장 로직
        const growthChance = (days / 30) * 0.3;
        if (Math.random() < growthChance) {
            const levelGain = Math.floor(Math.random() * 1) + 1;
            updated.level += levelGain;

            // 전투계열 및 무기 숙련도 성장
            assignRandomCombatStyle(updated);

            const statGain = 2 * levelGain;
            if (updated.stats) {
                const style = updated.combatStyle || '';
                const isMage = /(마법|아크메이지|원소|위저드|성직|사제)/.test(style);
                const isRogue = /(궁수|도적|거너|암살자|건슬링어|닌자)/.test(style);

                updated.stats = {
                    ...updated.stats,
                    str: (updated.stats.str || 10) + (isMage ? 0 : isRogue ? 1 : statGain),
                    int: (updated.stats.int || 10) + (isMage ? statGain : 0),
                    def: (updated.stats.def || 10) + (isMage ? 1 : 1),
                    agi: (updated.stats.agi || 10) + (isRogue ? statGain : 1),
                    hp: (updated.stats.hp || 100) + (levelGain * 20)
                };
            }
        }
  // [NEW] 3. 사회 진출 및 직업 획득 로직
        if (updated.job === JobType.UNEMPLOYED || !updated.job) {
            const jobAcquireChance = (days / 30) * 0.05; // 매달 5% 확률로 취업 시도
            if (Math.random() < jobAcquireChance && (currentYear-updated.birthYear) >=20 ) {
                const s = updated.stats;
                const combatPotential = (s.str || 0) + (s.int || 0) + (s.def || 0) + (s.agi || 0);

                if (combatPotential < 150) {
                    // 전투 능력이 낮으면 기술직(대장장이)으로 전향
                    updated.job = JobType.BLACKSMITH;
                    updated.blacksmithRank = BlacksmithRank.BEGINNER;
                    updated.blacksmithMastery = 0;
                    growthLogs.push(`[소식] 과거의 인연 [${updated.name}]이(가) 뛰어난 손재주를 인정받아 대장장이 수습생으로 취업했다는 전갈이 왔습니다.`);
                } else {
                    // 전투 능력이 높으면 군인 혹은 용병으로 진출
                    const roll = Math.random();
                    if (roll < 0.5) {
                        updated.job = JobType.SOLDIER;
                        updated.militaryRank = MilitaryRank.PVT;
                        updated.merit = 0;
                        growthLogs.push(`[소식] 옛 인연 [${updated.name}]이(가) [${updated.nation}] 국방군에 자원입대하여 이등병으로 군 복무를 시작했습니다.`);
                    } else {
                        updated.job = JobType.MERCENARY;
                        updated.mercenaryRank = MercenaryRank.F;
                        updated.reputation = 0;
                        growthLogs.push(`[소식] [${updated.name}]이(가) 자신의 무력을 믿고 용병 길드에 등록하여 정식 용병으로서의 삶을 선택했습니다.`);
                    }
                }
                updated.isStaticRank = false; // 직업을 가졌으므로 이제 계급 변동 시뮬레이션 대상이 됨
            }
        }
        // 2-1. 신력 각성 및 클래스 해방 자동화
        // 관계망 인물들도 동료와 동일하게 레벨별 잠재력 판별 및 전투력 기반 일일 확률을 거쳐 각성합니다.
        const SHINRYOKU_MAP: Record<string, string> = {
            '태양': '광휘계',
            '화염': '화염계',
            '광휘': '광휘계',
            '월광': '암흑계',
            '전격': '전격계',
            '지령': '대지계',
            '질풍': '질풍계',
            '빙결': '빙결계',
            '해수': '해수계',
            '강철': '대지계',
            '암연': '암흑계',
            '초화': '초화계',
            '무': '일반'
        };

        // 기존에 이미 클래스 해방(FIRST 이상) 상태이나 신력계통이 누락된 과거인연 보정
        if (updated.classTier && updated.classTier !== ClassTier.NONE) {
            const isValidCurrentShinryoku = updated.shinryokuType &&
                updated.shinryokuType !== '미개방' &&
                updated.shinryokuType !== '무속성' &&
                updated.shinryokuType !== '없음' &&
                updated.shinryokuType !== 'None' &&
                updated.shinryokuType !== '일반' &&
                updated.shinryokuType !== '무' &&
                SHINRYOKU_TYPES_LIST.includes(updated.shinryokuType);
            
            if (!isValidCurrentShinryoku) {
                updated.shinryokuType = SHINRYOKU_TYPES_LIST[Math.floor(Math.random() * SHINRYOKU_TYPES_LIST.length)];
                const appropriateClass = getHumanoidClassByTier(updated.shinryokuType, updated.classTier, updated.combatStyle);
                updated.classType = appropriateClass;
                if (!updated.firstClassName) updated.firstClassName = getHumanoidClassByTier(updated.shinryokuType, ClassTier.FIRST, updated.combatStyle);
                if (updated.classTier === ClassTier.SECOND && !updated.secondClassName) updated.secondClassName = appropriateClass;
                if (updated.classTier === ClassTier.LAST && !updated.lastClassName) updated.lastClassName = appropriateClass;
                if (updated.classTier === ClassTier.FINAL && !updated.finalClassName) updated.finalClassName = appropriateClass;
            }
        }

        for (let d = 0; d < days; d++) {
            const currentTier = updated.classTier || ClassTier.NONE;
            if (currentTier === ClassTier.FINAL) break;

            const level = updated.level || 1;

            // 1. 전투력 계산
            const cp = calculateCombatPower(updated);

            // 2. 포텐셜 보장 및 자질 체크
            ensureLiberationPotential(updated);
            checkAndInitializeLiberationEligibility(updated, cp);

            // 0.001% (0.00001) 확률로 기존 포텐 한 단계 업그레이드!
            if (updated.liberationPotential !== ClassTier.FINAL && Math.random() < 0.00001) {
                const prevPot = updated.liberationPotential || ClassTier.NONE;
                let nextPot = ClassTier.NONE;
                if (prevPot === ClassTier.NONE) nextPot = ClassTier.FIRST;
                else if (prevPot === ClassTier.FIRST) nextPot = ClassTier.SECOND;
                else if (prevPot === ClassTier.SECOND) nextPot = ClassTier.LAST;
                else if (prevPot === ClassTier.LAST) nextPot = ClassTier.FINAL;

                updated.liberationPotential = nextPot;
                checkAndInitializeLiberationEligibility(updated, cp);
                growthLogs.push(`[소식] 옛 인연 [${updated.name}]이(가) 숨겨진 재능의 그릇을 한 단계 한계 돌파하여 새로운 잠재력(${nextPot})을 개화했다는 기분 좋은 소문이 들립니다!`);
            }

            const eligibility = updated.liberationEligibility || {};

            let nextTier: ClassTier | null = null;
            let baseChance = 0;
            let isEligible = false;
            let reqCp = 5000;

            if (currentTier === ClassTier.NONE && level >= 30 && cp >= 5000) {
                nextTier = ClassTier.FIRST;
                isEligible = eligibility.first === true;
                baseChance = 0.01; // 1%
                reqCp = 5000;
            } else if (currentTier === ClassTier.FIRST && level >= 100 && cp >= 25000) {
                nextTier = ClassTier.SECOND;
                isEligible = eligibility.second === true;
                baseChance = 0.004; // 0.4%
                reqCp = 25000;
            } else if (currentTier === ClassTier.SECOND && level >= 500 && cp >= 70000) {
                nextTier = ClassTier.LAST;
                isEligible = eligibility.last === true;
                baseChance = 0.001; // 0.1%
                reqCp = 70000;
            } else if (currentTier === ClassTier.LAST && level >= 1000 && cp >= 200000) {
                nextTier = ClassTier.FINAL;
                isEligible = eligibility.final === true;
                baseChance = 0.0001; // 0.01%
                reqCp = 200000;
            }

            if (nextTier && isEligible) {
                // 전투력 보너스 반영
                const refCp = reqCp;
                const cpBonusMultiplier = 1.0 + Math.min(1.5, cp / refCp);
                const finalChance = baseChance * cpBonusMultiplier;

                if (Math.random() < finalChance) {
                    // 신력 속성 배정: 없거나 '미개방', '무속성', '없음', 'None', '일반', '무' 등 유효하지 않은 모든 경우 랜덤 설정
                    const isValidShinryoku = updated.shinryokuType && 
                        updated.shinryokuType !== '미개방' && 
                        updated.shinryokuType !== '무속성' && 
                        updated.shinryokuType !== '없음' && 
                        updated.shinryokuType !== 'None' && 
                        updated.shinryokuType !== '일반' && 
                        updated.shinryokuType !== '무' &&
                        SHINRYOKU_TYPES_LIST.includes(updated.shinryokuType);

                    if (!isValidShinryoku) {
                        updated.shinryokuType = SHINRYOKU_TYPES_LIST[Math.floor(Math.random() * SHINRYOKU_TYPES_LIST.length)];
                    }

                    const shinryoku = updated.shinryokuType;
                    // 티어, 전투 계열, 신력 계통에 맞추어 정확한 클래스명 결정
                    const chosenClassName = getHumanoidClassByTier(shinryoku, nextTier, updated.combatStyle);

                    updated.classTier = nextTier;
                    updated.classType = chosenClassName;
                    if (nextTier === ClassTier.FIRST) {
                        updated.firstClassName = chosenClassName;
                        updated.firstClassDescription = `${shinryoku} 계통의 1차 클래스 각성`;
                    } else if (nextTier === ClassTier.SECOND) {
                        if (!updated.firstClassName) {
                            updated.firstClassName = getHumanoidClassByTier(shinryoku, ClassTier.FIRST, updated.combatStyle);
                            updated.firstClassDescription = `${shinryoku} 계통의 1차 클래스 각성`;
                        }
                        updated.secondClassName = chosenClassName;
                        updated.secondClassDescription = `${shinryoku} 계통의 2차 클래스 심화`;
                    } else if (nextTier === ClassTier.LAST) {
                        if (!updated.firstClassName) {
                            updated.firstClassName = getHumanoidClassByTier(shinryoku, ClassTier.FIRST, updated.combatStyle);
                            updated.firstClassDescription = `${shinryoku} 계통의 1차 클래스 각성`;
                        }
                        if (!updated.secondClassName) {
                            updated.secondClassName = getHumanoidClassByTier(shinryoku, ClassTier.SECOND, updated.combatStyle);
                            updated.secondClassDescription = `${shinryoku} 계통의 2차 클래스 심화`;
                        }
                        updated.lastClassName = chosenClassName;
                        updated.lastClassDescription = `${shinryoku} 계통의 3차 클래스 극의`;
                    } else if (nextTier === ClassTier.FINAL) {
                        if (!updated.firstClassName) {
                            updated.firstClassName = getHumanoidClassByTier(shinryoku, ClassTier.FIRST, updated.combatStyle);
                            updated.firstClassDescription = `${shinryoku} 계통의 1차 클래스 각성`;
                        }
                        if (!updated.secondClassName) {
                            updated.secondClassName = getHumanoidClassByTier(shinryoku, ClassTier.SECOND, updated.combatStyle);
                            updated.secondClassDescription = `${shinryoku} 계통의 2차 클래스 심화`;
                        }
                        if (!updated.lastClassName) {
                            updated.lastClassName = getHumanoidClassByTier(shinryoku, ClassTier.LAST, updated.combatStyle);
                            updated.lastClassDescription = `${shinryoku} 계통의 3차 클래스 극의`;
                        }
                        updated.finalClassName = chosenClassName;
                        updated.finalClassDescription = `${shinryoku} 계통의 궁극 클래스 도달`;
                    }
                    updated.skills = generateNpcSkills(updated.level, updated.shinryokuType, nextTier);

                    growthLogs.push(`[소식] 옛 인연 [${updated.name}]이(가) 스스로 ${shinryoku}의 신력을 각성하고 ${nextTier} 클래스 '${chosenClassName}'(으)로 승급했다는 소문이 들려옵니다! (전투력: ${cp.toLocaleString()})`);
                    break; // 승급 성공했으므로 루프 중지
                }
            }
        }

   // 3. 직업별 특수 성장 (군인/용병) 및 입신양명 로그 생성
        // [MODIFIED] isStaticRank가 true인 경우 계급 자동 변동 시뮬레이션 스킵
        if (!updated.isStaticRank) {
            if (updated.job === JobType.SOLDIER) {
                const prevRank = updated.militaryRank || MilitaryRank.PVT;
                const meritGain = Math.floor(days * (Math.random()));
                updated.merit = (updated.merit || 0) + meritGain;
                
                let nextRank = prevRank;
                for (const r of MILITARY_RANK_ORDER) {
                    if (updated.merit >= MILITARY_RANK_THRESHOLD[r]) {
                        nextRank = r;
                    } else {
                        break;
                    }
                }
                
                // [MODIFIED] 계급 강등 방지: 새로 계산된 계급이 기존보다 높을 때만 업데이트
                if (MILITARY_RANK_ORDER.indexOf(nextRank) > MILITARY_RANK_ORDER.indexOf(prevRank)) {
                    updated.militaryRank = nextRank;
                    const baseClass = updated.classType?.split(' (')[0] || "군인";
                    updated.classType = `${baseClass} (${nextRank})`;
                    growthLogs.push(`[입신양명] 예전에 알고 지내던 [${updated.name}]이(가) [${updated.nation}]의 ${nextRank}(으)로 임관했다는 소식이 들립니다.`);
                }
            }

            if (updated.job === JobType.MERCENARY) {
                const prevRank = updated.mercenaryRank || MercenaryRank.F;
                const repGain = Math.floor((days*2) * (Math.random()));
                updated.reputation = (updated.reputation || 0) + repGain;
                
                let nextRank = prevRank;
                for (const r of M_RANK_ORDER) {
                    if (updated.reputation >= MERCENARY_RANK_THRESHOLD[r]) {
                        nextRank = r;
                    } else {
                        break;
                    }
                }
                
                // [MODIFIED] 계급 강등 방지: 새로 계산된 계급이 기존보다 높을 때만 업데이트
                if (M_RANK_ORDER.indexOf(nextRank) > M_RANK_ORDER.indexOf(prevRank)) {
                    updated.mercenaryRank = nextRank;
                    growthLogs.push(`[입신양명] 명성을 쌓던 옛 친구 [${updated.name}]이(가) [${nextRank}]급 용병으로 승급하며 전 세계에 이름을 떨치고 있습니다.`);
                }
            }
        }

        return updated as SimpleStudent;
    });

    return { updatedNetwork, growthLogs };
};

/**
 * [NEW] 이미지 최적화 (리사이징 및 압축)
 * Firestore 1MB 제한을 고려하여 이미지를 최적화합니다.
 */
export const optimizeImage = async (dataUrl: string, maxWidth: number = 512, maxHeight: number = 512, quality: number = 0.8): Promise<string> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous"; // CORS 이슈 방지
        img.src = dataUrl;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;

            // 비율 유지하며 리사이징
            if (width > maxWidth || height > maxHeight) {
                const ratio = Math.min(maxWidth / width, maxHeight / height);
                width = width * ratio;
                height = height * ratio;
            }

            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext('2d');
            if (!ctx) {
                reject(new Error('Canvas context not available'));
                return;
            }

            ctx.drawImage(img, 0, 0, width, height);
            
            // WebP로 압축 (투명도 유지 및 고압축)
            const optimizedDataUrl = canvas.toDataURL('image/webp', quality);
            resolve(optimizedDataUrl);
        };
        img.onerror = (err) => reject(err);
    });
};

/**
 * [MODIFIED] 소환코드 생성 (영입용) - 무기 숙련도 및 전직 상세 기록 포함
 */
export const generateSummonCode = (character: Character, targetId: string): string => {
    try {
        let source: any;
        if (targetId === 'player') {
            source = character;
        } else {
            source = [...character.companions, ...(character.inactiveCompanions || [])].find(c => c.id === targetId);
        }

        if (!source) return "";

        const snapshot = {
            v: 3, // version up with all updated systems
            id: `summon_${Date.now()}_${Math.random().toString(36).substring(7)}`,
            n: source.name,
            l: source.level,
            a: source.age,
            g: source.gender,
            r: source.race,
            nt: source.nation,
            ap: source.appearance,
            ps: source.personality,
            ct: source.classType || "모험가",
            t: source.shinryokuType,
            // [NEW / ADDED COMPANION FIELDS]
            vis: source.visualUrl,
            hs: source.hairStyle,
            eq: source.equipment || {},
            ctac: source.currentTactics,
            tsf: source.tacticsSkillFocus,
            psn: source.preferredSkillName,
            thp: source.tacticsHpThreshold,
            tmp: source.tacticsMpThreshold,
            bp: source.battlePosition,
            br: source.battleRole,
            mm: source.mountedMonster || null,
            // 전직 상세 기록 보존
            c1n: source.firstClassName,
            c1d: source.firstClassDescription,
            c2n: source.secondClassName,
            c2d: source.secondClassDescription,
            cln: source.lastClassName,
            cld: source.lastClassDescription,
            cfn: source.finalClassName,
            cfd: source.finalClassDescription,
            // 무기 숙련도 보존
            wm: source.weaponMastery,
            s: source.stats,
            sk: source.skills.map((s: Skill) => ({
                n: s.name,
                t: s.type,
                ti: s.tier,
                lv: s.level,
                ml: s.maxLevel,
                cm: s.currentMastery,
                r: s.powerRatio,
                m: s.mpCost,
                f: s.effectFormula,
                tr: s.targetType,
                d: s.description,
                // [NEW / ADDED FIELDS]
                st: s.shinryokuType,
                b: s.isBondSkill,
                css: s.isCombatStyleSkill,
                cssrc: s.combatStyleSource,
                i: s.imageUrl || s.icon,
                il: s.illustrationUrl,
                vid: s.videoUrl,
                vt: s.vfxTheme,
                vc: s.vfxColor,
                vs: s.vfxShape,
                buff: s.buffType,
                ail: s.statusEffects,
                iss: s.isSummonSkill,
                sd: s.summonData,
                fa: s.frameAnimation
            })),
            // [NEW] 새로운 전투 계열 및 시스템 추가 데이터
            cs: source.combatStyle,
            tcs: source.targetCombatStyle,
            csp: source.combatStyleProgress,
            rp: source.roleProficiency,
            mr: source.mercenaryRank,
            rep: source.reputation,
            inf: source.infamy,
            bsr: source.blacksmithRank,
            bsm: source.blacksmithMastery,
            trr: source.trainerRank,
            trb: source.trainerBranch,
            trl: source.trainerLevel,
            tre: source.trainerExp,
            prof: source.professions,
            at: source.availableTitles,
            et: source.equippedTitleId
        };
        return compressDataSync(snapshot);
    } catch (e) {
        console.error("Summon code generation failed", e);
        return "";
    }
};

/**
 * [MODIFIED] 소환코드 해석 (영입용) - 무기 숙련도 및 전직 상세 기록 복구 (압축/구형 호환)
 */
export const parseSummonCode = (code: string): { companion: Companion, id: string } => {
    try {
        const data = decompressDataSync(code);
        
        const level = data.l || 1;
        
        const companion: Companion = {
            id: `summoned_${Date.now()}_${Math.floor(Math.random()*1000)}`,
            name: data.n,
            age: data.a,
            gender: data.g,
            race: data.r,
            nation: data.nt,
            appearance: data.ap,
            personality: data.ps,
            classType: data.ct,
            job: JobType.UNEMPLOYED,
            level: level,
            currentExp: 0,
            maxExp: getRequiredExp(level),
            statPoints: 0,
            classTier: getTierByLevel(level),
            shinryokuType: data.t,
            // 전직 상세 기록 복구
            firstClassName: data.c1n,
            firstClassDescription: data.c1d,
            secondClassName: data.c2n,
            secondClassDescription: data.c2d,
            lastClassName: data.cln,
            lastClassDescription: data.cld,
            finalClassName: data.cfn,
            finalClassDescription: data.cfd,
            // 무기 숙련도 복구
            weaponMastery: data.wm || {},
            stats: data.s,
            skills: data.sk.map((s: any) => ({
                name: s.n,
                type: s.t,
                tier: s.ti || ClassTier.FIRST,
                level: s.lv || 1,
                maxLevel: s.ml || 10,
                currentMastery: s.cm || 0,
                powerRatio: s.r,
                mpCost: s.m,
                effectFormula: s.f,
                targetType: s.tr,
                description: s.d,
                // [NEW / ADDED FIELDS RESTORATION]
                shinryokuType: s.st,
                isBondSkill: s.b,
                isCombatStyleSkill: s.css,
                combatStyleSource: s.cssrc,
                imageUrl: s.i,
                icon: s.i,
                illustrationUrl: s.il,
                videoUrl: s.vid,
                vfxTheme: s.vt,
                vfxColor: s.vc,
                vfxShape: s.vs,
                buffType: s.buff,
                statusEffects: s.ail,
                isSummonSkill: s.iss,
                summonData: s.sd,
                frameAnimation: s.fa
            })),
            equipment: data.eq || {},
            inventory: [],
            affection: 30,
            loyalty: 30,
            isTemporary: false,
            // [NEW] 새로운 시스템 복구
            visualUrl: data.vis || (typeof generateDefaultVisualUrl === 'function' ? generateDefaultVisualUrl(data.n || '차원영입자', '제국', '인간', data.g || '남') : undefined),
            hairStyle: data.hs,
            currentTactics: data.ctac,
            tacticsSkillFocus: data.tsf,
            preferredSkillName: data.psn,
            tacticsHpThreshold: data.thp,
            tacticsMpThreshold: data.tmp,
            battlePosition: data.bp,
            battleRole: data.br,
            mountedMonster: data.mm || undefined,
            combatStyle: data.cs,
            targetCombatStyle: data.tcs,
            combatStyleProgress: data.csp || {},
            roleProficiency: data.rp || {},
            mercenaryRank: data.mr,
            reputation: data.rep || 0,
            infamy: data.inf || 0,
            blacksmithRank: data.bsr,
            blacksmithMastery: data.bsm || 0,
            trainerRank: data.trr,
            trainerBranch: data.trb,
            trainerLevel: data.trl || (data.trr && TRAINER_RANK_CONFIG[data.trr as TrainerRank]?.reqLevel) || 1,
            trainerExp: data.tre || 0,
            professions: data.prof || {},
            availableTitles: data.at || [],
            equippedTitleId: data.et
        };

        return { companion, id: data.id || `unknown_${Date.now()}` };
    } catch (e) {
        throw new Error("유효하지 않은 소환코드입니다.");
    }
};
/**
 * [NEW] 배틀코드용 데이터 추출 및 직렬화 (탈것, 장비, 최종스탯, 스킬 이펙트, 컷신 비디오, 일러스트, VFX 포함)
 */
export const generateBattleCode = (character: Character): string => {
    try {
        const playerFinal = calculateFinalStats(character).finalStats;
        const playerMount = character.mountedMonster || (character.mountedMonsterId ? (character.companions.find(c => c.id === character.mountedMonsterId) || character.base?.capturedMonsters?.find((m: any) => m.id === character.mountedMonsterId)) : undefined);

        const snapshot = {
            ver: 3, // version up with mount & equip & full stats
            id: `battle_${Date.now()}_${Math.random().toString(36).substring(7)}`, // 고유 ID
            n: character.name,
            l: character.level,
            t: character.shinryokuType,
            j: character.job,
            g: character.gender,
            vis: character.visualUrl,
            cs: character.combatStyle,
            s: playerFinal, // 장비, 탈것, 칭호, 신성력 등 완제품 최종 스탯
            eq: character.equipment || {}, // 장비 및 신화 옵션
            mm: playerMount ? {
                n: playerMount.name,
                l: playerMount.level,
                vis: playerMount.visualUrl,
                s: playerMount.stats,
                t: playerMount.shinryokuType
            } : null,
            sk: (character.skills || []).map(s => ({
                n: s.name,
                t: s.type,
                ti: s.tier,
                r: s.powerRatio,
                m: s.mpCost,
                f: s.effectFormula,
                tr: s.targetType,
                d: s.description,
                i: s.imageUrl || s.icon,
                il: s.illustrationUrl,
                vid: s.videoUrl,
                vt: s.vfxTheme,
                vc: s.vfxColor,
                b: s.isBondSkill,
                buff: s.buffType,
                ail: s.statusEffects,
                // [NEW / ADDED FIELDS]
                st: s.shinryokuType,
                vs: s.vfxShape,
                css: s.isCombatStyleSkill,
                cssrc: s.combatStyleSource,
                iss: s.isSummonSkill,
                sd: s.summonData,
                fa: s.frameAnimation
            })),
            p: (character.companions || []).filter(c => !c.isDead && !c.name.includes('[수호수]')).map(c => {
                const compFinal = calculateFinalStats(c).finalStats;
                const compMount = c.mountedMonster;
                return {
                    n: c.name,
                    l: c.level,
                    t: c.shinryokuType,
                    j: c.job,
                    g: c.gender,
                    vis: c.visualUrl,
                    cs: c.combatStyle,
                    s: compFinal,
                    eq: c.equipment || {},
                    mm: compMount ? { n: compMount.name, l: compMount.level, vis: compMount.visualUrl, s: compMount.stats, t: compMount.shinryokuType } : null,
                    sk: (c.skills || []).map(sk => ({
                        n: sk.name,
                        t: sk.type,
                        ti: sk.tier,
                        r: sk.powerRatio,
                        m: sk.mpCost,
                        f: sk.effectFormula,
                        tr: sk.targetType,
                        d: sk.description,
                        i: sk.imageUrl || sk.icon,
                        il: sk.illustrationUrl,
                        vid: sk.videoUrl,
                        vt: sk.vfxTheme,
                        vc: sk.vfxColor,
                        b: sk.isBondSkill,
                        buff: sk.buffType,
                        ail: sk.statusEffects,
                        // [NEW / ADDED FIELDS]
                        st: sk.shinryokuType,
                        vs: sk.vfxShape,
                        css: sk.isCombatStyleSkill,
                        cssrc: sk.combatStyleSource,
                        iss: sk.isSummonSkill,
                        sd: sk.summonData,
                        fa: sk.frameAnimation
                    }))
                };
            })
        };
        return compressDataSync(snapshot);
    } catch (e) {
        console.error("Battle code generation failed", e);
        return "";
    }
};

/**
 * [NEW] 배틀코드를 Enemy 배열로 변환 - 탈것, 장비 효과, 스킬 효과, 패시브 분리 및 VFX 완벽 복원 (압축/구형 호환)
 */
export const parseBattleCode = (code: string): { enemies: Enemy[], id: string } => {
    try {
        const data = decompressDataSync(code);
        const enemies: Enemy[] = [];

        // 1. 플레이어 캐릭터를 보스로 변환
        const bossVisual = data.vis || data.v || data.visualUrl || generateDefaultVisualUrl(data.n || '차원도전자', '제국', '인간', data.g || '남');
        
        // 스킬 분류 (패시브 스킬 분리 & 액티브 스킬 복원)
        const allBossSkills = data.sk || [];
        const passiveSkills: Skill[] = [];
        const activeSkills: Skill[] = [];

        allBossSkills.forEach((s: any) => {
            const skillObj: Skill = {
                id: `pvp_skill_${s.n}`,
                name: s.n,
                type: s.t || SkillType.PHYSICAL,
                tier: s.ti || ClassTier.FINAL,
                powerRatio: s.r !== undefined ? s.r : (s.t === SkillType.BUFF ? 0 : 1.5),
                mpCost: s.m || 0,
                effectFormula: s.f || (s.t === SkillType.BUFF ? 'BUFF:ATK_UP' : '1.0 * ATK'),
                targetType: s.tr || (s.t === SkillType.BUFF ? 'self' : 'single'),
                level: 10,
                maxLevel: 10,
                currentMastery: 100,
                description: s.d || "차원 도전자로부터 전승된 고유 기술",
                imageUrl: s.i,
                icon: s.i,
                illustrationUrl: s.il,
                videoUrl: s.vid || s.vu,
                vfxTheme: s.vt,
                vfxColor: s.vc,
                isBondSkill: s.b,
                buffType: s.buff,
                statusEffects: s.ail,
                // [NEW / ADDED FIELDS RESTORATION]
                shinryokuType: s.st,
                vfxShape: s.vs,
                isCombatStyleSkill: s.css,
                combatStyleSource: s.cssrc,
                isSummonSkill: s.iss,
                summonData: s.sd,
                frameAnimation: s.fa
            };

            if (s.t === SkillType.PASSIVE || s.type === SkillType.PASSIVE) {
                passiveSkills.push(skillObj);
            } else {
                activeSkills.push(skillObj);
            }
        });

        const bossStats = { ...(data.s || {}) };
        const bossHp = bossStats.maxHp || bossStats.hp || 1000;
        bossStats.maxHp = bossHp;
        bossStats.hp = bossHp;

        // 패시브 스킬 효과 사전 반영 (스탯 보너스)
        passiveSkills.forEach(ps => {
            if (ps.effectFormula?.includes('ATK') || ps.name.includes('공격') || ps.name.includes('근력')) {
                bossStats.atk = Math.round((bossStats.atk || 50) * 1.15);
            }
            if (ps.effectFormula?.includes('DEF') || ps.name.includes('방어') || ps.name.includes('체력')) {
                bossStats.def = Math.round((bossStats.def || 50) * 1.15);
                bossStats.maxHp = Math.round(bossStats.maxHp * 1.1);
                bossStats.hp = bossStats.maxHp;
            }
        });

        const bossName = data.mm ? `[PVP] ${data.n} (탑승: ${data.mm.n})` : `[PVP] ${data.n}`;

        enemies.push({
            id: `pvp_boss_${Date.now()}`,
            name: bossName,
            level: data.l,
            hp: bossStats.maxHp,
            maxHp: bossStats.maxHp,
            stats: bossStats,
            shinryokuType: data.t || '무기강화계',
            statusEffects: [],
            isBoss: true,
            job: data.j,
            gender: data.g,
            combatStyle: data.cs,
            visualUrl: bossVisual,
            equipment: data.eq || {},
            passiveSkills: passiveSkills,
            description: `Lv.${data.l} ${data.t || '능력자'} (${data.j || '도전자'}).${data.mm ? ` 탈것 [${data.mm.n}]에 탑승한 상태입니다.` : ''}`,
            skills: activeSkills // 패시브 스킬이 배제된 액티브/버프 스킬만 등록
        });

        // 1-1. 탈것이 있는 경우 탈것을 보스의 소환수로 파티에 참전
        if (data.mm) {
            enemies.push({
                id: `pvp_mount_${Date.now()}`,
                name: `[탑승수] ${data.mm.n}`,
                level: data.mm.l || data.l,
                hp: data.mm.s?.maxHp || 1200,
                maxHp: data.mm.s?.maxHp || 1200,
                stats: { ...(data.mm.s || {}), maxHp: data.mm.s?.maxHp || 1200, hp: data.mm.s?.maxHp || 1200 },
                shinryokuType: data.mm.t || data.t || '야수계',
                statusEffects: [],
                visualUrl: data.mm.vis || 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&q=80&w=400',
                description: `${data.n}의 전용 탑승 몬스터입니다.`,
                skills: [{
                    id: `mount_atk_${Date.now()}`,
                    name: '맹렬한 돌진',
                    type: SkillType.PHYSICAL,
                    tier: ClassTier.SECOND,
                    powerRatio: 1.3,
                    mpCost: 0,
                    effectFormula: '1.2 * ATK',
                    targetType: 'single',
                    level: 5,
                    maxLevel: 10,
                    currentMastery: 50,
                    description: '전방으로 돌진하여 강한 타격을 입힙니다.'
                }]
            });
        }

        // 2. 동료들을 정예병으로 변환
        (data.p || []).forEach((c: any) => {
            const compVisual = c.vis || c.v || c.visualUrl || generateDefaultVisualUrl(c.n || '동료', '제국', '인간', c.g || '남');
            
            const compPassiveSkills: Skill[] = [];
            const compActiveSkills: Skill[] = [];

            (c.sk || []).forEach((sk: any) => {
                const skillObj: Skill = {
                    id: `pvp_comp_skill_${sk.n}`,
                    name: sk.n,
                    type: sk.t || SkillType.PHYSICAL,
                    tier: sk.ti || ClassTier.SECOND,
                    powerRatio: sk.r !== undefined ? sk.r : (sk.t === SkillType.BUFF ? 0 : 1.2),
                    mpCost: sk.m || 0,
                    effectFormula: sk.f || (sk.t === SkillType.BUFF ? 'BUFF:ATK_UP' : '1.0 * ATK'),
                    targetType: sk.tr || (sk.t === SkillType.BUFF ? 'self' : 'single'),
                    level: 5,
                    maxLevel: 10,
                    currentMastery: 50,
                    description: sk.d || "차원 동료의 지원 기술",
                    imageUrl: sk.i,
                    icon: sk.i,
                    illustrationUrl: sk.il,
                    videoUrl: sk.vid || sk.vu,
                    vfxTheme: sk.vt,
                    vfxColor: sk.vc,
                    isBondSkill: sk.b,
                    buffType: sk.buff,
                    statusEffects: sk.ail,
                    // [NEW / ADDED FIELDS RESTORATION]
                    shinryokuType: sk.st,
                    vfxShape: sk.vs,
                    isCombatStyleSkill: sk.css,
                    combatStyleSource: sk.cssrc,
                    isSummonSkill: sk.iss,
                    summonData: sk.sd,
                    frameAnimation: sk.fa
                };

                if (sk.t === SkillType.PASSIVE || sk.type === SkillType.PASSIVE) {
                    compPassiveSkills.push(skillObj);
                } else {
                    compActiveSkills.push(skillObj);
                }
            });

            const compStats = { ...(c.s || {}) };
            const compHp = compStats.maxHp || compStats.hp || 800;
            compStats.maxHp = compHp;
            compStats.hp = compHp;

            enemies.push({
                id: `pvp_comp_${c.n}_${Date.now()}`,
                name: `${c.n}`,
                level: c.l,
                hp: compStats.maxHp,
                maxHp: compStats.maxHp,
                stats: compStats,
                shinryokuType: c.t || '화염계',
                statusEffects: [],
                job: c.j,
                gender: c.g,
                combatStyle: c.cs,
                visualUrl: compVisual,
                equipment: c.eq || {},
                passiveSkills: compPassiveSkills,
                description: `${data.n}의 호위 동료 (${c.j || '호위무사'})입니다.`,
                skills: compActiveSkills // 패시브 제외 액티브/버프 스킬만 포함
            });
        });

        return { enemies, id: data.id || `unknown_${Date.now()}` };
    } catch (e) {
        console.error("Invalid battle code", e);
        throw new Error("유효하지 않은 배틀코드입니다.");
    }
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



export const applyConsumableEffect = (char: Character | Companion, item: Item, targetEnemy?: Enemy, allCompanions?: Companion[]): { 
    hpGain: number, 
    mpGain: number, 
    fatigueReduction?: number,
    newStatusEffects: ActiveStatus[], 
    removeStatus: string[], 
    logMessages: string[], 
    isCaptured?: boolean, 
    capturedMonster?: CapturedMonster, 
    lvlGain: number, 
    permStatGains: Partial<Stats>,
    isResetFirstSkills?: boolean,
    isResetSecondSkills?: boolean,
    isResetLastSkills?: boolean,
    isResetFinalSkills?: boolean,
    isResetAllSkills?: boolean,
    isResetStats?: boolean,
    isChangeClassName?: boolean,
    isChangeName?: boolean
} => {
    const combinedText = (item.name || "") + " " + (item.description || "") + " " + (item.secondaryOptions || []).join(" ");
    const resurrectionKeywords = ["부활", "되살리기", "재생생명", "Resurrection", "피닉스", "소생", "부활약"];
    const isResurrectionItem = resurrectionKeywords.some(k => combinedText.includes(k));

    if (char.stats.hp <= 0 && !isResurrectionItem) {
        return {
            hpGain: 0,
            mpGain: 0,
            newStatusEffects: [],
            removeStatus: [],
            lvlGain: 0,
            permStatGains: {},
            logMessages: ["전투 불능 상태인 대상에게는 사용할 수 없는 아이템입니다."]
        };
    }

    let hpGain = 0;
    let mpGain = 0;
    let lvlGain = 0;
    const permStatGains: Partial<Stats> = {};
    const newStatusEffects: ActiveStatus[] = [];
    const removeStatus: string[] = [];
    const logMessages: string[] = [];

    // [NEW] 특수 주문서 효과 감지
    let isResetFirstSkills = false;
    let isResetSecondSkills = false;
    let isResetLastSkills = false;
    let isResetFinalSkills = false;
    let isResetAllSkills = false;
    let isResetStats = false;
    let isChangeClassName = false;
    let isChangeName = false;

    if (item.secondaryOptions?.some(opt => opt.includes('[이름 변경]'))) {
        isChangeName = true;
        logMessages.push("이름 변경 주문서 사용");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[클래스명 변경 주문서]'))) {
        isChangeClassName = true;
        logMessages.push("클래스명 변경 주문서 사용");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[퍼스트 클래스 스킬 초기화]'))) {
        isResetFirstSkills = true;
        logMessages.push("퍼스트 클래스 스킬 초기화");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[세컨드 클래스 스킬 초기화]'))) {
        isResetSecondSkills = true;
        logMessages.push("세컨드 클래스 스킬 초기화");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[라스트 클래스 스킬 초기화]'))) {
        isResetLastSkills = true;
        logMessages.push("라스트 클래스 스킬 초기화");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[파이널 클래스 스킬 초기화]'))) {
        isResetFinalSkills = true;
        logMessages.push("파이널 클래스 스킬 초기화");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[각 클래스 별 스킬 초기화]'))) {
        isResetAllSkills = true;
        logMessages.push("모든 클래스 스킬 초기화");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[스탯 포인트 초기화]'))) {
        isResetStats = true;
        logMessages.push("스탯 포인트 초기화");
    }

    // [NEW] 레벨 상승 및 영구 능력치 상승 감지
    const lvlMatch = combinedText.match(/레벨\s*[+]\s*(\d+)/);
    if (lvlMatch) {
        lvlGain = parseInt(lvlMatch[1]);
        logMessages.push(`레벨 +${lvlGain} 상승`);
    }

    const statNameMap: Record<string, keyof Stats> = {
        '힘': 'str', 'STR': 'str',
        '지력': 'int', 'INT': 'int',
        '지능': 'wis', 'WIS': 'wis',
        '방어': 'def', 'DEF': 'def',
        '민첩': 'agi', 'AGI': 'agi',
        '제어': 'ctrl', 'CTRL': 'ctrl',
        'MaxHP': 'maxHp', '체력': 'maxHp',
        'MaxMP': 'maxMp', '마나': 'maxMp'
    };

    Object.entries(statNameMap).forEach(([name, key]) => {
        const regex = new RegExp(`(${name})\\s*[+]\\s*(\\d+)\\s*\\(영구\\)`, 'i');
        const match = combinedText.match(regex);
        if (match) {
            const val = parseInt(match[2]);
            permStatGains[key] = (permStatGains[key] || 0) + val;
            logMessages.push(`${name} +${val} (영구 상승)`);
        }
    });

    // [NEW] 몬스터 포획 로직
    const captureOption = item.secondaryOptions?.find(opt => opt.includes('몬스터 포획'));
    if (captureOption && targetEnemy) {
        const maxLvlMatch = captureOption.match(/\((\d+)\)/);
        const maxLvl = maxLvlMatch ? parseInt(maxLvlMatch[1]) : 0;
        
        // 사육소 보유 여부 확인 (기지 데이터가 있는 Character만 가능)
        const base = (char as any).base;
        const hasFarm = base?.facilities?.includes('monster_farm') || (base?.facilityLevels && base.facilityLevels['monster_farm'] > 0);
        
        if (!hasFarm) {
            return { hpGain: 0, mpGain: 0, newStatusEffects: [], removeStatus: [], lvlGain: 0, permStatGains: {}, logMessages: ["몬스터 포획에 실패했습니다. 기지에 몬스터 사육소가 필요합니다."] };
        }
        
        if (targetEnemy.level > maxLvl) {
            return { hpGain: 0, mpGain: 0, newStatusEffects: [], removeStatus: [], lvlGain: 0, permStatGains: {}, logMessages: [`포획 실패! ${targetEnemy.name}의 레벨이 그물의 한계를 넘습니다.`] };
        }
        
        // [사용자 요청] 포획 가능 HP 임계값 계산: (10% + (플레이어 레벨 - 몬스터 레벨) * 0.1%), 최소 10%
        const hpThresholdPercent = Math.max(0.1, 0.1 + (char.level - targetEnemy.level) * 0.001);
        if (targetEnemy.hp > targetEnemy.maxHp * hpThresholdPercent) {
            const thresholdDisplay = (hpThresholdPercent * 100).toFixed(1);
            return { hpGain: 0, mpGain: 0, newStatusEffects: [], removeStatus: [], lvlGain: 0, permStatGains: {}, logMessages: [`포획 실패! ${targetEnemy.name}의 기운이 너무 강합니다. (체력 ${thresholdDisplay}% 이하일 때 가능)`] };
        }

        // [사용자 요청] 포획 성공률 계산: (포획그물 제한 레벨 - 몬스터 레벨)%, 최대 100%
        // [NEW] 테이밍 숙련도 보너스: 레벨당 1% 추가
        const tamingLevel = (char as any).professions?.taming?.level || 1;
        const tamingBonus = tamingLevel; 
        
        // [NEW] 사육사(Breeder) 보너스 추가: 활성 동료 사육사들의 숙련 레벨 합산
        let breederBonus = 0;
        const activeCompanions = allCompanions || (char as any).companions || [];
        if (Array.isArray(activeCompanions)) {
            const breeders = activeCompanions.filter(c => c.job === JobType.BREEDER);
            breederBonus = breeders.reduce((sum, b) => sum + (b.professions?.breeding?.level || 1), 0);
            
            // 만약 사용자가 플레이어(Character) 본인이고 사육사라면, 
            // 플레이어는 companions 리스트에 없으므로 따로 추가
            const isCompanion = (char as any).id && activeCompanions.some(c => c.id === (char as any).id);
            if (!isCompanion && (char as any).job === JobType.BREEDER) {
                breederBonus += (char as any).professions?.breeding?.level || 1;
            }
        }

        const successRate = Math.min(100, (maxLvl - targetEnemy.level) + tamingBonus + breederBonus);
        const roll = Math.random() * 100;
        
        if (roll > successRate) {
            const breederBonusStr = breederBonus > 0 ? ` (사육사 보너스 +${breederBonus}%)` : '';
            return { hpGain: 0, mpGain: 0, newStatusEffects: [], removeStatus: [], lvlGain: 0, permStatGains: {}, logMessages: [`포획 실패! ${targetEnemy.name}이(가) 그물을 빠져나갔습니다. (성공률: ${successRate.toFixed(1)}%${breederBonusStr})`] };
        }
        
        // 성공! CapturedMonster 객체 생성
        const capturedMaxHp = Math.max(1, Math.floor(targetEnemy.maxHp / 10));
        const capturedStats = targetEnemy.stats ? {
            hp: capturedMaxHp,
            maxHp: capturedMaxHp,
            mp: Math.max(1, Math.floor((targetEnemy.stats.mp || 10))),
            maxMp: Math.max(1, Math.floor((targetEnemy.stats.maxMp || 10))),
            str: Math.max(1, Math.floor((targetEnemy.stats.str || 1))),
            int: Math.max(1, Math.floor((targetEnemy.stats.int || 1))),
            def: Math.max(1, Math.floor((targetEnemy.stats.def || 1))),
            wis: Math.max(1, Math.floor((targetEnemy.stats.wis || 1))),
            agi: Math.max(1, Math.floor((targetEnemy.stats.agi || 1))),
            ctrl: Math.max(1, Math.floor((targetEnemy.stats.ctrl || 1)))
        } : undefined;

        const captured: CapturedMonster = {
            ...targetEnemy,
            id: `captured_${Date.now()}_${Math.random().toString(36).substring(7)}`,
            hp: capturedMaxHp,
            maxHp: capturedMaxHp,
            stats: capturedStats,
            rank: 'C',
            affection: 10,
            isTamed: false,
            capturedDate: (char as any).currentDate || 'Unknown',
            stage: getMonsterStageByLevel(targetEnemy.level),
            hunger: 50,
            cleanliness: 50,
            trainingLog: { str: 0, int: 0, def: 0, agi: 0, magic: 0 },
            currentExp: 0,
            maxExp: (targetEnemy.level || 1) * 100,
            statPoints: 0
        };
        
        return { 
            hpGain: 0, mpGain: 0, newStatusEffects: [], removeStatus: [], lvlGain: 0, permStatGains: {},
            logMessages: [`포획 성공! ${targetEnemy.name}을(를) 사육소로 전송했습니다.`],
            isCaptured: true,
            capturedMonster: captured,
            isResetFirstSkills,
            isResetSecondSkills,
            isResetLastSkills,
            isResetFinalSkills,
            isResetAllSkills,
            isResetStats,
            isChangeClassName
        };
    }
    
    // [NEW] 적에게 상태이상 부여 로직 추가 (사용자 요청 사항)
    if (targetEnemy) {
        item.secondaryOptions?.forEach(opt => {
            // 패턴 예: "감전 상태이상 부여(50%)"
            const statusGrantMatch = opt.match(/(.+?)\s*상태이상\s*부여\s*\((\d+)%\)/);
            if (statusGrantMatch) {
                const ailmentName = statusGrantMatch[1].trim();
                const baseChance = parseInt(statusGrantMatch[2]);
                
                if (STATUS_AILMENTS_LIST.includes(ailmentName)) {
                    // 적의 저항력 고려
                    const finalChance = calculateStatusChance(baseChance, targetEnemy.stats || { ctrl: 10 } as Stats);
                    const roll = Math.random() * 100;
                    
                    if (roll < finalChance) {
                        const ailmentData = STATUS_AILMENTS_DATA[ailmentName];
                        let duration = 3;
                        if (["빙결", "속박", "소멸", "혼란", "감전", "중독"].includes(ailmentName)) duration = 2;
                        
                        let val = calculateDotDamage(ailmentName, targetEnemy.maxHp, targetEnemy.stats, char.stats);

                        targetEnemy.statusEffects.push({
                            name: ailmentName,
                            duration,
                            effect: ailmentData.desc,
                            val
                        });
                        logMessages.push(`${targetEnemy.name}에게 ${ailmentName} 상태이상을 부여했습니다!`);
                    } else {
                        logMessages.push(`${targetEnemy.name}이(가) ${ailmentName}에 저항했습니다.`);
                    }
                }
            }
        });
    }

    const targetFinalStats = calculateFinalStats(char).finalStats;
    const finalMaxHp = Math.max(1, targetFinalStats?.maxHp || char.stats?.maxHp || 100);
    const finalMaxMp = Math.max(1, targetFinalStats?.maxMp || char.stats?.maxMp || 100);

    const hpMpFullMatch = combinedText.match(/HP\s*\/\s*MP\s*(완전|100%)\s*회복/i);
    if (hpMpFullMatch) {
        hpGain = finalMaxHp;
        mpGain = finalMaxMp;
    } else {
        const hpMpPercentMatch = combinedText.match(/HP\s*\/\s*MP\s*(\d+)%\s*회복/i);
        if (hpMpPercentMatch) {
            const percent = parseInt(hpMpPercentMatch[1]);
            hpGain += Math.floor(finalMaxHp * (percent / 100));
            mpGain += Math.floor(finalMaxMp * (percent / 100));
        }
    }

    const hpFullMatch = combinedText.match(/HP\s*(완전|100%)\s*회복/i);
    if (hpFullMatch) {
        hpGain = finalMaxHp;
    } else if (!hpMpFullMatch) {
        const hpPercentMatch = combinedText.match(/(?:^|[^/])HP\s*(\d+)%\s*회복/i);
        if (hpPercentMatch) {
            const percent = parseInt(hpPercentMatch[1]);
            hpGain += Math.floor(finalMaxHp * (percent / 100));
        }
        const hpFlatMatch = combinedText.match(/HP\s*(\d+)\s*회복/i);
        if (hpFlatMatch) hpGain += parseInt(hpFlatMatch[1]);
    }

    const mpFullMatch = combinedText.match(/MP\s*(완전|100%)\s*회복/i);
    if (mpFullMatch) {
        mpGain = finalMaxMp;
    } else if (!hpMpFullMatch) {
        const mpPercentMatch = combinedText.match(/(?:^|[^/])MP\s*(\d+)%\s*회복/i);
        if (mpPercentMatch) {
            const percent = parseInt(mpPercentMatch[1]);
            mpGain += Math.floor(finalMaxMp * (percent / 100));
        }
        const mpFlatMatch = combinedText.match(/MP\s*(\d+)\s*회복/i);
        if (mpFlatMatch) mpGain += parseInt(mpFlatMatch[1]);
    }

    const itemName = item.name || '';

    // [NEW] 피로도 회복(감소) 효과 처리
    let fatigueReduction = 0;
    const fatigueMatch = combinedText.match(/피로도\s*(-?\d+)\s*(?:감소|회복)/);
    if (fatigueMatch) {
        fatigueReduction = Math.abs(parseInt(fatigueMatch[1]));
        logMessages.push(`피로도 -${fatigueReduction} 감소`);
    } else if (itemName.includes('피로회복제') || itemName.includes('피로 회복제') || itemName.includes('피로 포션')) {
        if (itemName.includes('궁극') || itemName.includes('신화') || itemName.includes('최상급')) {
            fatigueReduction = 100;
        } else if (itemName.includes('특급') || itemName.includes('유니크')) {
            fatigueReduction = 85;
        } else if (itemName.includes('상급') || itemName.includes('에픽')) {
            fatigueReduction = 70;
        } else if (itemName.includes('강력한') || itemName.includes('중급') || itemName.includes('레어')) {
            fatigueReduction = 50;
        } else if (itemName.includes('하급') || itemName.includes('매직')) {
            fatigueReduction = 35;
        } else {
            fatigueReduction = 20;
        }
        logMessages.push(`피로도 -${fatigueReduction} 감소`);
    }

    if (itemName.includes('엘릭서') && !itemName.includes('파워')) { hpGain = Math.floor(finalMaxHp * 0.5); mpGain = Math.floor(finalMaxMp * 0.5); } 
    if (itemName.includes('파워 엘릭서')) { hpGain = finalMaxHp; mpGain = finalMaxMp; } 
    if (itemName.includes('신의 약')) { hpGain = finalMaxHp; mpGain = finalMaxMp; removeStatus.push('ALL'); }
    if (itemName.includes('만병통치약')) { removeStatus.push('ALL'); }

    if (hpGain === 0 && mpGain === 0 && (itemName.includes('포션') || itemName.includes('체력') || itemName.includes('마나'))) {
        if (itemName.includes('체력') || itemName.includes('HP') || itemName.includes('포션')) hpGain = Math.floor(finalMaxHp * 0.3) + 50;
        if (itemName.includes('마나') || itemName.includes('MP')) mpGain = Math.floor(finalMaxMp * 0.3) + 30;
    }
       // [NEW] 중독 상태일 때 회복 효율 감소 적용
    const isPoisoned = char.statusEffects?.some(s => s.name === "중독");
    if (isPoisoned && hpGain > 0) {
        hpGain = Math.floor(hpGain * 0.5);
        logMessages.push("(중독 상태로 인해 회복 효율 감소)");
    }

 // "해독제" 특수 처리 및 중독 우선 제거
    if (item.name.includes("해독제")) {
        removeStatus.push("중독");
    }
    const cureMatch = combinedText.match(/상태이상 해제\s*\((.+?)\)/);
    if (cureMatch) {
        const targets = cureMatch[1].split(',').map(s => s.trim());
        targets.forEach(t => removeStatus.push(t));
    }
    if (combinedText.includes('모든 상태이상 해제')) removeStatus.push('ALL');

    // 버프 옵션 매핑 정의 (공백이 있거나 없어도 매칭되도록 유연한 정규식 패턴과 대응 표준 코드)
    const buffOptionDefinitions: { pattern: RegExp, code: string, korName: string, isAllStats?: boolean }[] = [
        { pattern: /(?:물리\s*공격력|P\.Atk)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'P.Atk', korName: '물리 공격력' },
        { pattern: /(?:마법\s*공격력|M\.Atk)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'M.Atk', korName: '마법 공격력' },
        { pattern: /(?:물리\s*방어력|P\.Def)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'P.Def', korName: '물리 방어력' },
        { pattern: /(?:마법\s*방어력|M\.Def)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'M.Def', korName: '마법 방어력' },
        { pattern: /(?:치명타율|치명타|CritChance)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'CritChance', korName: '치명타율' },
        { pattern: /(?:상태이상\s*저항률|상태이상\s*저항|StatusResist)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'StatusResist', korName: '상태이상 저항' },
        { pattern: /(?:물리\s*명중률|물리\s*명중|P\.Acc|Acc)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'Acc', korName: '물리 명중' },
        { pattern: /(?:마법\s*명중률|마법\s*명중|M\.Acc|MAcc)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'MAcc', korName: '마법 명중' },
        { pattern: /(?:물리\s*회피율|물리\s*회피|P\.Eva|Eva)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'Eva', korName: '물리 회피' },
        { pattern: /(?:마법\s*회피율|마법\s*회피|M\.Eva|MEva)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'MEva', korName: '마법 회피' },
        { pattern: /(?:모든\s*스탯|전체\s*스탯|전\s*스탯)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'ALL_STATS', korName: '모든 스탯', isAllStats: true },
        { pattern: /\bSTR\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'STR', korName: 'STR' },
        { pattern: /\bINT\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'INT', korName: 'INT' },
        { pattern: /\bWIS\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'WIS', korName: 'WIS' },
        { pattern: /\bDEF\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'DEF', korName: 'DEF' },
        { pattern: /\bAGI\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'AGI', korName: 'AGI' },
        { pattern: /\bCTRL\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'CTRL', korName: 'CTRL' }
    ];

    const buffMap = new Map<string, { val: number, korName: string }>();
    const textsToScan = [
        ...(item.secondaryOptions || []),
        item.description || "",
        item.name || ""
    ];

    textsToScan.forEach(text => {
        buffOptionDefinitions.forEach(def => {
            const match = text.match(def.pattern);
            if (match) {
                const val = parseFloat(match[1]);
                if (def.isAllStats) {
                    const allStatsList: { code: string, kor: string }[] = [
                        { code: 'STR', kor: 'STR' },
                        { code: 'INT', kor: 'INT' },
                        { code: 'WIS', kor: 'WIS' },
                        { code: 'DEF', kor: 'DEF' },
                        { code: 'AGI', kor: 'AGI' },
                        { code: 'CTRL', kor: 'CTRL' }
                    ];
                    allStatsList.forEach(st => {
                        buffMap.set(st.code, { val, korName: st.kor });
                    });
                } else {
                    buffMap.set(def.code, { val, korName: def.korName });
                }
            }
        });
    });

    if (buffMap.size > 0) {
        const effectParts: string[] = [];
        const korParts: string[] = [];
        buffMap.forEach(({ val, korName }, code) => {
            effectParts.push(`${code} +${val}%`);
            korParts.push(`${korName} +${val}%`);
        });

        const duration = (item.duration && item.duration <= 50) ? item.duration : (combinedText.includes("15턴") ? 15 : combinedText.includes("5턴") ? 5 : 10);
        newStatusEffects.push({
            name: item.name,
            duration,
            effect: effectParts.join(', ')
        });
        logMessages.push(`${item.name} 효과 적용: ${korParts.join(', ')} (${duration}턴)`);
    }

    // [NEW] 속성 저항 / 방어 소모품(포션/주문서) 효과 처리
    const eleResMatch = combinedText.match(/((?:화염|빙결|전격|대지|광휘|암흑|해수|질풍|강철|태양|월광|초화|모든\s*속성|전체\s*속성)\s*(?:속성\s*)?(?:저항|내성|방어))\s*\+?(\d+)%/i);
    if (eleResMatch && buffMap.size === 0) {
        const textLabel = eleResMatch[1].trim();
        const val = parseInt(eleResMatch[2]);
        const duration = (item.duration && item.duration <= 50) ? item.duration : (combinedText.includes("15턴") ? 15 : combinedText.includes("5턴") ? 5 : 10);
        newStatusEffects.push({
            name: item.name,
            duration,
            effect: `${textLabel} +${val}%`
        });
        logMessages.push(`${item.name} 효과 적용: ${textLabel} +${val}% (${duration}턴)`);
    }

    let elixirDuration = (item.duration && item.duration >= 60) ? item.duration : 600;
    if (!item.duration || item.duration < 60) {
        if (combinedText.includes("1시간") || combinedText.includes("60분") || combinedText.includes("3600초")) {
            elixirDuration = 3600;
        } else if (combinedText.includes("30분") || combinedText.includes("3600초" /* fallback */) || combinedText.includes("1800초")) {
            elixirDuration = 1800;
        }
    }
    const elixirDurLabel = elixirDuration >= 3600 ? `${Math.floor(elixirDuration / 3600)}시간` : `${Math.floor(elixirDuration / 60)}분`;

    const expPotionMultMap: Record<string, number> = {
        'Normal': 1.2, 'Magic': 1.4, 'Rare': 1.5, 'Epic': 1.8, 'Unique': 2.0, 'Legendary': 3.0, 'Mythic': 5.0,
        [ItemRarity.NORMAL]: 1.2, [ItemRarity.MAGIC]: 1.4, [ItemRarity.RARE]: 1.5, [ItemRarity.EPIC]: 1.8, [ItemRarity.UNIQUE]: 2.0, [ItemRarity.LEGENDARY]: 3.0, [ItemRarity.MYTHTIC]: 5.0
    };
    
    let expVal = 0;
    const isExpPotion = (combinedText.includes("경험치") || combinedText.toUpperCase().includes("EXP")) && 
                        !combinedText.includes("드롭") && !combinedText.includes("Drop") && 
                        !combinedText.includes("무기숙련") && !combinedText.includes("WeaponMastery") && 
                        !combinedText.includes("스킬숙련") && !combinedText.includes("SkillMastery");
    
    if (isExpPotion) {
        const multMatch = combinedText.match(/(\d+(?:\.\d+)?)\s*배/) || combinedText.match(/(?:EXP|exp)\s*x?\s*(\d+(?:\.\d+)?)/i);
        if (multMatch) {
            expVal = parseFloat(multMatch[1]);
        } else {
            expVal = expPotionMultMap[item.rarity] || 1.5;
        }
    }

    if (expVal > 1) {
        newStatusEffects.push({
            name: "경험치 비약",
            duration: elixirDuration,
            effect: `EXP x${expVal}`
        });
        logMessages.push(`${item.name} 효과 적용: 경험치 획득량 ${expVal}배 (${elixirDurLabel})`);
    }

    // 골드 비약 감지
    let goldVal = 0;
    const isGoldPotion = (combinedText.includes("골드") || combinedText.toUpperCase().includes("GOLD")) && 
                        !combinedText.includes("드롭") && !combinedText.includes("Drop") && 
                        !combinedText.includes("무기숙련") && !combinedText.includes("WeaponMastery") && 
                        !combinedText.includes("스킬숙련") && !combinedText.includes("SkillMastery");
    
    if (isGoldPotion) {
        const multMatch = combinedText.match(/(\d+(?:\.\d+)?)\s*배/) || combinedText.match(/(?:GOLD|gold)\s*x?\s*(\d+(?:\.\d+)?)/i);
        if (multMatch) {
            goldVal = parseFloat(multMatch[1]);
        } else {
            goldVal = expPotionMultMap[item.rarity] || 1.5;
        }
    }

    if (goldVal > 1) {
        newStatusEffects.push({
            name: "골드 비약",
            duration: elixirDuration,
            effect: `GOLD x${goldVal}`
        });
        logMessages.push(`${item.name} 효과 적용: 골드 획득량 ${goldVal}배 (${elixirDurLabel})`);
    }

    // 드롭률 비약 감지
    let dropVal = 0;
    const dropMatch = combinedText.match(/드롭률\s*(\d+(?:\.\d+)?)\s*배/) || combinedText.match(/(?:Drop|drop)\s*x?\s*(\d+(?:\.\d+)?)/i);
    if (dropMatch) {
        dropVal = parseFloat(dropMatch[1]);
    } else if (item.name && item.name.includes("드롭률")) {
        const dropRarityMult: Record<string, number> = {
            'Normal': 1.2, 'Magic': 1.5, 'Rare': 2.0, 'Unique': 3.0, 'Epic': 4.0, 'Legendary': 5.0, 'Mythic': 5.0,
            [ItemRarity.NORMAL]: 1.2, [ItemRarity.MAGIC]: 1.5, [ItemRarity.RARE]: 2.0, [ItemRarity.UNIQUE]: 3.0, [ItemRarity.EPIC]: 4.0, [ItemRarity.LEGENDARY]: 5.0, [ItemRarity.MYTHTIC]: 5.0
        };
        dropVal = dropRarityMult[item.rarity] || 1.5;
    }
    if (dropVal > 1) {
        newStatusEffects.push({
            name: "드롭률 비약",
            duration: elixirDuration,
            effect: `Drop x${dropVal}`
        });
        logMessages.push(`${item.name} 효과 적용: 전리품 드롭률 ${dropVal}배 (${elixirDurLabel})`);
    }

    // 무기숙련도 비약 감지
    let weaponVal = 0;
    const weaponMatch = combinedText.match(/무기숙련도\s*(\d+(?:\.\d+)?)\s*배/) || combinedText.match(/(?:WeaponMastery|weapon_mastery)\s*x?\s*(\d+(?:\.\d+)?)/i);
    if (weaponMatch) {
        weaponVal = parseFloat(weaponMatch[1]);
    } else if (item.name && item.name.includes("무기숙련도")) {
        const weaponRarityMult: Record<string, number> = {
            'Normal': 1.0, 'Magic': 1.0, 'Rare': 2.0, 'Epic': 3.0, 'Unique': 4.0, 'Legendary': 5.0, 'Mythic': 5.0,
            [ItemRarity.NORMAL]: 1.0, [ItemRarity.MAGIC]: 1.0, [ItemRarity.RARE]: 2.0, [ItemRarity.EPIC]: 3.0, [ItemRarity.UNIQUE]: 4.0, [ItemRarity.LEGENDARY]: 5.0, [ItemRarity.MYTHTIC]: 5.0
        };
        weaponVal = weaponRarityMult[item.rarity] || 1.0;
    }
    if (weaponVal > 1) {
        newStatusEffects.push({
            name: "무기숙련도 비약",
            duration: elixirDuration,
            effect: `WeaponMastery x${weaponVal}`
        });
        logMessages.push(`${item.name} 효과 적용: 전투 시 획득 무기숙련도 ${weaponVal}배 (${elixirDurLabel})`);
    }

    // 스킬숙련도 비약 감지
    let skillVal = 0;
    const skillMatch = combinedText.match(/스킬숙련도\s*(\d+(?:\.\d+)?)\s*배/) || combinedText.match(/(?:SkillMastery|skill_mastery)\s*x?\s*(\d+(?:\.\d+)?)/i);
    if (skillMatch) {
        skillVal = parseFloat(skillMatch[1]);
    } else if (item.name && item.name.includes("스킬숙련도")) {
        const skillRarityMult: Record<string, number> = {
            'Normal': 1.0, 'Magic': 1.0, 'Rare': 2.0, 'Epic': 3.0, 'Unique': 4.0, 'Legendary': 5.0, 'Mythic': 5.0,
            [ItemRarity.NORMAL]: 1.0, [ItemRarity.MAGIC]: 1.0, [ItemRarity.RARE]: 2.0, [ItemRarity.EPIC]: 3.0, [ItemRarity.UNIQUE]: 4.0, [ItemRarity.LEGENDARY]: 5.0, [ItemRarity.MYTHTIC]: 5.0
        };
        skillVal = skillRarityMult[item.rarity] || 1.0;
    }
    if (skillVal > 1) {
        newStatusEffects.push({
            name: "스킬숙련도 비약",
            duration: elixirDuration,
            effect: `SkillMastery x${skillVal}`
        });
        logMessages.push(`${item.name} 효과 적용: 전투 시 획득 스킬숙련도 ${skillVal}배 (${elixirDurLabel})`);
    }

    if (isResurrectionItem && char.isDead) {
        char.isDead = false;
        logMessages.push(`${char.name}이(가) 기적처럼 부활했습니다!`);
    }

    if (hpGain > 0) logMessages.push(`HP +${hpGain} 회복`);
    if (mpGain > 0) logMessages.push(`MP +${mpGain} 회복`);
    if (removeStatus.length > 0) {
        const displayStatus = removeStatus.map(s => s === 'ALL' ? '모든 상태이상' : s);
        logMessages.push(`상태이상 해제: ${displayStatus.join(', ')}`);
    }

    // 요리(음식) 아이템 섭취 처리 (모든 요리의 스탯 증가는 일시적 버프)
    const foodResult = handleCookedFoodConsumption(item);
    if (foodResult.isFood) {
        hpGain += foodResult.hpGain;
        mpGain += foodResult.mpGain;
        newStatusEffects.push(...foodResult.newStatusEffects);
        logMessages.push(...foodResult.logMessages);
    }

    return { 
        hpGain, 
        mpGain, 
        fatigueReduction,
        newStatusEffects, 
        removeStatus, 
        lvlGain, 
        permStatGains, 
        logMessages,
        isResetFirstSkills,
        isResetSecondSkills,
        isResetLastSkills,
        isResetFinalSkills,
        isResetAllSkills,
        isResetStats,
        isChangeClassName,
        isChangeName
    };
};

export const generateHatchedMonster = (rank: 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS', currentDate: string, facilityLevel: number): CapturedMonster => {
    const monster = generateProceduralEnemy(10);
    
    const rankMult = { 'C': 1, 'B': 1.2, 'A': 1.5, 'S': 2, 'SS': 3, 'SSS': 5 }[rank];
    monster.maxHp = Math.max(1, Math.floor((monster.maxHp * rankMult) / 10));
    monster.hp = monster.maxHp;
    if (monster.stats) {
        monster.stats.maxHp = monster.maxHp;
        monster.stats.hp = monster.hp;
        monster.stats.mp = Math.max(1, Math.floor((monster.stats.mp * rankMult)));
        monster.stats.maxMp = Math.max(1, Math.floor((monster.stats.maxMp * rankMult)));
        monster.stats.str = Math.max(1, Math.floor((monster.stats.str * rankMult)));
        monster.stats.int = Math.max(1, Math.floor((monster.stats.int * rankMult)));
        monster.stats.def = Math.max(1, Math.floor((monster.stats.def * rankMult)));
        monster.stats.agi = Math.max(1, Math.floor((monster.stats.agi * rankMult)));
        monster.stats.ctrl = Math.max(1, Math.floor((monster.stats.ctrl * rankMult)));
        monster.stats.wis = Math.max(1, Math.floor((monster.stats.wis * rankMult)));
    }

    const baseHeight = Math.floor(Math.random() * 200) + 50; 
    const height = Math.floor(baseHeight * rankMult);
    const baseWeight = Math.floor(Math.random() * 100) + 5;
    const weight = Math.floor(baseWeight * rankMult * (height / 100));

    const dispositions: ('온순' | '중립' | '공격적')[] = ['온순', '중립', '공격적'];
    const disposition = dispositions[Math.floor(Math.random() * dispositions.length)];

    const productions = [
        "마력의 구슬", "고급 가죽", "신선한 우유", "황금 깃털", "약초 잎사귀", "속성 파편"
    ];
    let production = productions[Math.floor(Math.random() * productions.length)];
    if (monster.shinryokuType === '초화계' && Math.random() < 0.5) production = "약초 잎사귀";
    if (monster.shinryokuType === '전격계' && Math.random() < 0.5) production = "마력의 구슬";
    
    return {
        ...monster,
        id: Math.random().toString(36).substring(7),
        rank: rank,
        affection: 20,
        isTamed: true,
        capturedDate: currentDate,
        disposition: disposition,
        production: production,
        stage: getMonsterStageByLevel(monster.level),
        hunger: 100,
        cleanliness: 100,
        trainingLog: { str: 0, int: 0, def: 0, agi: 0, magic: 0 },
        evolutionReady: false,
        currentExp: 0,
        maxExp: 100 * 10,
        height: height,
        weight: weight,
        isCustomMonster: false
    };
};

export const checkAndApplyDeparture = (char: Character): { newChar: Character, leftNames: string[] } => {
    let newChar = { ...char };
    const leftNames: string[] = [];
    const departedComps: Companion[] = [];
    
    const remainingCompanions = [];
    for (const comp of newChar.companions) {
        if ((comp.affection !== undefined && comp.affection < 0) || ((comp.affection || 0) + (comp.loyalty || 0)) <= -100) {
            leftNames.push(comp.name);
            departedComps.push(comp);
        } else {
            remainingCompanions.push(comp);
        }
    }
    
    const remainingInactive = [];
    if (newChar.inactiveCompanions) {
        for (const comp of newChar.inactiveCompanions) {
            if ((comp.affection !== undefined && comp.affection < 0) || ((comp.affection || 0) + (comp.loyalty || 0)) <= -100) {
                leftNames.push(comp.name);
                departedComps.push(comp);
            } else {
                remainingInactive.push(comp);
            }
        }
    }
    
    if (leftNames.length > 0) {
        if (!newChar.socialNetwork) newChar.socialNetwork = [];
        const currentYear = getYear(newChar.currentDate || '2000-01-01');
        departedComps.forEach(comp => {
            const socialEntry: any = {
                ...comp,
                origin: comp.job || 'Companion',
                originName: '과거의 인연 (호감도 하락)',
                isPastConnection: true,
                isPurged: false,
                affection: Math.max(-100, Math.min(100, comp.affection ?? -1)),
            };
            if (socialEntry.birthYear) {
                socialEntry.age = `${currentYear - socialEntry.birthYear}세`;
            }
            const existingIdx = newChar.socialNetwork!.findIndex(n => n.id === comp.id);
            if (existingIdx !== -1) {
                newChar.socialNetwork![existingIdx] = {
                    ...newChar.socialNetwork![existingIdx],
                    ...socialEntry,
                };
            } else {
                newChar.socialNetwork!.push(socialEntry);
            }
        });

        newChar = {
            ...newChar,
            companions: remainingCompanions,
            inactiveCompanions: remainingInactive
        };
    }
    
    return { newChar, leftNames };
};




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



