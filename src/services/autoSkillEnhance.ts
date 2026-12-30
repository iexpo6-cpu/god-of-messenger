/**
 * 일반 동료·NPC가 새 스킬을 익힐 차례에, 일정 확률로 대신 기존 스킬을 강화한다.
 * 스킬북의 "기존 스킬 강화"와 같이 강화 1회가 해당 단계 슬롯 1칸을 쓴다.
 */
import { ClassTier, Skill, SkillType } from '../types';

export const AUTO_ENHANCE_CHANCE = 0.35;

/** 강화 1회의 상승폭 (스킬북 강화 창의 단계별 값과 같음) */
const AMOUNT: Partial<Record<ClassTier, { attack: number; effect: number }>> = {
    [ClassTier.FIRST]: { attack: 1, effect: 0.1 },
    [ClassTier.SECOND]: { attack: 5, effect: 0.2 },
    [ClassTier.LAST]: { attack: 20, effect: 0.35 },
    [ClassTier.FINAL]: { attack: 50, effect: 0.5 },
};

export const canAutoEnhance = (tier: ClassTier): boolean => Boolean(AMOUNT[tier]);

export const countEnhances = (skills: Skill[] = []): number =>
    skills.reduce((sum, s) => sum + (s?.finalEnhanceData?.totalEnhanceCount || 0), 0);

/**
 * @param finalSlot 파이널 단계에서만: 이번 강화가 차지하는 슬롯 번호
 */
export const enhanceAutoSkill = (skill: Skill, tier: ClassTier, finalSlot?: number): Skill => {
    const amount = AMOUNT[tier];
    if (!amount) return skill;
    const prev: any = skill.finalEnhanceData || {};
    const data: any = {
        ...prev,
        totalEnhanceCount: (prev.totalEnhanceCount || 0) + 1,
        // 파이널 외 단계에서 번호를 넣으면 파이널 슬롯이 차 버린다
        allocatedSlots: tier === ClassTier.FINAL && finalSlot
            ? [...(prev.allocatedSlots || []), finalSlot]
            : (prev.allocatedSlots || []),
    };

    if (skill.type === SkillType.PHYSICAL || skill.type === SkillType.MAGIC) {
        data.levelScaleBonus = (prev.levelScaleBonus || 0) + amount.attack;
    } else if (skill.type === SkillType.BUFF) {
        data.buffScaleBonus = +((prev.buffScaleBonus || 0) + amount.effect).toFixed(2);
    } else if (skill.type === SkillType.DEBUFF) {
        data.debuffScaleBonus = Math.min(90, +((prev.debuffScaleBonus || 0) + amount.effect).toFixed(2));
    } else {
        data.passiveScaleBonus = +((prev.passiveScaleBonus || 0) + amount.effect).toFixed(2);
    }

    return { ...skill, finalEnhanceData: data };
};
