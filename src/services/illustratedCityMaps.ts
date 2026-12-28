/**
 * 통짜 일러스트 도시 맵.
 *
 * 기존 도시 캔버스(CityRpgCanvas)는 건물·길을 타일로 조립해 그린다. 이 모듈은 그 대신
 * "배경 그림 한 장 + 막힌/걸을 수 있는 영역 + 문 위치"만 정해 주면 같은 캔버스가 그대로 동작하게 한다.
 * (시설 입구·NPC·성문·약속·우연한 만남 등 도시 캔버스의 역할은 그대로 유지)
 *
 * 구조: 문화권(korea, japan …) × 등급(capital / city / town) 마다 그림이 한 장씩 있고,
 * 같은 등급의 그림은 같은 배치도(Layout)로 그렸기 때문에 막힘·문 위치를 등급별로 공유한다.
 * 그림 파일: public/maps/city/<문화권>_<등급>.webp
 */
import { CityPortalNode, CityTilemapData, CITY_TILE_SIZE } from './cityTilemapEngine';
import type { CityTier } from '../types';
import { CityCultureKey, getParentCultureKey } from './cityAssetManifest';
import { isBlendSix, isBlendTest, type BlendCityArt } from './blendCity';

export interface PixelRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

interface TileSpot {
    tx: number;
    ty: number;
}

export type IllustratedTierKey = 'capital' | 'city' | 'town';

export interface IllustratedLayout {
    cols: number;
    rows: number;
    /** 좌표(blocks·walkable)를 잰 기준 그림 크기. 실제 그림은 cols*40 × rows*40 으로 늘려 그린다 */
    srcW: number;
    srcH: number;
    /** 걸을 수 없는 영역 (기준 그림 픽셀 좌표) */
    blocks: PixelRect[];
    /** 캐릭터가 뒤로 지나갈 때 가려지는 나무 윗부분 (아래 변이 기준선). 건물 지붕은 blocks 에서 자동 계산 */
    canopies?: PixelRect[];
    /**
     * 마스크에 없는 큰 지붕(성문 지붕 등)을 다각형으로 정확히 오려 캐릭터 위에 덮는다 (기준 그림 픽셀 좌표).
     * baseY 가 기준선: 이 선보다 위(뒤)에서 걷는 캐릭터는 지붕 밑에 들어가 가려지고, 아래(앞)에 서면 지붕 앞에 보인다
     */
    roofPolys?: Array<{ pts: Array<[number, number]>; baseY: number }>;
    /** 있으면 "이 영역들 밖은 모두 막힘" (길 위주로 걷는 맵). blocks 는 그 안에서 다시 막는 곳 */
    walkable?: PixelRect[];
    /** 시설 입구 후보 (중요한 순서대로). 이 칸 1.6칸 이내에서 상호작용 */
    doors: TileSpot[];
    /** 월드맵으로 나가는 성문 */
    gate: TileSpot;
    spawn: TileSpot;
    npcSpots: TileSpot[];
    /** blocks 가 이미 밑동만 잰 것이면 true (지붕 몫을 덜어 내지 않는다) */
    exactBlocks?: boolean;
    /** 블렌더로 만든 벨트스크롤 그림 (blendCity.ts) */
    blend?: BlendCityArt;
}

export interface IllustratedCityMapDef extends IllustratedLayout {
    id: string;
    /** public/ 기준 가림 마스크 경로 (지붕·나무 모양만 캐릭터 위에 덮는다) */
    occluderMask?: string;
    /** public/ 기준 경로 */
    image: string;
}

const B = (x: number, y: number, w: number, h: number): PixelRect => ({ x, y, w, h });

/**
 * 건물 막힘은 아랫부분(밑동)만 남기고, 윗부분(지붕)은 걸어 들어가 겹칠 수 있게 한다.
 * 사선 시점 그림이라 지붕 쪽은 건물 뒤쪽 공간이다. 작은 것(나무·가로등)과 맵 아래 가장자리 성벽은 그대로 둔다.
 */
const footprint = (r: PixelRect, srcH: number): PixelRect => {
    if (r.h < 70 || r.y + r.h >= srcH - 4) return r;
    const keep = Math.round(r.h * 0.45);
    return { ...r, y: r.y + r.h - keep, h: keep };
};

