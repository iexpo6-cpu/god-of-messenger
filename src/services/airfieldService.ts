import { Character, Location } from '../types';

/**
 * 기지 비행장 — 기지 안에서 곧바로 고속 비행선에 탑승하는 시설.
 * 시설 레벨당 감면율은 이 파일 한 곳에서만 정한다.
 */
export const AIRFIELD_MAX_LEVEL = 5;

/** 시설 레벨당 감면율(%) */
export const AIRFIELD_PER_LEVEL = {
    airshipTimePct: 6,
    airshipFarePct: 8,
    dispatchDaysPct: 4
} as const;

/** 완공된 비행장의 최고 레벨. 없으면 0. */
export const getAirfieldLevel = (character: Character | undefined | null): number => {
    const layout = character?.base?.layout || [];
    let best = 0;
    for (const f of layout) {
        if (f.type === 'airfield' && !f.underConstruction) {
            best = Math.max(best, Math.min(AIRFIELD_MAX_LEVEL, f.level || 1));
        }
    }
    return best;
};

/** 현재 위치(또는 주어진 위치)가 기지가 있는 도시인지. */
export const isAtBaseLocation = (character: Character, loc?: Location): boolean => {
    const baseLoc = character.base?.location;
    const cur = loc || character.currentLocation;
    if (!baseLoc || !cur) return false;
    return baseLoc.city === cur.city && (!baseLoc.nation || !cur.nation || baseLoc.nation === cur.nation);
};

export interface AirfieldBonus {
    level: number;
    airshipTimePct: number;
    airshipFarePct: number;
    dispatchDaysPct: number;
}

export const getAirfieldBonus = (level: number): AirfieldBonus => {
    const lv = Math.max(0, Math.min(AIRFIELD_MAX_LEVEL, Math.floor(level || 0)));
    return {
        level: lv,
        airshipTimePct: lv * AIRFIELD_PER_LEVEL.airshipTimePct,
        airshipFarePct: lv * AIRFIELD_PER_LEVEL.airshipFarePct,
        dispatchDaysPct: lv * AIRFIELD_PER_LEVEL.dispatchDaysPct
    };
};

/** 기지에서 출발하는 고속 비행선에만 적용되는 감면. 기지 밖이면 0%. */
export const getAirshipDepartureBonus = (character: Character, from?: Location): AirfieldBonus => {
    if (!isAtBaseLocation(character, from)) return getAirfieldBonus(0);
    return getAirfieldBonus(getAirfieldLevel(character));
};

/** 파견 복귀 일수에 비행장 감면을 적용한다(최소 1일). */
export const applyAirfieldDispatchDays = (character: Character, days: number): number => {
    const lv = getAirfieldLevel(character);
    if (lv <= 0 || days <= 1) return days;
    const pct = getAirfieldBonus(lv).dispatchDaysPct;
    return Math.max(1, Math.round(days * (1 - pct / 100)));
};
