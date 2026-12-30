/**
 * BG3 무격자 전장 스킬 범위(TargetRadius / Cone / Square / Target) 및
 * 클래스 티어 상한 · PowerRatio 트레이드오프 · 무기별 일반공격 범위 서비스
 */

import { Character, ClassTier, Companion, Enemy, Skill, SkillType, SkillZoneConfig, SkillZoneType, WeaponType } from '../types';
import { getWeaponTypeFromItem } from '../utils';

export interface TierZoneCap {
    minTargetRadius: number;
    maxTargetRadius: number;
    minConeLength: number;
    maxConeLength: number;
    minConeAngle: number;
    maxConeAngle: number;
    minSquareWidth: number;
    maxSquareWidth: number;
    minSquareLength: number;
    maxSquareLength: number;
    minAreaRadius: number;
    maxAreaRadius: number;
    /** 스킬 강화 1회당 순수 범위 증가량 */
    enhanceStepMeters: number;
    enhanceStepAngle: number;
}

export const SKILL_ZONE_TIER_CAPS: Record<string, TierZoneCap> = {
    [ClassTier.NONE]: {
        minTargetRadius: 1, maxTargetRadius: 6,
        minConeLength: 2, maxConeLength: 5,
        minConeAngle: 30, maxConeAngle: 60,
        minSquareWidth: 2, maxSquareWidth: 5,
        minSquareLength: 2, maxSquareLength: 6,
        minAreaRadius: 1.5, maxAreaRadius: 3.5,
        enhanceStepMeters: 1, enhanceStepAngle: 10
    },
    [ClassTier.FIRST]: {
        minTargetRadius: 1, maxTargetRadius: 6,
        minConeLength: 2, maxConeLength: 5,
        minConeAngle: 30, maxConeAngle: 60,
        minSquareWidth: 2, maxSquareWidth: 5,
        minSquareLength: 2, maxSquareLength: 6,
        minAreaRadius: 1.5, maxAreaRadius: 3.5,
        enhanceStepMeters: 1, enhanceStepAngle: 10
    },
    [ClassTier.SECOND]: {
        minTargetRadius: 1, maxTargetRadius: 9,
        minConeLength: 2, maxConeLength: 8,
        minConeAngle: 30, maxConeAngle: 90,
        minSquareWidth: 2, maxSquareWidth: 7,
        minSquareLength: 2, maxSquareLength: 9,
        minAreaRadius: 1.5, maxAreaRadius: 5,
        enhanceStepMeters: 1, enhanceStepAngle: 10
    },
    [ClassTier.LAST]: {
        minTargetRadius: 1, maxTargetRadius: 14,
        minConeLength: 2, maxConeLength: 12,
        minConeAngle: 30, maxConeAngle: 120,
        minSquareWidth: 2, maxSquareWidth: 10,
        minSquareLength: 2, maxSquareLength: 13,
        minAreaRadius: 1.5, maxAreaRadius: 7,
        enhanceStepMeters: 1, enhanceStepAngle: 10
    },
    [ClassTier.FINAL]: {
        minTargetRadius: 1, maxTargetRadius: 20,
        minConeLength: 2, maxConeLength: 16,
        minConeAngle: 30, maxConeAngle: 150,
        minSquareWidth: 2, maxSquareWidth: 13,
        minSquareLength: 2, maxSquareLength: 18,
        minAreaRadius: 1.5, maxAreaRadius: 10,
        enhanceStepMeters: 1, enhanceStepAngle: 10
    }
};

export const normalizeSkillTierKey = (tier?: ClassTier | string): string => {
    const t = String(tier || '');
    if (t === ClassTier.FINAL || t.includes('파이널') || t.toUpperCase() === 'FINAL') return ClassTier.FINAL;
    if (t === ClassTier.LAST || t.includes('라스트') || t.toUpperCase() === 'LAST') return ClassTier.LAST;
    if (t === ClassTier.SECOND || t.includes('세컨드') || t.toUpperCase() === 'SECOND') return ClassTier.SECOND;
    if (t === ClassTier.FIRST || t.includes('퍼스트') || t.toUpperCase() === 'FIRST') return ClassTier.FIRST;
    return ClassTier.NONE;
};