/** 대도시: 사선 시점 분수 광장 (1360×760 기준) */
const CITY_LAYOUT: IllustratedLayout = {
    cols: 34,
    rows: 19,
    srcW: 1360,
    srcH: 760,
    blocks: [
        B(85, 0, 70, 55), B(155, 0, 135, 100), B(290, 0, 65, 160), B(355, 0, 245, 205), B(515, 205, 70, 40), B(312, 300, 22, 28),
        B(0, 115, 235, 265), B(0, 380, 145, 95), B(0, 475, 185, 165), B(180, 145, 105, 140), B(210, 280, 65, 70), B(125, 395, 105, 95),
        B(185, 505, 100, 105), B(310, 540, 22, 20), B(0, 640, 95, 60), B(320, 720, 120, 40), B(380, 680, 70, 80), B(435, 635, 260, 125),
        B(705, 695, 305, 65), B(765, 645, 140, 50), B(905, 585, 65, 110), B(690, 655, 75, 45), B(580, 0, 75, 70), B(682, 0, 310, 200),
        B(980, 0, 80, 155), B(1030, 0, 150, 85), B(1255, 5, 105, 180), B(1095, 175, 205, 215), B(1135, 150, 60, 30), B(1065, 280, 70, 85),
        B(1030, 300, 20, 28), B(777, 205, 63, 40), B(1115, 395, 85, 105), B(1080, 500, 115, 115), B(1190, 385, 95, 250), B(1225, 380, 135, 170),
        B(1285, 495, 75, 180), B(1265, 620, 95, 110), B(1032, 550, 20, 14), B(580, 370, 220, 125), B(625, 295, 95, 80), B(627, 320, 28, 25),
        B(702, 320, 28, 25), B(490, 402, 25, 53), B(845, 402, 25, 53), B(642, 505, 73, 27), B(1295, 90, 65, 295)
    ],
    doors: [
        { tx: 4, ty: 2 }, { tx: 12, ty: 4 }, { tx: 19, ty: 3 }, { tx: 28, ty: 1 }, { tx: 3, ty: 9 }, { tx: 3, ty: 15 },
        { tx: 29, ty: 8 }, { tx: 30, ty: 14 }, { tx: 14, ty: 3 }, { tx: 4, ty: 11 }, { tx: 28, ty: 11 },
        { tx: 16, ty: 13 }, { tx: 12, ty: 10 }, { tx: 21, ty: 10 }, { tx: 8, ty: 7 }, { tx: 25, ty: 7 }, { tx: 8, ty: 13 }, { tx: 25, ty: 13 }
    ],
    gate: { tx: 3, ty: 17 },
    spawn: { tx: 5, ty: 16 },
    npcSpots: [
        { tx: 8, ty: 9 }, { tx: 10, ty: 13 }, { tx: 14, ty: 14 }, { tx: 18, ty: 14 }, { tx: 22, ty: 13 }, { tx: 24, ty: 9 },
        { tx: 16, ty: 5 }, { tx: 20, ty: 6 }, { tx: 12, ty: 6 }, { tx: 7, ty: 12 }, { tx: 26, ty: 12 }, { tx: 15, ty: 15 }
    ]
};

/** 수도: 왕궁 + 중앙 광장 + 대로 + 성벽 성문 (1344×756 기준 좌표) */
const CAPITAL_LAYOUT: IllustratedLayout = {
    cols: 40,
    rows: 22,
    srcW: 1344,
    srcH: 756,
    canopies: [B(60, 385, 60, 65), B(555, 470, 45, 60), B(750, 470, 45, 60), B(1030, 285, 45, 55), B(885, 395, 50, 50)],
    // 성문 누각 지붕: 그림에서 잰 윤곽(날개 포함). 길을 따라 내려오면 지붕 밑으로 들어가 가려졌다가 문 앞에서 나타난다
    roofPolys: [{
        pts: [[598, 602], [738, 602], [764, 618], [768, 646], [760, 660], [745, 666], [595, 666], [580, 660], [576, 648], [578, 620]],
        baseY: 666
    }],
    blocks: [
        B(320, 0, 715, 210), B(0, 120, 200, 130), B(0, 40, 110, 135), B(120, 0, 255, 100), B(215, 165, 85, 80),
        B(118, 195, 315, 150), B(0, 235, 95, 120), B(20, 485, 125, 125), B(160, 350, 255, 185), B(370, 455, 205, 185), B(610, 305, 140, 100),
        B(915, 160, 155, 180), B(1125, 235, 140, 115), B(1050, 150, 175, 120), B(1280, 235, 64, 100), B(1000, 0, 140, 70), B(1250, 50, 94, 95),
        B(935, 350, 290, 170), B(1235, 380, 109, 115), B(1200, 485, 125, 105), B(780, 455, 185, 185), B(1000, 585, 155, 95), B(210, 585, 165, 105),
        B(0, 660, 600, 96), B(720, 660, 624, 96), B(0, 570, 50, 120), B(1290, 570, 54, 130), B(0, 375, 65, 110),
        // 성문 좌우 기둥과 맨 아래 경계만 막고 중앙 성문 통로(x=622~702)는 열어 둔다
        B(598, 655, 24, 65), B(702, 655, 24, 65), B(600, 725, 125, 31)
    ],
    doors: [
        { tx: 20, ty: 5 },
        { tx: 6, ty: 9 }, { tx: 12, ty: 9 }, { tx: 28, ty: 9 }, { tx: 34, ty: 9 }, { tx: 29, ty: 14 }, { tx: 33, ty: 14 },
        { tx: 2, ty: 17 }, { tx: 7, ty: 15 }, { tx: 12, ty: 18 }, { tx: 25, ty: 18 }, { tx: 37, ty: 17 }, { tx: 6, ty: 2 }, { tx: 9, ty: 1 },
        { tx: 17, ty: 12 }, { tx: 23, ty: 12 }, { tx: 20, ty: 13 }, { tx: 15, ty: 8 }, { tx: 25, ty: 8 }, { tx: 4, ty: 12 }, { tx: 36, ty: 12 }
    ],
    gate: { tx: 20, ty: 20 },
    spawn: { tx: 20, ty: 15 },
    npcSpots: [
        { tx: 8, ty: 11 }, { tx: 11, ty: 11 }, { tx: 29, ty: 11 }, { tx: 32, ty: 11 }, { tx: 16, ty: 8 }, { tx: 24, ty: 8 },
        { tx: 20, ty: 17 }, { tx: 18, ty: 12 }, { tx: 22, ty: 12 }, { tx: 14, ty: 13 }, { tx: 26, ty: 13 }, { tx: 19, ty: 16 }
    ]
};

