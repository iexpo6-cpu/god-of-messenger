/**
 * 신계 신전(TempleRpgCanvas)과 마계 영지(MagyeDominionCanvas) 경내를 통짜 일러스트로 그리는 정의.
 *
 * - 두 캔버스는 건물 7채의 자리가 같아서 배치(막힘·문·이름표)를 한 벌로 공유하고, 그림만 도시마다 다르다.
 * - 맵은 96x77칸(칸당 48px). 예전 타일 맵은 140x110칸이라, NPC 좌표는 예전 좌표에 `SACRED_SX/SY`를 곱해 옮긴 뒤
 *   막힌 자리면 가까운 빈 자리로 밀어 쓴다 (`placeSacredNpc`).
 * - 그림이 없거나 `?illus=off`면 undefined → 기존 타일 맵 그대로.
 */
import { getPublicUrl, readIllusFlag } from './illustratedCityMaps';
import type { AreaRect, IllustratedAreaBase } from './illustratedAreaMaps';

export type SacredKind = 'temple' | 'domain';

export const SACRED_COLS = 96;
export const SACRED_ROWS = 77;
/** 예전 140x110 타일 좌표 → 새 맵 좌표 배율 */
export const SACRED_SX = SACRED_COLS / 140;
export const SACRED_SY = SACRED_ROWS / 110;

export interface SacredBuildingSpot {
    /** 건물 그림 영역 (칸): 이름표·클릭 영역 */
    tx: number;
    ty: number;
    w: number;
    h: number;
    /** 문 앞에 서는 자리 (칸) */
    doorTx: number;
    doorTy: number;
}

export interface IllustratedSacred extends IllustratedAreaBase {
    /** 걸을 수 있는 바닥 다각형 (칸) */
    floor: [number, number][];
    /** 막힘보다 우선하는 통로 사각형 (다리·관문) */
    walkExtra: AreaRect[];
    /** 건물 id별 자리 */
    buildings: Record<string, SacredBuildingSpot>;
    /** 처음 서는 자리 (칸, 가운데) */
    spawn: [number, number];
    /** 가운데 분수대 (칸, 가운데·반지름) */
    fountain: [number, number, number];
    /** 캐릭터가 뒤로 지나갈 때 그림을 다시 덮어 가리는 큰 물체 (칸) */
    occluders: AreaRect[];
    /** 둥근 나무(타원으로 덮음) */
    treeOccluders: AreaRect[];
}

/** 신전 건물 id → 자리 번호 (마계 영지는 같은 순서로 대응) */
const TEMPLE_IDS = ['grand_altar', 'guardian_sanctum', 'knight_barracks', 'reception_hall', 'foreign_pavilion', 'divine_forge', 'elemental_shrine'] as const;
const DOMAIN_IDS = ['obsidian_throne', 'abyss_beast_pen', 'war_command', 'extraction_tower', 'torture_overseer', 'abyss_forge', 'abyss_rift_gate'] as const;

type SpotList = readonly [SacredBuildingSpot, SacredBuildingSpot, SacredBuildingSpot, SacredBuildingSpot, SacredBuildingSpot, SacredBuildingSpot, SacredBuildingSpot];

const R = (x0: number, y0: number, x1: number, y1: number): AreaRect => ({ x0, y0, x1, y1 });

