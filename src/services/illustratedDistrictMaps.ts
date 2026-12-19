/**
 * 상점 지구(거리 + 상점 4곳 내부)를 통짜 일러스트로 그리는 정의.
 *
 * - 거리: 24×14칸(960×560px). 상점 건물 4채가 한 줄로 서 있고, 아래 가운데가 도시 광장으로 나가는 성문이다.
 * - 상점 내부: 18×12칸(720×480px). 가운데 위쪽에 카운터, 아래 가운데에 출입문이다.
 * - 같은 배치도를 문화권마다 건축 양식만 바꿔 그려서 쓴다. 막힘 영역은 배치도 하나를 모든 문화권이 공유한다.
 * - 그림이 없는 문화권·지구·상점은 undefined 를 돌려주고, 기존 타일 방식으로 그린다.
 */
import { getPublicUrl, readIllusFlag } from './illustratedCityMaps';

export type DistrictIllusSpot = 'street' | 'general_shop' | 'weapon_shop' | 'armor_shop' | 'auction_house';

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

export interface IllustratedDistrictDef {
    image: string;
    cols: number;
    rows: number;
    blocks: DistrictIllusRect[];
    /** 상점 내부: 카운터 안쪽에 선 주인의 y */
    hostY?: number;
    /** 거리: 상점별 입구 */
    shops?: Record<string, DistrictShopFront>;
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

/** 그림이 만들어진 문화권 (public/maps/district/<문화권>_<spot>.webp 5장이 모두 있는 것만) */
export const DISTRICT_ILLUS_CULTURES: ReadonlySet<string> = new Set<string>([
    'abyssalon', 'central_asia', 'china', 'eastern_europe', 'europe', 'feraldia', 'japan', 'korea', 'middle_east',
    'north_africa', 'north_america', 'northern_europe', 'oceania', 'south_africa', 'south_america', 'south_asia',
    'southeast_asia', 'southern_europe', 'sylvanar', 'west_africa'
]);

/** 이 문화권·장소에 쓸 그림 정의 (없으면 undefined → 기존 타일 맵) */
export const findIllustratedDistrictMap = (cultureKey: string, spot: DistrictIllusSpot): IllustratedDistrictDef | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    if (!DISTRICT_ILLUS_CULTURES.has(cultureKey)) return undefined;
    if (spot === 'street') {
        return { image: `maps/district/${cultureKey}_street.webp`, cols: 24, rows: 14, blocks: STREET_BLOCKS, shops: STREET_SHOPS };
    }
    return { image: `maps/district/${cultureKey}_${spot}.webp`, cols: 18, rows: 12, blocks: ROOM_BLOCKS, hostY: 190 };
};

export const getIllustratedDistrictUrl = (def: IllustratedDistrictDef): string => getPublicUrl(def.image);

export const isDistrictPointBlocked = (def: IllustratedDistrictDef, tileSize: number, px: number, py: number): boolean => {
    if (px < 0 || py < 0 || px >= def.cols * tileSize || py >= def.rows * tileSize) return true;
    for (const r of def.blocks) {
        if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return true;
    }
    return false;
};