/** 소도시: 중앙 큰 나무·우물 광장 + 집 8채 (900×506 기준 좌표) */
const TOWN_LAYOUT: IllustratedLayout = {
    cols: 28,
    rows: 16,
    srcW: 900,
    srcH: 506,
    canopies: [B(0, 55, 55, 75), B(0, 285, 70, 75), B(860, 35, 40, 80)],
    blocks: [
        B(225, 5, 160, 140), B(520, 5, 150, 140), B(700, 0, 110, 50), B(110, 0, 105, 45), B(45, 85, 165, 150), B(695, 110, 170, 155),
        B(90, 280, 175, 175), B(640, 280, 180, 160), B(390, 130, 130, 110),
        // 우물·돌담·울타리·수레
        B(470, 240, 50, 50), B(330, 445, 60, 60), B(525, 450, 70, 55), B(140, 50, 85, 45), B(675, 45, 90, 50), B(335, 398, 55, 55), B(525, 398, 55, 50), B(75, 335, 55, 25), B(10, 225, 65, 45)
    ],
    doors: [
        { tx: 9, ty: 4 }, { tx: 17, ty: 4 }, { tx: 24, ty: 1 }, { tx: 5, ty: 1 }, { tx: 5, ty: 6 }, { tx: 23, ty: 7 }, { tx: 4, ty: 13 }, { tx: 21, ty: 13 },
        { tx: 11, ty: 8 }, { tx: 17, ty: 8 }, { tx: 14, ty: 5 }, { tx: 14, ty: 11 }, { tx: 7, ty: 10 }, { tx: 21, ty: 10 }
    ],
    gate: { tx: 14, ty: 14 },
    spawn: { tx: 14, ty: 10 },
    npcSpots: [
        { tx: 12, ty: 9 }, { tx: 16, ty: 9 }, { tx: 10, ty: 5 }, { tx: 18, ty: 5 }, { tx: 8, ty: 12 }, { tx: 20, ty: 12 }, { tx: 14, ty: 12 }, { tx: 12, ty: 7 }
    ]
};

/**
 * 신계·마계 도시: 학교·상점이 없고 시설이 신전(궁궐)·던전·사냥터 문·표지판·(수도 전용 시설)뿐이다.
 * 포털 순서가 engine 의 placeBuilding 순서와 같다: 신전/궁궐 → 던전 → 사냥터 → 표지판 → 아레나/심연탑.
 * 걸을 수 있는 범위를 안뜰로 한정한다 (1344×756 기준).
 */
