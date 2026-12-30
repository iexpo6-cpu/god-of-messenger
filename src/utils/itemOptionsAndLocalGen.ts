/**
 * 신화·마계 옵션 설명, 유대 보너스, AI 없이 쓰는 로컬 스킬·옵션·능력치 생성, 속성 추출.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { styleSkillName } from '../services/styleSkillNames';
import { AUTO_ENHANCE_CHANCE, canAutoEnhance, enhanceAutoSkill } from '../services/autoSkillEnhance';
import { MythicOptionType, MagyeOptionType, Character, Companion, RelationType, ClassTier, SkillType, ItemRarity, Stats, Skill } from '../types';
import { areSiblings, isHalfSibling } from '../services/siblingService';
import { RARITY_VALUE_RANGE, OPTION_TEMPLATES } from '../itemPools';
import { SHINRYOKU_TYPES_LIST, ENEMY_SKILL_POOL } from '../constants';
import { RARITY_CONFIG } from '../components/WorkshopModal';

/**
 * [NEW] 신화 장비 특별 옵션 설명 생성기
 */
export const getMythicOptionDescription = (type: MythicOptionType): string => {
    switch (type) {
        case MythicOptionType.DEF_IGNORE: 
            return "상대의 물리 및 마법 방어력을 완전히 무시합니다. (스킬 포함)";
        case MythicOptionType.EVA_IGNORE: 
            return "상대의 물리 및 마법 회피율을 무시하고 모든 공격이 무조건 명중합니다.";
        case MythicOptionType.REFLECT: 
            return "받은 피해의 30%를 상대에게 되돌려줍니다. (리턴)";
        case MythicOptionType.UNDEAD: 
            return "전투 중 사망 시 1회에 한해 체력을 100% 회복하며 부활합니다. (불사)";
        case MythicOptionType.NULLIFY: 
            return "20% 확률로 받은 피해를 0으로 처리하거나 3초간 무적 상태가 됩니다.";
        case MythicOptionType.MANA_SHIELD: 
            return "공격 시 또는 피격 시 최대 마나의 10%에 해당하는 보호막을 생성합니다.";
        case MythicOptionType.DOUBLE_ATTACK: 
            return "일반 공격 시 2회 연속 공격하며, 스킬 사용 시에도 일반 공격이 추가로 발동됩니다.";
        case MythicOptionType.INFINITE_MANA: 
            return "자신의 HP가 50% 이하일 때 스킬 사용 시 마나를 소모하지 않습니다.";
        default: 
            return "";
    }
};

export const getRandomMythicOption = (): MythicOptionType => {
    const options = Object.values(MythicOptionType);
    return options[Math.floor(Math.random() * options.length)];
};

/**
 * [NEW] 마계 장비 특별 옵션 설명 생성기
 */
export const getMagyeOptionDescription = (type: MagyeOptionType): string => {
    switch (type) {
        case MagyeOptionType.REFLECT: 
            return "받은 피해의 30%를 상대에게 되돌려줍니다.";
        case MagyeOptionType.UNDEAD: 
            return "전투 중 사망 시 1회에 한해 체력을 100% 회복하며 부활합니다.";
        case MagyeOptionType.NULLIFY: 
            return "20% 확률로 받은 피해를 0으로 처리하거나 3초간 무적 상태가 됩니다.";
        case MagyeOptionType.INFINITE_MANA: 
            return "자신의 HP가 50% 이하일 때 스킬 사용 시 마나를 소모하지 않습니다.";
        case MagyeOptionType.ABSORB:
            return "공격 시 입힌 피해의 30%를 자신의 HP로 회복합니다.";
        case MagyeOptionType.DEMONIZE:
            return "현재 HP가 50% 이하일 때 '악마 상태' 버프(5턴)에 돌입하여 물리/마법 공격력과 AGI가 2배 증가합니다.";
        case MagyeOptionType.CURSE_SPREAD:
            return "공격 시 적에게 강력한 디버프(2턴, 물리/마법 방어력 대폭 감소)를 부여하고, 자신에게도 약한 디버프(2턴)가 지속됩니다.";
        case MagyeOptionType.INSTANT_DEATH:
            return "1% 확률로 공격 시 적을 즉사시킵니다.";
        default: 
            return "";
    }
};

