/**
 * 디버프·상태이상 성공률과 전투 피해량 계산.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Stats, Skill, SkillType, ClassTier, Character, Companion, Enemy, DerivedStats, WeaponType, MythicOptionType, MagyeOptionType, BondSkill } from '../types';
import { calculateFinalStats, getEffectiveBattleRole, getEffectiveSecondaryBattleRole, calculateDerivedStats, calculateTotalStats } from './statCalculation';
import { adjustDebuffRateWithControl, getEffectiveDefenseWithControl } from '../services/controlCombatService';
import { getWeaponTypeFromItem } from './weaponRequirements';
import { getBondBonus } from './itemOptionsAndLocalGen';
import { SHINRYOKU_AFFINITY } from '../constants';
import { isAttackSkillWithBuff } from './finalClassSkillHelper';
import { isMythicSeasonalBoss } from '../mythicbossmonsters';
import { getTankDamageTakenMultiplier } from '../services/roleBonusService';

export const calculateDebuffSuccessRate = (attackerStats: Stats | any, targetStats: Stats | any, skillLevel: number = 1, attackerSkills?: Skill[], ailmentName?: string): number => {
    // 장비 최종 능력치(finalStats) 자동 추출
    let realAttackerStats: Stats = attackerStats;
    if (attackerStats) {
        if ('equipment' in attackerStats || 'equipmentOptions' in attackerStats) {
            try {
                realAttackerStats = calculateFinalStats(attackerStats).finalStats;
            } catch {
                realAttackerStats = attackerStats.stats || attackerStats;
            }
        } else if ('stats' in attackerStats && attackerStats.stats) {
            realAttackerStats = attackerStats.stats;
        }
    }

    let realTargetStats: Stats = targetStats;
    if (targetStats) {
        if ('equipment' in targetStats || 'equipmentOptions' in targetStats) {
            try {
                realTargetStats = calculateFinalStats(targetStats).finalStats;
            } catch {
                realTargetStats = targetStats.stats || targetStats;
            }
        } else if ('stats' in targetStats && targetStats.stats) {
            realTargetStats = targetStats.stats;
        }
    }

    if (attackerSkills && ailmentName === '빙결') {
        const hasIceDeep = attackerSkills.some(s => s.type === SkillType.PASSIVE && (s.effectFormula || "").includes('ICE_DEEP'));
        if (hasIceDeep) {
            return 100;
        }
    }

    const base = 70;
    const atkCtrl = Math.max(0, realAttackerStats?.ctrl || 0);
    const defCtrl = Math.max(0, realTargetStats?.ctrl || 0);
    const lvlBonus = (skillLevel || 1) * 0.5;
    
    // 1. 공격자 통제력(장비 최종 스탯) 보너스 곡선: 최대 +30%
    const atkBonus = 30 * (atkCtrl / (atkCtrl + 500));

    // 2. 대상 통제력 저항 하강 곡선: 단순 뺄셈이 아닌 점감 하강 곡선 적용
    // 적 통제력이 시전자 대비 압도적일 경우 점진적으로 0%까지 수렴
    const effectiveAtk = atkCtrl * 1.5 + 300;
    const resistRate = defCtrl / (defCtrl + effectiveAtk);
    
    // 저항율에 따라 성공률이 부드러운 하강 곡선을 그림
    const rawRate = (base + atkBonus + lvlBonus) * (1 - resistRate);
    
    return adjustDebuffRateWithControl(rawRate, atkCtrl, defCtrl);
};
export const calculateStatusChance = (baseChance: number, targetStats: Stats): number => {
    const resist = (targetStats.ctrl / (targetStats.ctrl + 10000)) * 100;
    const finalChance = baseChance * (100 - resist) / 100;
    return Math.max(0, Math.min(100, finalChance));
};

const ATTACK_SCALING: Record<string, number> = {
    [ClassTier.NONE]: 0.5,
    [ClassTier.FIRST]: 1.0,
    [ClassTier.SECOND]: 5.0,
    [ClassTier.LAST]: 20.0,
    [ClassTier.FINAL]: 100.0,
};

export const getActorDerivedStats = (actor: Character | Companion | Enemy): DerivedStats => {
    const finalStats = calculateFinalStats(actor).finalStats;
    const role = getEffectiveBattleRole(actor);
    const secRole = getEffectiveSecondaryBattleRole(actor);
    let masteryInfo: { level: number, type: WeaponType } | undefined;
    let subMasteryInfo: { level: number, type: WeaponType } | undefined;

    if ('equipment' in actor && 'weaponMastery' in actor) {
        const weapon = actor.equipment?.weapon;
        const subWeapon = actor.equipment?.subWeapon;
        if (weapon) {
            const wType = getWeaponTypeFromItem(weapon);
            if (wType && actor.weaponMastery?.[wType]) {
                masteryInfo = { level: actor.weaponMastery[wType]!.level, type: wType };
            }
        }
        if (subWeapon) {
            const subType = getWeaponTypeFromItem(subWeapon);
            if (subType && actor.weaponMastery?.[subType]) {
                subMasteryInfo = { level: actor.weaponMastery[subType]!.level, type: subType };
            }
        }
    }

    return calculateDerivedStats(
        finalStats,
        actor.statusEffects || [],
        masteryInfo,
        subMasteryInfo,
        false,
        'skills' in actor ? actor.skills : undefined,
        'equipment' in actor ? actor.equipment : undefined,
        (actor as any).shinryokuType,
        (actor as any).affection,
        undefined,
        (actor as any).base?.elementalDamageBoosts,
        (actor as any).base?.elementalResistanceBoosts,
        (actor as any).battlePosition, // [NEW]
        (actor as any).combatStyle, // [NEW] 전투 계열
        role, // [NEW] 전투 역할 보너스
        secRole // [NEW] 2차 전투 역할 보너스
    );
};

type DamageCalcResult = { damage: number, isCrit: boolean, isMiss: boolean, isNullified?: boolean, affinityEffect: string, additionalDamage: { damage: number, log: string }[], attackerMythicOptions: (MythicOptionType | MagyeOptionType)[], targetMythicOptions: (MythicOptionType | MagyeOptionType)[] };

export interface DamageCalcOptions {
    /** 명중 굴림을 건너뛰고 항상 맞은 것으로 계산 (BG3 전투처럼 호출한 쪽이 엄폐 등을 더해 직접 굴릴 때) */
    skipHitRoll?: boolean;
}

