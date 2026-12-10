/**
 * 전투력(CP) 계산과 장비 하나가 전투력에 주는 영향 계산.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Character, Companion, WeaponType, SkillType, ClassTier, CombatStyle, Item } from '../types';
import { buildEntityStatsSignature } from '../services/combatPerformanceService';
import { calculateFinalStats, calculateDerivedStats } from './statCalculation';
import { getBondBonus, extractElementalType } from './itemOptionsAndLocalGen';
import { buildItemStatsSignature } from '../services/combatStatCache';
import { getWeaponTypeFromItem } from './weaponRequirements';
import { COMBAT_STYLE_CONFIG } from '../constants';
import { getCombatStyleSkillSet } from '../combatStyleSkills';
import { getUnlockedCombatStylesList } from './combatStyleUtils';
import { computeRefinedCombatPower } from '../services/combatPowerCalculator';

const combatPowerWeakCache = new WeakMap<object, { sig: string; cp: number }>();

/**
 * [NEW] 종합 전투력(Combat Power) 계산기
 * 기본 스탯 외에 물리/마법 공격력, 물리/마법 방어력, 치명타율, 치명타 피해량, 상태이상 저항, 명중/회피 등 파생 전투 스탯을 종합 반영합니다.
 */
export const calculateCombatPower = (target: Character | Companion): number => {
    if (!target) return 0;

    let targetSig: string | undefined = undefined;
    if (typeof target === 'object' && target !== null) {
        try {
            targetSig = buildEntityStatsSignature(target, true);
            const cached = combatPowerWeakCache.get(target);
            if (cached && cached.sig === targetSig) {
                return cached.cp;
            }
        } catch (_) {}
    }

    try {
        const { finalStats: fs } = calculateFinalStats(target, { excludeTemporaryBuffs: true });
        const equipment = (target as any).equipment;
        const skills = (target as any).skills;
        const shinryokuType = (target as any).shinryokuType;
        const affection = (target as any).affection;
        const bondBonus = typeof getBondBonus === 'function' ? getBondBonus(target as any) : 0;
        const combatStyle = (target as any).combatStyle;
        const elementalDamageBoosts = (target as any).base?.elementalDamageBoosts;
        const elementalResistanceBoosts = (target as any).base?.elementalResistanceBoosts;
        const battleRole = (target as any).battleRole;
        const battlePosition = (target as any).battlePosition;

        // 무기 및 보조무기 숙련도 분석
        let weaponInfo: { level: number, type: WeaponType } | undefined = undefined;
        let subWeaponInfo: { level: number, type: WeaponType } | undefined = undefined;
        let elementalSynergy = false;

        if (equipment) {
            if (equipment.weapon) {
                const wElement = equipment.weapon.elementalType || (typeof extractElementalType === 'function' ? extractElementalType(equipment.weapon.secondaryOptions || []) : '');
                if (shinryokuType && wElement === shinryokuType) {
                    elementalSynergy = true;
                }
                const wType = typeof getWeaponTypeFromItem === 'function' ? getWeaponTypeFromItem(equipment.weapon) : undefined;
                const wm = (target as any).weaponMastery;
                if (wType && wm && wm[wType]) {
                    weaponInfo = { level: wm[wType].level, type: wType };
                }
            }
            if (equipment.subWeapon) {
                const subType = typeof getWeaponTypeFromItem === 'function' ? getWeaponTypeFromItem(equipment.subWeapon) : undefined;
                const wm = (target as any).weaponMastery;
                if (subType && wm && wm[subType]) {
                    subWeaponInfo = { level: wm[subType].level, type: subType };
                }
            }
        }

        // 전투력은 순수 기본 전투 능력을 반영해야 하므로 일시적인 버프스킬/상태이상(statusEffects)은 빈 배열로 제외
        const derived = calculateDerivedStats(
            fs,
            [],
            weaponInfo,
            subWeaponInfo,
            elementalSynergy,
            skills,
            equipment,
            shinryokuType,
            affection,
            bondBonus,
            elementalDamageBoosts,
            elementalResistanceBoosts,
            battlePosition,
            combatStyle,
            battleRole
        );

        const hp = fs.maxHp || (target as any).stats?.hp || 100;
        const mp = fs.maxMp || (target as any).stats?.mp || 50;
        const str = fs.str || (target as any).stats?.str || 10;
        const agi = fs.agi || (target as any).stats?.agi || 10;
        const int = fs.int || (target as any).stats?.int || 10;
        const wis = fs.wis || (target as any).stats?.wis || 10;
        const def = fs.def || (target as any).stats?.def || 10;
        const ctrl = fs.ctrl || (target as any).stats?.ctrl || 10;

        // 1. 속성 피해 및 속성 저항 종합 전투력 반영
        let elementalDmgScore = 0;
        let elementalResScore = 0;
        if (derived && derived.elemental) {
            if (shinryokuType && derived.elemental[shinryokuType]) {
                const myAtkRatio = Math.max(0, (derived.elemental[shinryokuType].atk || 1.0) - 1.0);
                elementalDmgScore = Math.floor(myAtkRatio * 3000 + Math.max(derived.pAtk, derived.mAtk) * 0.15 * myAtkRatio);
            }
            Object.values(derived.elemental).forEach((el: any) => {
                if (el && typeof el.res === 'number') {
                    const resRatio = Math.max(0, el.res - 1.0);
                    elementalResScore += Math.floor(resRatio * 2000);
                }
            });
        }

        // 2. 패시브 스킬 및 패시브 버프 고유 전투력 점수 반영 (순수 전투력 계산 시에도 온전히 포함)
        let passiveSkillScore = 0;
        if (skills && Array.isArray(skills)) {
            skills.forEach((skill: any) => {
                if (!skill) return;
                const isPassive = skill.type === SkillType.PASSIVE || 
                    String(skill.type).toUpperCase() === 'PASSIVE' || 
                    String(skill.type) === '패시브' || 
                    Boolean(skill.isPassive) ||
                    (typeof skill.effectFormula === 'string' && skill.effectFormula.includes('+%'));
                
                if (isPassive) {
                    const level = skill.level || 1;
                    let tierMultiplier = 1;
                    if (skill.tier === ClassTier.FIRST) tierMultiplier = 1.2;
                    else if (skill.tier === ClassTier.SECOND) tierMultiplier = 1.5;
                    else if (skill.tier === ClassTier.LAST) tierMultiplier = 2.0;
                    else if (skill.tier === ClassTier.FINAL) tierMultiplier = 2.8;

                    let skillBase = (150 + level * 50) * tierMultiplier;

                    if (skill.finalEnhanceData?.passiveScaleBonus) {
                        skillBase += (skill.finalEnhanceData.passiveScaleBonus * level * 20);
                    }
                    if (skill.finalEnhanceData?.passiveCombatSlot) {
                        skillBase += 300;
                    }
                    if (skill.finalEnhanceData?.passiveElementalResonance) {
                        skillBase += 400;
                    }

                    passiveSkillScore += Math.floor(skillBase);
                }
            });
        }

        // 2-1. 전투 계열 고유 패시브 스킬 점수 산출 및 순수 전투력 반영
        // 1) 현재 장착 중인 전투 계열 장착 패시브 (Equipped Passive)
        if (combatStyle && COMBAT_STYLE_CONFIG[combatStyle as CombatStyle]) {
            const styleTier = COMBAT_STYLE_CONFIG[combatStyle as CombatStyle]?.tier || 1;
            const skillSet = getCombatStyleSkillSet(combatStyle as CombatStyle, styleTier);
            if (skillSet?.equippedPassive) {
                const eqTierBase = styleTier === 4 ? 8000 : styleTier === 3 ? 3000 : styleTier === 2 ? 1200 : 100;
                let eqBonusScore = 0;
                // 1차 계열은 효과가 이미 공격력·명중 등 실제 능력치에 반영되므로 따로 점수를 더하지 않는다
                const b = styleTier > 1 ? skillSet.equippedPassive.statBonus : undefined;
                if (b) {
                    if (b.str) eqBonusScore += b.str * 2;
                    if (b.int) eqBonusScore += b.int * 2;
                    if (b.wis) eqBonusScore += b.wis * 2;
                    if (b.def) eqBonusScore += b.def * 2;
                    if (b.agi) eqBonusScore += b.agi * 2;
                    if (b.ctrl) eqBonusScore += b.ctrl * 2;
                    if (b.maxHp) eqBonusScore += b.maxHp * 0.15;
                    if (b.maxMp) eqBonusScore += b.maxMp * 0.15;
                    if (b.pAtkRate) eqBonusScore += b.pAtkRate * 2000;
                    if (b.mAtkRate) eqBonusScore += b.mAtkRate * 2000;
                    if (b.pDefRate) eqBonusScore += b.pDefRate * 2000;
                    if (b.mDefRate) eqBonusScore += b.mDefRate * 2000;
                    if (b.critRate) eqBonusScore += b.critRate * 5000;
                    if (b.critDmg) eqBonusScore += (b.critDmg / 100) * 1500; // critDmg는 % 단위 (8 = +8%)
                    if (b.accRate) eqBonusScore += b.accRate * 1500;
                    if (b.mAccRate) eqBonusScore += b.mAccRate * 1500;
                    if (b.evaRate) eqBonusScore += b.evaRate * 1000;
                    if (b.mEvaRate) eqBonusScore += b.mEvaRate * 1000;
                }
                passiveSkillScore += Math.floor(eqTierBase + eqBonusScore);
            }
        }

        // 2) 해금된 모든 전투 계열의 보유 패시브 (Learned Passive) 누적 반영
        const unlockedStylesList = getUnlockedCombatStylesList(target as any);
        unlockedStylesList.forEach((st) => {
            if (COMBAT_STYLE_CONFIG[st as CombatStyle]) {
                const stTier = COMBAT_STYLE_CONFIG[st as CombatStyle]?.tier || 1;
                const stSet = getCombatStyleSkillSet(st as CombatStyle, stTier);
                if (stSet?.learnedPassive) {
                    const lpTierBase = stTier === 4 ? 5000 : stTier === 3 ? 2000 : stTier === 2 ? 800 : 50;
                    let lpBonusScore = 0;
                    const b = stTier > 1 ? stSet.learnedPassive.statBonus : undefined;
                    if (b) {
                        if (b.str) lpBonusScore += b.str * 2;
                        if (b.int) lpBonusScore += b.int * 2;
                        if (b.wis) lpBonusScore += b.wis * 2;
                        if (b.def) lpBonusScore += b.def * 2;
                        if (b.agi) lpBonusScore += b.agi * 2;
                        if (b.ctrl) lpBonusScore += b.ctrl * 2;
                        if (b.maxHp) lpBonusScore += b.maxHp * 0.15;
                        if (b.maxMp) lpBonusScore += b.maxMp * 0.15;
                        if (b.pAtkRate) lpBonusScore += b.pAtkRate * 1500;
                        if (b.mAtkRate) lpBonusScore += b.mAtkRate * 1500;
                        if (b.pDefRate) lpBonusScore += b.pDefRate * 1500;
                        if (b.mDefRate) lpBonusScore += b.mDefRate * 1500;
                        if (b.critRate) lpBonusScore += b.critRate * 4000;
                        if (b.critDmg) lpBonusScore += (b.critDmg / 100) * 1200; // % 단위
                        if (b.accRate) lpBonusScore += b.accRate * 1200;
                        if (b.mAccRate) lpBonusScore += b.mAccRate * 1200;
                        if (b.evaRate) lpBonusScore += b.evaRate * 800;
                        if (b.mEvaRate) lpBonusScore += b.mEvaRate * 800;
                    }
                    passiveSkillScore += Math.floor(lpTierBase + lpBonusScore);
                }
            }
        });

        // 3. 전투력 밸런싱 엔진 위임 호출 (3번 공방 점감곡선 + 4번 기존 파생스탯 프리미엄 상향)
        const computedCP = computeRefinedCombatPower({
            hp,
            mp,
            str,
            agi,
            int,
            wis,
            def,
            ctrl,
            pAtk: derived.pAtk,
            mAtk: derived.mAtk,
            pDef: derived.pDef,
            mDef: derived.mDef,
            critChance: derived.critChance,
            critDamage: derived.critDamage,
            critDmgResist: derived.critDmgResist,
            statusResist: derived.statusResist,
            accuracy: derived.accuracy,
            mAccuracy: derived.mAccuracy,
            evasion: derived.evasion,
            mEvasion: derived.mEvasion,
            elementalDmgScore,
            elementalResScore,
            passiveSkillScore,
            battleRole,
            secondaryBattleRole: (target as any).secondaryBattleRole,
            weaponMastery: (target as any).weaponMastery,
            combatStyle,
            unlockedCombatStyles: (target as any).unlockedCombatStyles,
            target,
            skills
        });

        if (typeof target === 'object' && target !== null && targetSig) {
            combatPowerWeakCache.set(target, { sig: targetSig, cp: computedCP });
        }
        return computedCP;
    } catch (e) {
        const stats = (target as any).stats || {};
        const hp = stats.hp || 100;
        const mp = stats.mp || 50;
        const str = stats.str || 10;
        const agi = stats.agi || 10;
        const int = stats.int || 10;
        const wis = stats.wis || 10;
        const def = stats.def || 10;
        const ctrl = stats.ctrl || 10;
        let classTierBonus = 0;
        const tier = (target as any).classTier;
        if (tier === ClassTier.FIRST) classTierBonus = 2000;
        else if (tier === ClassTier.SECOND) classTierBonus = 8000;
        else if (tier === ClassTier.LAST) classTierBonus = 25000;
        else if (tier === ClassTier.FINAL) classTierBonus = 80000;
        const fallbackCP = Math.floor(hp * 0.25 + mp * 0.25 + (str + agi + int + wis + def) * 2 + ctrl * 1) + classTierBonus;
        if (typeof target === 'object' && target !== null && targetSig) {
            combatPowerWeakCache.set(target, { sig: targetSig, cp: fallbackCP });
        }
        return fallbackCP;
    }
};