export const getSpecialOptionDescription = (type: MythicOptionType | MagyeOptionType): string => {
    if (Object.values(MythicOptionType).includes(type as MythicOptionType)) {
        return getMythicOptionDescription(type as MythicOptionType);
    }
    return getMagyeOptionDescription(type as MagyeOptionType);
};

export const getRandomMagyeOption = (): MagyeOptionType => {
    const options = Object.values(MagyeOptionType);
    return options[Math.floor(Math.random() * options.length)];
};

export const getBondBonus = (character: Character, target?: Companion): number => {
    if (!character || !character.companions) return 0;
    const currentYear = character.currentDate ? parseInt(character.currentDate.split('-')[0]) : 0;
    
    // If target is provided, calculate bonus for that companion
    if (target) {
        if (target.isMonster || target.isDead) return 0;
        let bonusSum = 0;
        let maxOtherBonus = 0;
        
        // 1. Relationship with Player
        const metYear = target.metYear || currentYear;
        const yearsKnown = Math.max(0, currentYear - metYear);
        
        let playerBonus = 0;
        if (target.isSpouse && target.partnerId === 'player') {
            playerBonus = yearsKnown >= 20 ? 0.20 : 0.15;
        } else if (target.isLover && target.partnerId === 'player') {
            playerBonus = 0.10;
        } else if (target.relation === RelationType.SIBLING || areSiblings(character, target, character)) {
            const aff = target.affection !== undefined ? target.affection : 75;
            if (aff > 30) {
                const isHalf = isHalfSibling(character, target, character);
                playerBonus = isHalf ? 0.025 : 0.06;
            }
        } else if (target.affection >= 80) {
            if (yearsKnown >= 20) playerBonus = 0.10;
            else if (yearsKnown >= 10) playerBonus = 0.05;
        } else if (target.respect !== undefined && target.respect >= 70) {
            playerBonus = 0.05;
        }
        
        bonusSum += playerBonus;
        
        // 2. Relationship with other active companions
        character.companions.forEach(c2 => {
            if (c2.id === target.id || c2.isMonster || c2.isDead) return;
            
            let c2Bonus = 0;
            const rel = target.relations ? target.relations[c2.id] : undefined;
            if (rel) {
                const relMetYear = rel.metYear || currentYear;
                const relYearsKnown = Math.max(0, currentYear - relMetYear);
                
                if (rel.type === RelationType.SPOUSE) {
                    c2Bonus = relYearsKnown >= 20 ? 0.20 : 0.15;
                } else if (rel.type === RelationType.LOVER) {
                    c2Bonus = 0.10;
                } else if (rel.type === RelationType.SIBLING || areSiblings(target, c2, character)) {
                    const aff = rel.affection !== undefined ? rel.affection : 75;
                    if (aff > 30) {
                        const isHalf = rel.isHalf || isHalfSibling(target, c2, character);
                        c2Bonus = isHalf ? 0.025 : 0.06;
                    }
                } else if (rel.affection >= 80) {
                    if (relYearsKnown >= 20) c2Bonus = 0.10;
                    else if (relYearsKnown >= 10) c2Bonus = 0.05;
                }
            } else if (areSiblings(target, c2, character)) {
                const isHalf = isHalfSibling(target, c2, character);
                c2Bonus = isHalf ? 0.025 : 0.06;
            }
            
            if (c2Bonus > maxOtherBonus) maxOtherBonus = c2Bonus;
        });
        
        return bonusSum + maxOtherBonus;
    }
    
    // If no target, calculate for the player
    let maxCompBonus = 0;
    character.companions.forEach(c => {
        if (c.isMonster || c.isDead) return;
        
        let bonus = 0;
        const metYear = c.metYear || currentYear;
        const yearsKnown = Math.max(0, currentYear - metYear);
        
        if (c.isSpouse && c.partnerId === 'player') {
            bonus = yearsKnown >= 20 ? 0.20 : 0.15;
        } else if (c.isLover && c.partnerId === 'player') {
            bonus = 0.10;
        } else if (c.relation === RelationType.SIBLING || areSiblings(character, c, character)) {
            const aff = c.affection !== undefined ? c.affection : 75;
            if (aff > 30) {
                const isHalf = isHalfSibling(character, c, character);
                bonus = isHalf ? 0.025 : 0.06;
            }
        } else if (c.affection >= 80) {
            if (yearsKnown >= 20) bonus = 0.10;
            else if (yearsKnown >= 10) bonus = 0.05;
        } else if (c.respect !== undefined && c.respect >= 70) {
            bonus = 0.05;
        }
        
        if (bonus > maxCompBonus) maxCompBonus = bonus;
    });
    return maxCompBonus;
};