export const getZoneCapsForTier = (tier?: ClassTier | string): TierZoneCap => {
    const key = normalizeSkillTierKey(tier);
    return SKILL_ZONE_TIER_CAPS[key] || SKILL_ZONE_TIER_CAPS[ClassTier.FIRST];
};

export const TELEPORT_RANGE_BY_TIER: Record<string, number> = {
    [ClassTier.NONE]: 4,
    [ClassTier.FIRST]: 6,
    [ClassTier.SECOND]: 14,
    [ClassTier.LAST]: 20,
    [ClassTier.FINAL]: 30
};

/** 퍼스트 클래스 이하의 '텔레포트' 스킬은 순간이동이 아니라 달려서 옮기는 '이동' 스킬이다 */
export const isDashMoveTier = (tier?: ClassTier | string): boolean => {
    const key = normalizeSkillTierKey(tier);
    return key === ClassTier.FIRST || key === ClassTier.NONE;
};

export const isMoveSkill = (skill: Skill): boolean => skill.type === SkillType.TELEPORT && isDashMoveTier(skill.tier);

/** 순간이동하며 때리는 공격은 라스트 클래스부터 (그 아래는 돌진 공격으로 처리) */
export const canTeleportAttack = (tier?: ClassTier | string): boolean => {
    const key = normalizeSkillTierKey(tier);
    return key === ClassTier.LAST || key === ClassTier.FINAL;
};

/** 이동 → 텔레포트 → 텔레포트 공격 순서로만 배운다. 먼저 배울 게 있으면 안내 문구를 돌려준다 */
export const getMoveSkillRequirement = (
    skills: Skill[] | undefined,
    draft: { type?: SkillType; tier?: ClassTier | string; movementMode?: string }
): string | null => {
    const owned = skills || [];
    if (draft.type === SkillType.TELEPORT) {
        if (isDashMoveTier(draft.tier) || owned.some(s => s.type === SkillType.TELEPORT)) return null;
        return '텔레포트 스킬은 이동 스킬을 먼저 배워야 합니다. (퍼스트 클래스 탭에서 배울 수 있습니다)';
    }
    const isAttack = draft.type === SkillType.PHYSICAL || draft.type === SkillType.MAGIC;
    if (!isAttack || draft.movementMode !== 'teleport') return null;
    if (owned.some(s => s.type === SkillType.TELEPORT && !isMoveSkill(s))) return null;
    return '텔레포트 공격은 텔레포트 스킬을 먼저 배워야 합니다. (세컨드 클래스 이상)';
};

export const getTeleportRangeByTier =  (tier?: ClassTier | string): number => {
    const key = normalizeSkillTierKey(tier);
    return TELEPORT_RANGE_BY_TIER[key] ?? 6;
};

export const getEffectiveTeleportRange = (skill: Skill): number => {
    const baseRange = skill.zoneConfig?.targetRadius || getTeleportRangeByTier(skill.tier);
    const lv = Math.max(1, skill.level || 1);
    const tierKey = normalizeSkillTierKey(skill.tier);
    let levelSteps = 0;
    if (tierKey === ClassTier.FINAL) levelSteps = lv;
    else if (tierKey === ClassTier.LAST) levelSteps = Math.floor(lv / 2);
    else if (tierKey === ClassTier.SECOND) levelSteps = Math.floor(lv / 3);
    else if (tierKey === ClassTier.FIRST) levelSteps = Math.floor(lv / 5);
    const levelBonus = Number((levelSteps * 0.1).toFixed(1));
    const enhBonus = skill.finalEnhanceData?.teleportRangeBonus ?? skill.finalEnhanceData?.targetRadiusBonus ?? 0;
    return Number((baseRange + levelBonus + enhBonus).toFixed(1));
};

export const getSummonLevelStatMultiplier = (skill: Skill): number => {
    const lv = Math.max(1, skill.level || 1);
    const levelBoost = lv * 0.01;
    const enhanceBoost = (skill.finalEnhanceData?.summonStatBoostPct || 0) / 100;
    return 1 + levelBoost + enhanceBoost;
};

