/** 수호수 성체화: 단계가 오르면 몸집이 커지고 모든 능력치가 늘어난다 */
export const GUARDIAN_MAX_STAGE = 5;

/** 단계별 크기 배율 (0단계 = 기본) */
export const GUARDIAN_STAGE_SCALE = [1.0, 1.15, 1.3, 1.5, 1.75, 2.0];

/** 다음 단계로 올리는 데 드는 재료 (키 = 올릴 단계) */
export const GUARDIAN_STAGE_COST: Record<number, { mana: number; essence: number }> = {
    1: { mana: 500, essence: 5 },
    2: { mana: 1500, essence: 15 },
    3: { mana: 4000, essence: 40 },
    4: { mana: 10000, essence: 100 },
    5: { mana: 25000, essence: 250 }
};

export const guardianStageOf = (data?: { growthStage?: number } | null): number =>
    Math.max(0, Math.min(GUARDIAN_MAX_STAGE, Math.floor(data?.growthStage || 0)));

export const guardianScaleOf = (stage: number): number => GUARDIAN_STAGE_SCALE[Math.max(0, Math.min(GUARDIAN_MAX_STAGE, stage))];

/** 단계당 모든 능력치 +10% */
export const guardianStatMult = (stage: number): number => 1 + 0.1 * Math.max(0, Math.min(GUARDIAN_MAX_STAGE, stage));
