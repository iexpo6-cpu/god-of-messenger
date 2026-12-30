/**
 * 전투 스타일 보너스·배정·해금 조건·전투 스킬 목록·처치 진행도.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { CombatStyle, Character, BattleRole, BattlePosition, Companion, Skill, ClassTier, Enemy } from '../types';
import { COMBAT_STYLE_CONFIG, COMBAT_STYLE_TIER_REQUIREMENTS } from '../constants';
import { getCombatStyleBonusPercent, hasCombatStyleSpecialtyEquipped } from './weaponRequirements';
import { getCombatStyleSkillSet } from '../combatStyleSkills';

export const getCombatStyleBonusDetails = (combatStyle: CombatStyle): { bonusTextList: string[], fullDesc: string } => {
    const styleInfo = COMBAT_STYLE_CONFIG[combatStyle];
    if (!styleInfo) return { bonusTextList: ['기본 공격력/마법력 +10%'], fullDesc: '특화 무기 장착 시 기본 공격력/마법력 +10%' };

    const tier = styleInfo.tier || 1;
    const baseAtkBonus = getCombatStyleBonusPercent(tier);
    const bonusTextList: string[] = [`특화 무기 장착 시 기본 공격력/마법력 +${baseAtkBonus}%`];

    const b = styleInfo.bonuses || {};
    let addedCustomBonus = false;

    if (b.pAtk) { bonusTextList.push(`물리공격력 +${Math.round(b.pAtk * 100)}%`); addedCustomBonus = true; }
    if (b.mAtk) { bonusTextList.push(`마법공격력 +${Math.round(b.mAtk * 100)}%`); addedCustomBonus = true; }
    if (b.pDef) { bonusTextList.push(`물리방어력 +${Math.round(b.pDef * 100)}%`); addedCustomBonus = true; }
    if (b.mDef) { bonusTextList.push(`마법방어력 +${Math.round(b.mDef * 100)}%`); addedCustomBonus = true; }
    if (b.agi) { bonusTextList.push(`민첩성 +${Math.round(b.agi * 100)}%`); addedCustomBonus = true; }
    if (b.crit !== undefined) {
        const critVal = b.crit >= 1 ? b.crit : Math.round(b.crit * 100);
        bonusTextList.push(`치명타 확률 +${critVal}%`);
        addedCustomBonus = true;
    }
    if (b.critDmg !== undefined) {
        const critDmgVal = b.critDmg >= 1 ? b.critDmg : Math.round(b.critDmg * 100);
        bonusTextList.push(`치명타 피해량 +${critDmgVal}%`);
        addedCustomBonus = true;
    }
    if (b.critDmgResist !== undefined) {
        const resistVal = b.critDmgResist >= 1 ? b.critDmgResist : Math.round(b.critDmgResist * 100);
        bonusTextList.push(`치명타 피해 감소 +${resistVal}%`);
        addedCustomBonus = true;
    }
    if (b.eva !== undefined) {
        const evaVal = b.eva >= 1 ? b.eva : Math.round(b.eva * 100);
        bonusTextList.push(`회피율 +${evaVal}%`);
        addedCustomBonus = true;
    }
    if (b.acc !== undefined) {
        const accVal = b.acc >= 1 ? b.acc : Math.round(b.acc * 100);
        bonusTextList.push(`명중률 +${accVal}%`);
        addedCustomBonus = true;
    }
    if (b.mAcc !== undefined) {
        const mAccVal = b.mAcc >= 1 ? b.mAcc : Math.round(b.mAcc * 100);
        bonusTextList.push(`마법 명중률 +${mAccVal}%`);
        addedCustomBonus = true;
    }
    if (b.mEva !== undefined) {
        const mEvaVal = b.mEva >= 1 ? b.mEva : Math.round(b.mEva * 100);
        bonusTextList.push(`마법 회피율 +${mEvaVal}%`);
        addedCustomBonus = true;
    }
    if (b.resist !== undefined) {
        const resVal = b.resist >= 1 ? b.resist : Math.round(b.resist * 100);
        bonusTextList.push(`상태이상 저항 +${resVal}%`);
        addedCustomBonus = true;
    }
    if (b.maxHp) { bonusTextList.push(`최대 생명력 +${Math.round(b.maxHp * 100)}%`); addedCustomBonus = true; }
    if (b.maxMp) { bonusTextList.push(`최대 마나 +${Math.round(b.maxMp * 100)}%`); addedCustomBonus = true; }
    if (b.shinryoku_atk) { bonusTextList.push(`신력계통 속성 피해 +${Math.round(b.shinryoku_atk * 100)}%`); addedCustomBonus = true; }
    if (b.shinryoku_res) { bonusTextList.push(`신력계통 속성 저항 +${Math.round(b.shinryoku_res * 100)}%`); addedCustomBonus = true; }

    Object.keys(b).forEach(k => {
        if (k.startsWith('atk_')) {
            const elemName = k.replace('atk_', '');
            const val = b[k] >= 1 ? b[k] : Math.round(b[k] * 100);
            bonusTextList.push(`${elemName} 속성 피해 +${val}%`);
            addedCustomBonus = true;
        } else if (k.startsWith('res_')) {
            const elemName = k.replace('res_', '');
            const val = b[k] >= 1 ? b[k] : Math.round(b[k] * 100);
            bonusTextList.push(`${elemName} 속성 저항 +${val}%`);
            addedCustomBonus = true;
        }
    });

    return {
        bonusTextList,
        fullDesc: bonusTextList.join(', ')
    };
};

export const assignRandomCombatStyle = (companion: any, forceAssign: boolean = false, isNewRecruit: boolean = false): any => {
    if (!companion) return companion;
    if (!companion.level) companion.level = 1;

    // 레벨 30 이하인 캐릭터는 전투 계열을 가지지 않음
    if (companion.level <= 30) {
        // 훈련소에서 배운 계열(해금 목록에 있는 것)은 지우지 않는다
        if (!(companion.combatStyle && companion.unlockedCombatStyles?.includes(companion.combatStyle))) {
            companion.combatStyle = undefined;
        }
        if (!companion.weaponMastery) companion.weaponMastery = {};
        return companion;
    }

    // 이미 전투 계열이 명시되어 있는 동료인 경우, 계열을 임의로 변경하지 않고 기존 전투 계열을 유훈 보존
    if (companion.combatStyle && COMBAT_STYLE_CONFIG[companion.combatStyle as CombatStyle]) {
        if (!companion.weaponMastery) companion.weaponMastery = {};

        // [중요] 기존 동료는 레벨에 맞추어 무기 숙련도가 자동 조정되지 않음!
        // 오직 신규 생성/영입 시점(isNewRecruit === true)에만 레벨에 맞춘 초기 숙련도 설정
        // 단, 기존 무기 숙련도 데이터가 이미 존재하고 양의 값(> 0)을 가진 경우에는 보정하지 않음
        const hasExistingMastery = companion.weaponMastery && Object.values(companion.weaponMastery).some((m: any) => m && m.level > 0);
        if (isNewRecruit && !hasExistingMastery) {
            const styleConfig = COMBAT_STYLE_CONFIG[companion.combatStyle as CombatStyle];
            const level = companion.level;
            let targetTier = 1;
            if (level <= 100) targetTier = 1;
            else if (level <= 300) targetTier = 2;
            else if (level <= 500) targetTier = 3;
            else targetTier = 4;

            let targetMasteryLevel = 10;
            if (targetTier === 1) targetMasteryLevel = 10 + Math.floor(Math.min(1, Math.max(0, (level - 1) / 99)) * 19);
            else if (targetTier === 2) targetMasteryLevel = 30 + Math.floor(Math.min(1, Math.max(0, (level - 101) / 199)) * 29);
            else if (targetTier === 3) targetMasteryLevel = 60 + Math.floor(Math.min(1, Math.max(0, (level - 301) / 199)) * 39);
            else targetMasteryLevel = 100;

            if (styleConfig && styleConfig.weapons && Array.isArray(styleConfig.weapons)) {
                styleConfig.weapons.forEach((weaponStr: string) => {
                    const currentVal = companion.weaponMastery[weaponStr]?.level || 0;
                    if (currentVal < targetMasteryLevel) {
                        companion.weaponMastery[weaponStr] = {
                            level: targetMasteryLevel,
                            currentExp: 0
                        };
                    }
                });
            }
        }
        return companion;
    }

    // 전투 계열이 존재하지 않는 동료는 자동으로 전투 계열을 지정하지 않음 (forceAssign이 true일 때만 지정)
    if (!companion.combatStyle && !forceAssign) {
        if (!companion.weaponMastery) companion.weaponMastery = {};
        return companion;
    }

    const level = companion.level;
    let targetTier = 1;
    if (level <= 100) targetTier = 1;
    else if (level <= 300) targetTier = 2;
    else if (level <= 500) targetTier = 3;
    else targetTier = 4;

    let matchingStyles = Object.values(COMBAT_STYLE_CONFIG).filter(s => s.tier === targetTier);
    if (matchingStyles.length === 0) {
        matchingStyles = Object.values(COMBAT_STYLE_CONFIG).filter(s => s.tier === 1);
    }
    const styleConfig = matchingStyles[Math.floor(Math.random() * matchingStyles.length)] || COMBAT_STYLE_CONFIG[CombatStyle.SWORDSMAN];
    companion.combatStyle = styleConfig.style;

    if (!companion.weaponMastery) {
        companion.weaponMastery = {};
    }

    // 신규 생성/영입 시점에만 초기 무기 숙련도 설정
    // 단, 기존 무기 숙련도 데이터가 이미 존재하고 양의 값(> 0)을 가진 경우에는 보정하지 않음
    const hasExistingMastery = companion.weaponMastery && Object.values(companion.weaponMastery).some((m: any) => m && m.level > 0);
    if (isNewRecruit && !hasExistingMastery) {
        let targetMasteryLevel = 10;
        if (targetTier === 1) targetMasteryLevel = 10 + Math.floor(Math.min(1, Math.max(0, (level - 1) / 99)) * 19);
        else if (targetTier === 2) targetMasteryLevel = 30 + Math.floor(Math.min(1, Math.max(0, (level - 101) / 199)) * 29);
        else if (targetTier === 3) targetMasteryLevel = 60 + Math.floor(Math.min(1, Math.max(0, (level - 301) / 199)) * 39);
        else targetMasteryLevel = 100;

        if (styleConfig && styleConfig.weapons && Array.isArray(styleConfig.weapons)) {
            styleConfig.weapons.forEach((weaponStr: string) => {
                const currentVal = companion.weaponMastery[weaponStr]?.level || 0;
                if (currentVal < targetMasteryLevel) {
                    companion.weaponMastery[weaponStr] = {
                        level: targetMasteryLevel,
                        currentExp: 0
                    };
                }
            });
        }
    }

    return companion;
};

// [NEW] 파티에 새로운 동료가 합류할 때 비어있는 진형(BattlePosition)을 자동 탐색하여 할당하는 함수
export const findAvailableBattlePosition = (character: Character, preferredRole?: BattleRole): BattlePosition => {
    const occupied = new Set<string>();
    
    // 플레이어의 위치 등록
    const playerPos = character.battlePosition || { row: 1, col: 1 };
    occupied.add(`${playerPos.row}-${playerPos.col}`);

    // 기존 파티원 동료들의 위치 등록
    (character.companions || []).forEach(c => {
        if (c.battlePosition) {
            occupied.add(`${c.battlePosition.row}-${c.battlePosition.col}`);
        }
    });

    // 역할에 따른 선호 순서 정의
    // TANKER: 전열(0) -> 중열(1) -> 후열(2)
    // DEALER / NONE: 중열(1) -> 전열(0) -> 후열(2)
    // SUPPORTER: 후열(2) -> 중열(1) -> 전열(0)
    let rowOrder = [1, 0, 2];
    if (preferredRole === BattleRole.TANKER) {
        rowOrder = [0, 1, 2];
    } else if (preferredRole === BattleRole.SUPPORTER) {
        rowOrder = [2, 1, 0];
    }

    const colOrder = [1, 0, 2]; // 중앙 열(1) 우선, 그 다음 좌(0), 우(2)

    for (const r of rowOrder) {
        for (const c of colOrder) {
            if (!occupied.has(`${r}-${c}`)) {
                return { row: r, col: c };
            }
        }
    }

    // 모든 자리가 찼을 경우 기본값 반환
    return { row: 1, col: 1 };
};

// [NEW] 캐릭터/동료의 해금된 전투 계열 목록 계산
export const getUnlockedCombatStylesList = (entity: Character | Companion): CombatStyle[] => {
    if (!entity) return [];
    const list = new Set<CombatStyle>(entity.unlockedCombatStyles || []);
    if (entity.combatStyle) {
        list.add(entity.combatStyle);
        // 장착 중인 계열의 상위/루트 계열들도 자동 해금으로 인정
        let cur = COMBAT_STYLE_CONFIG[entity.combatStyle];
        while (cur && cur.parentStyle) {
            list.add(cur.parentStyle);
            cur = COMBAT_STYLE_CONFIG[cur.parentStyle];
        }
        if (cur && cur.rootStyle) {
            list.add(cur.rootStyle);
        }
    }
    return Array.from(list);
};

// [NEW] 엔티티가 현재 장착한 전투 계열의 고유 액티브 스킬 객체 생성/조회
export const getCombatStyleActiveSkill = (entity: Character | Companion): Skill | null => {
    if (!entity || !entity.combatStyle) return null;
    const style = entity.combatStyle;
    const tier = COMBAT_STYLE_CONFIG[style]?.tier || 1;
    const skillSet = getCombatStyleSkillSet(style, tier);
    if (!skillSet || !skillSet.equippedActive) return null;

    const active = skillSet.equippedActive;
    return {
        id: `combat_style_${style}`,
        name: active.name,
        description: active.description,
        tier: active.tier,
        type: active.type,
        targetType: active.targetType,
        mpCost: active.mpCost,
        baseMpCost: active.mpCost,
        level: Math.max(1, Math.min(10, Math.floor((entity.level || 1) / 10))),
        maxLevel: 10,
        currentMastery: 100,
        effectFormula: active.effectFormula || 'STYLE_ACTIVE',
        powerRatio: active.powerRatio,
        isCombatStyleSkill: true,
        combatStyleSource: style,
        icon: active.icon || 'Sword',
        shinryokuType: active.shinryokuType
    };
};

// [NEW] 기본 스킬 + 전투 계열 전용 액티브 스킬을 포함한 총 사용 가능 스킬 목록
export const getEntityAllCombatSkills = (entity: Character | Companion, additionalSkills: Skill[] = []): Skill[] => {
    const baseSkills = [...(entity.skills || [])];
    const styleSkill = getCombatStyleActiveSkill(entity);
    if (styleSkill && !baseSkills.some(s => s.name === styleSkill.name)) {
        baseSkills.push(styleSkill);
    }
    return [...baseSkills, ...additionalSkills];
};

// 스킬의 신력 속성 반환 헬퍼 함수
export const getSkillElement = (skill: Skill | null | undefined, fallback?: string): string => {
    if (!skill) return fallback || '무속성';
    return skill.shinryokuType || fallback || '무속성';
};

// 스킬 전투 위력(강도) 수치 계산기 (자동 전투 시 최강 스킬 우선 선별용)
export const getSkillCombatPower = (skill: Skill): number => {
    if (!skill) return 0;
    
    // 1. 클래스 티어 가중치
    let tierScore = 0;
    switch (skill.tier) {
        case ClassTier.BOND:
            tierScore = 800;
            break;
        case ClassTier.FINAL:
            tierScore = 600;
            break;
        case ClassTier.LAST:
            tierScore = 450;
            break;
        case ClassTier.SECOND:
            tierScore = 300;
            break;
        case ClassTier.FIRST:
            tierScore = 150;
            break;
        default:
            tierScore = 50;
            break;
    }

    // 2. 위력 계수 (powerRatio: 120~300% 또는 1.2~3.0)
    let ratio = skill.powerRatio || 0;
    if (ratio > 0 && ratio < 10) {
        ratio = ratio * 100;
    }

    // 3. effectFormula 파싱 (STR*2.5, INT*3.0 등)
    let formulaScore = 0;
    if (skill.effectFormula) {
        const matches = skill.effectFormula.match(/[\*\^]\s*([\d\.]+)/g);
        if (matches) {
            matches.forEach(m => {
                const num = parseFloat(m.replace(/[\*\^\s]/g, ''));
                if (!isNaN(num)) {
                    formulaScore = Math.max(formulaScore, num * 100);
                }
            });
        }
    }

    // 4. 광역 스킬 가중치
    const aoeBonus = skill.targetType === 'aoe' ? 50 : 0;

    // 5. MP 소모량 가중치
    const mpWeight = (skill.mpCost || 0) * 2;

    // 6. 스킬 레벨 및 숙련도
    const levelWeight = (skill.level || 1) * 5 + (skill.currentMastery || 0) * 0.05;

    return Math.max(ratio, formulaScore) * 2 + tierScore + mpWeight + aoeBonus + levelWeight;
};

export interface CombatStyleStatusResult {
    style: CombatStyle;
    config: typeof COMBAT_STYLE_CONFIG[CombatStyle];
    isUnlocked: boolean;
    isCurrent: boolean;
    isTarget: boolean;
    meetsLevel: boolean;
    meetsMastery: boolean;
    meetsParent: boolean;
    meetsAllPrerequisites: boolean;
    currentExp: number;
    reqExp: number;
    currentKills: number;
    reqKills: number;
    currentBossKills: number;
    reqBossKills: number;
    isProgressComplete: boolean;
    canPromote: boolean;
    progressPercent: number;
}

// [NEW] 전투 계열 전직/수련 가능 상태 판별기
export const getCombatStyleUnlockStatus = (entity: Character | Companion, targetStyle: CombatStyle): CombatStyleStatusResult => {
    const config = COMBAT_STYLE_CONFIG[targetStyle] || COMBAT_STYLE_CONFIG[CombatStyle.SWORDSMAN];
    const unlockedList = getUnlockedCombatStylesList(entity);
    const isUnlocked = unlockedList.includes(targetStyle);
    const isCurrent = entity.combatStyle === targetStyle;
    const isTarget = entity.targetCombatStyle === targetStyle;

    const level = entity.level || 1;
    const minLevel = config.tier === 1 ? 1 : config.tier === 2 ? 100 : config.tier === 3 ? 300 : 500;
    const meetsLevel = level >= minLevel;

    // 무기 숙련도 검사
    const masteryObj = entity.weaponMastery || {};
    let maxSpecialtyMastery = 0;
    if (config.weapons && config.weapons.length > 0) {
        config.weapons.forEach(w => {
            const lv = masteryObj[w]?.level || 0;
            if (lv > maxSpecialtyMastery) maxSpecialtyMastery = lv;
        });
    }
    const meetsMastery = maxSpecialtyMastery >= config.minMastery;

    // 선행 직업 전직 이수 검사
    let meetsParent = false;
    if (config.tier === 1) {
        meetsParent = true;
    } else if (config.tier === 2) {
        meetsParent = unlockedList.includes(config.rootStyle) || (config.parentStyle ? unlockedList.includes(config.parentStyle) : false);
    } else {
        meetsParent = config.parentStyle ? unlockedList.includes(config.parentStyle) : unlockedList.includes(config.rootStyle);
    }

    const meetsAllPrerequisites = meetsLevel && meetsMastery && meetsParent;

    const tierReq = COMBAT_STYLE_TIER_REQUIREMENTS[config.tier] || COMBAT_STYLE_TIER_REQUIREMENTS[1];
    const progressData = (entity.combatStyleProgress && entity.combatStyleProgress[targetStyle]) || { exp: 0, monsterKills: 0, bossKills: 0 };

    const currentExp = progressData.exp || 0;
    const reqExp = tierReq.reqExp;
    const currentKills = progressData.monsterKills || 0;
    const reqKills = tierReq.reqKills;
    const currentBossKills = progressData.bossKills || 0;
    const reqBossKills = tierReq.reqBossKills;

    const expRatio = Math.min(1, currentExp / reqExp);
    const killRatio = Math.min(1, currentKills / reqKills);
    const bossRatio = reqBossKills > 0 ? Math.min(1, currentBossKills / reqBossKills) : 1;

    const progressPercent = Math.floor(((expRatio + killRatio + bossRatio) / (reqBossKills > 0 ? 3 : 2)) * 100);
    const isProgressComplete = currentExp >= reqExp && currentKills >= reqKills && currentBossKills >= reqBossKills;
    const canPromote = meetsAllPrerequisites && isProgressComplete && !isUnlocked;

    return {
        style: targetStyle,
        config,
        isUnlocked,
        isCurrent,
        isTarget,
        meetsLevel,
        meetsMastery,
        meetsParent,
        meetsAllPrerequisites,
        currentExp,
        reqExp,
        currentKills,
        reqKills,
        currentBossKills,
        reqBossKills,
        isProgressComplete,
        canPromote,
        progressPercent
    };
};

// [NEW] 전투 승리/적 처치 시 전투 계열 수련 경험치 및 처치 퀘스트 누적
export const processCombatStyleKillProgress = (
    entity: Character | Companion,
    enemy: Enemy,
    styleExp: number
): { entity: Character | Companion; promotedStyle?: CombatStyle; justCompleted?: boolean } => {
    if (!entity || !entity.targetCombatStyle) return { entity };
    const target = entity.targetCombatStyle;
    
    // 수련 대상 전투 계열의 특화 무기를 착용해야만 수련 경험치 및 처치수가 누적됨
    if (!hasCombatStyleSpecialtyEquipped(target, entity.equipment)) {
        return { entity };
    }

    const config = COMBAT_STYLE_CONFIG[target];
    if (!config) return { entity };

    const tierReq = COMBAT_STYLE_TIER_REQUIREMENTS[config.tier] || COMBAT_STYLE_TIER_REQUIREMENTS[1];
    const enemyLevel = enemy.level || 1;
    const isBoss = enemy.isBoss === true || /\[BOSS\]|\[WANTED\]|\[정예\]|\[침략군\]|\[사자\]|\[군주\]|\[사신\]|\[신\]/i.test(enemy.name);

    if (!entity.combatStyleProgress) {
        entity.combatStyleProgress = {};
    }
    const cur = entity.combatStyleProgress[target] || { exp: 0, monsterKills: 0, bossKills: 0 };
    
    // 수련 EXP 누적
    const newExp = cur.exp + styleExp;
    
    // 몬스터 처치 레벨 조건 충족 시 카운트
    let newKills = cur.monsterKills;
    if (enemyLevel >= tierReq.minMonsterLevel) {
        newKills += 1;
    }
    
    // 보스 처치 수 카운트
    let newBossKills = cur.bossKills;
    if (isBoss) {
        newBossKills += 1;
    }

    const wasComplete = cur.exp >= tierReq.reqExp && cur.monsterKills >= tierReq.reqKills && cur.bossKills >= tierReq.reqBossKills;
    const isNowComplete = newExp >= tierReq.reqExp && newKills >= tierReq.reqKills && newBossKills >= tierReq.reqBossKills;

    entity.combatStyleProgress[target] = {
        exp: newExp,
        monsterKills: newKills,
        bossKills: newBossKills
    };

    return {
        entity,
        promotedStyle: isNowComplete ? target : undefined,
        justCompleted: !wasComplete && isNowComplete
    };
};