const SACRED_LAYOUT: IllustratedLayout = {
    cols: 34,
    rows: 19,
    srcW: 1344,
    srcH: 756,
    // 안뜰 전체를 걸을 수 있고, 눈으로 봐서 못 지나가는 곳(건물·성벽·탑·물길·분수·난간·성문 탑)만 막는다.
    // 성문 통로는 성문 문짝 앞까지 열어 걸어서 문으로 다가가 나갈 수 있게 하고, 양옆 탑 위로는 못 올라간다.
    walkable: [B(120, 120, 1110, 490), B(625, 600, 95, 100)],
    canopies: [
        B(340, 155, 75, 70), B(975, 105, 65, 65), B(240, 405, 80, 70), B(1025, 400, 80, 75),
        B(125, 490, 65, 65), B(1160, 485, 70, 65), B(95, 400, 40, 85), B(1215, 400, 40, 85)
    ],
    blocks: [
        B(410, 0, 215, 200), B(722, 0, 230, 200), B(625, 0, 95, 150), B(0, 0, 340, 175), B(1040, 80, 180, 115),
        B(600, 310, 150, 130), B(45, 250, 75, 110), B(1230, 250, 75, 110), B(45, 480, 80, 125), B(1235, 480, 80, 125),
        B(50, 520, 270, 140), B(1020, 520, 270, 140), B(90, 640, 480, 116), B(775, 640, 490, 116),
        // 성문 탑
        B(555, 620, 65, 66), B(725, 620, 65, 66),
        // 물길·분수 (아치 다리 구간은 비워 둔다)
        B(422, 232, 75, 45), B(438, 272, 58, 40), B(850, 232, 75, 45), B(850, 272, 58, 40), B(335, 345, 55, 42), B(960, 345, 55, 42),
        B(332, 452, 58, 38), B(960, 452, 58, 38), B(475, 545, 115, 45), B(754, 545, 115, 45),
        B(188, 396, 42, 26), B(1115, 396, 42, 26), B(308, 552, 42, 26), B(992, 552, 42, 26),
        B(276, 330, 40, 36), B(512, 270, 50, 42), B(784, 270, 50, 42), B(1025, 328, 40, 36),
        // 낮은 난간 (계단 자리는 비워 둔다)
        B(240, 425, 230, 20), B(874, 425, 230, 20)
    ],
    doors: [
        { tx: 17, ty: 4 }, { tx: 5, ty: 5 }, { tx: 28, ty: 5 }, { tx: 30, ty: 6 }, { tx: 9, ty: 9 },
        { tx: 10, ty: 10 }, { tx: 24, ty: 10 }, { tx: 17, ty: 12 }
    ],
    gate: { tx: 17, ty: 16 },
    spawn: { tx: 17, ty: 14 },
    // 문·난간·화단·가로등 위에 서지 않게, 눈으로 봐서 비어 있는 포장 바닥에만 둔다
    npcSpots: [
        { tx: 7, ty: 10 }, { tx: 10, ty: 10 }, { tx: 14, ty: 12 }, { tx: 20, ty: 11 }, { tx: 24, ty: 10 }, { tx: 26, ty: 10 },
        { tx: 12, ty: 9 }, { tx: 21, ty: 9 }, { tx: 17, ty: 13 }, { tx: 16, ty: 12 }, { tx: 17, ty: 11 }, { tx: 14, ty: 9 }
    ]
};
/** 블렌더 시험: 수도 서울 (좌표는 배치 단위, 1 = 1.3px. scripts/blend_city) */
const BLEND_KOREA_CAPITAL: IllustratedLayout = {
    cols: 68, rows: 38, srcW: 2092, srcH: 1169,
    blend: { image: 'maps/city/blend/korea_capital_w1b.webp', base: 'maps/city/blend/korea_capital_wide_base.png', rise: 195, zoom: 2.4 },
    exactBlocks: true,
    blocks: [
        B(0, 0, 2092, 30), B(0, 1076, 951, 93), B(1141, 1076, 951, 93), B(951, 1104, 190, 65), B(880, 146, 332, 120), B(234, 352, 192, 82), B(245, 430, 80, 34), B(524, 338, 172, 84), B(1384, 334, 192, 88), B(1674, 352, 182, 84), B(1399, 628, 202, 88), B(1684, 626, 172, 78), B(39, 634, 162, 76), B(259, 640, 182, 80), B(268, 716, 80, 34), B(494, 926, 192, 82), B(1409, 930, 182, 80), B(1418, 1006, 80, 34), B(1894, 634, 162, 76), B(244, 82, 172, 74), B(1689, 82, 162, 72), B(39, 366, 152, 74), B(1889, 356, 152, 72), B(509, 630, 152, 74), B(54, 86, 152, 68), B(469, 78, 142, 66), B(1484, 78, 152, 68), B(1894, 92, 142, 68), B(29, 938, 162, 76), B(269, 924, 162, 76), B(729, 946, 142, 70), B(1219, 946, 142, 70), B(1654, 924, 172, 78), B(1879, 940, 162, 74), B(665, 386, 70, 70), B(1556, 976, 68, 68), B(1811, 670, 68, 68), B(1654, 968, 68, 66), B(27, 980, 66, 64), B(640, 208, 242, 30), B(1210, 208, 242, 30), B(10, 240, 210, 12), B(410, 240, 200, 12), B(1490, 240, 180, 12), B(1880, 240, 200, 12), B(20, 534, 90, 8), B(1920, 514, 90, 8), B(160, 834, 90, 8), B(1880, 834, 90, 8), B(461, 413, 18, 14), B(21, 293, 18, 14), B(216, 293, 18, 14), B(431, 163, 18, 14), B(216, 683, 18, 14), B(461, 693, 18, 14), B(691, 713, 18, 14), B(221, 993, 18, 14), B(461, 993, 18, 14), B(691, 999, 18, 14), B(881, 1013, 18, 14), B(1191, 1013, 18, 14), B(1381, 993, 18, 14), B(1616, 413, 18, 14), B(1861, 413, 18, 14), B(2061, 293, 18, 14), B(1651, 153, 18, 14), B(1861, 153, 18, 14), B(1631, 693, 18, 14), B(2061, 553, 18, 14), B(1386, 683, 18, 14), B(1841, 993, 18, 14), B(2061, 893, 18, 14), B(16, 553, 18, 14), B(16, 853, 18, 14), B(751, 323, 18, 14), B(1323, 323, 18, 14), B(761, 843, 18, 14), B(1313, 843, 18, 14), B(691, 553, 18, 14), B(1383, 553, 18, 14), B(421, 429, 18, 14), B(437, 435, 18, 14), B(171, 705, 18, 14), B(431, 719, 18, 14), B(681, 1005, 18, 14), B(1851, 703, 18, 14), B(1591, 713, 18, 14), B(51, 439, 18, 14), B(67, 443, 18, 14), B(1411, 417, 18, 14), B(786, 396, 8, 8), B(1298, 396, 8, 8), B(756, 696, 8, 8), B(1328, 696, 8, 8), B(956, 896, 8, 8), B(1128, 896, 8, 8), B(246, 516, 8, 8), B(496, 516, 8, 8), B(1596, 516, 8, 8), B(1856, 516, 8, 8), B(246, 796, 8, 8), B(1856, 796, 8, 8), B(858, 579, 44, 12), B(1190, 579, 44, 12), B(1024, 739, 44, 12), B(1024, 434, 44, 12), B(878, 694, 44, 12), B(1170, 694, 44, 12), B(385, 464, 80, 32), B(480, 466, 80, 32), B(1600, 460, 80, 32), B(390, 754, 80, 32), B(632, 750, 80, 32), B(1560, 754, 80, 32), B(1648, 750, 80, 32), B(1840, 456, 80, 32), B(984, 559, 124, 52), B(1000, 539, 92, 92), B(1020, 525, 52, 120), B(964, 555, 164, 134)
    ],
    doors: [
        { tx: 33, ty: 9 }, { tx: 10, ty: 14 }, { tx: 19, ty: 14 }, { tx: 48, ty: 14 }, { tx: 57, ty: 14 }, { tx: 48, ty: 23 }, { tx: 57, ty: 23 }, { tx: 3, ty: 23 }, { tx: 11, ty: 24 }, { tx: 19, ty: 33 }, { tx: 48, ty: 33 }, { tx: 64, ty: 23 }, { tx: 10, ty: 5 }, { tx: 57, ty: 5 }, { tx: 3, ty: 14 }, { tx: 63, ty: 14 }, { tx: 19, ty: 23 }, { tx: 4, ty: 5 }, { tx: 17, ty: 5 }, { tx: 50, ty: 5 }, { tx: 63, ty: 5 }
    ],
    gate: { tx: 33, ty: 34 },
    spawn: { tx: 34, ty: 23 },
    npcSpots: [
        { tx: 10, ty: 15 }, { tx: 24, ty: 15 }, { tx: 42, ty: 15 }, { tx: 57, ty: 15 }, { tx: 28, ty: 13 }, { tx: 39, ty: 13 }, { tx: 38, ty: 22 }, { tx: 29, ty: 20 }, { tx: 19, ty: 15 }, { tx: 3, ty: 15 }, { tx: 16, ty: 25 }, { tx: 48, ty: 25 }
    ]
};
const LAYOUTS: Record<IllustratedTierKey, IllustratedLayout> = { capital: CAPITAL_LAYOUT, city: CITY_LAYOUT, town: TOWN_LAYOUT };

