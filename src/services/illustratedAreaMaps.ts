/**
 * 외곽 허브·종족 거점(엘프/수인/마족)·지역 행정청을 통짜 일러스트로 그리는 정의.
 *
 * - 좌표는 모두 칸(타일) 단위 소수. 캔버스가 자기 칸 크기(외곽·행정 40px, 종족 허브 48px)를 곱해 쓴다.
 * - 문화권 구분 없이 장면별 그림 한 장씩: 외곽 허브 3(일반·신계·마계), 종족 허브 3, 행정청 2(수도·지역)
 * - 걷기 막힘은 그림 위에 사각형으로 따로 정의하고, 문 안내·NPC 자리·가구 안내는 그림에 맞춰 덮어쓴다.
 * - 그림을 못 쓰는 경우(`?illus=off`)는 undefined → 기존 타일 맵 그대로.
 */
import { getPublicUrl, readIllusFlag } from './illustratedCityMaps';
import { CITY_GATE_FLOOR_BLOCKS } from './cityGateFloorBlocks';
import { CITY_GATE_BLENDER_BLOCKS, CITY_GATE_BLENDER_DUNGEON } from './cityGateBlenderBlocks';

export interface AreaRect {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

const R = (x0: number, y0: number, x1: number, y1: number): AreaRect => ({ x0, y0, x1, y1 });

export interface IllustratedAreaBase {
    image: string;
    cols: number;
    rows: number;
    /** 걸을 수 없는 곳 (칸) */
    blocks: AreaRect[];
    /** 그림에서 따로 만든 가림(물체 모양 마스크 + 밑단 깊이 지도). 마스크가 있는 그림에만 붙는다 */
    occ?: { image: string; occluderMask: string; depthMap: string };
}

/**
 * 가림 마스크가 만들어진 그림 ("<폴더>/<그림 이름>", 예: 'area/outskirts_europe', 'faction/mil_europe', 'school/europe_plaza').
 * 마스크 파일은 maps/<폴더>/occ/<그림 이름>.png 와 _depth.png
 */
export const AREA_OCC_KEYS: ReadonlySet<string> = new Set<string>([
    'area/outskirts_africa', 'area/outskirts_americas', 'area/outskirts_arid', 'area/outskirts_divine', 'area/outskirts_east_asia', 'area/outskirts_feraldia', 'area/outskirts_general', 'area/outskirts_magye', 'area/outskirts_northern_europe', 'area/outskirts_southern_europe', 'area/outskirts_south_asia', 'area/outskirts_sylvanar', 'area/contract_beast', 'area/contract_demon', 'area/contract_elf', 'area/secret_beast', 'area/secret_elf', 'area/race_beast', 'area/race_demon', 'area/race_elf',
    'area/temple_int_grand_altar', 'area/temple_int_guardian_sanctum', 'area/temple_int_knight_barracks', 'area/temple_int_reception_hall', 'area/temple_int_foreign_pavilion', 'area/temple_int_divine_forge', 'area/temple_int_elemental_shrine'
]);

export const areaOccFor = (image: string): IllustratedAreaBase['occ'] => {
    const m = /^maps\/([^/]+)\/([^/]+)\.webp$/.exec(image);
    if (!m || !AREA_OCC_KEYS.has(`${m[1]}/${m[2]}`)) return undefined;
    return { image, occluderMask: `maps/${m[1]}/occ/${m[2]}.png`, depthMap: `maps/${m[1]}/occ/${m[2]}_depth.png` };
};

export const isAreaPointBlocked = (def: IllustratedAreaBase, tileSize: number, px: number, py: number): boolean => {
    if (px < 0 || py < 0 || px >= def.cols * tileSize || py >= def.rows * tileSize) return true;
    const tx = px / tileSize;
    const ty = py / tileSize;
    for (const r of def.blocks) {
        if (tx >= r.x0 && tx < r.x1 && ty >= r.y0 && ty < r.y1) return true;
    }
    return false;
};

export const getIllustratedAreaUrl = (def: IllustratedAreaBase): string => getPublicUrl(def.image);

/* ────────────────────────── 외곽 허브 (24x16) ────────────────────────── */

export type OutskirtsHubKind = 'general' | 'divine' | 'magye';

export interface IllustratedOutskirtsHub extends IllustratedAreaBase {
    /** 사냥터 제단 가운데 (칸 좌표). 사냥 구역 순서대로 하나씩 */
    zoneSlots: [number, number][];
    /** 출구: 이 가로 범위(칸)에서 이 높이(칸) 이상 내려가면 나간다 */
    exit: { x0: number; x1: number; y: number };
    /** '도시로 귀환' 이름표 가운데 (칸) */
    exitLabelAt: [number, number];
}

const OUT_COMMON_EDGE: AreaRect[] = [R(0, 0, 0.5, 16), R(23.5, 0, 24, 16)];

const OUT_GENERAL: Omit<IllustratedOutskirtsHub, 'image'> = {
    cols: 24,
    rows: 16,
    zoneSlots: [
        [6.1, 3.0], [9.4, 3.0], [14.8, 3.0], [18.0, 3.0],
        [5.8, 5.7], [9.3, 5.8], [14.8, 5.8], [18.1, 5.8],
        [6.1, 12.5], [18.4, 12.5]
    ],
    exit: { x0: 11.3, x1: 12.8, y: 13.1 },
    exitLabelAt: [12.0, 12.4],
    blocks: [
        ...OUT_COMMON_EDGE,
        // 위쪽 숲과 울타리
        R(0, 0, 24, 1.0), R(0, 0, 2.0, 4.0), R(2.0, 0, 3.5, 2.6), R(3.5, 0, 5.0, 1.7), R(5.0, 0, 6.8, 0.9),
        R(17.0, 0, 19.0, 1.0), R(19.0, 0, 21.0, 2.2), R(21.0, 0, 24, 4.0), R(21.2, 4.0, 24, 9.4),
        R(19.4, 3.4, 21.0, 5.0),
        // 왼쪽 야영지 (천막·모닥불·짐)
        R(1.6, 6.4, 4.3, 8.4), R(3.0, 5.9, 5.0, 7.0), R(5.7, 5.6, 7.4, 7.2), R(6.8, 6.8, 8.6, 8.2),
        R(4.8, 7.6, 5.9, 8.5), R(3.0, 8.4, 4.8, 9.0), R(5.7, 8.5, 7.2, 9.1),
        R(0, 7.5, 2.9, 9.3),
        // 왼쪽 아래 나무·울타리, 오른쪽 아래 숲
        R(0, 9.5, 1.4, 14.5), R(1.2, 12.0, 3.0, 13.8),
        R(20.0, 12.2, 24, 16), R(18.2, 13.7, 20.0, 14.6),
        // 아래쪽 성벽과 성문
        R(4.8, 15.3, 6.2, 16), R(6.2, 14.7, 7.6, 16), R(7.6, 14.1, 8.7, 16), R(8.7, 13.8, 10.2, 16),
        R(10.2, 12.8, 11.3, 16), R(12.8, 12.8, 13.9, 16),
        R(13.9, 13.9, 16.0, 16), R(16.0, 14.6, 17.6, 16), R(17.6, 15.2, 19.4, 16)
    ]
};

const OUT_DIVINE: Omit<IllustratedOutskirtsHub, 'image'> = {
    cols: 24,
    rows: 16,
    zoneSlots: [
        [5.9, 3.6], [9.5, 3.6], [14.5, 3.6], [18.1, 3.6],
        [9.5, 6.8], [14.6, 6.8], [18.4, 6.9],
        [7.9, 12.1], [16.1, 12.1]
    ],
    exit: { x0: 11.3, x1: 12.8, y: 13.1 },
    exitLabelAt: [12.0, 12.4],
    blocks: [
        ...OUT_COMMON_EDGE,
        // 위쪽 난간 벽과 숲
        R(0, 0, 24, 1.2), R(6.8, 1.1, 20.2, 2.1), R(0, 0, 2.2, 9.5), R(2.2, 1.2, 4.8, 2.8), R(2.8, 1.4, 4.2, 4.6),
        R(4.0, 2.2, 5.4, 3.0), R(16.2, 2.0, 18.0, 2.8), R(19.0, 2.0, 20.6, 3.2),
        R(20.2, 1.0, 24, 4.6), R(21.2, 4.6, 24, 9.4), R(20.8, 6.0, 22.6, 8.2),
        // 왼쪽 야영지
        R(2.2, 5.6, 7.0, 7.4), R(2.6, 7.4, 4.6, 9.1), R(5.0, 7.3, 6.0, 8.1), R(0.8, 6.2, 2.4, 9.2),
        // 아래 모서리 바위·숲
        R(0.6, 12.0, 3.0, 14.8), R(20.0, 11.5, 24, 16), R(18.2, 13.6, 20.5, 15.0),
        // 아래쪽 난간과 성문
        R(5.0, 15.3, 6.4, 16), R(6.4, 14.6, 7.8, 16), R(7.8, 14.1, 8.8, 16), R(8.8, 13.5, 10.2, 16),
        R(10.2, 12.8, 11.3, 16), R(12.8, 12.8, 13.8, 16),
        R(13.8, 13.5, 15.9, 16), R(15.9, 14.2, 17.2, 16), R(17.2, 14.8, 19.2, 16)
    ]
};

const OUT_MAGYE: Omit<IllustratedOutskirtsHub, 'image'> = {
    cols: 24,
    rows: 16,
    zoneSlots: [
        [6.3, 3.2], [9.7, 3.2], [14.5, 3.2], [18.0, 3.2],
        [9.6, 5.5], [14.5, 5.5], [18.1, 5.5],
        [7.6, 12.2], [16.2, 12.2]
    ],
    exit: { x0: 11.0, x1: 12.9, y: 13.0 },
    exitLabelAt: [12.0, 12.3],
    blocks: [
        ...OUT_COMMON_EDGE,
        // 위쪽 쇠 울타리와 바깥 숲
        R(0, 0, 24, 2.0),
        R(0, 2.0, 4.1, 3.3), R(0, 3.3, 2.7, 4.6), R(0, 4.6, 2.0, 7.0), R(0, 7.0, 1.6, 12.8),
        R(20.3, 2.0, 24, 3.6), R(21.5, 3.6, 24, 5.2), R(22.2, 5.2, 24, 12.5),
        // 왼쪽 야영지 (천막·모닥불·궤짝)
        R(2.2, 4.5, 8.0, 6.3), R(2.2, 6.4, 5.0, 9.3), R(4.8, 6.5, 5.9, 7.5),
        // 아래쪽 울타리와 철문
        R(0, 12.8, 2.5, 13.5), R(0, 13.5, 5.0, 16), R(5.0, 14.0, 10.4, 16),
        R(10.4, 12.8, 11.0, 16), R(12.9, 12.8, 13.6, 16),
        R(13.6, 14.0, 24, 16), R(20.5, 13.2, 24, 16), R(21.0, 12.5, 24, 13.3)
    ]
};

const OUTSKIRTS_DEFS: Record<OutskirtsHubKind, Omit<IllustratedOutskirtsHub, 'image'>> = {
    general: OUT_GENERAL,
    divine: OUT_DIVINE,
    magye: OUT_MAGYE
};

const OUTSKIRTS_CULTURE_GROUPS: ReadonlySet<string> = new Set([
    'east_asia', 'south_asia', 'arid', 'africa', 'southern_europe', 'northern_europe', 'americas', 'sylvanar', 'feraldia'
]);

export const findIllustratedOutskirtsHub = (kind: OutskirtsHubKind, cultureKey?: string): IllustratedOutskirtsHub | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    const def = OUTSKIRTS_DEFS[kind];
    if (!def) return undefined;
    if (kind === 'general' && cultureKey) {
        const group = OVERLAND_GROUND_GROUP[cultureKey];
        if (group && OUTSKIRTS_CULTURE_GROUPS.has(group)) {
            const image = `maps/area/outskirts_${group}.webp`;
            return { image, ...def, occ: areaOccFor(image) };
        }
    }
    const image = `maps/area/outskirts_${kind}.webp`;
    return { image, ...def, occ: areaOccFor(image) };
};