// ── 측정값 (기준 그림 temple_v2_sun 위에서 잰 값을 1.50배로 옮김) ──
const SPOTS: SpotList = [
    { tx: 30, ty: 1.5, w: 37.2, h: 26.3, doorTx: 48, doorTy: 31.7 },
    { tx: 12.6, ty: 18.1, w: 11.7, h: 12.1, doorTx: 23, doorTy: 32.9 },
    { tx: 69.9, ty: 19, w: 15.8, h: 12.4, doorTx: 72.9, doorTy: 31.9 },
    { tx: 8.1, ty: 33.7, w: 16, h: 16.8, doorTx: 25.5, doorTy: 43.2 },
    { tx: 72, ty: 32.3, w: 17.2, h: 18.3, doorTx: 71.4, doorTy: 44.2 },
    { tx: 16.5, ty: 51, w: 17.7, h: 13.3, doorTx: 30.6, doorTy: 65.7 },
    { tx: 62.1, ty: 51.6, w: 18.6, h: 11.5, doorTx: 72, doorTy: 65.4 }
] as unknown as SpotList;
/** 걸을 수 있는 바닥 (난간 안쪽 다각형). 이 밖은 하늘·절벽이라 막힌다 */
const FLOOR: [number, number][] = [[22.5, 19.9], [30, 16.6], [66, 16.6], [73.5, 19.9], [87, 26], [89.7, 29.6], [86.4, 37.4], [91.5, 47.9], [81.8, 55], [83.6, 59.2], [72.4, 66.7], [23.7, 66.7], [12.5, 59.2], [14.9, 53.7], [4.2, 47.7], [9.3, 37.4], [6.1, 28.4], [8.4, 25.4]];
/** 막힘보다 우선하는 통로 (다리 상판·관문) */
const WALK_EXTRA: AreaRect[] = [R(44.4, 66.4, 51.6, 69.8)];
const BLOCKS: AreaRect[] = [
    R(37.5, 60.4, 44.1, 71.3), R(51.8, 60.4, 58.1, 71.3), R(30, 1.5, 67.2, 20.4), R(31.5, 20.4, 66, 24.2),
    R(33.6, 24.2, 44.1, 28.1), R(52.2, 24.2, 63.8, 28.1), R(42.9, 40.5, 53.1, 46.8), R(12.6, 18.1, 24, 29.9),
    R(24.3, 23.9, 27.9, 29.1), R(17.2, 28.7, 20.7, 31.7), R(69.9, 19, 85.7, 31.4), R(66.8, 23.6, 68.7, 29.7),
    R(74.1, 26.6, 75.8, 32.9), R(8.1, 33.7, 24.2, 50.4), R(72, 32.3, 89.2, 50.6), R(16.5, 51, 34.2, 64.3),
    R(63, 51.6, 80.7, 63.1), R(36.6, 28.7, 40.2, 34.7), R(55.8, 28.7, 59.4, 34.7), R(29.1, 34.7, 32, 41.1),
    R(64.1, 34.7, 66.9, 41.1), R(64.9, 17.7, 65.2, 18.1), R(66.4, 17.7, 67.1, 18.1), R(66, 18.1, 67.1, 18.9),
    R(27.8, 18.5, 28.1, 18.9), R(67.9, 18.5, 68.2, 18.9), R(69.8, 18.5, 70.5, 18.9), R(66, 18.9, 66.8, 19.2),
    R(66, 21.5, 66.8, 21.9), R(27, 21.9, 30, 22.3), R(66, 21.9, 69, 22.3), R(26.6, 22.3, 30, 23.4),
    R(66, 22.3, 69.4, 23), R(73.5, 22.3, 73.9, 22.6), R(73.1, 22.6, 74.2, 23), R(66, 23, 69.8, 25.3),
    R(26.2, 23.4, 30, 24.2), R(73.1, 23.8, 74.2, 24.2), R(27, 24.2, 30, 25.3), R(73.5, 24.2, 74.2, 24.9),
    R(27.4, 25.3, 30, 25.7), R(66, 25.3, 67.5, 25.7), R(68.6, 25.3, 69, 25.7), R(28.1, 25.7, 30.8, 26),
    R(65.2, 25.7, 67.5, 26), R(28.9, 26, 31.9, 26.4), R(64.5, 26, 67.1, 26.4), R(67.5, 26, 67.9, 26.4),
    R(68.2, 26, 68.6, 26.4), R(29.6, 26.4, 32.2, 26.8), R(63.8, 26.4, 66.4, 26.8), R(67.5, 26.4, 68.6, 27.2),
    R(30.4, 26.8, 32.6, 27.2), R(63.4, 26.8, 65.6, 27.2), R(31.1, 27.2, 32.6, 27.6), R(63, 27.2, 64.9, 27.6),
    R(67.9, 27.2, 68.6, 27.6), R(74.2, 27.2, 74.6, 27.6), R(31.9, 27.6, 33.4, 27.9), R(62.2, 27.6, 64.1, 27.9),
    R(74.2, 27.6, 75.4, 28.3), R(31.9, 27.9, 33.8, 28.3), R(61.5, 27.9, 64.1, 28.3), R(31.9, 28.3, 34.9, 28.7),
    R(61.1, 28.3, 64.1, 28.7), R(31.9, 28.7, 35.2, 29.1), R(60.8, 28.7, 64.1, 29.1), R(31.9, 29.1, 35.6, 29.4),
    R(60, 29.1, 64.1, 29.4), R(74.2, 29.1, 74.6, 29.4), R(31.9, 29.4, 36, 29.8), R(59.2, 29.4, 64.1, 30.2),
    R(74.2, 29.4, 75.4, 30.2), R(31.5, 29.8, 36.4, 30.2), R(30.8, 30.2, 36, 30.6), R(60, 30.2, 65.2, 30.6),
    R(74.2, 30.2, 75, 30.6), R(30, 30.6, 35.2, 31), R(60.8, 30.6, 66, 31), R(30, 31, 34.5, 31.3),
    R(61.5, 31, 66.4, 31.3), R(30.4, 31.3, 33.4, 31.7), R(62.6, 31.3, 65.6, 31.7), R(30.8, 31.7, 31.5, 32.1),
    R(31.9, 31.7, 32.6, 32.1), R(39.4, 31.7, 40.5, 32.1), R(55.9, 31.7, 57, 32.1), R(63.4, 31.7, 64.5, 32.1),
    R(64.9, 31.7, 65.2, 32.1), R(39, 32.1, 40.9, 32.5), R(55.1, 32.1, 57, 32.5), R(39.4, 32.5, 41.6, 32.8),
    R(54.4, 32.5, 56.6, 32.8), R(39.8, 32.8, 42.8, 33.2), R(53.6, 32.8, 56.2, 33.2), R(24.8, 33.2, 25.9, 33.6),
    R(36.8, 33.2, 37.5, 33.6), R(39.8, 33.2, 43.5, 34), R(53.2, 33.2, 56.6, 33.6), R(58.9, 33.2, 59.6, 33.6),
    R(70.9, 33.2, 71.2, 33.6), R(23.6, 33.6, 26.6, 34), R(36, 33.6, 37.1, 34), R(52.5, 33.6, 56.2, 34),
    R(58.9, 33.6, 60.4, 34), R(70.1, 33.6, 72, 34), R(22.9, 34, 27, 34.3), R(35.2, 34, 37.1, 34.3),
    R(39.8, 34, 42.8, 34.3), R(43.1, 34, 43.9, 34.7), R(52.5, 34, 53.2, 34.3), R(53.6, 34, 56.2, 34.3),
    R(58.9, 34, 60.8, 34.3), R(69, 34, 73.1, 34.3), R(22.1, 34.3, 27.4, 34.7), R(35.6, 34.3, 37.5, 34.7),
    R(39.4, 34.3, 42.8, 34.7), R(52.5, 34.3, 52.9, 35.1), R(53.6, 34.3, 56.6, 34.7), R(58.5, 34.3, 60.4, 34.7),
    R(69, 34.3, 73.9, 34.7), R(18.4, 34.7, 26.6, 35.1), R(36.4, 34.7, 38.2, 35.1), R(38.6, 34.7, 42.4, 35.1),
    R(43.1, 34.7, 43.5, 35.1), R(53.6, 34.7, 57.4, 35.1), R(57.8, 34.7, 59.6, 35.1), R(69.4, 34.7, 76.9, 35.1),
    R(77.6, 34.7, 78.8, 35.1), R(82.1, 34.7, 83.2, 35.1), R(18.8, 35.1, 25.9, 35.5), R(37.1, 35.1, 41.6, 35.5),
    R(54.8, 35.1, 58.9, 35.5), R(70.1, 35.1, 76.9, 35.5), R(19.1, 35.5, 25.1, 35.9), R(37.5, 35.5, 38.6, 35.9),
    R(39, 35.5, 40.1, 35.9), R(55.9, 35.5, 57, 35.9), R(57.4, 35.5, 58.5, 35.9), R(70.9, 35.5, 76.9, 35.9),
    R(19.9, 35.9, 24.4, 36.2), R(37.9, 35.9, 38.6, 36.2), R(57.8, 35.9, 58.1, 36.2), R(71.6, 35.9, 76.5, 36.2),
    R(21, 36.2, 23.6, 36.6), R(72.4, 36.2, 74.6, 36.6), R(75, 36.2, 75.8, 36.6), R(31.5, 37.4, 32.6, 37.7),
    R(63.8, 37.4, 64.9, 37.7), R(28.9, 37.7, 30, 38.1), R(31.1, 37.7, 33, 38.1), R(63, 37.7, 64.9, 38.1),
    R(66, 37.7, 67.1, 38.1), R(28.1, 38.1, 30, 38.5), R(31.1, 38.1, 33.4, 38.5), R(62.6, 38.1, 65.2, 38.5),
    R(66, 38.1, 67.9, 38.5), R(27.4, 38.5, 30, 38.9), R(31.1, 38.5, 34.1, 38.9), R(62.2, 38.5, 65.2, 38.9),
    R(66, 38.5, 68.6, 38.9), R(27, 38.9, 29.6, 39.6), R(31.5, 38.9, 33.8, 39.3), R(62.2, 38.9, 64.5, 39.3),
    R(66.4, 38.9, 69, 39.3), R(31.5, 39.3, 33.4, 39.6), R(62.6, 39.3, 64.9, 39.6), R(66.4, 39.3, 69.4, 40),
    R(26.6, 39.6, 29.6, 40.4), R(31.5, 39.6, 33, 40), R(63, 39.6, 64.9, 40), R(31.5, 40, 32.6, 40.4),
    R(63.4, 40, 64.5, 40.4), R(66.8, 40, 69.4, 40.4), R(26.6, 40.4, 30, 40.8), R(31.1, 40.4, 32.6, 40.8),
    R(63.4, 40.4, 64.9, 40.8), R(66.4, 40.4, 69.8, 40.8), R(26.6, 40.8, 32.2, 41.5), R(63.8, 40.8, 69.8, 41.1),
    R(64.1, 41.1, 69.8, 41.5), R(27, 41.5, 31.9, 41.9), R(64.1, 41.5, 69, 41.9), R(27.8, 41.9, 31.9, 42.3),
    R(46.5, 41.9, 47.2, 42.7), R(48.8, 41.9, 49.5, 42.3), R(49.9, 41.9, 50.2, 42.3), R(64.5, 41.9, 68.6, 42.3),
    R(28.5, 42.3, 31.1, 42.7), R(48.8, 42.3, 49.9, 42.7), R(64.9, 42.3, 67.9, 42.7), R(44.6, 42.7, 45.4, 43),
    R(46.5, 42.7, 47.6, 43), R(48.4, 42.7, 49.5, 43), R(50.6, 42.7, 51.4, 43), R(44.2, 43, 45.4, 43.4),
    R(50.2, 43, 51.8, 43.8), R(44.2, 43.4, 45.8, 43.8), R(44.2, 43.8, 46.5, 44.2), R(49.5, 43.8, 51.8, 44.2),
    R(45, 44.2, 47.2, 44.5), R(49.1, 44.2, 51, 44.5), R(45.4, 44.5, 48, 44.9), R(48.4, 44.5, 50.6, 44.9),
    R(46.5, 44.9, 48, 45.3), R(48.4, 44.9, 49.9, 45.3), R(28.1, 46.4, 31.5, 46.8), R(64.5, 46.4, 68.2, 47.2),
    R(27.8, 46.8, 31.5, 47.2), R(27.8, 47.2, 31.9, 48.3), R(64.1, 47.2, 68.2, 47.9), R(64.1, 47.9, 68.6, 48.3),
    R(27.4, 48.3, 32.2, 49.1), R(63.8, 48.3, 68.6, 49.1), R(27.4, 49.1, 32.6, 49.4), R(63.4, 49.1, 68.6, 49.4),
    R(27.4, 49.4, 33, 49.8), R(63, 49.4, 68.6, 49.8), R(28.1, 49.8, 28.5, 50.2), R(28.9, 49.8, 33.4, 50.2),
    R(62.6, 49.8, 68.2, 50.2), R(28.9, 50.2, 33, 50.6), R(63, 50.2, 67.5, 50.6), R(29.2, 50.6, 32.6, 51),
    R(63.4, 50.6, 66.8, 51), R(30, 51, 31.1, 51.3), R(31.5, 51, 32.2, 51.3), R(63.8, 51, 66, 51.3),
    R(30.4, 51.3, 31.1, 51.7), R(31.5, 51.3, 31.9, 51.7), R(65.2, 51.3, 65.6, 51.7), R(72.8, 52.1, 73.1, 52.5),
    R(72.8, 52.5, 73.5, 53.2), R(37.5, 53.2, 38.2, 53.6), R(57.8, 53.2, 58.9, 53.6), R(72.4, 53.2, 73.5, 53.6),
    R(38.2, 53.6, 39.4, 54), R(57, 53.6, 59.2, 54), R(72.8, 53.6, 73.1, 54), R(38.2, 54, 40.1, 54.4),
    R(55.9, 54, 59.6, 54.4), R(37.5, 54.4, 41.6, 54.7), R(54.4, 54.4, 60, 54.7), R(75.8, 54.4, 76.9, 54.7),
    R(36.4, 54.7, 43.1, 55.1), R(52.9, 54.7, 60, 55.1), R(75, 54.7, 75.4, 55.1), R(76.1, 54.7, 76.5, 55.1),
    R(36.8, 55.1, 39.8, 55.5), R(40.1, 55.1, 43.9, 55.5), R(52.1, 55.1, 59.6, 55.5), R(63, 55.1, 63.4, 55.5),
    R(76.9, 55.1, 77.2, 55.5), R(37.1, 55.5, 40.1, 55.9), R(40.5, 55.5, 43.9, 55.9), R(52.1, 55.5, 58.9, 55.9),
    R(62.6, 55.5, 63.8, 57.4), R(37.9, 55.9, 43.9, 56.2), R(52.1, 55.9, 58.1, 56.2), R(38.6, 56.2, 43.9, 56.6),
    R(52.1, 56.2, 57.4, 56.6), R(39.4, 56.6, 43.9, 57), R(52.1, 56.6, 56.6, 57), R(39.8, 57, 43.9, 57.4),
    R(52.1, 57, 56.2, 57.4), R(40.9, 57.4, 43.9, 58.9), R(52.5, 57.4, 55.5, 57.8), R(52.5, 57.8, 55.1, 58.9),
    R(40.9, 58.9, 42.4, 59.6), R(42.8, 58.9, 43.5, 59.6), R(52.5, 58.9, 53.2, 59.6), R(53.6, 58.9, 55.1, 59.6),
    R(40.9, 59.6, 42, 60.8), R(43.1, 59.6, 43.5, 60), R(54, 59.6, 55.5, 60), R(54.4, 60, 55.5, 60.4),
    R(54, 60.4, 55.5, 60.8), R(40.9, 60.8, 41.6, 61.1), R(54.4, 60.8, 55.5, 61.5), R(40.5, 61.1, 41.6, 61.9),
    R(54.8, 61.5, 55.5, 62.3), R(73.9, 61.5, 74.2, 62.3), R(40.5, 61.9, 41.2, 62.3), R(40.5, 62.3, 41.6, 62.7),
    R(54.4, 62.3, 55.5, 63), R(73.9, 62.3, 74.6, 62.7), R(40.9, 62.7, 41.6, 63), R(73.1, 62.7, 74.6, 63),
    R(73.5, 63, 74.6, 63.8), R(40.5, 65.7, 41.2, 66.1), R(40.1, 66.1, 41.2, 66.8), R(54.8, 66.1, 55.5, 66.8)
];
/** 캐릭터가 뒤로 지나갈 때 그림이 위를 다시 덮는 큰 물체 (건물·석상·기둥·나무) */
const OCCLUDERS: AreaRect[] = [R(37.5, 60.4, 44.1, 71.3), R(51.8, 60.4, 58.1, 71.3), R(30, 1.5, 67.2, 20.4), R(31.5, 20.4, 66, 24.2), R(33.6, 24.2, 44.1, 28.1), R(52.2, 24.2, 63.8, 28.1), R(42.9, 40.5, 53.1, 46.8), R(12.6, 18.1, 24, 29.9), R(24.3, 23.9, 27.9, 29.1), R(17.2, 28.7, 20.7, 31.7), R(69.9, 19, 85.7, 31.4), R(66.8, 23.6, 68.7, 29.7), R(74.1, 26.6, 75.8, 32.9), R(8.1, 33.7, 24.2, 50.4), R(72, 32.3, 89.2, 50.6), R(16.5, 51, 34.2, 64.3), R(63, 51.6, 80.7, 63.1), R(36.6, 28.7, 40.2, 34.7), R(55.8, 28.7, 59.4, 34.7), R(29.1, 34.7, 32, 41.1), R(64.1, 34.7, 66.9, 41.1)];
/** 둥근 나무: 사각형이 아니라 타원 모양으로만 다시 덮는다 */
const TREE_OCCLUDERS: AreaRect[] = [R(31.2, 44.1, 33.5, 48.3), R(62.8, 44.1, 65.1, 48.3), R(42.5, 50.7, 44.2, 54.4), R(52.3, 50.7, 54.2, 54.4)];
const SPAWN: [number, number] = [48, 64.9];
const FOUNTAIN: [number, number, number] = [48, 43.6, 5.1];