export const getDefaultZoneConfig = (
    skillType: SkillType | string,
    targetType: 'single' | 'aoe' | string,
    tier?: ClassTier | string
): SkillZoneConfig => {
    const caps = getZoneCapsForTier(tier);
    const isAoe = targetType === 'aoe';
    const isBuffOrDebuff =
        skillType === SkillType.BUFF ||
        skillType === SkillType.DEBUFF ||
        skillType === SkillType.HEAL;

    if (!isAoe) {
        return {
            targetRadius: Math.round((caps.minTargetRadius + caps.maxTargetRadius) * 0.45)
        };
    }

    if (isBuffOrDebuff) {
        return {
            zoneType: 'target',
            targetRadius: Math.round((caps.minTargetRadius + caps.maxTargetRadius) * 0.5),
            areaRadius: Math.round((caps.minAreaRadius + caps.maxAreaRadius) * 0.5)
        };
    }

    return {
        zoneType: 'target',
        targetRadius: Math.round((caps.minTargetRadius + caps.maxTargetRadius) * 0.5),
        areaRadius: Math.round((caps.minAreaRadius + caps.maxAreaRadius) * 0.5),
        coneLength: Math.round((caps.minConeLength + caps.maxConeLength) * 0.5),
        coneAngle: Math.round((caps.minConeAngle + caps.maxConeAngle) * 0.5),
        squareWidth: Math.round((caps.minSquareWidth + caps.maxSquareWidth) * 0.5),
        squareLength: Math.round((caps.minSquareLength + caps.maxSquareLength) * 0.5)
    };
};

/**
 * 범위(사거리/면적) 확장 정도에 따른 powerRatio 상한 배율 (밸런스형 연속 감산)
 * - 단일: 최소 3m -> 1.00, 티어 최대 사거리 -> 0.75 (최대 -25%)
 * - 광역: 최소 면적 -> 1.00, 티어 최대 면적 -> 0.45 (최대 -55%)
 */
export const calculateZonePowerMultiplier = (
    targetType: 'single' | 'aoe' | string,
    zone: SkillZoneConfig | undefined,
    tier?: ClassTier | string
): number => {
    const caps = getZoneCapsForTier(tier);
    if (!zone) return 1.0;

    if (targetType !== 'aoe') {
        const r = Math.max(caps.minTargetRadius, Math.min(caps.maxTargetRadius, zone.targetRadius ?? caps.minTargetRadius));
        const ratio = (r - caps.minTargetRadius) / Math.max(1, caps.maxTargetRadius - caps.minTargetRadius);
        return +(1.0 - ratio * 0.25).toFixed(3);
    }

    const zt: SkillZoneType = zone.zoneType || 'target';
    let norm = 0;

    if (zt === 'cone') {
        const len = Math.max(caps.minConeLength, Math.min(caps.maxConeLength, zone.coneLength ?? caps.minConeLength));
        const ang = Math.max(caps.minConeAngle, Math.min(caps.maxConeAngle, zone.coneAngle ?? caps.minConeAngle));
        const area = 0.5 * len * len * ((ang * Math.PI) / 180);
        const minArea = 0.5 * caps.minConeLength * caps.minConeLength * ((caps.minConeAngle * Math.PI) / 180);
        const maxArea = 0.5 * caps.maxConeLength * caps.maxConeLength * ((caps.maxConeAngle * Math.PI) / 180);
        norm = Math.max(0, Math.min(1, (area - minArea) / Math.max(1, maxArea - minArea)));
    } else if (zt === 'square') {
        const w = Math.max(caps.minSquareWidth, Math.min(caps.maxSquareWidth, zone.squareWidth ?? caps.minSquareWidth));
        const l = Math.max(caps.minSquareLength, Math.min(caps.maxSquareLength, zone.squareLength ?? caps.minSquareLength));
        const area = w * l;
        const minArea = caps.minSquareWidth * caps.minSquareLength;
        const maxArea = caps.maxSquareWidth * caps.maxSquareLength;
        norm = Math.max(0, Math.min(1, (area - minArea) / Math.max(1, maxArea - minArea)));
    } else {
        const r = Math.max(caps.minTargetRadius, Math.min(caps.maxTargetRadius, zone.targetRadius ?? caps.minTargetRadius));
        const ar = Math.max(caps.minAreaRadius, Math.min(caps.maxAreaRadius, zone.areaRadius ?? caps.minAreaRadius));
        const rNorm = (r - caps.minTargetRadius) / Math.max(1, caps.maxTargetRadius - caps.minTargetRadius);
        const aNorm = (ar * ar - caps.minAreaRadius * caps.minAreaRadius) / Math.max(1, caps.maxAreaRadius * caps.maxAreaRadius - caps.minAreaRadius * caps.minAreaRadius);
        norm = Math.max(0, Math.min(1, aNorm * 0.72 + rNorm * 0.28));
    }

    return +(1.0 - norm * 0.55).toFixed(3);
};