/* ────────────────────────── 도시 외곽 성문 허브 (24x16) ────────────────────────── */

export interface IllustratedCityGate extends IllustratedAreaBase {
    spawn: [number, number];
    spots: {
        city_gate: [number, number];
        airship: [number, number];
        ship: [number, number];
        portal: [number, number];
        overland: [number, number];
        hunting: [number, number];
        dungeon: [number, number];
    };
    occluders: AreaRect[];
    /** 그림에서 따로 만든 가림(물체 모양 마스크 + 밑단 깊이 지도). 있으면 사각형 가림 대신 쓴다 */
    occ?: { image: string; occluderMask: string; depthMap: string };
}

/** 도시 외곽 그림 중 가림 마스크가 만들어진 묶음 (maps/city_gate/occ/gate_<묶음>.png 와 _depth.png) */
export const CITY_GATE_OCC_GROUPS: ReadonlySet<string> = new Set<string>([
    'abyssalon', 'africa', 'americas', 'arid', 'east_asia', 'europe', 'feraldia', 'northern_europe', 'south_asia', 'southern_europe', 'sylvanar'
]);

const CITY_GATE_GROUPS: ReadonlySet<string> = new Set([
    'east_asia', 'europe', 'southern_europe', 'northern_europe', 'arid',
    'south_asia', 'africa', 'americas', 'sylvanar', 'feraldia', 'abyssalon'
]);