/**
 * [NEW] 장비 슬롯 키 매핑 헬퍼
 */
export const getEquipmentSlotType = (itemType: string): string | null => {
    if (!itemType) return null;
    const t = itemType.trim().toLowerCase();
    if (['무기', 'weapon', 'sword', 'bow', 'staff', 'dagger', 'blunt', 'spear', 'wand', 'axe'].includes(t) || ['무기', 'Weapon'].includes(itemType)) return 'weapon';
    if (['보조무기', 'subweapon', 'shield', '방패', 'subsword'].includes(t) || ['보조무기', 'SubWeapon'].includes(itemType)) return 'subWeapon';
    if (['머리', 'head', '투구', '모자', 'helmet', 'hat', 'circlet'].includes(t) || ['머리', 'Head', '투구', '모자'].includes(itemType)) return 'head';
    if (['상의/하의', 'body', '갑옷', '상의', '하의', 'armor', 'robe', 'clothes', 'suit'].includes(t) || ['상의/하의', 'Body', '갑옷', '상의', '하의'].includes(itemType)) return 'body';
    if (['장갑', 'hand', 'glove', 'gloves', 'gauntlet'].includes(t) || ['장갑', 'Hand'].includes(itemType)) return 'hand';
    if (['신발', 'feet', 'boots', 'shoes'].includes(t) || ['신발', 'Feet'].includes(itemType)) return 'feet';
    if (['장신구', 'accessory', '반지', '목걸이', 'ring', 'necklace', 'earring', 'belt'].includes(t) || ['장신구', 'Accessory', '반지', '목걸이'].includes(itemType)) return 'accessory';
    return null;
};