/** 그림이 만들어진 문화권 (public/maps/city/<문화권>_<등급>.webp 가 3장 모두 있는 것만) */
/** 신계·마계 도시별 그림 (public/maps/city/sacred/<문화권키>.webp). 이 키들은 등급과 상관없이 신성/마계 배치도를 쓴다 */
export const SACRED_CITY_KEYS: ReadonlySet<string> = new Set<string>(['magye', 'magye_bloodmoon', 'magye_carnage', 'magye_chronopol', 'magye_delirium', 'magye_endrasil', 'magye_infernos', 'magye_necropolis', 'magye_noctia', 'magye_nulbarion', 'magye_seraphiel', 'magye_venomgarden', 'shingye', 'shingye_abyss', 'shingye_earth', 'shingye_flame', 'shingye_flora', 'shingye_ice', 'shingye_light', 'shingye_moon', 'shingye_ocean', 'shingye_steel', 'shingye_sun', 'shingye_thunder', 'shingye_void', 'shingye_wind']);

/** 신계·마계 도시 그림에서 따로 만든 가림 마스크 (public/maps/city/occ/sacred_<키>.png). 없으면 공용 occ_sacred.png */
export const SACRED_CITY_OCC_MASKS: ReadonlySet<string> = new Set<string>(['magye', 'magye_bloodmoon', 'magye_carnage', 'magye_chronopol', 'magye_delirium', 'magye_endrasil', 'magye_infernos', 'magye_necropolis', 'magye_noctia', 'magye_nulbarion', 'magye_seraphiel', 'magye_venomgarden', 'shingye', 'shingye_abyss', 'shingye_earth', 'shingye_flame', 'shingye_flora', 'shingye_ice', 'shingye_light', 'shingye_moon', 'shingye_ocean', 'shingye_steel', 'shingye_sun', 'shingye_thunder', 'shingye_void', 'shingye_wind']);