const CITY_GATE_BASE_SPOTS: IllustratedCityGate['spots'] = {
    city_gate: [12.4, 4.2],
    airship: [5.2, 5.2],
    ship: [19.0, 12.2],
    portal: [3.4, 13.4],
    overland: [11.8, 14.3],
    hunting: [20.2, 7.2],
    dungeon: [8.4, 2.8]
};

const CITY_GATE_BASE_BLOCKS: AreaRect[] = [
    // 좌우 외곽
    R(0, 0, 0.8, 16), R(23.2, 0, 24, 16),
    // 상단 성벽 (중앙 성문 통로는 개방)
    R(0, 0, 10.6, 2.6), R(14.2, 0, 24, 2.6), R(0, 0, 24, 1.3),
    // 좌측 중상단 비행선 절벽 테두리 (계단 6.2~8.4는 개방)
    R(0, 6.6, 6.0, 8.6),
    // 우하단 바다/부두 물가 가장자리
    R(20.6, 10.4, 24, 16), R(18.2, 13.4, 24, 16),
    // 하단 좌우 울타리 (중앙 도보 탐험 출구 10.0~13.8은 개방)
    R(0, 14.8, 10.0, 16), R(13.8, 14.8, 24, 16)
];

const CITY_GATE_OVERRIDES: Partial<Record<string, Partial<Pick<IllustratedCityGate, 'spawn' | 'spots' | 'blocks' | 'occluders'>>>> = {
    east_asia: {
        spawn: [14.0, 5.8],
        spots: {
            city_gate: [15.2, 4.4],
            airship: [4.8, 4.8],
            ship: [19.0, 12.4],
            portal: [3.2, 13.5],
            overland: [11.8, 14.3],
            hunting: [20.2, 7.2],
            dungeon: [8.2, 2.8]
        },
        blocks: [
            R(0, 0, 0.8, 16), R(23.2, 0, 24, 16),
            R(0, 0, 13.4, 2.5), R(17.0, 0, 24, 3.2), R(0, 0, 24, 1.2),
            // 동아시아 좌측 비행선 누각 절벽 (계단 6.4~8.2 개방)
            R(0, 6.4, 6.2, 8.8),
            // 시냇물 (다리 9.2~10.4, 14.8~16.2 개방)
            R(8.4, 1.2, 9.8, 4.3), R(13.2, 9.2, 14.6, 11.4),
            // 우하단 바다
            R(20.6, 10.4, 24, 16), R(18.2, 13.4, 24, 16),
            // 하단 울타리
            R(0, 14.8, 10.2, 16), R(13.6, 14.8, 24, 16)
        ],
        occluders: [
            R(13.5, 1.6, 17.0, 4.1), // 상단 동아시아 누각 성문 아치
            R(10.2, 13.2, 13.6, 14.8) // 하단 도보 탐험 문 아치
        ]
    },
    abyssalon: {
        spawn: [14.6, 5.8],
        spots: {
            city_gate: [15.6, 4.4],
            airship: [5.2, 5.8],
            ship: [19.0, 12.4],
            portal: [3.4, 13.4],
            overland: [11.4, 14.3],
            hunting: [19.6, 7.4],
            dungeon: [10.6, 5.2]
        },
        blocks: [
            R(0, 0, 0.8, 16), R(23.2, 0, 24, 16),
            R(0, 0, 14.0, 2.8), R(17.2, 0, 24, 3.6), R(0, 0, 24, 1.2),
            // 우하단 바다
            R(20.6, 10.4, 24, 16), R(18.2, 13.4, 24, 16),
            // 하단 울타리
            R(0, 14.8, 9.6, 16), R(13.2, 14.8, 24, 16)
        ],
        occluders: [
            R(14.0, 1.6, 17.2, 4.1),
            R(9.8, 13.2, 13.2, 14.8)
        ]
    }
};

