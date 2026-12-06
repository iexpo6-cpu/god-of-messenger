/**
 * useGame.ts에서 옮겨 온 순수 상수·함수 (상태를 쓰지 않음).
 * 동작은 옮기기 전과 같다.
 */
import { Character, ClassTier, Companion, Skill, Stats, WeaponType } from '../../types';
import { STATUS_AILMENTS_LIST, WORLD_GEOGRAPHY } from '../../constants';
import { getRequiredExp } from '../../utils';
import { MountCombatService } from '../../services/mountCombatService';

export const TIER_PRIORITY: Record<string, number> = {
    [ClassTier.FINAL]: 4,
    [ClassTier.LAST]: 3,
    [ClassTier.SECOND]: 2,
    [ClassTier.FIRST]: 1,
    [ClassTier.NONE]: 0
};

export const ALLOWED_STATUS_NAMES = [
    ...STATUS_AILMENTS_LIST,
    "방어 태세",
    "마나 쉴드",
    "악마화",
    "마계의 저주",
];

/**
 * 도시 이름을 기반으로 해당 도시가 속한 국가(Nation)를 찾는 헬퍼 함수
 */
export const findNationByCityLocal = (cityName: string): string => {
    if (!cityName) return "양의 기운의 성전";
    
    for (const region in WORLD_GEOGRAPHY) {
        for (const nation in WORLD_GEOGRAPHY[region]) {
            // 1. 국가 이름 자체가cityName과 일치하는지 확인
            if (nation === cityName) return nation;
            
            const data = WORLD_GEOGRAPHY[region][nation];
            // 2. 도시 리스트에 포함되어 있는지 확인
            if (data.cities && Array.isArray(data.cities) && data.cities.includes(cityName)) {
                return nation;
            }
        }
    }
    // 성전 구역 명칭일 경우 해당 명칭 그대로 유지 시도, 아니면 폴백
    return cityName.includes('성전') || cityName.includes('성소') || cityName.includes('성화') ? cityName : "양의 기운의 성전";
};

export const calculateRequiredExp = (lvl: number, stats?: Stats) => {
    return getRequiredExp(lvl);
};

export const createInitialParticipantStates = (char: Character) => {
    return [
        {
            id: 'player',
            name: char.name,
            level: char.level,
            currentExp: char.currentExp,
            requiredExp: char.maxExp || calculateRequiredExp(char.level, char.stats),
            visualUrl: char.visualUrl,
            targetCombatStyle: char.targetCombatStyle,
            combatStyle: char.combatStyle,
            combatStyleProgress: char.combatStyleProgress ? JSON.parse(JSON.stringify(char.combatStyleProgress)) : {},
            skills: char.skills ? char.skills.map((s: Skill) => ({
                name: s.name,
                level: s.level,
                currentMastery: s.currentMastery || 0
            })) : [],
            weaponMastery: char.weaponMastery ? Object.entries(char.weaponMastery).map(([type, val]) => ({
                type: type as WeaponType,
                level: val?.level || 0,
                currentExp: val?.currentExp || 0
            })) : []
        },
        ...char.companions.map((c: Companion) => ({
            id: c.id,
            name: c.name,
            level: c.level,
            currentExp: c.currentExp,
            requiredExp: c.maxExp || calculateRequiredExp(c.level, c.stats),
            visualUrl: c.visualUrl,
            targetCombatStyle: c.targetCombatStyle,
            combatStyle: c.combatStyle,
            combatStyleProgress: c.combatStyleProgress ? JSON.parse(JSON.stringify(c.combatStyleProgress)) : {},
            skills: c.skills ? c.skills.map((s: Skill) => ({
                name: s.name,
                level: s.level,
                currentMastery: s.currentMastery || 0
            })) : [],
            weaponMastery: c.weaponMastery ? Object.entries(c.weaponMastery).map(([type, val]) => ({
                type: type as WeaponType,
                level: val?.level || 0,
                currentExp: val?.currentExp || 0
            })) : []
        })),
        ...MountCombatService.getMountParticipantStates(char, calculateRequiredExp)
    ];
};
