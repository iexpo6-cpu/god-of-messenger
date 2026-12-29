// 자동 생성 파일 (scripts/blend_city). 블렌더 배치에 제미나이로 색을 입힌 도시 그림 목록과 등급별 배치.
// 좌표는 배치 단위(1 = 1.3px). 같은 등급은 문화권이 달라도 배치가 같다.
export type BlendTier = 'capital' | 'city' | 'town' | 'sky' | 'skyc';

interface Spot { tx: number; ty: number }

export interface BlendTierLayout {
    cols: number; rows: number; srcW: number; srcH: number; rise: number; exactBlocks: true;
    /** [x, y, w, h] */
    blocks: number[][];
    doors: Spot[]; gate: Spot; spawn: Spot; npcSpots: Spot[];
}

export const BLEND_TIERS: Record<BlendTier, BlendTierLayout> = {
    capital: {
        cols: 68, rows: 38, srcW: 2092, srcH: 1169, rise: 195, exactBlocks: true,
        blocks: [[0, 0, 2092, 30], [0, 1076, 951, 93], [1141, 1076, 951, 93], [951, 1104, 190, 65], [880, 146, 332, 120], [234, 352, 192, 82], [245, 430, 80, 34], [524, 338, 172, 84], [1384, 334, 192, 88], [1674, 352, 182, 84], [1399, 628, 202, 88], [1684, 626, 172, 78], [39, 634, 162, 76], [259, 640, 182, 80], [268, 716, 80, 34], [494, 926, 192, 82], [1409, 930, 182, 80], [1418, 1006, 80, 34], [1894, 634, 162, 76], [244, 82, 172, 74], [1689, 82, 162, 72], [39, 366, 152, 74], [1889, 356, 152, 72], [509, 630, 152, 74], [54, 86, 152, 68], [469, 78, 142, 66], [1484, 78, 152, 68], [1894, 92, 142, 68], [29, 938, 162, 76], [269, 924, 162, 76], [729, 946, 142, 70], [1219, 946, 142, 70], [1654, 924, 172, 78], [1879, 940, 162, 74], [665, 386, 70, 70], [1556, 976, 68, 68], [1811, 670, 68, 68], [1654, 968, 68, 66], [27, 980, 66, 64], [640, 208, 242, 30], [1210, 208, 242, 30], [10, 240, 210, 12], [410, 240, 200, 12], [1490, 240, 180, 12], [1880, 240, 200, 12], [20, 534, 90, 8], [1920, 514, 90, 8], [160, 834, 90, 8], [1880, 834, 90, 8], [461, 413, 18, 14], [21, 293, 18, 14], [216, 293, 18, 14], [431, 163, 18, 14], [216, 683, 18, 14], [461, 693, 18, 14], [691, 713, 18, 14], [221, 993, 18, 14], [461, 993, 18, 14], [691, 999, 18, 14], [881, 1013, 18, 14], [1191, 1013, 18, 14], [1381, 993, 18, 14], [1616, 413, 18, 14], [1861, 413, 18, 14], [2061, 293, 18, 14], [1651, 153, 18, 14], [1861, 153, 18, 14], [1631, 693, 18, 14], [2061, 553, 18, 14], [1386, 683, 18, 14], [1841, 993, 18, 14], [2061, 893, 18, 14], [16, 553, 18, 14], [16, 853, 18, 14], [751, 323, 18, 14], [1323, 323, 18, 14], [761, 843, 18, 14], [1313, 843, 18, 14], [691, 553, 18, 14], [1383, 553, 18, 14], [421, 429, 18, 14], [437, 435, 18, 14], [171, 705, 18, 14], [431, 719, 18, 14], [681, 1005, 18, 14], [1851, 703, 18, 14], [1591, 713, 18, 14], [51, 439, 18, 14], [67, 443, 18, 14], [1411, 417, 18, 14], [786, 396, 8, 8], [1298, 396, 8, 8], [756, 696, 8, 8], [1328, 696, 8, 8], [956, 896, 8, 8], [1128, 896, 8, 8], [246, 516, 8, 8], [496, 516, 8, 8], [1596, 516, 8, 8], [1856, 516, 8, 8], [246, 796, 8, 8], [1856, 796, 8, 8], [858, 579, 44, 12], [1190, 579, 44, 12], [1024, 739, 44, 12], [1024, 434, 44, 12], [878, 694, 44, 12], [1170, 694, 44, 12], [385, 464, 80, 32], [480, 466, 80, 32], [1600, 460, 80, 32], [390, 754, 80, 32], [632, 750, 80, 32], [1560, 754, 80, 32], [1648, 750, 80, 32], [1840, 456, 80, 32], [984, 559, 124, 52], [1000, 539, 92, 92], [1020, 525, 52, 120]],
        doors: [{ tx: 33, ty: 9 }, { tx: 10, ty: 14 }, { tx: 19, ty: 14 }, { tx: 48, ty: 14 }, { tx: 57, ty: 14 }, { tx: 48, ty: 23 }, { tx: 57, ty: 23 }, { tx: 3, ty: 23 }, { tx: 11, ty: 24 }, { tx: 19, ty: 33 }, { tx: 48, ty: 33 }, { tx: 64, ty: 23 }, { tx: 10, ty: 5 }, { tx: 57, ty: 5 }, { tx: 3, ty: 14 }, { tx: 63, ty: 14 }, { tx: 19, ty: 23 }, { tx: 4, ty: 5 }, { tx: 17, ty: 5 }, { tx: 50, ty: 5 }, { tx: 63, ty: 5 }],
        gate: { tx: 33, ty: 34 }, spawn: { tx: 34, ty: 22 },
        npcSpots: [{ tx: 10, ty: 15 }, { tx: 24, ty: 15 }, { tx: 42, ty: 15 }, { tx: 57, ty: 15 }, { tx: 28, ty: 13 }, { tx: 39, ty: 13 }, { tx: 38, ty: 22 }, { tx: 29, ty: 20 }, { tx: 19, ty: 15 }, { tx: 3, ty: 15 }, { tx: 16, ty: 25 }, { tx: 48, ty: 25 }]
    },
    city: {
        cols: 58, rows: 24, srcW: 1785, srcH: 738, rise: 243, exactBlocks: true,
        blocks: [[0, 0, 1785, 30], [0, 646, 817, 93], [967, 646, 818, 93], [817, 674, 150, 65], [756, 118, 272, 108], [46, 120, 168, 80], [242, 120, 168, 80], [438, 120, 168, 80], [1178, 120, 168, 80], [1374, 120, 168, 80], [1570, 120, 168, 80], [40, 330, 164, 78], [244, 330, 164, 78], [444, 330, 164, 78], [1176, 330, 164, 78], [1376, 330, 164, 78], [1580, 330, 164, 78], [52, 552, 152, 66], [256, 552, 152, 66], [460, 552, 152, 66], [1172, 552, 152, 66], [1376, 552, 152, 66], [1580, 552, 152, 66], [216, 314, 70, 8], [1500, 314, 70, 8], [19, 273, 18, 14], [219, 273, 18, 14], [415, 273, 18, 14], [1351, 273, 18, 14], [1547, 273, 18, 14], [1747, 273, 18, 14], [21, 493, 18, 14], [1747, 493, 18, 14], [747, 613, 18, 14], [1019, 613, 18, 14], [711, 329, 18, 14], [1055, 329, 18, 14], [421, 493, 18, 14], [1347, 493, 18, 14], [219, 207, 18, 14], [415, 397, 18, 14], [1351, 207, 18, 14], [1547, 397, 18, 14], [744, 472, 8, 8], [1032, 472, 8, 8], [222, 296, 8, 8], [1554, 296, 8, 8], [776, 636, 8, 8], [1000, 636, 8, 8], [792, 414, 44, 12], [948, 414, 44, 12], [870, 546, 44, 12], [188, 426, 80, 32], [388, 422, 80, 32], [1318, 422, 80, 32], [1518, 426, 80, 32], [830, 394, 124, 52], [846, 374, 92, 92], [866, 360, 52, 120]],
        doors: [{ tx: 28, ty: 8 }, { tx: 4, ty: 7 }, { tx: 10, ty: 7 }, { tx: 16, ty: 7 }, { tx: 41, ty: 7 }, { tx: 47, ty: 7 }, { tx: 53, ty: 7 }, { tx: 3, ty: 13 }, { tx: 10, ty: 13 }, { tx: 17, ty: 13 }, { tx: 40, ty: 13 }, { tx: 47, ty: 13 }, { tx: 54, ty: 13 }, { tx: 4, ty: 20 }, { tx: 10, ty: 20 }, { tx: 17, ty: 20 }, { tx: 40, ty: 20 }, { tx: 47, ty: 20 }, { tx: 53, ty: 20 }],
        gate: { tx: 28, ty: 20 }, spawn: { tx: 30, ty: 16 },
        npcSpots: [{ tx: 25, ty: 10 }, { tx: 32, ty: 10 }, { tx: 23, ty: 15 }, { tx: 34, ty: 15 }, { tx: 27, ty: 17 }, { tx: 31, ty: 17 }, { tx: 5, ty: 14 }, { tx: 52, ty: 14 }, { tx: 28, ty: 9 }, { tx: 7, ty: 8 }, { tx: 50, ty: 8 }, { tx: 32, ty: 20 }]
    },
    town: {
        cols: 28, rows: 24, srcW: 862, srcH: 738, rise: 172, exactBlocks: true,
        blocks: [[0, 0, 862, 30], [0, 646, 356, 93], [506, 646, 356, 93], [356, 674, 150, 65], [320, 118, 222, 104], [59, 120, 162, 78], [641, 120, 162, 78], [44, 332, 156, 76], [662, 332, 156, 76], [35, 550, 146, 66], [196, 556, 132, 66], [534, 556, 132, 66], [681, 550, 146, 66], [196, 294, 70, 8], [596, 294, 70, 8], [25, 273, 18, 14], [275, 163, 18, 14], [569, 163, 18, 14], [819, 273, 18, 14], [25, 493, 18, 14], [819, 493, 18, 14], [259, 323, 18, 14], [585, 323, 18, 14], [191, 207, 18, 14], [653, 207, 18, 14], [205, 397, 18, 14], [316, 472, 8, 8], [538, 472, 8, 8], [246, 286, 8, 8], [608, 286, 8, 8], [336, 414, 44, 12], [482, 414, 44, 12], [174, 424, 80, 32], [608, 424, 80, 32], [369, 394, 124, 52], [385, 374, 92, 92], [405, 360, 52, 120]],
        doors: [{ tx: 14, ty: 8 }, { tx: 4, ty: 7 }, { tx: 23, ty: 7 }, { tx: 3, ty: 13 }, { tx: 24, ty: 13 }, { tx: 3, ty: 20 }, { tx: 8, ty: 20 }, { tx: 19, ty: 20 }, { tx: 24, ty: 20 }],
        gate: { tx: 14, ty: 20 }, spawn: { tx: 15, ty: 16 },
        npcSpots: [{ tx: 10, ty: 10 }, { tx: 17, ty: 10 }, { tx: 8, ty: 15 }, { tx: 19, ty: 15 }, { tx: 12, ty: 17 }, { tx: 16, ty: 17 }, { tx: 5, ty: 14 }, { tx: 22, ty: 14 }, { tx: 14, ty: 9 }, { tx: 7, ty: 8 }, { tx: 20, ty: 8 }, { tx: 17, ty: 20 }]
    },
    sky: {
        cols: 58, rows: 24, srcW: 1785, srcH: 738, rise: 420, exactBlocks: true,
        blocks: [[0, 0, 1785, 112], [0, 646, 817, 93], [967, 646, 818, 93], [817, 674, 150, 65], [626, 82, 532, 144], [46, 120, 168, 80], [242, 120, 168, 80], [438, 120, 168, 80], [1178, 120, 168, 80], [1374, 120, 168, 80], [1570, 120, 168, 80], [40, 330, 164, 78], [244, 330, 164, 78], [444, 330, 164, 78], [1176, 330, 164, 78], [1376, 330, 164, 78], [1580, 330, 164, 78], [52, 552, 152, 66], [256, 552, 152, 66], [460, 552, 152, 66], [1172, 552, 152, 66], [1376, 552, 152, 66], [1580, 552, 152, 66], [216, 314, 70, 8], [1500, 314, 70, 8], [19, 273, 18, 14], [219, 273, 18, 14], [415, 273, 18, 14], [1351, 273, 18, 14], [1547, 273, 18, 14], [1747, 273, 18, 14], [21, 493, 18, 14], [1747, 493, 18, 14], [747, 613, 18, 14], [1019, 613, 18, 14], [711, 329, 18, 14], [1055, 329, 18, 14], [421, 493, 18, 14], [1347, 493, 18, 14], [219, 207, 18, 14], [415, 397, 18, 14], [1351, 207, 18, 14], [1547, 397, 18, 14], [744, 472, 8, 8], [1032, 472, 8, 8], [222, 296, 8, 8], [1554, 296, 8, 8], [776, 636, 8, 8], [1000, 636, 8, 8], [792, 414, 44, 12], [948, 414, 44, 12], [870, 546, 44, 12], [188, 426, 80, 32], [388, 422, 80, 32], [1318, 422, 80, 32], [1518, 426, 80, 32], [830, 394, 124, 52], [846, 374, 92, 92], [866, 360, 52, 120]],
        doors: [{ tx: 28, ty: 8 }, { tx: 4, ty: 7 }, { tx: 10, ty: 7 }, { tx: 16, ty: 7 }, { tx: 41, ty: 7 }, { tx: 47, ty: 7 }, { tx: 53, ty: 7 }, { tx: 3, ty: 13 }, { tx: 10, ty: 13 }, { tx: 17, ty: 13 }, { tx: 40, ty: 13 }, { tx: 47, ty: 13 }, { tx: 54, ty: 13 }, { tx: 4, ty: 20 }, { tx: 10, ty: 20 }, { tx: 17, ty: 20 }, { tx: 40, ty: 20 }, { tx: 47, ty: 20 }, { tx: 53, ty: 20 }],
        gate: { tx: 28, ty: 20 }, spawn: { tx: 30, ty: 16 },
        npcSpots: [{ tx: 25, ty: 10 }, { tx: 32, ty: 10 }, { tx: 23, ty: 15 }, { tx: 34, ty: 15 }, { tx: 27, ty: 17 }, { tx: 31, ty: 17 }, { tx: 5, ty: 14 }, { tx: 52, ty: 14 }, { tx: 28, ty: 9 }, { tx: 7, ty: 8 }, { tx: 50, ty: 8 }, { tx: 32, ty: 20 }]
    },
    skyc: {
        cols: 68, rows: 38, srcW: 2092, srcH: 1169, rise: 394, exactBlocks: true,
        blocks: [[0, 0, 2092, 112], [0, 1076, 951, 93], [1141, 1076, 951, 93], [951, 1104, 190, 65], [760, 122, 572, 144], [234, 352, 192, 82], [245, 430, 80, 34], [524, 338, 172, 84], [1384, 334, 192, 88], [1674, 352, 182, 84], [1399, 628, 202, 88], [1684, 626, 172, 78], [39, 634, 162, 76], [259, 640, 182, 80], [268, 716, 80, 34], [494, 926, 192, 82], [1409, 930, 182, 80], [1418, 1006, 80, 34], [1894, 634, 162, 76], [244, 82, 172, 74], [1689, 82, 162, 72], [39, 366, 152, 74], [1889, 356, 152, 72], [509, 630, 152, 74], [54, 86, 152, 68], [469, 78, 142, 66], [1484, 78, 152, 68], [1894, 92, 142, 68], [29, 938, 162, 76], [269, 924, 162, 76], [729, 946, 142, 70], [1219, 946, 142, 70], [1654, 924, 172, 78], [1879, 940, 162, 74], [665, 386, 70, 70], [1556, 976, 68, 68], [1811, 670, 68, 68], [1654, 968, 68, 66], [27, 980, 66, 64], [20, 534, 90, 8], [1920, 514, 90, 8], [160, 834, 90, 8], [1880, 834, 90, 8], [461, 413, 18, 14], [21, 293, 18, 14], [216, 293, 18, 14], [431, 163, 18, 14], [216, 683, 18, 14], [461, 693, 18, 14], [691, 713, 18, 14], [221, 993, 18, 14], [461, 993, 18, 14], [691, 999, 18, 14], [881, 1013, 18, 14], [1191, 1013, 18, 14], [1381, 993, 18, 14], [1616, 413, 18, 14], [1861, 413, 18, 14], [2061, 293, 18, 14], [1651, 153, 18, 14], [1861, 153, 18, 14], [1631, 693, 18, 14], [2061, 553, 18, 14], [1386, 683, 18, 14], [1841, 993, 18, 14], [2061, 893, 18, 14], [16, 553, 18, 14], [16, 853, 18, 14], [751, 323, 18, 14], [1323, 323, 18, 14], [761, 843, 18, 14], [1313, 843, 18, 14], [691, 553, 18, 14], [1383, 553, 18, 14], [421, 429, 18, 14], [437, 435, 18, 14], [171, 705, 18, 14], [431, 719, 18, 14], [681, 1005, 18, 14], [1851, 703, 18, 14], [1591, 713, 18, 14], [51, 439, 18, 14], [67, 443, 18, 14], [1411, 417, 18, 14], [786, 396, 8, 8], [1298, 396, 8, 8], [756, 696, 8, 8], [1328, 696, 8, 8], [956, 896, 8, 8], [1128, 896, 8, 8], [246, 516, 8, 8], [496, 516, 8, 8], [1596, 516, 8, 8], [1856, 516, 8, 8], [246, 796, 8, 8], [1856, 796, 8, 8], [858, 579, 44, 12], [1190, 579, 44, 12], [1024, 739, 44, 12], [1024, 434, 44, 12], [878, 694, 44, 12], [1170, 694, 44, 12], [385, 464, 80, 32], [480, 466, 80, 32], [1600, 460, 80, 32], [390, 754, 80, 32], [632, 750, 80, 32], [1560, 754, 80, 32], [1648, 750, 80, 32], [1840, 456, 80, 32], [984, 559, 124, 52], [1000, 539, 92, 92], [1020, 525, 52, 120]],
        doors: [{ tx: 33, ty: 9 }, { tx: 10, ty: 14 }, { tx: 19, ty: 14 }, { tx: 48, ty: 14 }, { tx: 57, ty: 14 }, { tx: 48, ty: 23 }, { tx: 57, ty: 23 }, { tx: 3, ty: 23 }, { tx: 11, ty: 24 }, { tx: 19, ty: 33 }, { tx: 48, ty: 33 }, { tx: 64, ty: 23 }, { tx: 10, ty: 5 }, { tx: 57, ty: 5 }, { tx: 3, ty: 14 }, { tx: 63, ty: 14 }, { tx: 19, ty: 23 }, { tx: 4, ty: 5 }, { tx: 17, ty: 5 }, { tx: 50, ty: 5 }, { tx: 63, ty: 5 }],
        gate: { tx: 33, ty: 34 }, spawn: { tx: 34, ty: 22 },
        npcSpots: [{ tx: 10, ty: 15 }, { tx: 24, ty: 15 }, { tx: 42, ty: 15 }, { tx: 57, ty: 15 }, { tx: 28, ty: 13 }, { tx: 39, ty: 13 }, { tx: 38, ty: 22 }, { tx: 29, ty: 20 }, { tx: 19, ty: 15 }, { tx: 3, ty: 15 }, { tx: 16, ty: 25 }, { tx: 48, ty: 25 }]
    }
};