/**
 * 신계 성문 3종 (scripts/blend_city/sky_gate.py 뼈대): 성문, 던전 입구(왼쪽), 성스러운 사냥터(오른쪽)만 있다.
 * 비행선·선착장·차원문·도보 탐험 자리는 쓰지 않는다.
 */
const SKY_GATE_YIN: ReadonlySet<string> = new Set(['shingye_moon', 'shingye_wind', 'shingye_ice', 'shingye_steel', 'shingye_earth', 'shingye_abyss', 'shingye_void']);
const SKY_GATE_BLOCKS: AreaRect[] = [
    // 섬 바깥과 성벽 뒤
    R(0, 0, 24, 6.5), R(0, 0, 1.3, 11), R(22.7, 0, 24, 11), R(0, 11, 2, 14), R(22, 11, 24, 14), R(0, 14, 24, 16),
    R(0, 12.6, 2.4, 14), R(2.4, 13.4, 4.4, 14), R(21.6, 12.6, 24, 14), R(19.6, 13.4, 21.6, 14),
    // 차원 포탈(게임이 얹는 소품) 몸통
    R(7.4, 7.4, 9.2, 8.3),
    // 던전 바위 언덕
    R(1.6, 9.2, 7.9, 11.6),
    // 신목과 사냥터 기둥
    R(15.8, 8.6, 22.2, 10.2), R(15.8, 10.2, 16.7, 11.2), R(21.3, 10.2, 22.2, 11.2), R(17.5, 11.3, 18.0, 11.8), R(20.0, 11.3, 20.5, 11.8)
];

const skyGate = (cultureKey: string): IllustratedCityGate => {
    const kind = cultureKey === 'shingye' ? 'abode' : SKY_GATE_YIN.has(cultureKey) ? 'yin' : 'yang';
    const image = `maps/city_gate/gate_shingye_${kind}.webp`;
    return {
        image,
        occ: { image, occluderMask: `maps/city_gate/occ/gate_shingye_${kind}.png`, depthMap: `maps/city_gate/occ/gate_shingye_${kind}_depth.png` },
        cols: 24,
        rows: 16,
        spawn: [12.0, 8.0],
        spots: { ...CITY_GATE_BASE_SPOTS, city_gate: [12.0, 6.9], dungeon: [4.85, 12.0], hunting: [19.0, 11.3], portal: [8.3, 8.6] },
        blocks: SKY_GATE_BLOCKS,
        occluders: []
    };
};

/** 성문 외곽은 그림을 이만큼 키워 깐다. 카메라와 인물 크기는 그대로라 걸어 다니는 땅이 넓어진다 */
export const CITY_GATE_SCALE = 1.2;