/** 그림이 만들어진 도시 키 = 도시 문화권 키 (public/maps/sacred/<temple|domain>_<키>.webp) */
export const SACRED_TEMPLE_KEYS: ReadonlySet<string> = new Set<string>(['shingye', 'shingye_abyss', 'shingye_earth', 'shingye_flame', 'shingye_flora', 'shingye_ice', 'shingye_light', 'shingye_moon', 'shingye_ocean', 'shingye_steel', 'shingye_sun', 'shingye_thunder', 'shingye_void', 'shingye_wind']);
export const SACRED_DOMAIN_KEYS: ReadonlySet<string> = new Set<string>(['magye', 'magye_bloodmoon', 'magye_carnage', 'magye_chronopol', 'magye_delirium', 'magye_endrasil', 'magye_infernos', 'magye_necropolis', 'magye_noctia', 'magye_nulbarion', 'magye_seraphiel', 'magye_venomgarden']);

const build = (kind: SacredKind, key: string): IllustratedSacred => {
    const ids = kind === 'temple' ? TEMPLE_IDS : DOMAIN_IDS;
    const buildings: Record<string, SacredBuildingSpot> = {};
    ids.forEach((id, i) => { buildings[id] = SPOTS[i]; });
    return {
        image: `maps/sacred/${kind}_${key}.webp`,
        cols: SACRED_COLS,
        rows: SACRED_ROWS,
        blocks: BLOCKS,
        floor: FLOOR,
        walkExtra: WALK_EXTRA,
        buildings,
        spawn: SPAWN,
        fountain: FOUNTAIN,
        occluders: OCCLUDERS,
        treeOccluders: TREE_OCCLUDERS
    };
};

