/**
 * 기지 시설 내부를 통짜 일러스트(2.5D)로 그리는 정의.
 *
 * - 방의 "껍데기"(벽·바닥·출입문)만 그림이고, 조작대·가구·NPC·밭·몬스터 같은 내용물은 코드가 그림 위에 얹는다.
 * - 시설 단계(레벨)는 3단계: Lv1~2 → 1단계, Lv3~4 → 2단계, Lv5 → 3단계. 단계마다 방이 더 넓고 화려한 그림이다.
 * - 걸을 수 있는 바닥은 그림 안 바닥 영역을 0~1 비율의 다각형으로 적어 두고, 칸 중심이 그 밖이면 막는다.
 * - 그림이 없는 시설·단계는 undefined 를 돌려주고 기존 타일 방식으로 그린다.
 */
import { getPublicUrl, readIllusFlag } from './illustratedCityMaps';

export type FacilitySizeClass = 'small' | 'medium' | 'large';

/** 0~1 비율 좌표의 다각형 꼭짓점 */
export type NormPoint = readonly [number, number];

export interface IllustratedFacilityDef {
    image: string;
    cols: number;
    rows: number;
    /** 걸을 수 있는 바닥 (그림 기준 0~1 비율 다각형) */
    floor: readonly NormPoint[];
    /** 바닥 안이지만 막을 사각형들 (그림 속 기둥 밑동 등): [x0, y0, x1, y1] 비율 */
    blocks: readonly (readonly [number, number, number, number])[];
    /** 방 맨 앞쪽(출입구 아치·모서리 기둥)만 흰색인 마스크 그림. 있으면 캐릭터 위에 이 부분만 다시 덮는다 */
    occluderMask?: string;
}

/** 단계별 방 칸 수 (Lv2 / Lv4 / Lv5 의 기존 크기를 그대로 쓴다) */
const TIER_DIMS: Record<FacilitySizeClass, ReadonlyArray<{ cols: number; rows: number }>> = {
    small: [{ cols: 16, rows: 12 }, { cols: 20, rows: 14 }, { cols: 22, rows: 15 }],
    medium: [{ cols: 20, rows: 15 }, { cols: 24, rows: 16 }, { cols: 27, rows: 18 }],
    large: [{ cols: 24, rows: 18 }, { cols: 30, rows: 20 }, { cols: 33, rows: 22 }]
};

/** 시설 레벨 → 그림 단계(0~2) */
export const facilityIllusTier = (level: number): number => (level >= 5 ? 2 : level >= 3 ? 1 : 0);

/**
 * 그림이 만들어진 시설과 단계 (public/maps/facility/<시설>_t<1~3>.webp).
 * 값은 [1단계, 2단계, 3단계] 중 그림이 있는 단계.
 */
