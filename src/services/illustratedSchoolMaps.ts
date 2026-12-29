/**
 * 학교(광장·교정·건물 내부)를 통짜 일러스트로 그리는 정의.
 *
 * - 광장 28x20, 교정 30x20, 건물 내부 18x13칸 (칸 = 40px)
 * - 교정은 초급·중급·고급이 같은 배치라 막힘·문 자리를 한 벌로 공유한다 (그림만 학부 분위기별)
 * - 건물 내부는 모든 문화권이 같은 그림 한 벌
 * 걷기 막힘은 그림 위에 사각형으로 따로 정의하고, 문 안내·가구 안내·NPC 자리는 그림에 맞춰 덮어쓴다.
 * 그림이 없는 문화권·장면은 undefined → 기존 타일 맵 그대로.
 */
import { getPublicUrl, readIllusFlag } from './illustratedCityMaps';
import { DISTRICT_ILLUS_CULTURES, RESIDENTIAL_STREET_GROUP } from './illustratedDistrictMaps';
import { SCHOOL_WIDE } from './schoolWideData';

export type SchoolIllusScene =
    | 'plaza'
    | 'campus_elementary'
    | 'campus_middle'
    | 'campus_high'
    | 'in_office'
    | 'in_training'
    | 'in_library'
    | 'in_classroom_hall'
    | 'in_classroom_martial'
    | 'in_classroom_arcane'
    | 'in_classroom_divine'
    | 'in_dorm_hall'
    | 'in_dorm_room_m'
    | 'in_dorm_room_f'
    | 'in_club_hall'
    | 'in_club_melee'
    | 'in_club_ranged'
    | 'in_club_magic'
    | 'in_club_council'
    | 'in_club_disc';

export interface SchoolIllusRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface IllustratedSchoolDef {
    image: string;
    cols: number;
    rows: number;
    /** 걸을 수 없는 곳 (px) */
    blocks: SchoolIllusRect[];
    /** 건물 문 앞에 서는 자리 (타일). 광장은 학부(Elementary/Middle/High), 교정은 건물(Office…)별 */
    doorAnchors?: Record<string, [number, number]>;
    /** 건물 이름표를 얹을 자리 (타일, 건물 윗부분) */
    labelAt?: Record<string, [number, number]>;
    /** 이 장면의 NPC가 서는 자리. 코드가 만드는 NPC 순서대로 하나씩 차지한다 (타일) */
    npcSpots: [number, number][];
    /** 가구 상호작용 위치(가운데, 타일). 코드가 만드는 props 순서대로, null이면 그대로 */
    propCenters?: ([number, number] | null)[];
    /** 출입구 가운데 (타일 x). 없으면 가운데 */
    exitX?: number;
    /** 캐릭터 위로 다시 덮을 그림 부분(지붕·나무 윗부분). 캐릭터 발이 baseY(px)보다 위(뒤쪽)에 있을 때만 덮는다 */
    occluders?: SchoolIllusOccluder[];
    /** 그림에서 따로 만든 가림(물체 모양 마스크 + 밑단 깊이 지도). 있으면 위의 사각형·타원 가림 대신 쓴다 */
    occ?: { image: string; occluderMask: string; depthMap: string };
}