/**
 * [NEW] 로컬 스킬 생성기
 */
export const generateLocalSkillSuggestion = (character: Character, tier: ClassTier): {
    name: string;
    description: string;
    type: string;
    powerRatio: number;
    mpCost: number;
    effectFormula: string;
    targetType: string;
} => {
    const types = [SkillType.PHYSICAL, SkillType.MAGIC];
    const type = types[Math.floor(Math.random() * types.length)];
    const targetType = Math.random() > 0.5 ? 'single' : 'aoe';
    const powerRatio = tier === ClassTier.NONE ? (targetType === 'aoe' ? 40 : 90) : 100;
    const name = `${character.name}의 ${type === SkillType.PHYSICAL ? '강타' : '섬광'}`;
    const description = "기본적인 기술입니다.";
    const mpCost = 10;
    const effectFormula = `(${type === SkillType.PHYSICAL ? 'P.Atk' : 'M.Atk'} * ${powerRatio/100})`;
    
    return {
        name,
        description,
        type,
        powerRatio,
        mpCost,
        effectFormula,
        targetType
    };
};

/**
 * [NEW] 로컬 아이템 옵션 생성기
 */
export const generateLocalOptions = (rarity: ItemRarity, count: number, category: string): string[] => {
    const options: string[] = [];
    const range = RARITY_VALUE_RANGE[rarity];
    
    // 카테고리에 따른 가중치 풀 구성
    let mainPool = [...OPTION_TEMPLATES.COMMON];
    if (category === 'Weapon') mainPool = [...mainPool, ...OPTION_TEMPLATES.OFFENSIVE];
    else if (category === 'Armor' || category === 'SubWeapon') mainPool = [...mainPool, ...OPTION_TEMPLATES.DEFENSIVE];
    else if (category === 'Accessory') mainPool = [...mainPool, ...OPTION_TEMPLATES.OFFENSIVE, ...OPTION_TEMPLATES.DEFENSIVE];

    // 고등급일수록 특별 옵션 추가
    if (rarity === ItemRarity.EPIC || rarity === ItemRarity.UNIQUE || rarity === ItemRarity.LEGENDARY || rarity === ItemRarity.MYTHTIC) {
        mainPool = [...mainPool, ...OPTION_TEMPLATES.SPECIAL];
    }

    const usedTemplates = new Set<string>();

    for (let i = 0; i < count; i++) {
        let template = "";
        let retry = 0;
        do {
            template = mainPool[Math.floor(Math.random() * mainPool.length)];
            retry++;
        } while (usedTemplates.has(template) && retry < 10);
        
        usedTemplates.add(template);

        // 수치 결정 (정수형 스탯은 수치 크게, 퍼센트는 범위 내)
        let finalOpt = template;
        if (template.includes('{v}')) {
            const isPercent = template.includes('%');
            const value = isPercent 
    ? Math.floor(Math.random() * (range.max - range.min + 1) + range.min)
    : Math.floor(Math.random() * (range.max * 2) + range.min * 5);
            finalOpt = finalOpt.replace('{v}', value.toString());
        }

        // 속성 결정
        if (finalOpt.includes('{type}')) {
            const type = SHINRYOKU_TYPES_LIST[Math.floor(Math.random() * SHINRYOKU_TYPES_LIST.length)];
            finalOpt = finalOpt.replace('{type}', type.replace('계', ''));
        }

        options.push(finalOpt);
    }

    return options;
};

/**
 * [NEW] 로컬 기본 스탯 생성기
 */