const enlargeGate = (g: IllustratedCityGate): IllustratedCityGate => {
    const k = CITY_GATE_SCALE;
    const at = ([x, y]: [number, number]): [number, number] => [x * k, y * k];
    const area = (r: AreaRect): AreaRect => ({ x0: r.x0 * k, y0: r.y0 * k, x1: r.x1 * k, y1: r.y1 * k });
    return {
        ...g,
        cols: g.cols * k,
        rows: g.rows * k,
        spawn: at(g.spawn),
        spots: Object.fromEntries(Object.entries(g.spots).map(([id, p]) => [id, at(p)])) as IllustratedCityGate['spots'],
        blocks: g.blocks.map(area),
        occluders: g.occluders.map(area)
    };
};

export const findIllustratedCityGate = (cultureKey?: string): IllustratedCityGate | undefined => {
    const gate = baseCityGate(cultureKey);
    if (!gate) return gate;
    const big = enlargeGate(gate);
    if (cultureKey?.startsWith('shingye')) return big;
    // 던전 입구는 그림 위에 얹는 건물이라 그 몸통만큼 막는다. 문 앞(자리)은 비워 둔다
    const [x, y] = big.spots.dungeon;
    return { ...big, blocks: [...big.blocks, R(x - 1.1, y - 1.5, x + 1.1, y - 0.3)] };
};

/** 던전 입구를 둘 빈 땅 (24x16 기준). 공용 자리는 그림의 성벽 안이라 걸어서 닿지 않았다 */
const CITY_GATE_DUNGEON: Partial<Record<string, [number, number]>> = {
    europe: [10.0, 8.2], southern_europe: [8.4, 9.6], northern_europe: [8.4, 6.4], east_asia: [11.2, 6.6], arid: [9.4, 7.4],
    south_asia: [8.4, 6.0], africa: [9.4, 7.4], americas: [9.4, 7.4], sylvanar: [8.4, 7.4], feraldia: [10.4, 6.8]
};

const baseCityGate = (cultureKey?: string): IllustratedCityGate | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    if (cultureKey?.startsWith('shingye')) return skyGate(cultureKey);
    const rawGroup = cultureKey ? OVERLAND_GROUND_GROUP[cultureKey] : undefined;
    const group = rawGroup && CITY_GATE_GROUPS.has(rawGroup) ? rawGroup : 'europe';
    // 블렌더 뼈대로 다시 칠한 성문은 11곳의 자리가 같고, 막힘도 뼈대 좌표에서 뽑았다
    const drawn = CITY_GATE_BLENDER_BLOCKS[group];
    const ov: (typeof CITY_GATE_OVERRIDES)[string] = drawn
        ? { spots: { ...CITY_GATE_BASE_SPOTS, city_gate: [14.35, 4.4], ship: [18.2, 11.0], dungeon: CITY_GATE_BLENDER_DUNGEON[group] }, blocks: drawn, occluders: [] }
        : CITY_GATE_OVERRIDES[group];
    // 다시 그린 성문은 주소에 번호를 붙인다. 게임이 그림을 주소별로 저장해 두어, 같은 이름이면 옛 그림이 남는다
    const v = drawn ? '?v=2' : '';
    return {
        image: `maps/city_gate/gate_${group}.webp${v}`,
        occ: CITY_GATE_OCC_GROUPS.has(group)
            ? { image: `maps/city_gate/gate_${group}.webp${v}`, occluderMask: `maps/city_gate/occ/gate_${group}.png${v}`, depthMap: `maps/city_gate/occ/gate_${group}_depth.png${v}` }
            : undefined,
        cols: 24,
        rows: 16,
        spawn: ov?.spawn ?? [12.0, 5.4],
        spots: { ...(ov?.spots ?? CITY_GATE_BASE_SPOTS), ...(!drawn && CITY_GATE_DUNGEON[group] ? { dungeon: CITY_GATE_DUNGEON[group]! } : {}) },
        // 그림마다 따로 만든 "걸을 수 있는 바닥" 마스크로 계산한 막힘 (물·절벽·성벽·울타리). 없으면 공용 한 벌
        blocks: ov?.blocks ?? CITY_GATE_FLOOR_BLOCKS[group] ?? CITY_GATE_BASE_BLOCKS,
        occluders: ov?.occluders ?? [
            R(10.8, 1.6, 14.0, 3.9), // 상단 성문 아치
            R(10.0, 13.2, 13.8, 14.8) // 하단 문 아치
        ]
    };
};

/* ────────────────────────── 종족 거점 (34x24) ────────────────────────── */

export type RaceHubIllusKind = 'elf' | 'beast' | 'demon';

export interface IllustratedRaceHub extends IllustratedAreaBase {
    /** 건물 문 앞에서 서는 자리 (칸). 건물 id별 */
    anchors: Record<string, [number, number]>;
    /** 건물 이름표 가운데 (칸) */
    labelAt: Record<string, [number, number]>;
    /** NPC 서는 자리 (칸). NPC id별 */
    npcSpots: Record<string, [number, number]>;
    /** 처음 서는 자리 (칸, 가운데) */
    spawn: [number, number];
}

const RACE_EDGE: AreaRect[] = [R(0, 0, 0.8, 24), R(33.2, 0, 34, 24), R(0, 23.4, 34, 24)];