/**
 * 기존 세이브 스킬 자동 마이그레이션 + 스킬 강화 범위 보너스(finalEnhanceData) 합산
 */
export interface EffectiveSkillZone {
    isAoe: boolean;
    zoneType: 'single' | SkillZoneType;
    targetRadius: number;
    coneLength: number;
    coneAngle: number;
    squareWidth: number;
    squareLength: number;
    areaRadius: number;
}

export const resolveEffectiveSkillZone = (skill: Skill): EffectiveSkillZone => {
    const text = `${skill.name || ''} ${skill.description || ''}`.toLowerCase();
    const explicitSingle =
        skill.targetType === 'single' &&
        !skill.finalEnhanceData?.isAoEExpanded &&
        !skill.finalEnhanceData?.isBuffAlliesExpanded;
    const isAoe = explicitSingle
        ? false
        : Boolean(
              skill.targetType === 'aoe' ||
                  skill.finalEnhanceData?.isAoEExpanded ||
                  skill.finalEnhanceData?.isBuffAlliesExpanded ||
                  (skill as any).isAoe ||
                  (!skill.targetType && /전체|광역|범위|폭발|메테오|폭풍|파동|일섬|브레스|대지/.test(text))
          );
    const isBuffOrDebuff =
        skill.type === SkillType.BUFF ||
        skill.type === SkillType.DEBUFF ||
        skill.type === SkillType.HEAL;

    const defaults = getDefaultZoneConfig(skill.type, isAoe ? 'aoe' : 'single', skill.tier);
    const z = skill.zoneConfig || {};
    const enh = skill.finalEnhanceData || ({} as any);

    let zoneType: 'single' | SkillZoneType = 'single';
    if (isAoe) {
        if (isBuffOrDebuff) {
            zoneType = 'target';
        } else if (z.zoneType) {
            zoneType = z.zoneType;
        } else if (/브레스|부채|베기|참격|선풍/.test(text)) {
            zoneType = 'cone';
        } else if (/일섬|돌진|관통|직선|광선|레이저|빔/.test(text)) {
            zoneType = 'square';
        } else {
            zoneType = 'target';
        }
    }

    return {
        isAoe,
        zoneType,
        targetRadius: Math.max(1, (z.targetRadius ?? defaults.targetRadius ?? 4) + (enh.targetRadiusBonus || 0)),
        coneLength: Math.max(2, (z.coneLength ?? defaults.coneLength ?? 5) + (enh.coneLengthBonus || 0)),
        coneAngle: Math.max(25, Math.min(220, (z.coneAngle ?? defaults.coneAngle ?? 60) + (enh.coneAngleBonus || 0))),
        squareWidth: Math.max(2, (z.squareWidth ?? defaults.squareWidth ?? 4) + (enh.squareWidthBonus || 0)),
        squareLength: Math.max(2, (z.squareLength ?? defaults.squareLength ?? 6) + (enh.squareLengthBonus || 0)),
        areaRadius: Math.max(1.5, (z.areaRadius ?? defaults.areaRadius ?? 3.5) + (enh.areaRadiusBonus || 0))
    };
};