/** 농장: 앞뒤 울타리 사이 땅이 좌우로 넓다 */
const FARM_FLOOR: readonly NormPoint[] = [[0.07, 0.3], [0.93, 0.3], [0.93, 0.93], [0.07, 0.93]];
/** 대련장: 뒷벽이 낮고 땅이 넓다 */
const SPARRING_FLOOR: readonly NormPoint[] = [
    [0.14, 0.35], [0.84, 0.35], [0.98, 0.757], [1, 0.81], [1, 0.93], [0, 0.93], [0, 0.78], [0.02, 0.74]
];
const ALL: readonly number[] = [0, 1, 2];
const FACILITY_ILLUS: Readonly<Record<string, { size: FacilitySizeClass; tiers: readonly number[]; floor?: readonly NormPoint[] }>> = {
    // small
    workshop: { size: 'small', tiers: ALL },
    storage: { size: 'small', tiers: ALL },
    cooking: { size: 'small', tiers: ALL },
    alchemy: { size: 'small', tiers: ALL },
    custom_lab: { size: 'small', tiers: ALL },
    skill_vfx_lab: { size: 'small', tiers: ALL },
    // medium
    dispatch: { size: 'medium', tiers: ALL },
    trade_exchange: { size: 'medium', tiers: ALL },
    lab: { size: 'medium', tiers: ALL },
    training_stat: { size: 'medium', tiers: ALL },
    training_mastery: { size: 'medium', tiers: ALL },
    combat_training: { size: 'medium', tiers: ALL },
    training_style: { size: 'medium', tiers: ALL },
    potential_breakthrough: { size: 'medium', tiers: ALL },
    child_academy: { size: 'medium', tiers: ALL },
    defense: { size: 'medium', tiers: ALL },
    explorer_observatory: { size: 'medium', tiers: ALL },
    artificial_lab: { size: 'medium', tiers: ALL },
    // large
    airfield: { size: 'large', tiers: ALL },
    hq: { size: 'large', tiers: ALL },
    tactical_training: { size: 'large', tiers: ALL },
    transcendence_sanctuary: { size: 'large', tiers: ALL },
    shinryoku_sanctuary: { size: 'large', tiers: ALL },
    // 야외 (담장 마당)
    farm: { size: 'large', tiers: ALL, floor: FARM_FLOOR },
    mine: { size: 'large', tiers: ALL },
    monster_farm: { size: 'large', tiers: ALL },
    monster_arena: { size: 'large', tiers: ALL },
    sparring_arena: { size: 'large', tiers: ALL, floor: SPARRING_FLOOR },
    training_exp: { size: 'medium', tiers: ALL },
    // 숙소 단지 마당
    housing: { size: 'medium', tiers: ALL }
};


/** 3/4 컷어웨이 방 그림의 공통 바닥 영역 (맨 아래 가운데 문 쪽은 열려 있다) */
const CUTAWAY_FLOOR: readonly NormPoint[] = [
    [0.224, 0.375], [0.786, 0.375], [0.98, 0.757], [1, 0.81], [1, 0.93], [0, 0.93], [0, 0.78], [0.027, 0.726]
];
/** 맨 아래 양쪽 모서리 기둥 */
const CUTAWAY_BLOCKS: IllustratedFacilityDef['blocks'] = [[0, 0.78, 0.075, 1], [0.925, 0.78, 1, 1]];

/** 그림에서 따로 만든 앞쪽 가림 마스크가 있는 방 그림 이름 (public/maps/facility/occ/<이름>.png) */
export const FACILITY_OCC_MASKS: ReadonlySet<string> = new Set<string>([
    'alchemy_t1', 'alchemy_t2', 'alchemy_t3', 'artificial_lab_t1', 'artificial_lab_t2', 'artificial_lab_t3', 'child_academy_t1', 'child_academy_t2', 'child_academy_t3', 'combat_training_t1', 'combat_training_t2', 'combat_training_t3', 'cooking_t1', 'cooking_t2', 'cooking_t3', 'custom_lab_t1', 'custom_lab_t2', 'custom_lab_t3', 'defense_t1', 'defense_t2', 'defense_t3', 'dispatch_t1', 'dispatch_t2', 'dispatch_t3', 'airfield_t1', 'airfield_t2', 'airfield_t3', 'explorer_observatory_t1', 'explorer_observatory_t2', 'explorer_observatory_t3', 'farm_t1', 'farm_t2', 'farm_t3', 'house_2f', 'house_apartment', 'house_luxury', 'house_normal', 'house_villa', 'housing_t1', 'housing_t2', 'housing_t3', 'hq_t1', 'hq_t2', 'hq_t3', 'lab_t1', 'lab_t2', 'lab_t3', 'mine_t1', 'mine_t2', 'mine_t3', 'monster_arena_t1', 'monster_arena_t2', 'monster_arena_t3', 'monster_farm_t1', 'monster_farm_t2', 'monster_farm_t3', 'potential_breakthrough_t1', 'potential_breakthrough_t2', 'potential_breakthrough_t3', 'shinryoku_sanctuary_t1', 'shinryoku_sanctuary_t2', 'shinryoku_sanctuary_t3', 'skill_vfx_lab_t1', 'skill_vfx_lab_t2', 'skill_vfx_lab_t3', 'sparring_arena_t1', 'sparring_arena_t2', 'sparring_arena_t3', 'storage_t1', 'storage_t2', 'storage_t3', 'tactical_training_t1', 'tactical_training_t2', 'tactical_training_t3', 'trade_exchange_t1', 'trade_exchange_t2', 'trade_exchange_t3', 'training_exp_t1', 'training_exp_t2', 'training_exp_t3', 'training_mastery_t1', 'training_mastery_t2', 'training_mastery_t3', 'training_stat_t1', 'training_stat_t2', 'training_stat_t3', 'training_style_t1', 'training_style_t2', 'training_style_t3', 'transcendence_sanctuary_t1', 'transcendence_sanctuary_t2', 'transcendence_sanctuary_t3', 'workshop_t1', 'workshop_t2', 'workshop_t3'
]);
const occMaskOf = (imageName: string): string | undefined =>
    FACILITY_OCC_MASKS.has(imageName) ? `maps/facility/occ/${imageName}.png` : undefined;

