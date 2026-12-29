/**
 * 상점 지구(거리 + 상점 4곳 내부)를 통짜 일러스트로 그리는 정의.
 *
 * - 거리: 24×14칸(960×560px). 상점 건물 4채가 한 줄로 서 있고, 아래 가운데가 도시 광장으로 나가는 성문이다.
 * - 상점 내부: 18×12칸(720×480px). 가운데 위쪽에 카운터, 아래 가운데에 출입문이다.
 * - 같은 배치도를 문화권마다 건축 양식만 바꿔 그려서 쓴다. 막힘 영역은 배치도 하나를 모든 문화권이 공유한다.
 * - 그림이 없는 문화권·지구·상점은 undefined 를 돌려주고, 기존 타일 방식으로 그린다.
 */
import { getPublicUrl, readIllusFlag } from './illustratedCityMaps';

export type DistrictIllusSpot =
    | 'street'
    | 'general_shop'
    | 'weapon_shop'
    | 'armor_shop'
    | 'auction_house'
    | 'inn'
    | 'back_alley'
    | 'prophet_savas'
    | 'memorial'
    | 'royal_court';

export type DistrictIllusKind = 'Commercial' | 'Residential' | 'RoyalCourt';

export interface DistrictIllusRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/** 거리에서 상점 입구 위치: cx=문 가운데 x, frontY=문 앞 y(여기서 76px 안이면 들어간다), labelY=이름표 y */
export interface DistrictShopFront {
    cx: number;
    frontY: number;
    labelY: number;
}

/** 가림 마스크가 만들어진 상점·주거 거리 그림 (maps/district/occ/<그림 이름>.png 와 _depth.png) */
export const DISTRICT_OCC_KEYS: ReadonlySet<string> = new Set<string>([
    'res_inn_wide', 'res_memorial_wide',
    'abyssalon_street', 'central_asia_street', 'china_street', 'eastern_europe_street', 'europe_street', 'feraldia_street', 'japan_street', 'korea_street', 'middle_east_street', 'northern_europe_street', 'north_africa_street', 'north_america_street', 'oceania_street', 'res_abyssalon_street', 'res_africa_street', 'res_americas_street', 'res_arid_street', 'res_back_alley', 'res_east_asia_street', 'res_europe_street', 'res_feraldia_street', 'res_inn', 'res_memorial', 'res_northern_europe_street', 'res_prophet_savas', 'res_southern_europe_street', 'res_south_asia_street', 'res_sylvanar_street', 'southeast_asia_street', 'southern_europe_street', 'south_africa_street', 'south_america_street', 'south_asia_street', 'sylvanar_street', 'west_africa_street'
]);

/** 뒷골목: 그림에 맞춘 블렌더 뼈대에 그 그림을 입혀 벨트 시점으로 렌더한 것 (scripts/blend_city/alley3d.py) */
const ALLEY_BELT: IllustratedDistrictDef['occ'] = {
    image: 'maps/district/belt/res_back_alley.webp',
    occluderMask: 'maps/district/occ/res_back_alley.png',
    depthMap: 'maps/district/belt/res_back_alley_base.png',
    pre: true
};