/** 키: <문화권>_<등급>, 신계·마계는 sacred_<문화권키> */
export const BLEND_CITY_ART: Record<string, { tier: BlendTier; image: string; base: string }> = {
    'abyssalon_capital': { tier: 'capital', image: 'maps/city/blend/abyssalon_capital_belt.webp', base: 'maps/city/blend/base_gable_capital.png' },
    'abyssalon_city': { tier: 'city', image: 'maps/city/blend/abyssalon_city_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'abyssalon_town': { tier: 'town', image: 'maps/city/blend/abyssalon_town_belt.webp', base: 'maps/city/blend/base_gable_town.png' },
    'central_asia_capital': { tier: 'capital', image: 'maps/city/blend/central_asia_capital_belt.webp', base: 'maps/city/blend/base_flat_capital.png' },
    'central_asia_city': { tier: 'city', image: 'maps/city/blend/central_asia_city_belt.webp', base: 'maps/city/blend/base_flat_city.png' },
    'central_asia_town': { tier: 'town', image: 'maps/city/blend/central_asia_town_belt.webp', base: 'maps/city/blend/base_flat_town.png' },
    'china_capital': { tier: 'capital', image: 'maps/city/blend/china_capital_belt.webp', base: 'maps/city/blend/base_hanok_capital.png' },
    'china_city': { tier: 'city', image: 'maps/city/blend/china_city_belt.webp', base: 'maps/city/blend/base_hanok_city.png' },
    'china_town': { tier: 'town', image: 'maps/city/blend/china_town_belt.webp', base: 'maps/city/blend/base_hanok_town.png' },
    'eastern_europe_capital': { tier: 'capital', image: 'maps/city/blend/eastern_europe_capital_belt.webp', base: 'maps/city/blend/base_gable_capital.png' },
    'eastern_europe_city': { tier: 'city', image: 'maps/city/blend/eastern_europe_city_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'eastern_europe_town': { tier: 'town', image: 'maps/city/blend/eastern_europe_town_belt.webp', base: 'maps/city/blend/base_gable_town.png' },
    'europe_capital': { tier: 'capital', image: 'maps/city/blend/europe_capital_belt.webp', base: 'maps/city/blend/base_gable_capital.png' },
    'europe_city': { tier: 'city', image: 'maps/city/blend/europe_city_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'europe_town': { tier: 'town', image: 'maps/city/blend/europe_town_belt.webp', base: 'maps/city/blend/base_gable_town.png' },
    'feraldia_capital': { tier: 'capital', image: 'maps/city/blend/feraldia_capital_belt.webp', base: 'maps/city/blend/base_gable_capital.png' },
    'feraldia_city': { tier: 'city', image: 'maps/city/blend/feraldia_city_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'feraldia_town': { tier: 'town', image: 'maps/city/blend/feraldia_town_belt.webp', base: 'maps/city/blend/base_gable_town.png' },
    'japan_capital': { tier: 'capital', image: 'maps/city/blend/japan_capital_belt.webp', base: 'maps/city/blend/base_hanok_capital.png' },
    'japan_city': { tier: 'city', image: 'maps/city/blend/japan_city_belt.webp', base: 'maps/city/blend/base_hanok_city.png' },
    'japan_town': { tier: 'town', image: 'maps/city/blend/japan_town_belt.webp', base: 'maps/city/blend/base_hanok_town.png' },
    'korea_capital': { tier: 'capital', image: 'maps/city/blend/korea_capital_belt.webp', base: 'maps/city/blend/base_hanok_capital.png' },
    'korea_city': { tier: 'city', image: 'maps/city/blend/korea_city_belt.webp', base: 'maps/city/blend/base_hanok_city.png' },
    'korea_town': { tier: 'town', image: 'maps/city/blend/korea_town_belt.webp', base: 'maps/city/blend/base_hanok_town.png' },
    'middle_east_capital': { tier: 'capital', image: 'maps/city/blend/middle_east_capital_belt.webp', base: 'maps/city/blend/base_flat_capital.png' },
    'middle_east_city': { tier: 'city', image: 'maps/city/blend/middle_east_city_belt.webp', base: 'maps/city/blend/base_flat_city.png' },
    'middle_east_town': { tier: 'town', image: 'maps/city/blend/middle_east_town_belt.webp', base: 'maps/city/blend/base_flat_town.png' },
    'north_africa_capital': { tier: 'capital', image: 'maps/city/blend/north_africa_capital_belt.webp', base: 'maps/city/blend/base_flat_capital.png' },
    'north_africa_city': { tier: 'city', image: 'maps/city/blend/north_africa_city_belt.webp', base: 'maps/city/blend/base_flat_city.png' },
    'north_africa_town': { tier: 'town', image: 'maps/city/blend/north_africa_town_belt.webp', base: 'maps/city/blend/base_flat_town.png' },
    'north_america_capital': { tier: 'capital', image: 'maps/city/blend/north_america_capital_belt.webp', base: 'maps/city/blend/base_gable_capital.png' },
    'north_america_city': { tier: 'city', image: 'maps/city/blend/north_america_city_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'north_america_town': { tier: 'town', image: 'maps/city/blend/north_america_town_belt.webp', base: 'maps/city/blend/base_gable_town.png' },
    'northern_europe_capital': { tier: 'capital', image: 'maps/city/blend/northern_europe_capital_belt.webp', base: 'maps/city/blend/base_gable_capital.png' },
    'northern_europe_city': { tier: 'city', image: 'maps/city/blend/northern_europe_city_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'northern_europe_town': { tier: 'town', image: 'maps/city/blend/northern_europe_town_belt.webp', base: 'maps/city/blend/base_gable_town.png' },
    'oceania_capital': { tier: 'capital', image: 'maps/city/blend/oceania_capital_belt.webp', base: 'maps/city/blend/base_gable_capital.png' },
    'oceania_city': { tier: 'city', image: 'maps/city/blend/oceania_city_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'oceania_town': { tier: 'town', image: 'maps/city/blend/oceania_town_belt.webp', base: 'maps/city/blend/base_gable_town.png' },
    'sacred_magye': { tier: 'city', image: 'maps/city/blend/sacred_magye_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_magye_bloodmoon': { tier: 'city', image: 'maps/city/blend/sacred_magye_bloodmoon_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_magye_carnage': { tier: 'city', image: 'maps/city/blend/sacred_magye_carnage_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_magye_chronopol': { tier: 'city', image: 'maps/city/blend/sacred_magye_chronopol_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_magye_delirium': { tier: 'city', image: 'maps/city/blend/sacred_magye_delirium_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_magye_endrasil': { tier: 'city', image: 'maps/city/blend/sacred_magye_endrasil_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_magye_infernos': { tier: 'city', image: 'maps/city/blend/sacred_magye_infernos_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_magye_necropolis': { tier: 'city', image: 'maps/city/blend/sacred_magye_necropolis_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_magye_noctia': { tier: 'city', image: 'maps/city/blend/sacred_magye_noctia_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_magye_nulbarion': { tier: 'city', image: 'maps/city/blend/sacred_magye_nulbarion_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_magye_seraphiel': { tier: 'city', image: 'maps/city/blend/sacred_magye_seraphiel_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_magye_venomgarden': { tier: 'city', image: 'maps/city/blend/sacred_magye_venomgarden_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sacred_shingye': { tier: 'skyc', image: 'maps/city/blend/sacred_shingye_belt.webp', base: 'maps/city/blend/base_sky_abode_skyc.png' },
    'sacred_shingye_abyss': { tier: 'sky', image: 'maps/city/blend/sacred_shingye_abyss_belt.webp', base: 'maps/city/blend/base_sky_abyss_sky.png' },
    'sacred_shingye_earth': { tier: 'sky', image: 'maps/city/blend/sacred_shingye_earth_belt.webp', base: 'maps/city/blend/base_sky_earth_sky.png' },
    'sacred_shingye_flame': { tier: 'sky', image: 'maps/city/blend/sacred_shingye_flame_belt.webp', base: 'maps/city/blend/base_sky_flame_sky.png' },
    'sacred_shingye_flora': { tier: 'sky', image: 'maps/city/blend/sacred_shingye_flora_belt.webp', base: 'maps/city/blend/base_sky_flora_sky.png' },
    'sacred_shingye_ice': { tier: 'sky', image: 'maps/city/blend/sacred_shingye_ice_belt.webp', base: 'maps/city/blend/base_sky_ice_sky.png' },
    'sacred_shingye_light': { tier: 'sky', image: 'maps/city/blend/sacred_shingye_light_belt.webp', base: 'maps/city/blend/base_sky_light_sky.png' },
    'sacred_shingye_moon': { tier: 'skyc', image: 'maps/city/blend/sacred_shingye_moon_belt.webp', base: 'maps/city/blend/base_sky_moon_skyc.png' },
    'sacred_shingye_ocean': { tier: 'sky', image: 'maps/city/blend/sacred_shingye_ocean_belt.webp', base: 'maps/city/blend/base_sky_ocean_sky.png' },
    'sacred_shingye_steel': { tier: 'sky', image: 'maps/city/blend/sacred_shingye_steel_belt.webp', base: 'maps/city/blend/base_sky_steel_sky.png' },
    'sacred_shingye_sun': { tier: 'skyc', image: 'maps/city/blend/sacred_shingye_sun_belt.webp', base: 'maps/city/blend/base_sky_sun_skyc.png' },
    'sacred_shingye_thunder': { tier: 'sky', image: 'maps/city/blend/sacred_shingye_thunder_belt.webp', base: 'maps/city/blend/base_sky_thunder_sky.png' },
    'sacred_shingye_void': { tier: 'sky', image: 'maps/city/blend/sacred_shingye_void_belt.webp', base: 'maps/city/blend/base_sky_void_sky.png' },
    'sacred_shingye_wind': { tier: 'sky', image: 'maps/city/blend/sacred_shingye_wind_belt.webp', base: 'maps/city/blend/base_sky_wind_sky.png' },
    'south_africa_capital': { tier: 'capital', image: 'maps/city/blend/south_africa_capital_belt.webp', base: 'maps/city/blend/base_flat_capital.png' },
    'south_africa_city': { tier: 'city', image: 'maps/city/blend/south_africa_city_belt.webp', base: 'maps/city/blend/base_flat_city.png' },
    'south_africa_town': { tier: 'town', image: 'maps/city/blend/south_africa_town_belt.webp', base: 'maps/city/blend/base_flat_town.png' },
    'south_asia_capital': { tier: 'capital', image: 'maps/city/blend/south_asia_capital_belt.webp', base: 'maps/city/blend/base_flat_capital.png' },
    'south_asia_city': { tier: 'city', image: 'maps/city/blend/south_asia_city_belt.webp', base: 'maps/city/blend/base_flat_city.png' },
    'south_asia_town': { tier: 'town', image: 'maps/city/blend/south_asia_town_belt.webp', base: 'maps/city/blend/base_flat_town.png' },
    'southeast_asia_capital': { tier: 'capital', image: 'maps/city/blend/southeast_asia_capital_belt.webp', base: 'maps/city/blend/base_hanok_capital.png' },
    'southeast_asia_city': { tier: 'city', image: 'maps/city/blend/southeast_asia_city_belt.webp', base: 'maps/city/blend/base_hanok_city.png' },
    'southeast_asia_town': { tier: 'town', image: 'maps/city/blend/southeast_asia_town_belt.webp', base: 'maps/city/blend/base_hanok_town.png' },
    'sylvanar_capital': { tier: 'capital', image: 'maps/city/blend/sylvanar_capital_belt.webp', base: 'maps/city/blend/base_gable_capital.png' },
    'sylvanar_city': { tier: 'city', image: 'maps/city/blend/sylvanar_city_belt.webp', base: 'maps/city/blend/base_gable_city.png' },
    'sylvanar_town': { tier: 'town', image: 'maps/city/blend/sylvanar_town_belt.webp', base: 'maps/city/blend/base_gable_town.png' },
    'west_africa_capital': { tier: 'capital', image: 'maps/city/blend/west_africa_capital_belt.webp', base: 'maps/city/blend/base_flat_capital.png' },
    'west_africa_city': { tier: 'city', image: 'maps/city/blend/west_africa_city_belt.webp', base: 'maps/city/blend/base_flat_city.png' },
    'west_africa_town': { tier: 'town', image: 'maps/city/blend/west_africa_town_belt.webp', base: 'maps/city/blend/base_flat_town.png' },
};