export const ILLUSTRATED_CULTURES: ReadonlySet<string> = new Set<string>(['abyssalon', 'central_asia', 'china', 'eastern_europe', 'europe', 'feraldia', 'japan', 'korea', 'magye', 'middle_east', 'north_africa', 'north_america', 'northern_europe', 'oceania', 'shingye', 'south_africa', 'south_america', 'south_asia', 'southeast_asia', 'southern_europe', 'sylvanar', 'west_africa']);

/**
 * 문화권마다 자기 그림에서 따로 만든 가림 마스크 (public/maps/city/occ/<문화권>_<등급>.png).
 * 여기에 없으면 유럽 그림 모양의 공용 마스크(occ_<등급>.png)로 대신한다.
 */
export const CULTURE_OCC_MASKS: ReadonlySet<string> = new Set<string>([
    'abyssalon_capital','abyssalon_city','abyssalon_town','central_asia_capital','central_asia_city','central_asia_town',
    'china_capital','china_city','china_town','eastern_europe_capital','eastern_europe_city','eastern_europe_town',
    'feraldia_capital','feraldia_city','feraldia_town','japan_capital','japan_city','japan_town',
    'korea_capital','korea_city','korea_town','magye_capital','magye_city','magye_town',
    'middle_east_capital','middle_east_city','middle_east_town','north_africa_capital','north_africa_city','north_africa_town',
    'north_america_capital','north_america_city','north_america_town','northern_europe_capital','northern_europe_city','northern_europe_town',
    'oceania_capital','oceania_city','oceania_town','shingye_capital','shingye_city','shingye_town',
    'south_africa_capital','south_africa_city','south_africa_town','south_america_capital','south_america_city','south_america_town',
    'south_asia_capital','south_asia_city','south_asia_town','southeast_asia_capital','southeast_asia_city','southeast_asia_town',
    'southern_europe_capital','southern_europe_city','southern_europe_town','sylvanar_capital','sylvanar_city','sylvanar_town',
    'west_africa_capital','west_africa_city','west_africa_town']);

/** 시험용: ?illus=plaza_iso (어느 도시에서나 사선 광장 맵), ?illus=off (해제) */
export const readIllusFlag = (): string => {
    if (typeof window === 'undefined') return '';
    try {
        const q = new URLSearchParams(window.location.search).get('illus');
        if (q) window.localStorage.setItem('illusCityMap', q);
        return window.localStorage.getItem('illusCityMap') || '';
    } catch {
        return '';
    }
};

const tierKeyOf = (tier: CityTier): IllustratedTierKey => (tier === 'Capital' ? 'capital' : tier === 'City' ? 'city' : 'town');

