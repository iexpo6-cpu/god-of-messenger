/**
 * 무기 종류 판별, 무기 숙련·스킬의 무기 장착 조건, 전투 스타일 특화 장비 보너스.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Item, WeaponType, ItemRarity, CombatStyle, Character, Companion, Skill, SkillType } from '../types';
import { WEAPON_KEYWORDS, WEAPON_MASTERY_EQUIP_REQUIREMENT, WEAPON_TYPE_KOREAN, COMBAT_STYLE_SPECIALTIES, COMBAT_STYLE_CONFIG } from '../constants';

export const getWeaponTypeFromItem = (item: Item): WeaponType | undefined => {
    if (!item) return undefined;
    if (item.weaponType) return item.weaponType;
    const name = (item.name || "").toLowerCase();
    for (const [type, keywords] of Object.entries(WEAPON_KEYWORDS)) {
        if ((keywords as string[]).some(k => name.includes(k))) {
            return type as WeaponType;
        }
    }
    if (item.type === 'Weapon' || item.type === 'SubWeapon') {
        if (name.includes('지팡이') || name.includes('스태프')) return 'Staff';
        if (name.includes('활')) return 'Bow';
        if (name.includes('검')) return 'Sword';
    }
    return undefined;
};

/**
 * [NEW] 무기숙련도 기반 착용 조건 검사
 * - 전설 무기: 해당 무기 종류 숙련도 50 이상 / 신화 무기: 100 이상
 * - 무기·보조무기 슬롯 아이템에만 적용되며, 무기 종류를 판별할 수 없는 아이템은 제한하지 않습니다.
 */
export const checkWeaponMasteryEquipRequirement = (
    item: Item | undefined,
    entity: any
): { allowed: boolean; required: number; current: number; weaponTypeLabel?: string } => {
    const pass = { allowed: true, required: 0, current: 0 };
    if (!item) return pass;

    const t = (item.type || '').toLowerCase();
    const isWeaponSlotItem = t.includes('weapon') || t.includes('무기') || t.includes('sub') || t.includes('보조') || t.includes('방패');
    if (!isWeaponSlotItem) return pass;

    const isMythic = item.rarity === ItemRarity.MYTHTIC || (item as any).isMythic || String(item.rarity || '').includes('신화');
    const required = isMythic
        ? (WEAPON_MASTERY_EQUIP_REQUIREMENT[ItemRarity.MYTHTIC] || 0)
        : (item.rarity === ItemRarity.LEGENDARY ? (WEAPON_MASTERY_EQUIP_REQUIREMENT[ItemRarity.LEGENDARY] || 0) : 0);
    if (!required) return pass;

    const weaponType = getWeaponTypeFromItem(item);
    if (!weaponType) return { allowed: true, required, current: 0 };

    const current = entity?.weaponMastery?.[weaponType]?.level || 0;
    return {
        allowed: current >= required,
        required,
        current,
        weaponTypeLabel: (WEAPON_TYPE_KOREAN as any)[weaponType] || weaponType
    };
};

// [NEW] 전투 계열 특화 무기 확인 함수
export const isSpecializedWeapon = (combatStyle?: CombatStyle, weaponType?: WeaponType): boolean => {
    if (!combatStyle || !weaponType) return false;
    const specialties = COMBAT_STYLE_SPECIALTIES[combatStyle];
    return specialties ? specialties.includes(weaponType) : false;
};

// [NEW] 전투 계열 특화 무기 장착 여부 확인 (주무기 또는 보조무기)
export const hasCombatStyleSpecialtyEquipped = (combatStyle?: CombatStyle, equipment?: { weapon?: Item; subWeapon?: Item }): boolean => {
    if (!combatStyle || !equipment) return false;
    const wType = equipment.weapon ? getWeaponTypeFromItem(equipment.weapon) : undefined;
    const subType = equipment.subWeapon ? getWeaponTypeFromItem(equipment.subWeapon) : undefined;
    return isSpecializedWeapon(combatStyle, wType) || isSpecializedWeapon(combatStyle, subType);
};

/**
 * [NEW] 전투계열 액티브 스킬 사용 가능 여부 (특화 무기 착용 검사)
 */
export const checkSkillWeaponRequirement = (
    actor: Character | Companion,
    skill: Skill
): { isAllowed: boolean; requiredWeapons?: string[]; reason?: string } => {
    if (!skill || skill.type === SkillType.PASSIVE) {
        return { isAllowed: true };
    }

    const isCombatStyleSkill = !!(skill.isCombatStyleSkill || skill.combatStyleSource || (skill.id && skill.id.startsWith('combat_style_')));
    if (!isCombatStyleSkill) {
        return { isAllowed: true };
    }

    // 출처 전투 계열 확인
    const styleKey = (skill.combatStyleSource || (actor as any).combatStyle) as CombatStyle;
    if (!styleKey) {
        return { isAllowed: true };
    }

    const requiredWeaponTypes = COMBAT_STYLE_SPECIALTIES[styleKey];
    if (!requiredWeaponTypes || requiredWeaponTypes.length === 0) {
        return { isAllowed: true };
    }

    const equipment = actor.equipment;
    const isEquipped = hasCombatStyleSpecialtyEquipped(styleKey, equipment);

    if (!isEquipped) {
        const weaponNamesInKorean = requiredWeaponTypes
            .map(wt => (WEAPON_TYPE_KOREAN as any)[wt] || wt)
            .join(', ');
        const styleLabel = COMBAT_STYLE_CONFIG[styleKey]?.label || styleKey;
        return {
            isAllowed: false,
            requiredWeapons: requiredWeaponTypes,
            reason: `[${styleLabel}] 특화 무기(${weaponNamesInKorean})를 착용해야만 사용할 수 있습니다.`
        };
    }

    return { isAllowed: true };
};

export const getCombatStyleBonusPercent = (tier: number): number => {
    switch (tier) {
        case 1: return 10;
        case 2: return 20;
        case 3: return 35;
        case 4: return 50;
        default: return 10;
    }
};

export const getEnhancedStatValue = (baseVal: number, enhancementLevel: number = 0, statKey: string): number => {
    const safeBase = Number(baseVal) || 0;
    if (enhancementLevel === 0) return safeBase;
    let multiplier = 1.0;
    if (statKey === 'def' || statKey === 'mDef') {
        multiplier = 1 + (enhancementLevel * 0.05);
    } else {
        multiplier = 1 + (enhancementLevel * 0.06);
    }
    const flatBonus = enhancementLevel * 1; 
    return Math.floor(safeBase * multiplier + flatBonus);
};