export const findIllustratedSacred = (kind: SacredKind, cultureKey: string): IllustratedSacred | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    const keys = kind === 'temple' ? SACRED_TEMPLE_KEYS : SACRED_DOMAIN_KEYS;
    if (!keys.has(cultureKey)) return undefined;
    return build(kind, cultureKey);
};

const inPoly = (x: number, y: number, poly: [number, number][]): boolean => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i];
        const [xj, yj] = poly[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
};

/** 월드 좌표(px)가 걸을 수 없는 곳인가 */
export const isSacredPointBlocked = (def: IllustratedSacred, tileSize: number, px: number, py: number): boolean => {
    if (px < 0 || py < 0 || px >= def.cols * tileSize || py >= def.rows * tileSize) return true;
    const tx = px / tileSize;
    const ty = py / tileSize;
    // 다리·관문 통로는 수로·난간 막힘보다 우선한다
    if (def.walkExtra.some(r => tx >= r.x0 && tx < r.x1 && ty >= r.y0 && ty < r.y1)) return false;
    if (!inPoly(tx, ty, def.floor)) return true;
    for (const r of def.blocks) {
        if (tx >= r.x0 && tx < r.x1 && ty >= r.y0 && ty < r.y1) return true;
    }
    return false;
};
export const getIllustratedSacredUrl = (def: IllustratedSacred): string => getPublicUrl(def.image);