/** 가림 마스크가 만들어진 학교 그림 (maps/school/occ/<그림 이름>.png 와 _depth.png) */
export const SCHOOL_OCC_KEYS: ReadonlySet<string> = new Set<string>([
    'abyssalon_campus_elementary', 'abyssalon_campus_high', 'abyssalon_campus_middle', 'abyssalon_plaza', 'africa_campus_elementary', 'africa_campus_high', 'africa_campus_middle', 'africa_plaza', 'americas_campus_elementary', 'americas_campus_high', 'americas_campus_middle', 'americas_plaza', 'arid_campus_elementary', 'arid_campus_high', 'arid_campus_middle', 'arid_plaza', 'east_asia_campus_elementary', 'east_asia_campus_high', 'east_asia_campus_middle', 'east_asia_plaza', 'europe_campus_elementary', 'europe_campus_high', 'europe_campus_middle', 'europe_plaza', 'feraldia_campus_elementary', 'feraldia_campus_high', 'feraldia_campus_middle', 'feraldia_plaza', 'northern_europe_campus_elementary', 'northern_europe_campus_high', 'northern_europe_campus_middle', 'northern_europe_plaza', 'southern_europe_campus_elementary', 'southern_europe_campus_high', 'southern_europe_campus_middle', 'southern_europe_plaza', 'south_asia_campus_elementary', 'south_asia_campus_high', 'south_asia_campus_middle', 'south_asia_plaza', 'sylvanar_campus_elementary', 'sylvanar_campus_high', 'sylvanar_campus_middle', 'sylvanar_plaza',
    'in_classroom_arcane', 'in_classroom_divine', 'in_classroom_hall', 'in_classroom_martial', 'in_club_council', 'in_club_disc', 'in_club_hall', 'in_club_magic', 'in_club_melee', 'in_club_ranged', 'in_dorm_hall', 'in_dorm_room_f', 'in_dorm_room_m', 'in_library', 'in_office', 'in_training'
]);