const RACE_ELF: Omit<IllustratedRaceHub, 'image'> = {
    cols: 34,
    rows: 24,
    spawn: [17.0, 13.0],
    anchors: { elf_audience: [17.3, 10.8], elf_recruits: [8.6, 12.0], elf_shop: [26.5, 12.4], elf_skills: [17.1, 14.8] },
    labelAt: { elf_audience: [17.3, 2.4], elf_recruits: [7.0, 4.0], elf_shop: [28.6, 4.3], elf_skills: [17.1, 17.0] },
    npcSpots: { elf_elder: [17.3, 11.0], elf_captain: [9.6, 12.2], elf_merchant: [26.9, 12.8] },
    blocks: [
        ...RACE_EDGE,
        // 위쪽 숲·성벽
        R(0, 0, 34, 4.3),
        // 왼쪽 건물 (정찰대 병영)과 탑
        R(2.6, 4.2, 10.8, 11.4),
        // 가운데 위 건물 (장로원)과 세계수 뿌리
        R(12.8, 3.5, 21.6, 9.0), R(12.0, 5.0, 13.2, 8.8), R(21.0, 5.0, 22.8, 8.8),
        // 오른쪽 건물 (상점)과 절벽
        R(24.0, 5.2, 33.6, 12.0), R(30.0, 2.5, 34, 14.5),
        // 아래 건물 (비기 전당)
        R(12.8, 15.4, 21.4, 24),
        // 나무·연못·벤치·화단
        R(7.4, 14.0, 9.6, 16.5), R(24.8, 15.0, 26.8, 17.2), R(28.8, 19.5, 31.5, 22.8), R(27.0, 16.2, 30.4, 18.0),
        R(13.2, 11.6, 15.0, 12.4), R(19.3, 11.6, 21.3, 12.4),
        R(10.8, 16.8, 13.2, 18.6), R(20.8, 17.0, 23.0, 18.6),
        // 왼쪽 아래 숲·성벽
        R(0, 15.5, 2.8, 24), R(9.8, 21.5, 13.0, 24), R(0, 12.2, 2.0, 14.2)
    ]
};

const RACE_BEAST: Omit<IllustratedRaceHub, 'image'> = {
    cols: 34,
    rows: 24,
    spawn: [17.0, 13.0],
    anchors: { beast_audience: [17.4, 10.2], beast_recruits: [8.6, 12.2], beast_shop: [25.0, 13.2], beast_skills: [17.0, 14.5] },
    labelAt: { beast_audience: [17.4, 1.4], beast_recruits: [7.0, 5.0], beast_shop: [28.0, 5.0], beast_skills: [17.0, 17.0] },
    npcSpots: { beast_chief: [17.4, 10.8], beast_trainer: [8.8, 12.2], beast_smith: [24.8, 13.4] },
    blocks: [
        ...RACE_EDGE,
        R(0, 0, 34, 1.5),
        // 위쪽 투기장과 양옆 목책
        R(11.3, 1.4, 23.6, 9.6), R(6.5, 1.3, 12.5, 5.0), R(23.0, 1.3, 28.8, 4.8), R(0, 0, 6.5, 7.2),
        // 왼쪽 훈련소
        R(2.4, 5.2, 11.2, 11.8), R(5.2, 11.0, 6.8, 12.9), R(1.6, 12.0, 4.0, 13.8), R(6.6, 12.8, 9.6, 14.2),
        // 오른쪽 대장간
        R(23.8, 5.8, 33.5, 12.8), R(29.4, 2.8, 31.8, 6.0), R(31.5, 1.5, 34, 9.5), R(27.4, 12.3, 29.6, 13.2), R(19.8, 10.8, 21.8, 12.3),
        // 아래 연무장
        R(12.6, 15.2, 22.8, 22.6),
        // 가장자리 절벽·숲·목책
        R(33, 9.5, 34, 24), R(0, 13.8, 2.6, 24), R(7.0, 21.8, 13.5, 24), R(22.2, 21.5, 28.5, 24), R(28.5, 17.5, 34, 24),
        R(26.5, 15.0, 29.8, 18.2)
    ]
};

const RACE_DEMON: Omit<IllustratedRaceHub, 'image'> = {
    cols: 34,
    rows: 24,
    spawn: [17.0, 13.0],
    anchors: { demon_audience: [17.3, 10.4], demon_recruits: [9.4, 12.2], demon_shop: [26.8, 12.8], demon_slaves: [17.2, 15.0] },
    labelAt: { demon_audience: [17.3, 1.4], demon_recruits: [6.5, 3.6], demon_shop: [28.0, 3.0], demon_slaves: [17.2, 17.0] },
    npcSpots: { demon_lord: [17.3, 10.8], demon_broker: [9.4, 12.4], demon_merchant: [26.8, 12.9] },
    blocks: [
        ...RACE_EDGE,
        // 위쪽 숲·절벽
        R(0, 0, 12.4, 3.8), R(22.6, 0, 34, 3.0), R(12.4, 0, 22.6, 0.6),
        // 가운데 위 건물 (의회)
        R(12.4, 0.6, 22.6, 10.0),
        // 왼쪽 건물 (계약관)
        R(2.5, 3.8, 10.8, 11.5),
        // 오른쪽 건물 (암시장)
        R(23.5, 3.5, 33.2, 12.4),
        // 아래 건물 (노예 시장)
        R(11.8, 15.4, 22.8, 23.0),
        // 나무·도깨비불·모닥불
        R(7.0, 13.0, 10.2, 16.8), R(24.4, 13.2, 27.0, 17.0), R(26.0, 17.0, 27.6, 18.6), R(29.4, 17.3, 32.6, 20.5), R(11.0, 8.2, 12.8, 10.6),
        // 가장자리 숲·울타리
        R(0, 15.5, 3.0, 24), R(7.5, 22.0, 13.8, 24), R(22.6, 21.0, 27.5, 24), R(0, 11.5, 2.4, 14.0)
    ]
};