export const generateLocalBaseStats = (category: string, subType: string, rarity: ItemRarity, smithCoef: number = 1, mastery: number = 0): Partial<Stats> => {
    const range = RARITY_CONFIG[rarity];
    // 기본 수치 = 등급 최소치 * 2 * 대장장이 계수 + 랜덤 보너스
    const baseVal = Math.floor(range.multiplier * smithCoef + Math.floor(mastery / 1000));
    const stats: Partial<Stats> = {};

    if (category === 'Weapon') {
        if (subType.includes('활') || subType.includes('단검') || subType.includes('총')) stats.agi = baseVal;
        else if (subType.includes('지팡이') || subType.includes('마법')) stats.int = baseVal;
        else stats.str = baseVal;
    } else if (category === 'SubWeapon') {
        if (subType.includes('방패')) stats.def = baseVal;
        else if (subType.includes('보주')) { stats.int = Math.ceil(baseVal / 2); stats.wis = Math.ceil(baseVal / 2); }
        else stats.agi = baseVal;
    } else if (category === 'Armor') {
        stats.def = baseVal;
        if (Math.random() < 0.3) stats.hp = baseVal * 10;
    } else if (category === 'Accessory') {
        const roll = Math.random();
        if (roll < 0.25) stats.str = baseVal;
        else if (roll < 0.5) stats.int = baseVal;
        else if (roll < 0.75) stats.agi = baseVal;
        else stats.wis = baseVal;
    }

    return stats;
};

/**
 * [NEW] NPC를 위한 자동 스킬 생성 헬퍼
 */
export const generateNpcSkills = (level: number, element: string, tier: ClassTier, combatStyle?: string): Skill[] => {
    const skills: Skill[] = [];
    const pool = [...(ENEMY_SKILL_POOL[element] || []), ...(ENEMY_SKILL_POOL['일반'] || [])];
    
    // 티어별 스킬 개수
    let skillCount = 1;
    if (tier === ClassTier.SECOND) skillCount = 2;
    if (tier === ClassTier.LAST) skillCount = 3;
    if (tier === ClassTier.FINAL) skillCount = 4;

    const rotation = Math.floor(Math.random() * 1000);
    for (let i = 0; i < skillCount; i++) {
        const template = pool[Math.floor(Math.random() * pool.length)];
        if (!template) continue;

        // 일정 확률로 새 스킬 대신 앞서 익힌 스킬을 강화
        if (skills.length > 0 && canAutoEnhance(tier) && Math.random() < AUTO_ENHANCE_CHANCE) {
            const at = Math.floor(Math.random() * skills.length);
            skills[at] = enhanceAutoSkill(skills[at], tier, i + 1);
            continue;
        }

        skills.push({
            // 전투 계열이 있는 인물은 계열·단계에 맞는 이름을 쓴다
            name: combatStyle
                ? styleSkillName(combatStyle, tier, template.type || SkillType.PHYSICAL, template.targetType === 'aoe', i, rotation)
                : template.name || "비기",
            description: template.description || "강력한 공격",
            type: template.type || SkillType.PHYSICAL,
            tier: tier,
            mpCost: template.mpCost || 10,
            level: Math.floor(level / 10) + 1,
            maxLevel: 10,
            currentMastery: 0,
            effectFormula: template.effectFormula || "P.Atk*1.5",
            powerRatio: template.powerRatio || 150,
            targetType: template.targetType || 'single'
        });
    }
    return skills;
};
/**
 * [NEW] 아이템 옵션 문자열 배열에서 신력 속성을 추출합니다.
 * "무기강화계 속성 부여" 또는 "화염 속성 부여" 등의 패턴을 분석합니다.
 */
export const extractElementalType = (options: string[]): string | undefined => {
    if (!options || options.length === 0) return undefined;
    
    const found = options.find(opt => opt.includes('속성 부여') || opt.includes('속성부여'));
    if (found) {
        // SHINRYOKU_TYPES_LIST에서 '계'를 뗀 이름이 포함되어 있는지 확인
        const matched = SHINRYOKU_TYPES_LIST.find(type => found.includes(type.replace('계', '')));
        if (matched) return matched;

        // 예외 케이스 처리
        if (found.includes('무의사자')) return '무의사자';
    }
    return undefined;
};