/** 새 맵 좌표(칸)가 막힌 자리면 가까운 빈 자리로 밀어서 돌려준다 */
export const snapSacredFree = (def: IllustratedSacred, tileSize: number, x: number, y: number): [number, number] => {
    const free = (tx: number, ty: number) => !isSacredPointBlocked(def, tileSize, (tx + 0.5) * tileSize, (ty + 0.5) * tileSize);
    if (free(x, y)) return [x, y];
    for (let r = 1; r <= 14; r++) {
        let best: [number, number] | null = null;
        let bestD = Infinity;
        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                const tx = x + dx;
                const ty = y + dy;
                if (!free(tx, ty)) continue;
                const d = dx * dx + dy * dy;
                if (d < bestD) {
                    bestD = d;
                    best = [tx, ty];
                }
            }
        }
        if (best) return best;
    }
    return [x, y];
};

/** 예전 140x110 좌표의 NPC를 새 맵 좌표로 옮긴다. 막힌 자리면 가까운 빈 자리로 민다. */
export const placeSacredNpc = (def: IllustratedSacred, tileSize: number, oldTx: number, oldTy: number): [number, number] =>
    snapSacredFree(def, tileSize, oldTx * SACRED_SX, oldTy * SACRED_SY);
/**
 * 캐릭터를 다 그린 뒤 호출: 발이 물체의 밑단보다 위(뒤)에 있고 몸이 물체 그림과 겹치면 그 부분만 그림으로 다시 덮는다.
 * feet = 캐릭터 발 위치(px), 첫 번째가 플레이어. 플레이어가 가려졌는지 돌려준다.
 * 그림 가로·세로 비율이 맵과 조금 달라도 어긋나지 않게 가로·세로 배율을 따로 쓴다.
 */