/**
 * 무기별 고유 일반공격 사거리 및 형태
 */
export interface WeaponBasicAttackZone {
    weaponLabel: string;
    shape: 'single' | 'cone' | 'target';
    rangeMeters: number;
    coneAngle?: number;
    areaRadius?: number;
    isRanged: boolean;
}

export const resolveWeaponBasicAttackZone = (
    entity: Character | Companion | Enemy,
    options?: { isEnemy?: boolean }
): WeaponBasicAttackZone => {
    const eq = (entity as any)?.equipment;
    const mainWeapon = eq?.weapon || eq?.Weapon;
    const weaponType: WeaponType | undefined = mainWeapon ? getWeaponTypeFromItem(mainWeapon) : undefined;
    const isEnemyUnit = options?.isEnemy ?? !('companions' in (entity as any) || 'affection' in (entity as any));

    switch (weaponType) {
        case 'SubSword':
            return { weaponLabel: '단검', shape: 'single', rangeMeters: 2.4, isRanged: false };
        case 'Knuckle':
            return { weaponLabel: '너클', shape: 'single', rangeMeters: 2.4, isRanged: false };
        case 'Sword':
            return { weaponLabel: '검', shape: 'single', rangeMeters: 2.8, isRanged: false };
        case 'Blunt':
            return { weaponLabel: '둔기', shape: 'single', rangeMeters: 2.8, isRanged: false };
        case 'Shield':
            return { weaponLabel: '방패', shape: 'single', rangeMeters: 2.6, isRanged: false };
        case 'Axe':
            return { weaponLabel: '도끼 (소형 클리브)', shape: 'cone', rangeMeters: 3.0, coneAngle: 65, isRanged: false };
        case 'Spear':
            return { weaponLabel: '창 (장거리 찌르기)', shape: 'single', rangeMeters: 3.8, isRanged: false };
        case 'Thrown':
            return { weaponLabel: '투척무기', shape: 'single', rangeMeters: 7.0, isRanged: true };
        case 'Staff':
        case 'Grimoire':
        case 'Orb':
        case 'Energy':
            return { weaponLabel: '마법 무기', shape: 'single', rangeMeters: 8.5, isRanged: true };
        case 'Bow':
        case 'Crossbow':
            return { weaponLabel: '활/석궁', shape: 'single', rangeMeters: 10.0, isRanged: true };
        case 'Firearm':
            return { weaponLabel: '총기', shape: 'single', rangeMeters: 11.0, isRanged: true };
        case 'Heavy':
            return { weaponLabel: '중화기 (소형 폭발)', shape: 'target', rangeMeters: 10.0, areaRadius: 3.2, isRanged: true };
        default: {
            if (!isEnemyUnit) {
                return { weaponLabel: '맨손 타격', shape: 'single', rangeMeters: 2.4, isRanged: false };
            }
            const jobStr = String((entity as any)?.job || (entity as any)?.classType || (entity as any)?.name || '').toLowerCase();
            if (/궁수|사수|아처|저격|레인저|거너|건슬링어|스나이퍼|헌터|만티코어|하피/.test(jobStr)) {
                return { weaponLabel: '원거리 사격', shape: 'single', rangeMeters: 10.0, isRanged: true };
            }
            if (/마법|메이지|술사|사제|신관|현자|네크로|리치|정령|엘리멘탈|페어리|세이렌|위치|워록|드루이드|소서러|주술|환술|유령|밴시|드래곤|와이번|히드라|피닉스|천사|세라핌|마왕|군주/.test(jobStr)) {
                return { weaponLabel: '원거리 마력/브레스', shape: 'single', rangeMeters: 8.5, isRanged: true };
            }
            if (/창|랜서|거인|타이탄|골렘|베히모스|크라켄|오거|트롤/.test(jobStr)) {
                return { weaponLabel: '장거리 강타', shape: 'single', rangeMeters: 3.8, isRanged: false };
            }
            return { weaponLabel: '기본 타격', shape: 'single', rangeMeters: 3.0, isRanged: false };
        }
    }
};