const schoolOcc = (image: string): IllustratedSchoolDef['occ'] => {
    const stem = image.replace(/^maps\/school\//, '').replace(/\.webp$/, '');
    return SCHOOL_OCC_KEYS.has(stem)
        ? { image, occluderMask: `maps/school/occ/${stem}.png`, depthMap: `maps/school/occ/${stem}_depth.png` }
        : undefined;
};

export interface SchoolIllusOccluder {
    shape: 'rect' | 'ellipse';
    x: number;
    y: number;
    w: number;
    h: number;
    /** 이 높이(px)보다 발이 위에 있으면(건물 뒤쪽) 가린다 */
    baseY: number;
    /** 이 높이(px)보다 발이 아래로 내려온 뒤에야 가린다 (없으면 영역에 닿자마자) */
    fromY?: number;
}

/** 타일 좌표 사각형 → px 사각형 */
const T = (x0: number, y0: number, x1: number, y1: number): SchoolIllusRect => ({
    x: Math.round(x0 * 40),
    y: Math.round(y0 * 40),
    w: Math.round((x1 - x0) * 40),
    h: Math.round((y1 - y0) * 40)
});

/** 타일 좌표 가림 영역 → px */
const OCC = (shape: 'rect' | 'ellipse', x0: number, y0: number, x1: number, y1: number, baseY: number, fromY?: number): SchoolIllusOccluder => ({
    shape,
    x: Math.round(x0 * 40),
    y: Math.round(y0 * 40),
    w: Math.round((x1 - x0) * 40),
    h: Math.round((y1 - y0) * 40),
    baseY: Math.round(baseY * 40),
    fromY: fromY === undefined ? undefined : Math.round(fromY * 40)
});

/** 모든 내부 공통: 아래쪽 벽(출입구 7.2~10.8 빼고) */
const ROOM_BOTTOM_WALL = (exitL = 7.2, exitR = 10.8) => [T(0, 11.1, exitL, 13), T(exitR, 11.1, 18, 13)];

const PLAZA: Omit<IllustratedSchoolDef, 'image'> = {
    cols: 28,
    rows: 20,
    blocks: [
        // 건물 3채
        T(1.9, 3.0, 8.9, 9.2), T(10.6, 0, 17.5, 8.0), T(19.0, 0, 28, 9.7),
        // 분수·벤치
        T(12.9, 12.0, 15.1, 13.7), T(10.8, 10.1, 12.2, 10.9), T(15.8, 10.1, 16.9, 10.9), T(9.2, 14.3, 10.4, 15.4), T(17.6, 14.3, 18.8, 15.4),
        // 나무 밑동·가장자리 숲
        T(6.4, 13.4, 7.6, 14.9), T(20.4, 13.4, 21.7, 14.9), T(0, 0, 2.2, 2.4), T(0, 13.5, 1.6, 16.8), T(26.3, 0, 28, 3.0), T(26.2, 13.8, 28, 16.6), T(24.2, 17.2, 25.5, 18.8),
        // 성문(가운데 13.0~15.3만 열림)과 성벽
        T(12.0, 15.9, 13.0, 17.2), T(15.3, 15.9, 16.0, 17.2), T(12.0, 17.2, 13.0, 19.0), T(15.3, 17.2, 16.2, 19.0),
        T(9.9, 17.2, 11.9, 19.0), T(8.0, 18.0, 9.9, 19.6), T(5.6, 19.0, 8.0, 20), T(0, 18.6, 5.6, 20), T(0, 17.5, 3.0, 20),
        T(16.6, 17.0, 18.4, 19.0), T(18.4, 17.9, 22.0, 19.6), T(22.0, 18.8, 28, 20)
    ],
    occluders: [
        // 나무 윗부분: 나무 뒤쪽을 지날 때 가려진다 (밑동 y 14.9)
        OCC('ellipse', 5.4, 11.6, 8.6, 14.4, 14.9), OCC('ellipse', 19.4, 11.6, 22.6, 14.4, 14.9)
    ],
    doorAnchors: { Elementary: [6.8, 10.0], Middle: [14.0, 8.9], High: [21.2, 10.6] },
    labelAt: { Elementary: [5.4, 3.7], Middle: [14.0, 1.5], High: [23.3, 1.5] },
    npcSpots: [
        [11.6, 12.8], [16.6, 12.8], [13.8, 10.6], [9.6, 11.8], [18.6, 11.6], [14.0, 15.0], [11.4, 14.6],
        [16.6, 14.6], [7.8, 10.6], [20.4, 11.2], [4.6, 12.6], [23.4, 12.4], [10.2, 9.6], [18.0, 9.6]
    ]
};

const CAMPUS: Omit<IllustratedSchoolDef, 'image'> = {
    cols: 30,
    rows: 20,
    blocks: [
        // 건물 6채
        T(1.8, 1.6, 8.3, 7.5), T(11.3, 0, 18.3, 6.3), T(21.3, 1.6, 28.8, 7.2),
        T(1.0, 9.4, 8.1, 15.4), T(10.9, 10.9, 18.8, 16.0), T(21.9, 9.9, 29.6, 15.9),
        // 우물·가장자리 숲
        T(14.2, 8.0, 16.0, 9.8), T(0, 0, 1.6, 8.0), T(0, 0, 2.9, 2.2),
        // 아래 성벽 (가운데 13.9~16.3만 열림)
        // 그림의 성벽 윗면은 y≈18.2에서 시작하고 기둥은 17.8부터라, 그보다 위는 걸을 수 있게 둔다
        T(0, 18.1, 12.75, 20), T(17.25, 18.1, 30, 20), T(12.75, 17.8, 13.9, 20), T(16.1, 17.8, 17.25, 20),
        T(0, 16.0, 4.6, 20), T(25.7, 16.8, 30, 20)
    ],
    doorAnchors: {
        Office: [6.4, 8.3], Classroom: [16.0, 7.0], Library: [23.3, 7.9],
        Training: [6.1, 16.0], Club: [15.0, 16.3], Dormitory: [24.0, 16.6]
    },
    labelAt: {
        Office: [5.0, 2.6], Classroom: [15.0, 1.4], Library: [25.0, 2.6],
        Training: [4.8, 10.4], Club: [14.8, 11.6], Dormitory: [25.8, 10.8]
    },
    npcSpots: [
        [12.4, 9.2], [17.8, 9.2], [9.4, 11.8], [9.6, 14.4], [20.2, 11.6], [20.4, 14.4],
        [9.8, 8.8], [20.8, 8.8], [15.0, 7.2], [6.8, 8.8], [24.0, 8.8], [11.0, 9.2]
    ]
};

/** 넓힌 강의실 복도(여러 강의실이 모인 in_classroom_hall)의 칸 수. 과목 강의실 안쪽은 18x13 그대로다 */
export const WIDE_HALL_COLS = 27;
export const WIDE_HALL_ROWS = 18;

const ROOM_DEFS: Record<string, Omit<IllustratedSchoolDef, 'image' | 'cols' | 'rows'> & { cols?: number; rows?: number }> = {
    in_office: {
        blocks: [
            T(0, 0, 18, 3.6), T(3.1, 3.6, 5.9, 4.4), T(12.1, 3.6, 14.4, 4.4), T(7.2, 3.8, 10.8, 5.6), T(0, 4.4, 2.9, 11.1),
            T(15.0, 3.6, 18, 11.1), T(4.2, 5.2, 5.4, 6.8), T(12.4, 5.2, 14.0, 6.8), T(2.9, 7.8, 4.6, 9.8),
            T(13.1, 7.8, 14.9, 9.8), T(2.9, 10.4, 5.4, 11.4), T(13.8, 10.5, 15.0, 11.4), ...ROOM_BOTTOM_WALL()
        ],
        propCenters: [null, null, [4.9, 6.4], [13.3, 6.4], null],
        npcSpots: [[9.0, 6.6], [6.2, 8.8]]
    },
    in_training: {
        blocks: [
            T(0, 0, 18, 4.0), T(0, 4.0, 1.9, 11.5), T(16.3, 4.0, 18, 11.5), T(5.0, 4.1, 6.2, 5.5), T(8.6, 4.1, 9.6, 5.5),
            T(11.8, 4.1, 12.9, 5.5), T(3.7, 8.9, 4.8, 10.4), T(13.1, 8.9, 14.2, 10.4), T(2.0, 10.4, 4.5, 11.4),
            T(12.5, 10.5, 14.2, 11.4), T(15.4, 9.5, 16.3, 11.1), ...ROOM_BOTTOM_WALL()
        ],
        npcSpots: [[9.0, 7.0], [6.5, 8.6]]
    },
    in_library: {
        blocks: [
            T(0, 0, 18, 5.2), T(0, 5.2, 1.4, 11.1), T(1.4, 5.3, 2.8, 7.2), T(0.4, 9.8, 3.0, 11.4), T(3.3, 10.3, 6.8, 11.4),
            T(14.6, 4.4, 18, 11.1), T(13.1, 10.2, 14.6, 11.4), T(4.9, 6.2, 6.3, 8.0), T(8.3, 6.2, 9.7, 8.0), T(11.7, 6.2, 13.1, 8.0),
            ...ROOM_BOTTOM_WALL()
        ],
        propCenters: [[4.8, 5.7], [7.6, 5.7], null, null, [5.6, 7.1], [8.95, 7.1], [12.4, 7.1]],
        npcSpots: [[10.5, 5.8], [3.6, 8.6]]
    },
    in_classroom_hall: {
        cols: WIDE_HALL_COLS,
        rows: WIDE_HALL_ROWS,
        // 위쪽 강의실 3칸과 아래 좌·우 강의실은 문으로만 들어간다. 가운데 아래 방은 출입구에서 복도로 이어지는 길이다
        blocks: [
            T(0, 0, 27, 7.4), T(0, 7.4, 1.6, 18), T(25.4, 7.4, 27, 18),
            T(0, 10.9, 8.9, 18), T(17.9, 10.9, 27, 18),
            T(8.9, 16.9, 12.2, 18), T(14.8, 16.9, 17.9, 18),
            T(1.7, 7.4, 3.1, 8.3), T(6.4, 7.4, 7.2, 8.2), T(7.2, 7.4, 8.9, 8.3), T(9.8, 7.1, 11.6, 8.3), T(11.6, 7.4, 12.3, 8.2),
            T(15.4, 7.5, 17.3, 8.2), T(18.0, 7.1, 19.9, 8.3), T(19.7, 7.4, 20.5, 8.2), T(24.3, 7.4, 25.3, 8.3),
            T(1.7, 10.1, 2.6, 10.9), T(24.6, 10.1, 25.5, 10.9),
            T(7.2, 10.3, 8.9, 10.9), T(9.9, 10.3, 11.8, 10.9), T(15.5, 10.3, 17.4, 10.9), T(18.1, 10.3, 19.8, 10.9),
            T(9.6, 11.7, 11.4, 13.3), T(9.6, 13.4, 10.8, 15.3), T(16.2, 12.0, 17.8, 15.0), T(9.6, 15.4, 11.6, 16.9), T(15.5, 15.4, 17.4, 16.6)
        ],
        propCenters: [[5.0, 7.0], [13.5, 7.0], [21.8, 7.0], [5.0, 11.3], [13.5, 11.2], [21.8, 11.3]],
        npcSpots: [[16.8, 9.5], [7.4, 9.6], [20.8, 9.6]]
    },
    in_classroom_martial: {
        blocks: [
            T(0, 0, 18, 4.4), T(0, 4.4, 3.3, 11.5), T(10.3, 3.8, 11.3, 5.0), T(3.4, 9.4, 4.9, 10.6), T(5.2, 9.4, 6.7, 10.6),
            T(12.7, 9.4, 13.8, 10.6), T(13.3, 4.5, 15.0, 8.9), T(14.9, 4.0, 18, 11.5), ...ROOM_BOTTOM_WALL()
        ],
        propCenters: [null, [10.8, 5.6], null, null, null, null, null],
        npcSpots: [[7.6, 5.3], [5.6, 8.2], [11.5, 8.2]]
    },
    in_classroom_arcane: {
        blocks: [
            T(0, 0, 18, 4.4), T(7.3, 4.2, 8.5, 5.6), T(9.0, 4.4, 10.8, 5.7), T(12.2, 0, 14.9, 5.0), T(3.0, 4.4, 4.9, 5.4),
            T(0, 4.4, 1.8, 11.5), T(1.8, 5.6, 3.7, 7.6), T(15.0, 4.4, 18, 11.5), T(4.3, 8.1, 6.4, 9.3), T(8.0, 8.1, 10.0, 9.3),
            T(11.7, 8.1, 13.8, 9.3), T(0.4, 10.0, 2.3, 11.3), T(2.3, 10.1, 3.7, 11.3), T(14.5, 10.0, 17.5, 11.2), ...ROOM_BOTTOM_WALL()
        ],
        propCenters: [null, [8.0, 5.3], null, null, null, null, null],
        npcSpots: [[9.4, 6.9], [4.3, 7.2], [13.3, 7.2]]
    },
    in_classroom_divine: {
        blocks: [
            T(0, 0, 18, 4.4), T(4.5, 0, 6.0, 4.6), T(12.0, 0, 13.5, 4.6), T(6.0, 3.9, 11.8, 5.8),
            T(0, 4.4, 1.7, 11.5), T(1.7, 7.3, 2.9, 8.6), T(3.1, 4.6, 4.1, 5.9), T(13.7, 4.6, 14.8, 5.9), T(15.2, 7.3, 16.4, 8.6),
            T(16.2, 4.4, 18, 11.5), T(4.5, 8.8, 6.9, 10.3), T(7.8, 8.8, 10.2, 10.3), T(11.1, 8.8, 13.4, 10.3),
            T(0.2, 10.0, 1.8, 11.3), T(16.6, 10.0, 18, 11.3), ...ROOM_BOTTOM_WALL()
        ],
        propCenters: [null, [9.1, 5.0], null, null, null, null, null],
        npcSpots: [[7.0, 6.8], [4.2, 7.6], [14.0, 7.2]]
    },
    in_dorm_hall: {
        exitX: 11.0,
        blocks: [
            T(0, 0, 18, 5.2), T(0, 8.6, 8.8, 13), T(13.2, 8.6, 18, 13), T(8.8, 9.8, 9.9, 13), T(12.3, 9.8, 13.2, 13),
            T(8.0, 6.7, 10.0, 7.7), T(9.5, 5.8, 10.3, 6.7), T(1.1, 5.0, 2.7, 5.9), T(0, 5.2, 0.6, 8.6), T(17.4, 5.2, 18, 8.6)
        ],
        propCenters: [[3.5, 4.4], [9.0, 4.4], [14.5, 4.4], [2.5, 9.6], [6.7, 9.6], [15.0, 9.6]],
        npcSpots: [[6.8, 6.6]]
    },
    in_dorm_room_m: {
        blocks: [
            T(0, 0, 18, 3.9), T(4.5, 3.9, 6.4, 6.0), T(8.2, 3.9, 10.0, 6.0), T(11.8, 3.9, 13.4, 6.0), T(0, 3.9, 2.0, 11.5),
            T(2.0, 6.8, 3.2, 8.2), T(3.2, 4.7, 3.9, 6.5), T(14.2, 4.5, 15.1, 6.6), T(15.0, 6.9, 18, 11.5), T(7.4, 6.6, 10.0, 7.8),
            T(8.5, 7.8, 9.3, 8.7), T(0.4, 9.9, 5.5, 11.4), T(13.5, 10.5, 15.0, 11.4), ...ROOM_BOTTOM_WALL()
        ],
        npcSpots: [[11.4, 7.8], [4.2, 7.8], [6.0, 9.6], [11.2, 9.8], [13.2, 8.6], [9.0, 9.8], [5.2, 6.9], [12.4, 6.6], [7.2, 10.0]]
    },
    in_dorm_room_f: {
        blocks: [
            T(0, 0, 18, 3.1), T(4.7, 3.1, 6.6, 5.8), T(8.2, 3.1, 10.0, 5.8), T(11.6, 3.1, 13.3, 5.8), T(0, 3.1, 1.8, 11.5),
            T(2.5, 4.7, 4.1, 7.7), T(1.4, 7.8, 3.1, 10.4), T(13.9, 3.1, 18, 11.5), T(7.7, 6.0, 10.2, 7.7), T(8.6, 7.7, 9.5, 8.2),
            T(6.1, 5.3, 7.4, 7.2), T(10.5, 5.3, 11.9, 7.2), T(2.5, 10.4, 4.7, 11.4), T(12.0, 10.5, 13.5, 11.4), T(1.5, 10.4, 2.6, 11.4),
            ...ROOM_BOTTOM_WALL()
        ],
        npcSpots: [[11.4, 8.0], [4.6, 8.4], [6.0, 9.6], [11.2, 9.8], [12.8, 8.8], [9.0, 9.6], [5.2, 7.8], [12.6, 6.8], [7.4, 9.9]]
    },
    in_club_hall: {
        blocks: [
            T(0, 0, 18, 4.2), T(0, 4.2, 1.6, 13), T(16.7, 4.2, 18, 13),
            T(0, 6.5, 6.4, 13), T(11.5, 6.5, 18, 13), T(6.0, 10.0, 7.1, 13), T(10.9, 10.0, 12.0, 13),
            T(6.3, 5.9, 6.9, 6.5), T(11.1, 5.9, 11.7, 6.5), T(7.0, 4.2, 8.1, 4.6), T(14.6, 4.2, 16.2, 5.0), T(2.3, 4.2, 3.2, 4.8),
            T(1.8, 5.0, 2.7, 6.4), T(15.4, 5.0, 16.3, 6.4)
        ],
        propCenters: [[4.5, 3.5], [9.0, 3.4], [13.5, 3.4], [5.7, 9.0], [12.3, 9.0]],
        // 아래 두 동아리실은 안으로 못 들어가므로, 4·5번 NPC는 복도 쪽 문 앞(벽 바깥)에 세운다
        npcSpots: [[4.6, 5.3], [9.0, 5.4], [13.6, 5.3], [7.7, 8.8], [10.3, 8.8]]
    },
    in_club_melee: {
        blocks: [
            T(0, 0, 18, 4.6), T(0, 4.4, 3.2, 11.4), T(3.1, 5.5, 4.3, 6.7), T(3.6, 7.8, 5.0, 9.8), T(14.8, 4.4, 18, 11.4),
            T(12.9, 8.4, 14.7, 10.7), T(4.1, 2.4, 6.1, 5.0), T(11.8, 2.4, 14.4, 5.0), ...ROOM_BOTTOM_WALL()
        ],
        propCenters: [null, null, [13.7, 9.2], null, null],
        npcSpots: [[6.8, 6.4], [11.2, 6.8], [8.0, 8.6], [10.0, 9.4], [6.0, 10.0], [8.0, 10.2], [10.8, 10.0], [5.6, 7.2]]
    },
    in_club_ranged: {
        blocks: [
            T(0, 0, 18, 4.6), T(0, 4.6, 3.4, 11.4), T(3.8, 7.1, 5.5, 8.2), T(3.0, 10.3, 5.4, 11.4), T(6.1, 5.0, 11.9, 6.3),
            T(6.9, 6.2, 7.8, 7.2), T(8.0, 6.2, 8.8, 7.2), T(9.2, 6.2, 10.0, 7.2), T(10.4, 6.2, 11.2, 7.2), T(12.7, 8.0, 15.2, 9.9),
            T(15.2, 4.6, 18, 11.4), T(12.7, 10.7, 15.2, 11.4), ...ROOM_BOTTOM_WALL()
        ],
        propCenters: [null, null, [9.0, 6.2], null, null],
        npcSpots: [[6.4, 9.0], [10.8, 8.4], [8.2, 9.0], [9.6, 10.2], [11.4, 9.8], [6.2, 7.6], [12.0, 7.2], [8.0, 7.8]]
    },
    in_club_magic: {
        blocks: [
            T(0, 0, 18, 4.4), T(6.0, 4.3, 12.0, 6.6), T(0, 4.4, 2.3, 11.4), T(2.3, 7.0, 3.7, 9.7), T(3.9, 9.8, 5.2, 10.8),
            T(14.8, 4.0, 18, 10.4), T(0, 10.1, 7.2, 13), T(10.8, 10.1, 18, 13)
        ],
        propCenters: [null, null, [9.0, 6.6], null, null],
        npcSpots: [[7.0, 8.0], [11.8, 8.2], [5.2, 7.2], [9.5, 9.2], [12.8, 9.2], [8.2, 9.4], [13.2, 6.6], [5.4, 9.0]]
    },
    in_club_council: {
        blocks: [
            T(0, 0, 18, 4.4), T(7.3, 4.3, 11.3, 5.9), T(0, 4.4, 3.3, 11.4), T(3.6, 7.0, 6.5, 10.2), T(12.3, 7.2, 14.7, 10.2),
            T(13.0, 4.1, 14.7, 5.9), T(14.8, 5.5, 15.6, 6.9), T(15.6, 4.4, 18, 11.4), T(12.7, 10.6, 15.0, 11.4), ...ROOM_BOTTOM_WALL()
        ],
        propCenters: [null, null, [9.3, 6.2], null, null],
        npcSpots: [[6.9, 6.6], [10.8, 7.6], [7.2, 9.0], [10.6, 9.6], [11.6, 6.6], [9.0, 8.4], [4.4, 6.0], [13.4, 6.2]]
    },
    in_club_disc: {
        blocks: [
            T(0, 0, 18, 4.6), T(0, 4.4, 3.4, 11.4), T(3.4, 4.8, 4.5, 6.5), T(3.6, 7.8, 5.0, 10.4), T(14.7, 4.4, 18, 11.4),
            T(12.9, 8.4, 14.7, 10.4), T(4.0, 2.3, 6.2, 5.0), T(11.8, 2.3, 14.5, 5.0), ...ROOM_BOTTOM_WALL()
        ],
        propCenters: [null, null, [9.0, 6.4], null, null],
        npcSpots: [[6.6, 6.8], [11.2, 7.4], [8.0, 8.8], [10.0, 9.6], [6.0, 10.0], [8.0, 10.2], [11.0, 9.8], [5.8, 7.8]]
    }
};

/**
 * 넓힌 그림용 배치: 건물·가구 크기는 그대로 두고 사이만 k배로 벌어진다 (scripts/blend_city/school3d.py).
 * 건물 기준점(가운데 x, 밑단 y)이 k배 자리로 옮겨 가므로 문 앞 자리는 건물 밑단에서, 이름표는 건물과 같이 옮긴다.
 */
const widen = (def: IllustratedSchoolDef, blockKey: string): IllustratedSchoolDef => {
    const k = SCHOOL_WIDE.k;
    const rects = SCHOOL_WIDE.blocks[blockKey];
    if (!rects) return def;
    const scale = ([x, y]: [number, number]): [number, number] => [x * k, y * k];
    // 원래 배치에서 문·이름표가 속한 건물 (가장 가까운 큰 막힘 사각형)
    const owner = ([x, y]: [number, number]) => {
        const big = def.blocks.filter(r => r.w >= 200 && r.h >= 200);
        const dist = (r: SchoolIllusRect) => Math.hypot((r.x + r.w / 2) / 40 - x, (r.y + r.h) / 40 - y);
        return big.reduce((best, r) => (dist(r) < dist(best) ? r : best), big[0]);
    };
    const doorAnchors = def.doorAnchors && Object.fromEntries(Object.entries(def.doorAnchors).map(([name, p]) => {
        const r = owner(p);
        return [name, [(r.x + r.w / 2) / 40 * k, (r.y + r.h) / 40 * k + 0.8] as [number, number]];
    }));
    const labelAt = def.labelAt && Object.fromEntries(Object.entries(def.labelAt).map(([name, p]) => {
        const r = owner(def.doorAnchors?.[name] ?? p);
        return [name, [p[0] + (r.x + r.w / 2) / 40 * (k - 1), p[1] + (r.y + r.h) / 40 * (k - 1)] as [number, number]];
    }));
    return {
        ...def,
        cols: def.cols * k,
        rows: def.rows * k,
        blocks: rects.map(([x, y, w, h]) => ({ x, y, w, h })),
        doorAnchors,
        labelAt,
        // 벤치 같은 막힘 위에 걸친 자리는 바로 아래 빈 곳으로 내린다
        npcSpots: def.npcSpots.map(p => {
            const [x, y] = scale(p);
            let fy = y;
            while (fy < y + 3 && rects.some(([bx, by, bw, bh]) => x * 40 > bx && x * 40 < bx + bw && fy * 40 > by && fy * 40 < by + bh)) fy += 0.25;
            return [x, fy] as [number, number];
        }),
        propCenters: def.propCenters?.map(p => (p ? scale(p) : null)),
        exitX: def.exitX === undefined ? undefined : def.exitX * k,
        occluders: undefined
    };
};

/** 이 문화권 묶음에서 그림 학교가 준비된 묶음 */
const SCHOOL_ILLUS_GROUPS: ReadonlySet<string> = new Set([
    'europe', 'east_asia', 'south_asia', 'arid', 'africa', 'southern_europe',
    'northern_europe', 'americas', 'sylvanar', 'feraldia', 'abyssalon'
]);

export const findIllustratedSchoolMap = (cultureKey: string, scene: SchoolIllusScene): IllustratedSchoolDef | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    if (!DISTRICT_ILLUS_CULTURES.has(cultureKey)) return undefined;
    const group = RESIDENTIAL_STREET_GROUP[cultureKey];
    if (!group || !SCHOOL_ILLUS_GROUPS.has(group)) return undefined;
    if (scene === 'plaza') {
        const image = `maps/school/${group}_plaza.webp`;
        const plaza = { image, ...PLAZA, occ: schoolOcc(image) };
        // 그림마다 더 막은 곳이 있으면 그 그림의 막힘을, 없으면 공통 막힘을 쓴다
        const key = `${group}_plaza`;
        return SCHOOL_WIDE.groups.includes(group) ? widen(plaza, SCHOOL_WIDE.blocks[key] ? key : 'plaza') : plaza;
    }
    if (scene.startsWith('campus_')) {
        // 초급·중급·고급은 배치가 같고 그림 분위기만 다르다
        const image = `maps/school/${group}_${scene}.webp`;
        const campus = { image, ...CAMPUS, occ: schoolOcc(image) };
        const key = `${group}_${scene}`;
        return SCHOOL_WIDE.groups.includes(group) ? widen(campus, SCHOOL_WIDE.blocks[key] ? key : 'campus') : campus;
    }
    const room = ROOM_DEFS[scene];
    if (!room) return undefined;
    const roomImage = `maps/school/${scene}.webp`;
    const def = { image: roomImage, cols: 18, rows: 13, ...room, occ: schoolOcc(roomImage) };
    return SCHOOL_WIDE.rooms && scene.startsWith('in_classroom') ? widen(def, scene) : def;
};

export const getIllustratedSchoolUrl = (def: IllustratedSchoolDef): string => getPublicUrl(def.image);

export const isSchoolIllusPointBlocked = (def: IllustratedSchoolDef, tileSize: number, px: number, py: number): boolean => {
    if (px < 0 || py < 0 || px >= def.cols * tileSize || py >= def.rows * tileSize) return true;
    for (const r of def.blocks) {
        if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return true;
    }
    return false;
};