export const drawSacredOcclusion = (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    def: IllustratedSacred,
    tileSize: number,
    feet: { x: number; y: number }[],
    bodyH = 64
): boolean => {
    const kx = img.naturalWidth / (def.cols * tileSize);
    const ky = img.naturalHeight / (def.rows * tileSize);
    let playerHidden = false;
    const run = (list: AreaRect[], round: boolean) => {
        for (const r of list) {
            const x0 = Math.floor(r.x0 * tileSize) - 1;
            const x1 = Math.ceil(r.x1 * tileSize) + 1;
            const y0 = Math.floor(r.y0 * tileSize) - 1;
            const y1 = Math.ceil(r.y1 * tileSize) + 1;
            // 캐릭터 몸(발 위 bodyH ~ 발)이 물체 그림과 실제로 겹칠 때만: 이름표나 빈 바닥 쪽이 네모나게 지워지지 않게 한다
            const hits = feet.map(f => f.y < y1 && f.y > y0 + 6 && f.x + 20 > x0 && f.x - 20 < x1);
            if (!hits.some(Boolean)) continue;
            if (hits[0]) playerHidden = true;
            ctx.save();
            if (round) {
                ctx.beginPath();
                ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 0, 0, Math.PI * 2);
                ctx.clip();
            }
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(img, x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0, y1 - y0);
            ctx.restore();
        }
    };
    run(def.occluders, false);
    run(def.treeOccluders, true);
    return playerHidden;
};