const RACE_DEFS: Record<RaceHubIllusKind, Omit<IllustratedRaceHub, 'image'>> = {
    elf: RACE_ELF,
    beast: RACE_BEAST,
    demon: RACE_DEMON
};

export const findIllustratedRaceHub = (kind: RaceHubIllusKind): IllustratedRaceHub | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    const def = RACE_DEFS[kind];
    if (!def) return undefined;
    const image = `maps/area/race_${kind}.webp`;
    return { image, ...def, occ: areaOccFor(image) };
};

/* ────────────────────────── 지역 행정청 (수도 22x15 / 지역 18x13) ────────────────────────── */

export interface IllustratedAdminHall extends IllustratedAreaBase {
    /** 상호작용 가구의 자리·크기 (칸 x, y, w, h). 가구 key별 */
    propRects: Record<string, [number, number, number, number]>;
    /** 고정 NPC 자리 (칸). NPC id별 */
    npcSpots: Record<string, [number, number]>;
    /** 주둔군 n번째가 서는 자리 */
    garrisonSpot: (idx: number) => [number, number];
    /** 파견 중 동료 n번째가 서는 자리 */
    dispatchSpot: (idx: number) => [number, number];
    /** 출입구 가운데 (칸 x) */
    exitX: number;
}

const ADMIN_CAPITAL: Omit<IllustratedAdminHall, 'image'> = {
    cols: 22,
    rows: 15,
    exitX: 11.0,
    propRects: {
        command_table: [9.5, 3.4, 3.0, 2.0],
        tactics_board: [2.4, 5.0, 1.6, 2.0],
        mil_dispatch_desk: [15.6, 6.6, 2.0, 2.0],
        treasure_chest: [0.6, 9.8, 2.0, 1.6],
        bookshelf: [19.0, 9.5, 2.0, 1.8]
    },
    npcSpots: { adm_overview: [10.8, 5.9], adm_defense: [4.6, 10.2], adm_dispatch: [16.6, 9.4], adm_status: [17.2, 11.6] },
    garrisonSpot: idx => [3.7 + (idx % 3) * 1.8, 10.6 + Math.floor(idx / 3) * 1.4],
    dispatchSpot: idx => [9.6 + idx * 1.6, 8.2],
    blocks: [
        R(0, 0, 0.5, 15), R(21.5, 0, 22, 15),
        // 뒷벽과 옥좌·책상
        R(0, 0, 22, 3.2), R(8.8, 3.2, 13.2, 5.8),
        // 왼쪽 벽·게시판·금고·궤짝
        R(0, 0, 2.4, 8.0), R(2.4, 3.6, 4.4, 8.6), R(0, 8.0, 3.0, 13.6),
        // 오른쪽 벽·서가
        R(19.0, 0, 22, 7.5), R(18.8, 7.5, 22, 13.8), R(15.8, 6.3, 17.6, 8.6),
        // 기둥 밑동·화로·왼쪽 책상
        R(6.3, 8.3, 7.7, 9.7), R(7.6, 5.6, 8.7, 6.3), R(14.7, 8.5, 16.2, 9.7), R(13.7, 5.6, 14.7, 6.3),
        R(7.2, 6.3, 8.3, 8.0), R(13.8, 6.3, 14.8, 8.0), R(5.0, 6.4, 6.4, 8.5),
        // 아래쪽: 출입 아치 기둥, 문짝, 등불, 화분
        R(0, 14.0, 22, 15), R(9.0, 11.0, 9.8, 14.2), R(12.3, 12.1, 13.7, 14.3),
        R(8.2, 12.5, 8.9, 14.2), R(13.5, 12.5, 14.2, 14.3), R(6.1, 12.4, 7.7, 14.2), R(14.5, 12.4, 16.0, 14.2)
    ]
};