/** 이 문화권·등급에 쓸 그림 맵 정의 (없으면 undefined → 기존 타일 맵) */
export const findIllustratedCityMap = (cultureKey: CityCultureKey, tier: CityTier): IllustratedCityMapDef | undefined => {
    const flag = readIllusFlag();
    if (flag === 'off') return undefined;
    const key = tierKeyOf(tier);
    if (SACRED_CITY_KEYS.has(cultureKey)) return { ...SACRED_LAYOUT, id: `sacred_${cultureKey}`, image: `maps/city/sacred/${cultureKey}.webp`, occluderMask: SACRED_CITY_OCC_MASKS.has(cultureKey) ? `maps/city/occ/sacred_${cultureKey}.png` : 'maps/city/occ_sacred.png' };
    if (flag === 'plaza_iso') return { ...CITY_LAYOUT, id: 'plaza_iso', image: 'maps/plaza_iso.webp', occluderMask: 'maps/city/occ_city.png' };
    const culture = getParentCultureKey(cultureKey) === 'shingye' || getParentCultureKey(cultureKey) === 'magye'
        ? getParentCultureKey(cultureKey)
        : cultureKey;
    if (!ILLUSTRATED_CULTURES.has(culture)) return undefined;
    const id = `${culture}_${key}`;
    if (id === 'korea_capital' && isBlendTest()) {
        const one = BLEND_KOREA_CAPITAL;
        if (!isBlendSix()) return { ...one, id, image: one.blend!.image };
        // 6조각은 분수가 배치대로라, 1조각용으로 넓힌 막힘(맨 끝 칸)과 내린 시작 자리를 되돌린다
        const image = 'maps/city/blend/korea_capital_w6b.webp';
        return { ...one, id, image, blend: { ...one.blend!, image }, blocks: one.blocks.slice(0, -1), spawn: { tx: 34, ty: 22 } };
    }
    return { ...LAYOUTS[key], id, image: `maps/city/${id}.webp`, occluderMask: CULTURE_OCC_MASKS.has(id) ? `maps/city/occ/${id}.png` : `maps/city/occ_${key}.png` };
};

export const getPublicUrl = (path: string): string => {
    const base = (import.meta as any).env?.BASE_URL || './';
    const normalized = base.endsWith('/') ? base : `${base}/`;
    return new URL(`${normalized}${path}`, window.location.href).toString();
};

export const getIllustratedMapUrl = (def: IllustratedCityMapDef): string => getPublicUrl(def.image);

const inAny = (rects: PixelRect[], px: number, py: number): boolean => {
    for (const r of rects) if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return true;
    return false;
};

/** 게임 좌표(px)의 점이 막혀 있는가. walkable 이 있으면 그 밖은 모두 막힘 */
export const isMapPointBlocked = (m: Pick<CityTilemapData, 'blockRects' | 'walkRects'>, px: number, py: number): boolean => {
    if (m.walkRects && m.walkRects.length > 0 && !inAny(m.walkRects, px, py)) return true;
    return Boolean(m.blockRects && inAny(m.blockRects, px, py));
};

const scaleRects = (rects: PixelRect[], sx: number, sy: number): PixelRect[] =>
    rects.map(r => ({ x: r.x * sx, y: r.y * sy, w: r.w * sx, h: r.h * sy }));

/**
 * 기존 도시 타일맵 데이터(시설 목록·NPC·스폰 정보 포함)를 그림 맵 위에 올린다.
 * 시설 입구·NPC·성문 위치만 새 맵에 맞게 다시 배치하고, 칸 그리기용 정보는 비운다.
 */