/**
 * 데미지 계산. 결과의 hitChance는 능력치(명중-회피, 마법은 마법 명중-마법 회피, 레벨 차) 기준 명중률(%).
 */
export const calculateDamage = (
    attacker: Character | Companion | Enemy,
    target: Character | Companion | Enemy,
    skill?: Skill,
    character?: Character,
    options?: DamageCalcOptions
): DamageCalcResult & { hitChance: number; ignoresEvasion: boolean } => {
    const meta = { hitChance: 95, ignoresEvasion: false };
    const res = calculateDamageCore(attacker, target, skill, character, options, meta);
    return { ...res, hitChance: meta.hitChance, ignoresEvasion: meta.ignoresEvasion };
};

const calculateDamageCore = (
    attacker: Character | Companion | Enemy,
    target: Character | Companion | Enemy,
    skill: Skill | undefined,
    character: Character | undefined,
    options: DamageCalcOptions | undefined,
    meta: { hitChance: number; ignoresEvasion: boolean }
): DamageCalcResult => {
    try {
        let masteryInfo: { level: number, type: WeaponType } | undefined;
        let subMasteryInfo: { level: number, type: WeaponType } | undefined;
        let elementalSynergy = false;

        const atkEquip = 'equipment' in attacker ? attacker.equipment : undefined;
        const atkSkills = 'skills' in attacker ? attacker.skills : undefined;

        if ('equipment' in attacker && 'weaponMastery' in attacker) {
            const weapon = attacker.equipment?.weapon;
            const subWeapon = attacker.equipment?.subWeapon;
            if (weapon) {
                const wType = getWeaponTypeFromItem(weapon);
                if (wType && attacker.weaponMastery?.[wType]) {
                    masteryInfo = { level: attacker.weaponMastery[wType]!.level, type: wType };
                }
                if (weapon.elementalType && (attacker as any).shinryokuType === weapon.elementalType) {
                    elementalSynergy = true;
                }
            }
            if (subWeapon) {
                const subType = getWeaponTypeFromItem(subWeapon);
                if (subType && attacker.weaponMastery?.[subType]) {
                    subMasteryInfo = { level: attacker.weaponMastery[subType]!.level, type: subType };
                }
            }
        }

        const atkFinal = calculateFinalStats(attacker).finalStats;
        const defFinal = calculateFinalStats(target).finalStats;
        const attackerLevel = attacker.level || 1;
        const targetLevel = target.level || 1;
        const levelDiff = attackerLevel - targetLevel;
        const bonusPerLevel = 1;     // 레벨 1당 2%
        const maxBonus = 10;         // 최대 20%

        let levelBonus = levelDiff * bonusPerLevel;

        // 상한/하한 제한
        levelBonus = Math.max(-5, Math.min(maxBonus, levelBonus));

        // [MODIFIED] 인연 버프 및 호감도 보너스 계산
        const affection = ('affection' in attacker) ? (attacker as Companion).affection : undefined;
        let bondBonus: number | undefined;
        if ('companions' in attacker) {
            bondBonus = getBondBonus(attacker as Character);
        } else if ('affection' in attacker && character) {
            bondBonus = getBondBonus(character, attacker as Companion);
        }

        const atkDerived = calculateDerivedStats(
            atkFinal, 
            attacker.statusEffects || [], 
            masteryInfo, 
            subMasteryInfo, 
            elementalSynergy, 
            atkSkills, 
            atkEquip,
            (attacker as any).shinryokuType,
            affection,
            bondBonus,
            (attacker as any).base?.elementalDamageBoosts,
            (attacker as any).base?.elementalResistanceBoosts,
            (attacker as any).battlePosition,
            (attacker as any).combatStyle
        );
        const defDerived = calculateDerivedStats(
            defFinal, 
            target.statusEffects || [], 
            undefined, undefined, false, 
            'skills' in target ? target.skills : undefined, 
            'equipment' in target ? target.equipment : undefined,
            (target as any).shinryokuType,
            undefined,
            undefined,
            (target as any).base?.elementalDamageBoosts,
            (target as any).base?.elementalResistanceBoosts,
            (target as any).battlePosition,
            (target as any).combatStyle
        );

           // [MODIFIED] 마법 스킬인 경우 마법 전용 명중률과 회피율 사용
        let hitChance = 95;
        const hasEvaIgnore = atkDerived.mythicOptions.includes(MythicOptionType.EVA_IGNORE);
        
        if (hasEvaIgnore) {
            hitChance = 100;
        } else if (skill && skill.type === SkillType.MAGIC) {
            hitChance = Math.max(5, Math.min(98, (atkDerived.mAccuracy - defDerived.mEvasion) + levelBonus));
        } else {
            hitChance = Math.max(5, Math.min(98, (atkDerived.accuracy - defDerived.evasion) + levelBonus));
        }
        meta.hitChance = hitChance;
        meta.ignoresEvasion = hasEvaIgnore;
        const isHit = hasEvaIgnore || options?.skipHitRoll || Math.random() * 100 < hitChance;

        if (!isHit) {
            return { 
                damage: 0, 
                isCrit: false, 
                isMiss: true, 
                affinityEffect: "", 
                additionalDamage: [],
                attackerMythicOptions: atkDerived.mythicOptions,
                targetMythicOptions: defDerived.mythicOptions
            };
        }

        const getStat = (s: Stats, key: keyof Stats) => Number(s[key]) || 0;
        const str = getStat(atkFinal, 'str');
        const agi = getStat(atkFinal, 'agi');
        const ctrl = getStat(atkFinal, 'ctrl');

        let atkType = (attacker as any).shinryokuType || "무속성";
        if (skill) {
            atkType = skill.shinryokuType || (attacker as any).shinryokuType || "무속성";
        }
        const defType = (target as any).shinryokuType || "무속성";
          let elementalMult = 1.0;
        let affinityMult = 1.0;
        let affinityEffect = "";
         // 1. 공격자의 해당 속성 Atk 수치
    const atkAtkVal = atkDerived.elemental[atkType]?.atk || 1.0;
    // 2. 피격자의 해당 속성 Res 수치
    const defResVal = defDerived.elemental[atkType]?.res || 1.0;
    // 3. 속성 배율 산출
    elementalMult = atkAtkVal / defResVal;
        // 4. 상성 보너스 (기존 로직 유지)
    if (SHINRYOKU_AFFINITY[atkType]) {
        if (SHINRYOKU_AFFINITY[atkType].strong.includes(defType)) { elementalMult *= 1.5; affinityEffect = " (상성 우위)"; }
        else if (SHINRYOKU_AFFINITY[atkType].weak.includes(defType)) { elementalMult *= 0.5; affinityEffect = " (상성 불리)"; }
    }


        if (atkSkills) {
            atkSkills.forEach(s => {
                const formula = s.effectFormula || "";
                if (s.type === SkillType.PASSIVE && formula.includes('RADIANT_JUDGE') && defType === '암흑계') {
                    const isFinal = s.tier === ClassTier.FINAL;
                    const bonus = isFinal ? 0.5 : 0.25;
                    const lvlBonus = (s.level || 1) * 0.001;
                    affinityMult += (bonus + lvlBonus);
                }
            });
        }

        // 방어자의 치명타 저항(critResist)으로 공격자의 치명타 확률 차감 (최대 100%, 최소 5% 치명타율 보장)
        const targetCritResist = Math.min(100, Math.max(0, (target as any).critResist !== undefined ? (target as any).critResist : (defDerived.critResist || 0)));
        const finalCritChance = Math.max(5, atkDerived.critChance - targetCritResist);
        const isCrit = Math.random() * 100 < finalCritChance;
        let cliffMult = 1.0;
        if (isCrit) {
            const targetCritDmgResist = (target as any).critDmgResist !== undefined ? (target as any).critDmgResist : (defDerived.critDmgResist || 0);
            const resistFactor = Math.min(1.0, targetCritDmgResist / 100);
            // 최종 치명타 배율 = 1.0 + ((공격자의 치명타 피해량 - 1.0) * (1 - 방어자의 치명타 피해 감소율))
            cliffMult = 1.0 + ((atkDerived.critDamage - 1.0) * (1 - resistFactor));
            cliffMult = Math.max(1.0, cliffMult); // 최소 1.0배 보장
        }
        
        const randomMult = 0.95 + Math.random() * 0.1;
        const ctrlAmp = (ctrl / 100);

        if (atkType === '암흑계' && target.statusEffects?.some(e => e.name === "암흑")) {
            affinityMult *= 1.2;
        }

        // [NEW] 통합된 외교/상성/속성 배율 적용
        const finalMult = elementalMult * affinityMult;

        // [NEW] Mythic Option: NULLIFY (피해 무효화)
        // 20% 확률로 피해 0 처리 (기존 10%에서 상향)
        if (defDerived.mythicOptions.includes(MythicOptionType.NULLIFY) || defDerived.mythicOptions.includes(MagyeOptionType.NULLIFY)) {
            if (Math.random() < 0.2) {
                return { 
                    damage: 0, 
                    isCrit: false, 
                    isMiss: false, 
                    isNullified: true,
                    affinityEffect: " (피해 무효화!)", 
                    additionalDamage: [],
                    attackerMythicOptions: atkDerived.mythicOptions,
                    targetMythicOptions: defDerived.mythicOptions
                };
            }
        }

        // [NEW] Magye Option: INSTANT_DEATH (즉사)
        if (atkDerived.mythicOptions.includes(MagyeOptionType.INSTANT_DEATH)) {
            if (Math.random() < 0.01) { // 1% chance
                return { 
                    damage: target.stats?.hp || (target as any).hp || 999999, 
                    isCrit: true, 
                    isMiss: false, 
                    affinityEffect: " (즉사 발동!)", 
                    additionalDamage: [],
                    attackerMythicOptions: atkDerived.mythicOptions,
                    targetMythicOptions: defDerived.mythicOptions
                };
            }
        }

        let damage = 0;
        const additionalDamage: { damage: number, log: string }[] = [];

        const hasDefIgnore = atkDerived.mythicOptions.includes(MythicOptionType.DEF_IGNORE);

        if (!skill || skill.type === SkillType.PHYSICAL) {
            if (!skill) {
                const basePower = atkDerived.pAtk;
                const attackTerm = basePower * cliffMult * finalMult * randomMult;
                const targetDef = hasDefIgnore ? 0 : getEffectiveDefenseWithControl(defDerived.pDef, ctrl, Number(defFinal.ctrl) || 0).effectiveDef;
                damage = attackTerm - targetDef;
            } else {
                const effectiveAtk = Math.max(1, atkDerived.pAtk);
                let targetDef = hasDefIgnore ? 0 : getEffectiveDefenseWithControl(defDerived.pDef, ctrl, Number(defFinal.ctrl) || 0).effectiveDef;
                
                // 특수 방어 관통 적용
                const armorPenPercent = (skill.finalEnhanceData?.armorPenetration || 0) || (() => {
                    const match = skill.effectFormula?.match(/특수 방어 관통 \+(\d+)%/);
                    return match ? parseInt(match[1]) : 0;
                })();
                if (armorPenPercent > 0 && targetDef > 0) {
                    targetDef = Math.max(0, targetDef * (1 - armorPenPercent / 100));
                }

                // [분모 완충 공식] 공격력 / (공격력 + 방어력) -> 방어 0이면 1.0(= powerRatio 그대로), 방어=공격이면 0.5
                //   (기존 ×2 공식은 100% 스킬이 방어 0 대상에게 평타의 2배가 들어가 powerRatio와 체감이 어긋났음)
                const defRatio = hasDefIgnore ? 1.0 : Math.min(1.0, effectiveAtk / (effectiveAtk + targetDef));

                let basePower = atkDerived.pAtk;
                const effectiveTier = ((skill as any).isBondSkill || skill.tier === ClassTier.BOND || (skill.tier as any) === '인연' || (skill.tier as any) === '인연스킬')
                    ? ((skill as any).baseTier || (skill as any).minClassTier || ClassTier.FIRST)
                    : skill.tier;
                const scaleBonus = (skill.finalEnhanceData?.levelScaleBonus || 0) || (() => {
                    const match = skill.effectFormula?.match(/계수 한계 돌파 \+(\d+)%/);
                    return match ? parseInt(match[1]) : 0;
                })();
                const baseScale = (effectiveTier ? (ATTACK_SCALING[effectiveTier] || 1.0) : 1.0) + scaleBonus;
                const scale = isAttackSkillWithBuff(skill) ? (baseScale * 0.5) : baseScale;
                let ratio = ((skill.powerRatio || 100) + ((skill.level || 1) * scale)) / 100;

               // [NEW] 몬스터 및 보스 스킬 데미지 계수 리밸런싱
                const isMonsterAttacker = ('isMonster' in attacker) || ('specialLoot' in attacker) || ('title' in attacker) || (!('companions' in attacker) && !('job' in attacker));
                if (isMonsterAttacker && !(skill as any).isBondSkill) {
                    const isSeasonMonster = isMythicSeasonalBoss(attacker);
                    const isBossMonster = isSeasonMonster || Boolean((attacker as any).isBoss || (attacker as any).isBossMonster || (attacker as any).bossData || ('specialLoot' in attacker) || ('title' in attacker && (attacker as any).title) || (attacker.name && String(attacker.name).includes('[BOSS]')));
                    const isAoeSkill = skill.targetType === 'aoe' || (skill as any).isAoe || Boolean(skill.description?.includes('전체') || skill.description?.includes('모든 적'));

                    let maxCap = 1.8;
                    if (isSeasonMonster) {
                        maxCap = isAoeSkill ? 2.0 : 3.0; // 시즌 몬스터: 최고 단일기 300 (3.0), AOE 기술 200 (2.0)
                    } else if (isBossMonster) {
                        maxCap = isAoeSkill ? 1.5 : 2.5; // 보스 몬스터: 평타 대비 최고 단일기 250 (2.5), AOE 기술 150 (1.5)
                    } else {
                        maxCap = isAoeSkill ? 1.0 : 1.8; // 일반 몬스터: 평타 대비 최고 단일기 180 (1.8), AOE 기술 100 (1.0)
                    }

                    ratio = Math.min(maxCap, ratio);
                }


                // [NEW] Bond Skill Calculation
                if ((skill as any).isBondSkill) {
                    const bs = skill as BondSkill;
                    const playerChar = ('companions' in attacker) ? (attacker as Character) : character;
                    const comp = playerChar?.companions?.find(c => c.id === bs.companionId || c.name === bs.companionName) || 
                                 (!('companions' in attacker) && !('isMonster' in attacker) ? (attacker as Companion) : undefined);
                    
                    if (playerChar && comp) {
                        let playerDerived = atkDerived;
                        if (!('companions' in attacker)) {
                            const playerFinal = calculateFinalStats(playerChar).finalStats;
                            playerDerived = calculateDerivedStats(
                                playerFinal,
                                playerChar.statusEffects || [],
                                undefined, undefined, false,
                                playerChar.skills,
                                playerChar.equipment,
                                playerChar.shinryokuType,
                                undefined, undefined,
                                playerChar.base?.elementalDamageBoosts,
                                playerChar.base?.elementalResistanceBoosts,
                                playerChar.battlePosition,
                                playerChar.combatStyle
                            );
                        }
                        
                        let compDerived = atkDerived;
                        if ('companions' in attacker) {
                            const compFinal = calculateFinalStats(comp).finalStats;
                            compDerived = calculateDerivedStats(
                                compFinal,
                                comp.statusEffects || [],
                                undefined, undefined, false,
                                comp.skills,
                                comp.equipment,
                                comp.shinryokuType,
                                undefined, undefined,
                                comp.base?.elementalDamageBoosts,
                                comp.base?.elementalResistanceBoosts,
                                comp.battlePosition,
                                comp.combatStyle
                            );
                        }
                        
                        const pAtk = playerDerived.pAtk;
                        const mAtk = playerDerived.mAtk;
                        const cpAtk = compDerived.pAtk;
                        const cmAtk = compDerived.mAtk;
                        
                        const pStat = bs.playerSkillType === SkillType.PHYSICAL ? pAtk : mAtk;
                        const cStat = bs.companionSkillType === SkillType.PHYSICAL ? cpAtk : cmAtk;
                        
                        basePower = 1;
                        ratio = ((pStat || 0) + (cStat || 0)) * ((bs.powerRatio || 100) / 200);
                    }
                }
                
                let statusMult = 1.0;
                if (attacker.statusEffects?.some(e => e.name === "공포" || e.name === "소멸")) statusMult *= 0.8;

                const rawDamage = (basePower * statusMult * ratio + ctrlAmp) * cliffMult * finalMult * defRatio;
                damage = rawDamage * randomMult;
            }

        } else if (skill.type === SkillType.MAGIC) {
            const effectiveAtk = Math.max(1, atkDerived.mAtk);
            let targetDef = hasDefIgnore ? 0 : getEffectiveDefenseWithControl(defDerived.mDef, ctrl, Number(defFinal.ctrl) || 0).effectiveDef;
            
            // 특수 방어 관통 적용
            const armorPenPercent = (skill.finalEnhanceData?.armorPenetration || 0) || (() => {
                const match = skill.effectFormula?.match(/특수 방어 관통 \+(\d+)%/);
                return match ? parseInt(match[1]) : 0;
            })();
            if (armorPenPercent > 0 && targetDef > 0) {
                targetDef = Math.max(0, targetDef * (1 - armorPenPercent / 100));
            }

            // [분모 완충 공식] 마법 공격력 / (마법 공격력 + 마법 방어력) -> 마방 0이면 1.0(= powerRatio 그대로), 마방=마공이면 0.5
            const defRatio = hasDefIgnore ? 1.0 : Math.min(1.0, effectiveAtk / (effectiveAtk + targetDef));

            let basePower = atkDerived.mAtk; 
            const effectiveTier = ((skill as any).isBondSkill || skill.tier === ClassTier.BOND || (skill.tier as any) === '인연' || (skill.tier as any) === '인연스킬')
                ? ((skill as any).baseTier || (skill as any).minClassTier || ClassTier.FIRST)
                : skill.tier;
            const scaleBonus = (skill.finalEnhanceData?.levelScaleBonus || 0) || (() => {
                const match = skill.effectFormula?.match(/계수 한계 돌파 \+(\d+)%/);
                return match ? parseInt(match[1]) : 0;
            })();
            const baseScale = (effectiveTier ? (ATTACK_SCALING[effectiveTier] || 1.0) : 1.0) + scaleBonus;
            const scale = isAttackSkillWithBuff(skill) ? (baseScale * 0.5) : baseScale;
            let ratio = ((skill.powerRatio || 100) + ((skill.level || 1) * scale)) / 100;

            // [NEW] 몬스터 및 보스 스킬 데미지 계수 리밸런싱 (마법)
            const isMonsterAttacker = ('isMonster' in attacker) || ('specialLoot' in attacker) || ('title' in attacker) || (!('companions' in attacker) && !('job' in attacker));
            if (isMonsterAttacker && !(skill as any).isBondSkill) {
                const isSeasonMonster = isMythicSeasonalBoss(attacker);
                const isBossMonster = isSeasonMonster || Boolean((attacker as any).isBoss || (attacker as any).isBossMonster || (attacker as any).bossData || ('specialLoot' in attacker) || ('title' in attacker && (attacker as any).title) || (attacker.name && String(attacker.name).includes('[BOSS]')));
                const isAoeSkill = skill.targetType === 'aoe' || (skill as any).isAoe || Boolean(skill.description?.includes('전체') || skill.description?.includes('모든 적'));

                let maxCap = 1.8;
                if (isSeasonMonster) {
                    maxCap = isAoeSkill ? 2.0 : 3.0; // 시즌 몬스터: 최고 단일기 300 (3.0), AOE 기술 200 (2.0)
                } else if (isBossMonster) {
                    maxCap = isAoeSkill ? 1.5 : 2.5; // 보스 몬스터: 평타 대비 최고 단일기 250 (2.5), AOE 기술 150 (1.5)
                } else {
                    maxCap = isAoeSkill ? 1.0 : 1.8; // 일반 몬스터: 평타 대비 최고 단일기 180 (1.8), AOE 기술 100 (1.0)
                }

                ratio = Math.min(maxCap, ratio);
            }

            // [NEW] Bond Skill Calculation
            if ((skill as any).isBondSkill) {
                const bs = skill as BondSkill;
                const playerChar = ('companions' in attacker) ? (attacker as Character) : character;
                const comp = playerChar?.companions?.find(c => c.id === bs.companionId || c.name === bs.companionName) || 
                             (!('companions' in attacker) && !('isMonster' in attacker) ? (attacker as Companion) : undefined);
                
                if (playerChar && comp) {
                    let playerDerived = atkDerived;
                    if (!('companions' in attacker)) {
                        const playerFinal = calculateFinalStats(playerChar).finalStats;
                        playerDerived = calculateDerivedStats(
                            playerFinal,
                            playerChar.statusEffects || [],
                            undefined, undefined, false,
                            playerChar.skills,
                            playerChar.equipment,
                            playerChar.shinryokuType,
                            undefined, undefined,
                            playerChar.base?.elementalDamageBoosts,
                            playerChar.base?.elementalResistanceBoosts,
                            playerChar.battlePosition,
                            playerChar.combatStyle
                        );
                    }
                    
                    let compDerived = atkDerived;
                    if ('companions' in attacker) {
                        const compFinal = calculateFinalStats(comp).finalStats;
                        compDerived = calculateDerivedStats(
                            compFinal,
                            comp.statusEffects || [],
                            undefined, undefined, false,
                            comp.skills,
                            comp.equipment,
                            comp.shinryokuType,
                            undefined, undefined,
                            comp.base?.elementalDamageBoosts,
                            comp.base?.elementalResistanceBoosts,
                            comp.battlePosition,
                            comp.combatStyle
                        );
                    }
                    
                    const pAtk = playerDerived.pAtk;
                    const mAtk = playerDerived.mAtk;
                    const cpAtk = compDerived.pAtk;
                    const cmAtk = compDerived.mAtk;
                    
                    const pStat = bs.playerSkillType === SkillType.PHYSICAL ? pAtk : mAtk;
                    const cStat = bs.companionSkillType === SkillType.PHYSICAL ? cpAtk : cmAtk;
                    
                    basePower = 1;
                    ratio = ((pStat || 0) + (cStat || 0)) * ((bs.powerRatio || 100) / 200);
                }
            }

            const rawDamage = (basePower * ratio + ctrlAmp) * cliffMult * finalMult * defRatio;
            damage = rawDamage * randomMult;
        } else {
            damage = 0;
        }

        // [신력 특수 패시브 추가 피해: 스킬 이름이 아닌 effectFormula(적용 공식) 코드를 바탕으로 정확히 인식]
        if (atkSkills && (!skill || skill.type === SkillType.PHYSICAL || skill.type === SkillType.MAGIC)) {
            atkSkills.forEach(s => {
                if (s.type === SkillType.PASSIVE || (s.type as any) === '패시브') {
                    const level = s.level || 1;
                    const formula = s.effectFormula || "";
                    
                    if (formula.includes('ELEC_THUNDER')) {
                        const ratio = 0.20 + (level * 0.01);
                        const extraDmgVal = (atkDerived.pAtk + (atkFinal.agi || 0)) * ratio;
                        const finalExtra = Math.max(1, Math.floor(extraDmgVal));
                        additionalDamage.push({
                            damage: finalExtra,
                            log: `[시스템 ${target.name} HP -${finalExtra} / 패시브 스킬 ${s.name} 낙뢰효과 추가피해]`
                        });
                    }

                    if (formula.includes('EARTH_QUAKE')) {
                        const ratio = 0.20 + (level * 0.01);
                        const extraDmgVal = ((atkFinal.def || 0) + (atkFinal.str || 0)) * ratio;
                        const finalExtra = Math.max(1, Math.floor(extraDmgVal));
                        additionalDamage.push({
                            damage: finalExtra,
                            log: `[시스템 ${target.name} HP -${finalExtra} / 패시브 스킬 ${s.name} 지진효과 추가피해]`
                        });
                    }

                    if (formula.includes('WIND_GUST')) {
                        const ratio = 0.20 + (level * 0.01);
                        const extraDmgVal = ((atkFinal.agi || 0) + (atkFinal.ctrl || 0)) * ratio;
                        const finalExtra = Math.max(1, Math.floor(extraDmgVal));
                        additionalDamage.push({
                            damage: finalExtra,
                            log: `[시스템 ${target.name} HP -${finalExtra} / 패시브 스킬 ${s.name} 돌풍효과 추가피해]`
                        });
                    }

                    if (formula.includes('DARK_ABSORB')) {
                        const ratio = 0.20 + (level * 0.01);
                        const extraDmgVal = ((atkFinal.int || 0) + (atkFinal.ctrl || 0)) * ratio;
                        const finalExtra = Math.max(1, Math.floor(extraDmgVal));
                        additionalDamage.push({
                            damage: finalExtra,
                            log: `[시스템 ${target.name} HP -${finalExtra} / 패시브 스킬 ${s.name} 흡수효과 피해]`
                        });
                        additionalDamage.push({
                            damage: 0,
                            log: `[시스템 ${attacker.name} HP +${finalExtra} / 패시브 스킬 ${s.name} 흡수효과 흡수]`
                        });
                    }

                    if (formula.includes('WATER_WAVE')) {
                        const ratio = 0.20 + (level * 0.01);
                        const extraDmgVal = ((atkFinal.wis || 0) + (atkFinal.int || 0)) * ratio;
                        const finalExtra = Math.max(1, Math.floor(extraDmgVal));
                        additionalDamage.push({
                            damage: finalExtra,
                            log: `[시스템 ${target.name} HP -${finalExtra} / 패시브 스킬 ${s.name} 파도효과 추가피해]`
                        });
                    }
                }
            });
        }

        const isDamagingAttack = !skill || skill.type === SkillType.PHYSICAL || skill.type === SkillType.MAGIC;
        if (isDamagingAttack) {
            damage = Math.max(1, Math.floor(damage));
        } else {
            damage = 0;
        }
        
        if (isNaN(damage) || !isFinite(damage)) {
            damage = isDamagingAttack ? Math.max(1, Math.floor(atkDerived?.pAtk || 1)) : 0;
        }
   // [MODIFIED] 방어 태세 감쇄 효과 적용 로직 추가
        if (target.statusEffects?.some(e => e.name === "방어 태세")) {
            damage = Math.floor(damage * 0.5);
        }
        if (target.statusEffects?.some((e: any) => e.name === "신력 브레이크")) {
            damage = Math.floor(damage * 1.5);
        }
        // 탱커 역할의 받는 피해 감소 (방어력 곡선만으로는 약해서 따로 보강)
        if (damage > 0) {
            damage = Math.floor(damage * getTankDamageTakenMultiplier(target));
        }
        if (isDamagingAttack) {
            damage = Math.max(1, Math.floor(damage));
        }
        return { damage: Math.floor(damage), isCrit, isMiss: false, affinityEffect, additionalDamage, attackerMythicOptions: atkDerived.mythicOptions, targetMythicOptions: defDerived.mythicOptions };
    } catch (e) {
        console.error("Damage Calculation Error:", e);
        return { damage: 0, isCrit: false, isMiss: false, affinityEffect: "", additionalDamage: [], attackerMythicOptions: [], targetMythicOptions: [] };
    }
};