const districtOcc = (image: string): IllustratedDistrictDef['occ'] => {
    const stem = image.replace(/^maps\/district\//, '').replace(/\.webp$/, '');
    return DISTRICT_OCC_KEYS.has(stem)
        ? { image, occluderMask: `maps/district/occ/${stem}.png`, depthMap: `maps/district/occ/${stem}_depth.png` }
        : undefined;
};

export interface IllustratedDistrictDef {
    image: string;
    /** 그림에서 따로 만든 가림(물체 모양 마스크 + 밑단 깊이 지도) */
    occ?: { image: string; occluderMask: string; depthMap: string; pre?: boolean };
    cols: number;
    rows: number;
    blocks: DistrictIllusRect[];
    /** 상점 내부: 카운터 안쪽에 선 주인의 y */
    hostY?: number;
    /** 거리: 상점별 입구 */
    shops?: Record<string, DistrictShopFront>;
    /** 있으면 이 영역 안만 걸을 수 있다 (뒷골목) */
    walkable?: DistrictIllusRect[];
    /** 방 안 NPC 자리(칸 단위): NPC id → 칸 좌표. 그림의 가구·기둥을 피해 자리를 다시 잡는다 */
    npcSpots?: Record<string, { tx: number; ty: number }>;
    /** 출구 이름표를 놓을 가운데 x(칸) */
    exitLabelTx?: number;
    /** 넓힌 방(여관·추모원)처럼 18×12 기본 구도가 아닌 방: 들어서는 자리·문 칸·카운터·술상·묘비 자리(모두 칸 단위) */
    interior?: {
        spawn: [number, number];
        exitMinTx: number;
        exitMaxTx: number;
        counter?: { minTx: number; maxTx: number; minTy: number; maxTy: number };
        drink?: { tx: number; ty: number };
        graves?: Array<{ tx: number; ty: number }>;
    };
}

const B = (x: number, y: number, w: number, h: number): DistrictIllusRect => ({ x, y, w, h });

const STREET_BLOCKS: DistrictIllusRect[] = [
    // 성벽과 상점 줄 전체 (문 앞 거리까지는 걸을 수 있다)
    B(0, 0, 960, 292),
    // 아래쪽 성벽·탑 (가운데 성문만 연다)
    B(0, 445, 395, 115), B(565, 445, 395, 115),
    // 거리 소품: 나무, 가로등, 벤치, 상자, 수레
    B(40, 340, 55, 60), B(870, 340, 60, 65),
    B(92, 372, 16, 22), B(332, 372, 16, 22), B(612, 372, 16, 22), B(852, 372, 16, 22),
    B(125, 378, 45, 22), B(795, 378, 45, 22),
    B(200, 375, 50, 40), B(265, 370, 75, 50), B(640, 370, 75, 50), B(752, 380, 40, 22)
];

/** 거주 지구 거리: 시설 4채가 같은 줄에 선다 (여관·뒷골목 입구·예언가의 집·추모원) */
const RES_SHOPS: Record<string, DistrictShopFront> = {
    inn: { cx: 137, frontY: 280, labelY: 235 },
    back_alley: { cx: 395, frontY: 270, labelY: 235 },
    prophet_savas: { cx: 593, frontY: 280, labelY: 235 },
    memorial: { cx: 847, frontY: 280, labelY: 235 }
};

const STREET_SHOPS: Record<string, DistrictShopFront> = {
    general_shop: { cx: 137, frontY: 275, labelY: 232 },
    weapon_shop: { cx: 362, frontY: 275, labelY: 232 },
    armor_shop: { cx: 585, frontY: 275, labelY: 232 },
    auction_house: { cx: 825, frontY: 275, labelY: 232 }
};

const ROOM_BLOCKS: DistrictIllusRect[] = [
    // 뒷벽, 좌우 벽가 선반, 카운터
    B(0, 0, 720, 120), B(0, 120, 100, 270), B(620, 120, 100, 270), B(215, 120, 290, 92),
    // 아래쪽 벽과 벽가 상자·통 (가운데 출입문만 연다)
    B(0, 388, 280, 92), B(440, 388, 280, 92)
];

/** 거주 지구 방 (여관·예언가·추모원)은 상점과 같은 구도: 카운터가 조금 더 깊다 */
const RES_ROOM_BLOCKS: DistrictIllusRect[] = [
    B(0, 0, 720, 120), B(0, 120, 100, 270), B(620, 120, 100, 270), B(215, 120, 290, 145),
    B(0, 388, 280, 92), B(440, 388, 280, 92)
];
const INN_TABLES: DistrictIllusRect[] = [B(122, 195, 100, 78), B(120, 288, 110, 85), B(522, 195, 92, 90), B(522, 290, 98, 90)];

/** 넓힌 거주 지구 방(27×18칸, 그림 1080×720을 그대로 칸 크기 40으로 놓는다): 뒷벽, 벽가, 아래 벽(가운데 문만 연다) */
const WIDE_ROOM_FRAME: DistrictIllusRect[] = [
    B(0, 0, 1080, 232), B(0, 232, 165, 100), B(0, 332, 130, 110), B(0, 442, 100, 120), B(920, 232, 160, 100), B(945, 332, 135, 110), B(975, 442, 105, 120),
    B(0, 560, 30, 160), B(1050, 560, 30, 160),
    B(0, 626, 420, 94), B(665, 626, 415, 94), B(420, 578, 40, 142), B(625, 578, 45, 142)
];
/** 넓힌 여관: 카운터, 벽가 선반·상자, 둥근 테이블 6개와 오른쪽 아래 빈 술상 */
const INN_WIDE_BLOCKS: DistrictIllusRect[] = [
    ...WIDE_ROOM_FRAME,
    B(340, 190, 400, 150), B(755, 225, 150, 40), B(150, 185, 120, 85), B(285, 190, 60, 80),
    B(95, 240, 100, 200), B(880, 240, 100, 200), B(25, 390, 105, 170), B(950, 390, 105, 170), B(20, 545, 320, 85),
    B(190, 275, 115, 100), B(300, 360, 115, 110), B(175, 440, 130, 105),
    B(785, 275, 100, 105), B(650, 355, 115, 110), B(785, 430, 120, 105), B(905, 555, 140, 70)
];
const INN_WIDE_NPC_SPOTS: Record<string, { tx: number; ty: number }> = {
    in_inn_host: { tx: 13.0, ty: 6.0 },
    in_inn_rumor: { tx: 14.0, ty: 9.8 },
    in_inn_1: { tx: 11.0, ty: 12.0 },
    in_inn_2: { tx: 9.6, ty: 14.0 },
    in_inn_3: { tx: 18.5, ty: 14.2 },
    in_inn_wanderer: { tx: 22.9, ty: 12.6 }
};
/** 넓힌 추모원: 제단, 양옆 촛대·꽃병·선반, 아래 긴 의자 두 개 (바닥은 묘비 자리라 비워 둔다) */
const MEM_WIDE_BLOCKS: DistrictIllusRect[] = [
    ...WIDE_ROOM_FRAME,
    B(385, 190, 305, 130), B(315, 215, 40, 40), B(725, 215, 45, 40), B(150, 220, 65, 45), B(870, 220, 65, 45),
    B(25, 390, 105, 170), B(950, 390, 105, 170), B(95, 572, 190, 55), B(805, 572, 185, 55)
];
const MEM_WIDE_NPC_SPOTS: Record<string, { tx: number; ty: number }> = {
    in_mem_host: { tx: 13.5, ty: 5.7 },
    in_mem_1: { tx: 12.6, ty: 11.8 },
    in_mem_2: { tx: 14.6, ty: 13.4 }
};
const WIDE_INTERIOR = { spawn: [13.5, 15.5] as [number, number], exitMinTx: 11, exitMaxTx: 15 };

/** 뒷골목: 골목 칸만 걸을 수 있다 (큰 골목, 왼쪽 막다른 샛길, 오른쪽 샛길) */
/** 뒷골목은 그림을 1.5배로 키워 깐다 (카메라와 인물 크기는 그대로라 골목이 넓어 보인다) */
export const ALLEY_K = 1.5;
const ALLEY_WALKABLE: DistrictIllusRect[] = [B(280, 80, 160, 400), B(80, 240, 200, 120), B(440, 195, 200, 55)]
    .map(r => B(r.x * ALLEY_K, r.y * ALLEY_K, r.w * ALLEY_K, r.h * ALLEY_K));

/** 왕궁 알현실(22×16칸): 옥좌 단상·기둥 6개·벽가 소품·열린 문짝을 막고, 가운데 카펫 길과 문은 연다 */
const ROYAL_BLOCKS: DistrictIllusRect[] = [
    // 뒷벽 전체와 옥좌 단상(계단까지)
    B(0, 0, 880, 200), B(335, 200, 210, 88),
    // 양쪽 벽가(아치 안쪽 통로 벽)와 맨 가장자리
    B(0, 200, 150, 170), B(730, 200, 150, 170), B(0, 370, 20, 270), B(860, 370, 20, 270),
    // 벽가 화분·촛대
    B(20, 370, 75, 135), B(115, 310, 50, 95), B(728, 310, 45, 80), B(780, 370, 80, 140),
    // 기둥 밑동 (가까운 것부터 먼 것까지 좌우 3개씩)과 맨 가장자리 기둥
    B(160, 470, 80, 60), B(228, 355, 60, 50), B(278, 285, 45, 35),
    B(643, 470, 80, 60), B(595, 355, 60, 50), B(560, 285, 45, 35),
    B(0, 560, 75, 80), B(810, 560, 70, 80),
    // 열린 문짝 두 개 (가운데 문 틈은 연다)
    B(320, 510, 55, 130), B(505, 510, 55, 130)
];

const ROYAL_NPC_SPOTS: Record<string, { tx: number; ty: number }> = {
    in_rc_king: { tx: 10.5, ty: 6.1 },
    in_rc_guard1: { tx: 8.6, ty: 8.4 },
    in_rc_chancellor: { tx: 12.4, ty: 8.4 },
    in_rc_guard_l: { tx: 8.5, ty: 11.4 },
    in_rc_guard_r: { tx: 12.6, ty: 11.4 }
};

/** 문화권 → 거주 지구 거리 그림 묶음 (그림 수를 줄이려고 비슷한 문화권을 한 장으로 쓴다) */
export const RESIDENTIAL_STREET_GROUP: Readonly<Record<string, string>> = {
    korea: 'east_asia', japan: 'east_asia', china: 'east_asia',
    south_asia: 'south_asia', southeast_asia: 'south_asia',
    central_asia: 'arid', middle_east: 'arid', north_africa: 'arid',
    west_africa: 'africa', south_africa: 'africa',
    europe: 'europe', eastern_europe: 'europe',
    southern_europe: 'southern_europe', northern_europe: 'northern_europe',
    north_america: 'americas', south_america: 'americas', oceania: 'americas',
    sylvanar: 'sylvanar', feraldia: 'feraldia', abyssalon: 'abyssalon'
};

/** 그림이 만들어진 문화권 (public/maps/district/<문화권>_<spot>.webp 5장이 모두 있는 것만) */
export const DISTRICT_ILLUS_CULTURES: ReadonlySet<string> = new Set<string>([
    'abyssalon', 'central_asia', 'china', 'eastern_europe', 'europe', 'feraldia', 'japan', 'korea', 'middle_east',
    'north_africa', 'north_america', 'northern_europe', 'oceania', 'south_africa', 'south_america', 'south_asia',
    'southeast_asia', 'southern_europe', 'sylvanar', 'west_africa'
]);

/** 왕궁 알현실 그림이 만들어진 묶음 (public/maps/district/royal_<묶음>.webp) */
export const ROYAL_ILLUS_GROUPS: ReadonlySet<string> = new Set<string>([
    'abyssalon', 'africa', 'americas', 'arid', 'east_asia', 'europe', 'feraldia', 'northern_europe', 'south_asia',
    'southern_europe', 'sylvanar'
]);

const RES_ROOM_IMAGE: Record<string, string> = {
    inn: 'maps/district/res_inn_wide.webp',
    back_alley: 'maps/district/res_back_alley.webp',
    prophet_savas: 'maps/district/res_prophet_savas.webp',
    memorial: 'maps/district/res_memorial_wide.webp'
};

/** 이 문화권·장소에 쓸 그림 정의 (없으면 undefined → 기존 타일 맵) */
export const findIllustratedDistrictMap = (
    cultureKey: string,
    spot: DistrictIllusSpot,
    kind: DistrictIllusKind = 'Commercial'
): IllustratedDistrictDef | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    if (kind === 'RoyalCourt') {
        // 왕궁 알현실은 문화권 묶음(거주 지구 거리와 같은 11묶음)마다 한 장. 그림이 만들어진 묶음만 쓴다
        const group = RESIDENTIAL_STREET_GROUP[cultureKey];
        if (!group || !ROYAL_ILLUS_GROUPS.has(group) || spot !== 'royal_court') return undefined;
        return {
            image: `maps/district/royal_${group}.webp`, cols: 22, rows: 16, blocks: ROYAL_BLOCKS,
            npcSpots: ROYAL_NPC_SPOTS, exitLabelTx: 11
        };
    }
    if (!DISTRICT_ILLUS_CULTURES.has(cultureKey)) return undefined;
    if (kind === 'Residential') {
        if (spot === 'street') {
            const group = RESIDENTIAL_STREET_GROUP[cultureKey];
            if (!group) return undefined;
            const sImage = `maps/district/res_${group}_street.webp`;
            return { image: sImage, cols: 24, rows: 14, blocks: STREET_BLOCKS, shops: RES_SHOPS, occ: districtOcc(sImage) };
        }
        const image = RES_ROOM_IMAGE[spot];
        if (!image) return undefined;
        const rOcc = districtOcc(image);
        if (spot === 'back_alley') return { image, cols: 18 * ALLEY_K, rows: 12 * ALLEY_K, blocks: [], walkable: ALLEY_WALKABLE, occ: rOcc && ALLEY_BELT };
        if (spot === 'inn') {
            return {
                image, cols: 27, rows: 18, blocks: INN_WIDE_BLOCKS, npcSpots: INN_WIDE_NPC_SPOTS, exitLabelTx: 13.5, occ: rOcc,
                interior: { ...WIDE_INTERIOR, counter: { minTx: 8.5, maxTx: 18.5, minTy: 4.7, maxTy: 8.6 }, drink: { tx: 22.0, ty: 14.0 } }
            };
        }
        if (spot === 'memorial') {
            return {
                image, cols: 27, rows: 18, blocks: MEM_WIDE_BLOCKS, npcSpots: MEM_WIDE_NPC_SPOTS, exitLabelTx: 13.5, occ: rOcc,
                interior: {
                    ...WIDE_INTERIOR,
                    counter: { minTx: 9.5, maxTx: 17.5, minTy: 4.7, maxTy: 8.2 },
                    graves: [
                        { tx: 5, ty: 9 }, { tx: 8, ty: 9 }, { tx: 5, ty: 12 }, { tx: 8, ty: 12 },
                        { tx: 18, ty: 9 }, { tx: 21, ty: 9 }, { tx: 18, ty: 12 }, { tx: 21, ty: 12 }
                    ]
                }
            };
        }
        return { image, cols: 18, rows: 12, blocks: RES_ROOM_BLOCKS, hostY: 232, occ: rOcc };
    }
    if (spot === 'street') {
        const sImage = `maps/district/${cultureKey}_street.webp`;
        return { image: sImage, cols: 24, rows: 14, blocks: STREET_BLOCKS, shops: STREET_SHOPS, occ: districtOcc(sImage) };
    }
    return { image: `maps/district/${cultureKey}_${spot}.webp`, cols: 18, rows: 12, blocks: ROOM_BLOCKS, hostY: 190 };
};

export const getIllustratedDistrictUrl = (def: IllustratedDistrictDef): string => getPublicUrl(def.image);

export const isDistrictPointBlocked = (def: IllustratedDistrictDef, tileSize: number, px: number, py: number): boolean => {
    if (px < 0 || py < 0 || px >= def.cols * tileSize || py >= def.rows * tileSize) return true;
    if (def.walkable) {
        let inside = false;
        for (const r of def.walkable) {
            if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) {
                inside = true;
                break;
            }
        }
        if (!inside) return true;
    }
    for (const r of def.blocks) {
        if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return true;
    }
    return false;
};