export interface ItemCombatPowerInfo {
    itemCP: number;             // 아이템 자체의 독립 전투력
    contributionCP?: number;    // 현재 착용 중일 때 캐릭터에 기여하는 전투력 (미착용 시 대비)
    diffCP?: number;            // 미착용 상태에서 현재 장비 슬롯에 착용 시 캐릭터 총 전투력 변동 (+ / -)
    newCP?: number;             // 착용 시 예상 총 전투력
    currentCP?: number;         // 캐릭터 현재 총 전투력
    isEquipped?: boolean;       // 캐릭터가 현재 착용 중인지 여부
    equippedItem?: Item | null; // 현재 해당 슬롯에 장착되어 있는 기존 장비
}

const itemStandaloneCpCache = new WeakMap<object, { sig: string; cp: number }>();
let cachedBaseDummyCP: number | null = null;
const getBaseDummyCP = (): number => {
    if (cachedBaseDummyCP === null) {
        const baseDummy: any = {
            stats: { hp: 500, mp: 200, str: 20, agi: 20, int: 20, wis: 20, def: 20, ctrl: 20 },
            equipment: {},
            skills: []
        };
        cachedBaseDummyCP = calculateCombatPower(baseDummy);
    }
    return cachedBaseDummyCP;
};

/**
 * [NEW] 아이템의 전투력 및 캐릭터 장착 시 전투력 변동 계산
 */
