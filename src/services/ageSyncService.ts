import type { Character } from '../types';

/**
 * 나이 문자열("11세", "0세" 등)에서 숫자를 안전하게 추출합니다.
 * 0세도 유효한 숫자로 취급합니다.
 */
export function parseAgeNumber(ageStr: unknown): number | null {
    if (typeof ageStr === 'number' && !Number.isNaN(ageStr)) {
        return Math.max(0, Math.floor(ageStr));
    }
    if (typeof ageStr === 'string') {
        const match = ageStr.match(/\d+/);
        if (match) {
            return Math.max(0, parseInt(match[0], 10));
        }
    }
    return null;
}

/**
 * 엔티티의 birthYear를 절대 임의로 변조하지 않고 보존하면서
 * targetYear 기준 나이 문자열을 동기화합니다.
 * birthYear가 누락된 레거시 데이터만 fallbackBaseYear(기본 targetYear)로 1회 보정합니다.
 */
export function syncEntityAgeInPlace<T extends { age?: string; birthYear?: number }>(
    entity: T | null | undefined,
    targetYear: number,
    fallbackBaseYear?: number
): T | null | undefined {
    if (!entity) return entity;

    if (typeof entity.birthYear === 'number' && !Number.isNaN(entity.birthYear)) {
        entity.age = `${Math.max(0, targetYear - entity.birthYear)}세`;
        return entity;
    }

    const parsedAge = parseAgeNumber(entity.age);
    if (parsedAge !== null) {
        const baseYear = typeof fallbackBaseYear === 'number' && !Number.isNaN(fallbackBaseYear)
            ? fallbackBaseYear
            : targetYear;
        const resolvedBirthYear = baseYear - parsedAge;
        entity.birthYear = resolvedBirthYear;
        entity.age = `${Math.max(0, targetYear - resolvedBirthYear)}세`;
    }

    return entity;
}

/**
 * 플레이어와 모든 동료/인맥/학교/동아리 NPC의 나이를 targetYear 기준으로 일괄 동기화합니다.
 */
export function syncAllCharacterNpcAges(
    char: Character,
    targetYear: number,
    prevYear?: number
): void {
    if (!char) return;
    const baseYear = typeof prevYear === 'number' && !Number.isNaN(prevYear) ? prevYear : targetYear;

    syncEntityAgeInPlace(char, targetYear, baseYear);

    if (Array.isArray(char.companions)) {
        char.companions.forEach(c => syncEntityAgeInPlace(c, targetYear, baseYear));
    }
    if (Array.isArray(char.inactiveCompanions)) {
        char.inactiveCompanions.forEach(c => syncEntityAgeInPlace(c, targetYear, baseYear));
    }
    if (Array.isArray(char.socialNetwork)) {
        char.socialNetwork.forEach(n => syncEntityAgeInPlace(n, targetYear, baseYear));
    }
    if (char.schoolData) {
        if (Array.isArray(char.schoolData.classmates)) {
            char.schoolData.classmates.forEach(s => syncEntityAgeInPlace(s, targetYear, baseYear));
        }
        if (char.schoolData.homeroomTeacher) {
            syncEntityAgeInPlace(char.schoolData.homeroomTeacher, targetYear, baseYear);
        }
        if (Array.isArray((char.schoolData as any).pastRivals)) {
            (char.schoolData as any).pastRivals.forEach((r: any) => syncEntityAgeInPlace(r, targetYear, baseYear));
        }
    }
    if (char.clubData && Array.isArray(char.clubData.clubMembers)) {
        char.clubData.clubMembers.forEach(m => syncEntityAgeInPlace(m, targetYear, baseYear));
    }
}