const ADMIN_TOWN: Omit<IllustratedAdminHall, 'image'> = {
    cols: 18,
    rows: 13,
    exitX: 9.0,
    propRects: {
        mil_command_podium: [7.5, 4.0, 3.0, 1.8],
        notice_board: [1.4, 3.9, 1.8, 2.0],
        mil_dispatch_desk: [12.2, 3.1, 2.2, 1.8],
        bookshelf: [14.7, 6.6, 2.0, 1.8],
        treasure_chest: [0.5, 8.5, 2.0, 1.4]
    },
    npcSpots: { adm_overview: [8.3, 6.3], adm_defense: [4.2, 6.3], adm_dispatch: [12.9, 6.4], adm_status: [13.1, 9.0] },
    garrisonSpot: idx => [3.5 + idx * 2.6, 8.8],
    dispatchSpot: idx => [4.5 + idx * 3.0, 7.8],
    blocks: [
        R(0, 0, 0.4, 13), R(17.6, 0, 18, 13),
        // 뒷벽·책상·왼쪽 원탁
        R(0, 0, 18, 3.2), R(7.0, 3.2, 10.9, 5.9), R(3.5, 3.2, 5.8, 5.0),
        // 왼쪽 벽·게시판·궤짝·통
        R(0, 0, 2.0, 7.6), R(2.0, 3.0, 3.0, 7.2), R(0, 7.6, 3.1, 11.9), R(0, 9.9, 1.8, 12),
        // 오른쪽 책상·서가·벽
        R(12.0, 3.2, 14.6, 5.0), R(14.5, 4.4, 18, 10.9), R(16.3, 0, 18, 12), R(14.6, 0, 18, 4.5),
        // 아래쪽: 울타리와 출입구, 등불, 오른쪽 아래 짐
        R(0, 11.6, 7.3, 13), R(10.2, 11.6, 18, 13), R(7.1, 10.3, 7.8, 12.4), R(10.1, 10.6, 11.4, 13),
        R(2.7, 10.4, 5.4, 11.8), R(6.3, 10.5, 6.9, 11.6), R(11.3, 10.5, 11.9, 11.6), R(12.8, 10.5, 17.5, 12)
    ]
};

export const findIllustratedAdminHall = (isCapital: boolean): IllustratedAdminHall | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    return isCapital
        ? { image: 'maps/area/admin_capital.webp', ...ADMIN_CAPITAL }
        : { image: 'maps/area/admin_town.webp', ...ADMIN_TOWN };
};

/** 도보탐험 필드 바닥 그림: 문화권 묶음마다 한 장 (나무·바위·물이 없는 평평한 바닥. 가장자리 벽·바다·소품은 코드가 그린다) */
const OVERLAND_GROUND_GROUP: Readonly<Record<string, string>> = {
    korea: 'east_asia', japan: 'east_asia', china: 'east_asia',
    south_asia: 'south_asia', southeast_asia: 'south_asia',
    central_asia: 'arid', middle_east: 'arid', north_africa: 'arid',
    west_africa: 'africa', south_africa: 'africa',
    europe: 'europe', eastern_europe: 'europe',
    southern_europe: 'southern_europe', northern_europe: 'northern_europe',
    north_america: 'americas', south_america: 'americas', oceania: 'americas',
    sylvanar: 'sylvanar', feraldia: 'feraldia', abyssalon: 'abyssalon'
};
/** 그림이 만들어진 묶음 (public/maps/area/ov_<묶음>.webp) */
export const OVERLAND_GROUND_GROUPS: ReadonlySet<string> = new Set<string>([
    'abyssalon', 'africa', 'americas', 'arid', 'east_asia', 'europe', 'feraldia', 'northern_europe', 'south_asia', 'southern_europe', 'sylvanar'
]);

export const findOverlandGroundUrl = (cultureKey: string): string | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    const group = OVERLAND_GROUND_GROUP[cultureKey];
    if (!group || !OVERLAND_GROUND_GROUPS.has(group)) return undefined;
    return getPublicUrl(`maps/area/ov_${group}.webp`);
};

/** 사냥터 필드 바닥 그림: 사냥터 성격(tileKey)에 맞는 묶음. 풀밭은 도시 문화권 묶음을 따르고, 성역 신계는 그림이 없어 기존 타일로 둔다 */
const HUNT_TILE_GROUND_GROUP: Readonly<Record<string, string>> = {
    hunt_tile_asia: 'east_asia',
    hunt_tile_savanna: 'africa',
    hunt_tile_elf: 'sylvanar',
    hunt_tile_magye: 'abyssalon',
    hunt_tile_abyss: 'abyssalon'
};

const SHINGYE_YIN_CULTURES: ReadonlySet<string> = new Set([
    'shingye_moon',
    'shingye_ocean',
    'shingye_ice',
    'shingye_abyss',
    'shingye_void',
]);

export const findHuntFieldGroundUrl = (tileKey: string, cultureKey: string): string | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    if (tileKey === 'hunt_tile_divine' || cultureKey === 'shingye' || cultureKey.startsWith('shingye_')) {
        if (cultureKey === 'shingye') return getPublicUrl('assets/visuals/bg3_arenas/bg3_arena_divine.jpg');
        if (SHINGYE_YIN_CULTURES.has(cultureKey)) return getPublicUrl('maps/area/ov_shingye_yin.webp');
        return getPublicUrl('maps/area/ov_shingye_yang.webp');
    }
    const fixed = HUNT_TILE_GROUND_GROUP[tileKey];
    if (fixed) return OVERLAND_GROUND_GROUPS.has(fixed) ? getPublicUrl(`maps/area/ov_${fixed}.webp`) : undefined;
    return findOverlandGroundUrl(cultureKey) ?? (OVERLAND_GROUND_GROUPS.has('europe') ? getPublicUrl('maps/area/ov_europe.webp') : undefined);
};