export const calculateItemCombatPowerContribution = (item: Item, character?: Character | null): ItemCombatPowerInfo => {
    if (!item) return { itemCP: 0 };

    const slot = getEquipmentSlotType(item.type);

    // 1. 단독 아이템 전투력 (Baseline Dummy Character를 통한 실제 엔진 기반 계산 및 캐싱)
    let itemCP: number;
    const itemObj = item as object;
    const itemSig = buildItemStatsSignature(item);
    const cachedItemCp = (typeof itemObj === 'object' && itemObj !== null) ? itemStandaloneCpCache.get(itemObj) : undefined;
    if (cachedItemCp !== undefined && cachedItemCp.sig === itemSig) {
        itemCP = cachedItemCp.cp;
    } else {
        const baseCP = getBaseDummyCP();
        const dummyWithItem: any = {
            stats: { hp: 500, mp: 200, str: 20, agi: 20, int: 20, wis: 20, def: 20, ctrl: 20 },
            equipment: { [slot || 'weapon']: item },
            skills: []
        };
        itemCP = Math.max(1, calculateCombatPower(dummyWithItem) - baseCP);
        if (typeof itemObj === 'object' && itemObj !== null) {
            itemStandaloneCpCache.set(itemObj, { sig: itemSig, cp: itemCP });
        }
    }

    // 2. 캐릭터가 주어지지 않았거나 장착 불가능한 아이템(소비품/재료 등)인 경우
    if (!character || !slot) {
        return { itemCP };
    }

    try {
        const currentCP = calculateCombatPower(character);
        const equippedItem = (character.equipment as any)?.[slot] as Item | undefined;
        
        const isEquipped = !!(equippedItem && (
            equippedItem === item || 
            (equippedItem.id && item.id && equippedItem.id === item.id) ||
            (equippedItem.name === item.name && equippedItem.enhancement === item.enhancement && equippedItem.rarity === item.rarity)
        ));

        if (isEquipped) {
            // 현재 착용 중: 해당 슬롯을 비웠을 때와의 차이 = 기여 전투력
            const charWithoutItem = {
                ...character,
                equipment: {
                    ...character.equipment,
                    [slot]: undefined
                }
            };
            const cpWithout = calculateCombatPower(charWithoutItem);
            const contributionCP = Math.max(0, currentCP - cpWithout);
            return {
                itemCP,
                contributionCP,
                diffCP: 0,
                newCP: currentCP,
                currentCP,
                isEquipped: true,
                equippedItem: equippedItem || null
            };
        } else {
            // 미착용 상태: 해당 슬롯에 이 아이템을 장착할 때의 변동치
            const charWithItem = {
                ...character,
                equipment: {
                    ...character.equipment,
                    [slot]: item
                }
            };
            const newCP = calculateCombatPower(charWithItem);
            const diffCP = newCP - currentCP;
            return {
                itemCP,
                diffCP,
                newCP,
                currentCP,
                isEquipped: false,
                equippedItem: equippedItem || null
            };
        }
    } catch (e) {
        return { itemCP };
    }
};