export const applyIllustratedCityMap = (base: CityTilemapData, def: IllustratedCityMapDef): CityTilemapData => {
    const { cols, rows } = def;
    const T = CITY_TILE_SIZE;
    const sx = (cols * T) / def.srcW;
    const sy = (rows * T) / def.srcH;
    const blockRects = scaleRects(def.blocks.map(r => (def.exactBlocks ? r : footprint(r, def.srcH))), sx, sy);
    // 지붕(막힘에서 뺀 윗부분)과 나무 윗부분: 캐릭터를 가리도록 그림을 다시 덮어 그릴 영역
    const roofs: PixelRect[] = [];
    for (const r of def.exactBlocks ? [] : def.blocks) {
        const fp = footprint(r, def.srcH);
        if (fp.y > r.y) roofs.push({ x: r.x, y: r.y, w: r.w, h: fp.y - r.y });
    }
    const occluderRects = scaleRects([...roofs, ...(def.canopies || [])], sx, sy);
    const occluderPolys = def.roofPolys?.map(p => ({
        pts: p.pts.map(([x, y]) => [x * sx, y * sy] as [number, number]),
        baseY: p.baseY * sy
    }));
    const walkRects = def.walkable ? scaleRects(def.walkable, sx, sy) : undefined;
    const blockedAt = (px: number, py: number) => isMapPointBlocked({ blockRects, walkRects }, px, py);

    // 길찾기·NPC 이동용 칸 단위 막힘: 한 칸을 4x4로 표본 추출해 절반 이상 막혔으면 막힘
    const solid: boolean[][] = Array.from({ length: rows }, (_, y) =>
        Array.from({ length: cols }, (_, x) => {
            let hit = 0;
            for (let qy = 0; qy < 4; qy++)
                for (let qx = 0; qx < 4; qx++) {
                    if (blockedAt(x * T + (qx + 0.5) * (T / 4), y * T + (qy + 0.5) * (T / 4))) hit++;
                }
            return hit >= 8;
        })
    );
    const tiles = solid.map(row => row.map(s => (s ? 'wall' : 'road') as CityTilemapData['tiles'][number][number]));

    // 칸이 비어 있어도 몸(가로 20·세로 16)이 막힘 사각형에 걸리면 그 자리에 서면 끼므로, 몸 상자까지 확인한다.
    // margin 을 주면 사방에 여유가 있는 자리만 통과시킨다 (좁은 틈에 NPC·시작 자리가 놓이지 않게)
    const standable = (x: number, y: number, margin = 0): boolean => {
        const cx = x * T + T / 2;
        const cy = y * T + T / 2;
        const hw = 10 + margin;
        const hh = 8 + margin;
        return !blockedAt(cx - hw, cy - hh) && !blockedAt(cx + hw, cy - hh) && !blockedAt(cx - hw, cy + hh) && !blockedAt(cx + hw, cy + hh);
    };
    const nearestWalkable = (spot: TileSpot): TileSpot => {
        for (const margin of [6, 0]) {
            if (!solid[spot.ty]?.[spot.tx] && standable(spot.tx, spot.ty, margin)) return spot;
            for (let r = 1; r < 8; r++)
                for (let dy = -r; dy <= r; dy++)
                    for (let dx = -r; dx <= r; dx++) {
                        const x = spot.tx + dx;
                        const y = spot.ty + dy;
                        if (x >= 1 && y >= 1 && x < cols - 1 && y < rows - 1 && !solid[y][x] && standable(x, y, margin)) return { tx: x, ty: y };
                    }
        }
        return spot;
    };

    // 문 앞에 설 수 있는지: 문 칸 중심에서 1.5칸 이내에 걸을 수 있는 칸이 하나라도 있어야 한다.
    // 건물 막힘 안쪽에 묻힌 문은 가장 가까운 걸을 수 있는 칸으로 옮긴다 (들어갈 수 없는 시설이 생기지 않게)
    const reachable = (d: TileSpot): boolean => {
        for (let dy = -2; dy <= 2; dy++)
            for (let dx = -2; dx <= 2; dx++) {
                const x = d.tx + dx;
                const y = d.ty + dy;
                if (Math.hypot(dx, dy) <= 1.5 && x >= 1 && y >= 1 && x < cols - 1 && y < rows - 1 && !solid[y][x]) return true;
            }
        return false;
    };
    const resolveDoor = (d: TileSpot): TileSpot => (reachable(d) ? d : nearestWalkable(d));

    let doorIdx = 0;
    const portals: CityPortalNode[] = base.portals.map(p => {
        if (p.actionType === 'world_map') {
            const g = resolveDoor(def.gate);
            return { ...p, doorX: g.tx, doorY: g.ty, buildingX: g.tx - 1, buildingY: g.ty - 1, buildingW: 3, buildingH: 2 };
        }
        const d = resolveDoor(def.doors[Math.min(doorIdx, def.doors.length - 1)]);
        // 문 후보가 모자라면 마지막 문 옆으로 한 칸씩 비켜 놓는다
        const over = Math.max(0, doorIdx - (def.doors.length - 1));
        doorIdx++;
        return {
            ...p,
            doorX: d.tx + over,
            doorY: d.ty,
            buildingX: d.tx + over - 1,
            buildingY: d.ty - 2,
            buildingW: 3,
            buildingH: 2
        };
    });

    const npcs = base.npcs.map((n, i) => {
        const s = nearestWalkable(def.npcSpots[i % def.npcSpots.length]);
        return { ...n, x: s.tx, y: s.ty, homeX: s.tx, homeY: s.ty };
    });

    const spawn = nearestWalkable(def.spawn);
    return {
        ...base,
        cols,
        rows,
        tiles,
        solid,
        portals,
        npcs,
        props: [],
        lamps: [],
        fountainCenter: { x: -10, y: -10 },
        spawnPos: { x: spawn.tx, y: spawn.ty },
        illustratedUrl: getIllustratedMapUrl(def),
        occluderMaskUrl: def.occluderMask ? getPublicUrl(def.occluderMask) : undefined,
        blendBaseUrl: def.blend ? getPublicUrl(def.blend.base) : undefined,
        blendRise: def.blend?.rise,
        blendZoom: def.blend?.zoom,
        blockRects,
        occluderRects,
        occluderPolys,
        walkRects
    };
};