export const findIllustratedFacility = (facilityType: string, level: number): IllustratedFacilityDef | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    const entry = FACILITY_ILLUS[facilityType];
    if (!entry) return undefined;
    const tier = facilityIllusTier(level);
    if (!entry.tiers.includes(tier)) return undefined;
    const dims = TIER_DIMS[entry.size][tier];
    return {
        image: `maps/facility/${facilityType}_t${tier + 1}.webp`,
        cols: dims.cols,
        rows: dims.rows,
        floor: entry.floor ?? CUTAWAY_FLOOR,
        blocks: entry.floor ? [] : CUTAWAY_BLOCKS,
        occluderMask: occMaskOf(`${facilityType}_t${tier + 1}`)
    };
};

/** 숙소 개별 주택 내부: 집 종류가 곧 단계 (기존 방 크기 유지) */
const HOUSE_ILLUS: Readonly<Record<string, { image: string; cols: number; rows: number }>> = {
    my_home: { image: 'house_normal', cols: 14, rows: 11 },
    house_1f: { image: 'house_normal', cols: 14, rows: 11 },
    house_2f: { image: 'house_2f', cols: 17, rows: 13 },
    villa: { image: 'house_villa', cols: 20, rows: 15 },
    apartment: { image: 'house_apartment', cols: 24, rows: 18 },
    luxury_house: { image: 'house_luxury', cols: 28, rows: 21 }
};

export const findIllustratedHouseInterior = (houseType: string): IllustratedFacilityDef | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    const h = HOUSE_ILLUS[houseType];
    if (!h) return undefined;
    return { image: `maps/facility/${h.image}.webp`, cols: h.cols, rows: h.rows, floor: CUTAWAY_FLOOR, blocks: CUTAWAY_BLOCKS, occluderMask: occMaskOf(h.image) };
};

export const getIllustratedFacilityUrl = (def: IllustratedFacilityDef): string => getPublicUrl(def.image);

const insidePolygon = (nx: number, ny: number, poly: readonly NormPoint[]): boolean => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i];
        const [xj, yj] = poly[j];
        if (yi > ny !== yj > ny && nx < ((xj - xi) * (ny - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
};

/** 이 칸(중심)이 그림 안에서 걸을 수 있는 바닥인가 */
export const isFacilityIllusTileWalkable = (def: IllustratedFacilityDef, col: number, row: number): boolean => {
    const nx = (col + 0.5) / def.cols;
    const ny = (row + 0.5) / def.rows;
    if (!insidePolygon(nx, ny, def.floor)) return false;
    for (const [x0, y0, x1, y1] of def.blocks) {
        if (nx >= x0 && nx <= x1 && ny >= y0 && ny <= y1) return false;
    }
    return true;
};