/**
 * [NEW] 아이템 강화, 옵션 리롤, 옵션 강화 전/후 전투력 차이 계산
 */
export const calculateItemCPDelta = (
    oldItem: Item | null | undefined, 
    newItem: Item | null | undefined, 
    character?: Character | null
): { 
    beforeCP: number; 
    afterCP: number; 
    diffCP: number;
    oldCP: number;
    newCP: number;
    diff: number;
} => {
    let beforeCP = 0;
    let afterCP = 0;

    const slot = getEquipmentSlotType(oldItem?.type || newItem?.type || '');

    if (character && slot) {
        try {
            // 캐릭터 장착 시뮬레이션
            const charBefore = {
                ...character,
                equipment: {
                    ...character.equipment,
                    ...(oldItem ? { [slot]: oldItem } : {})
                }
            };
            if (!oldItem && character.equipment) {
                const eq = { ...character.equipment };
                delete (eq as any)[slot];
                charBefore.equipment = eq;
            }

            const charAfter = {
                ...character,
                equipment: {
                    ...character.equipment,
                    ...(newItem ? { [slot]: newItem } : {})
                }
            };
            if (!newItem && character.equipment) {
                const eq = { ...character.equipment };
                delete (eq as any)[slot];
                charAfter.equipment = eq;
            }

            beforeCP = calculateCombatPower(charBefore);
            afterCP = calculateCombatPower(charAfter);
            const diffCP = afterCP - beforeCP;
            return {
                beforeCP,
                afterCP,
                diffCP,
                oldCP: beforeCP,
                newCP: afterCP,
                diff: diffCP
            };
        } catch (e) {
            // fallback to itemCP
        }
    }

    const beforeInfo = oldItem ? calculateItemCombatPowerContribution(oldItem) : { itemCP: 0, baseStatsCP: 0, optionsCP: 0, enhancementCP: 0 };
    const afterInfo = newItem ? calculateItemCombatPowerContribution(newItem) : { itemCP: 0, baseStatsCP: 0, optionsCP: 0, enhancementCP: 0 };
    beforeCP = beforeInfo.itemCP;
    afterCP = afterInfo.itemCP;
    const diffCP = afterCP - beforeCP;
    return {
        beforeCP,
        afterCP,
        diffCP,
        oldCP: beforeCP,
        newCP: afterCP,
        diff: diffCP
    };
};
