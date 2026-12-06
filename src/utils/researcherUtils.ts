/**
 * 연구원 등급·승급 조건·연구 보너스 계산.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Companion, Character, JobType } from '../types';

// ==================== [NEW] RESEARCHER SYSTEM UTILS ====================

export const RESEARCHER_TIER_NAMES: Record<number, string> = {
    1: '견습 연구원',
    2: '일반 연구원',
    3: '전문 연구원',
    4: '마스터 연구원',
    5: '전설의 연구원'
};

export const getResearcherTierByLevel = (level: number): number => {
    if (level >= 81) return 5;
    if (level >= 61) return 4;
    if (level >= 41) return 3;
    if (level >= 21) return 2;
    return 1;
};

export const getResearcherRankTitle = (level: number, tier?: number): string => {
    const currentTier = tier || getResearcherTierByLevel(level);
    return RESEARCHER_TIER_NAMES[currentTier] || '견습 연구원';
};

export const getNextResearcherPromotionLevel = (currentTier: number): number | null => {
    if (currentTier >= 5) return null;
    if (currentTier === 1) return 21;
    if (currentTier === 2) return 41;
    if (currentTier === 3) return 61;
    if (currentTier === 4) return 81;
    return null;
};

export const RESEARCHER_PROMOTION_WIS_REQ: Record<number, number> = {
    2: 100,  // 일반 연구원: WIS 100 이상
    3: 500,  // 전문 연구원: WIS 500 이상
    4: 1000, // 마스터 연구원: WIS 1000 이상
    5: 2000  // 전설의 연구원: WIS 2000 이상
};

export const getNextResearcherPromotionWisReq = (currentTier: number): number | null => {
    const nextTier = currentTier + 1;
    return RESEARCHER_PROMOTION_WIS_REQ[nextTier] || null;
};

export interface ResearcherBonus {
    costDiscount: number; // 0 ~ 0.65 (비용 할인율: 플레이어 숙련도 + 동료 연구원)
    greatSuccessBonus: number; // +% (대성공 확률 추가: 플레이어 숙련도 + 동료 연구원)
    limitBreakBonus: number; // +% (한계돌파 성공 확률 추가: 플레이어 숙련도 + 동료 연구원)
    researcherCount: number;
    assignedResearchers: Companion[];
    highestLevel: number;
    highestTier: number;
    rankTitle: string;
    countBonus: {
        costDiscount: number;
        greatSuccessBonus: number;
        limitBreakBonus: number;
    };
    playerMastery: {
        level: number;
        costDiscount: number;
        greatSuccessBonus: number;
        limitBreakBonus: number;
    };
}

export const calculateResearcherBonus = (character: Character, labInstanceId?: string): ResearcherBonus => {
    // 1. 플레이어 본인의 연구 전문기술 숙련도 계산 (상시 적용)
    const playerResearchLevel = character.professions?.research?.level || 1;
    // 레벨당 비용 0.6% 할인 (최대 30%)
    const playerCostDiscount = Math.min(0.30, Math.max(0, (playerResearchLevel - 1) * 0.006));
    // 레벨당 대성공 확률 +0.8% (최대 30%)
    const playerGreatSuccessBonus = Math.min(30, Math.max(0, (playerResearchLevel - 1) * 0.8));
    // 레벨당 한계돌파 확률 +0.6% (최대 25%)
    const playerLimitBreakBonus = Math.min(25, Math.max(0, (playerResearchLevel - 1) * 0.6));

    const playerMasteryData = {
        level: playerResearchLevel,
        costDiscount: playerCostDiscount,
        greatSuccessBonus: playerGreatSuccessBonus,
        limitBreakBonus: playerLimitBreakBonus
    };

    const defaultBonus: ResearcherBonus = {
        costDiscount: playerCostDiscount,
        greatSuccessBonus: playerGreatSuccessBonus,
        limitBreakBonus: playerLimitBreakBonus,
        researcherCount: 0,
        assignedResearchers: [],
        highestLevel: 0,
        highestTier: 0,
        rankTitle: '담당 연구원 미배치',
        countBonus: { costDiscount: 0, greatSuccessBonus: 0, limitBreakBonus: 0 },
        playerMastery: playerMasteryData
    };

    const base = character.base;
    if (!base) return defaultBonus;

    const labInst = labInstanceId 
        ? base.layout?.find(inst => inst.id === labInstanceId)
        : base.layout?.find(inst => inst.type === 'lab');

    if (!labInst) return { ...defaultBonus, rankTitle: '연구소 없음' };

    const assignedIds: string[] = [];
    if (base.assignments?.[labInst.id]) {
        assignedIds.push(base.assignments[labInst.id]);
    }
    if (base.multiAssignments?.[labInst.id]) {
        base.multiAssignments[labInst.id].forEach(id => {
            if (!assignedIds.includes(id)) assignedIds.push(id);
        });
    }

    const allComps = [...(character.inactiveCompanions || []), ...(character.companions || [])];
    const researchers: Companion[] = [];

    // 동료 연구원만 필터링 (플레이어는 동료 연구원이 아니므로 제외)
    if (assignedIds.length > 0) {
        assignedIds.forEach(id => {
            if (id !== 'player') {
                const comp = allComps.find(c => c.id === id);
                if (comp && (comp.job === JobType.RESEARCHER || (comp.job as string) === '연구원')) {
                    if (!researchers.some(r => r.id === comp.id)) researchers.push(comp);
                }
            }
        });
    } else {
        // 배치 목록이 없을 경우 직업이 연구원인 동료 자동 포함
        allComps.forEach(comp => {
            if (comp.job === JobType.RESEARCHER || (comp.job as string) === '연구원') {
                if (!researchers.some(r => r.id === comp.id)) researchers.push(comp);
            }
        });
    }

    // 동료 연구원이 없는 경우: 플레이어 자체 연구 숙련도만 적용
    if (researchers.length === 0) {
        return defaultBonus;
    }

    // 동료 연구원 등급/레벨 순으로 정렬 (1위 = 동료 수석 연구원)
    const sortedResearchers = [...researchers].sort((a, b) => {
        const aLvl = a.professions?.research?.level || 1;
        const bLvl = b.professions?.research?.level || 1;
        const aTier = a.researcherTier || getResearcherTierByLevel(aLvl);
        const bTier = b.researcherTier || getResearcherTierByLevel(bLvl);
        if (bTier !== aTier) return bTier - aTier;
        return bLvl - aLvl;
    });

    const leadRes = sortedResearchers[0];
    const highestLevel = leadRes.professions?.research?.level || 1;
    const highestTier = leadRes.researcherTier || getResearcherTierByLevel(highestLevel);

    // 2명 이상일 때 각 부연구원의 등급/레벨에 따른 추가 보정 계산
    let countCostDiscount = 0;
    let countGreatSuccess = 0;
    let countLimitBreak = 0;

    if (sortedResearchers.length >= 2) {
        for (let i = 1; i < sortedResearchers.length; i++) {
            const assistant = sortedResearchers[i];
            const aLvl = assistant.professions?.research?.level || 1;
            const aTier = assistant.researcherTier || getResearcherTierByLevel(aLvl);

            // 각 연구원 등급(Tier) 및 숙련 레벨에 따른 추가 보정 (Tier당 비용 -2%, 대성공 +2%, 한계돌파 +1.5%)
            countCostDiscount += (aTier * 0.02) + (aLvl * 0.001);
            countGreatSuccess += (aTier * 2.0) + (aLvl * 0.1);
            countLimitBreak += (aTier * 1.5) + (aLvl * 0.08);
        }
    }

    // 주 연구원 기본 효과
    const leadCostDiscount = (highestLevel * 0.004) + (highestTier * 0.03);
    const leadGreatSuccess = (highestLevel * 0.5) + (highestTier * 4);
    const leadLimitBreak = (highestLevel * 0.35) + (highestTier * 3);

    // 동료 연구원 효과 합산
    const companionCostDiscount = leadCostDiscount + countCostDiscount;
    const companionGreatSuccess = leadGreatSuccess + countGreatSuccess;
    const companionLimitBreak = leadLimitBreak + countLimitBreak;

    // 총합: 플레이어 숙련도 + 동료 연구원 (비용 최대 65%, 대성공 최대 60%, 돌파 최대 50%)
    const costDiscount = Math.min(0.65, playerCostDiscount + companionCostDiscount);
    const greatSuccessBonus = Math.min(60, playerGreatSuccessBonus + companionGreatSuccess);
    const limitBreakBonus = Math.min(50, playerLimitBreakBonus + companionLimitBreak);

    const rankTitle = getResearcherRankTitle(highestLevel, highestTier);

    return {
        costDiscount,
        greatSuccessBonus,
        limitBreakBonus,
        researcherCount: researchers.length,
        assignedResearchers: researchers,
        highestLevel,
        highestTier,
        rankTitle,
        countBonus: {
            costDiscount: countCostDiscount,
            greatSuccessBonus: countGreatSuccess,
            limitBreakBonus: countLimitBreak
        },
        playerMastery: playerMasteryData
    };
};
