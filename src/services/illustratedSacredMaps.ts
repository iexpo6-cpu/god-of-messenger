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

export const SACRED_COLS = 24;
export const SACRED_ROWS = 19;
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

// ── 측정값 (기준 그림 temple_v2_sun 위에서 잰 값을 0.38배로 옮김) ──
const SPOTS: SpotList = [
    { tx: 7.5, ty: 0.37, w: 9.3, h: 6.48, doorTx: 12, doorTy: 7.82 },
    { tx: 3.15, ty: 4.47, w: 2.92, h: 2.98, doorTx: 5.74, doorTy: 8.12 },
    { tx: 17.48, ty: 4.69, w: 3.94, h: 3.05, doorTx: 18.23, doorTy: 7.86 },
    { tx: 2.03, ty: 8.31, w: 4.01, h: 4.14, doorTx: 6.38, doorTy: 10.65 },
    { tx: 18, ty: 7.97, w: 4.31, h: 4.51, doorTx: 17.85, doorTy: 10.92 },
    { tx: 4.12, ty: 12.59, w: 4.43, h: 3.28, doorTx: 7.65, doorTy: 16.21 },
    { tx: 15.52, ty: 12.74, w: 4.65, h: 2.83, doorTx: 18, doorTy: 16.13 }
] as unknown as SpotList;
/** 걸을 수 있는 바닥 (난간 안쪽 다각형). 이 밖은 하늘·절벽이라 막힌다 */
const FLOOR: [number, number][] = [[5.62, 4.92], [7.5, 4.1], [16.5, 4.1], [18.38, 4.92], [21.75, 6.41], [22.42, 7.3], [21.6, 9.24], [22.88, 11.81], [20.44, 13.56], [20.89, 14.6], [18.11, 16.47], [5.93, 16.47], [3.11, 14.6], [3.71, 13.26], [1.05, 11.77], [2.33, 9.24], [1.54, 7], [2.1, 6.26]];
/** 막힘보다 우선하는 통로 (다리 상판·관문) */
const WALK_EXTRA: AreaRect[] = [R(11.1, 16.39, 12.9, 17.21)];
const BLOCKS: AreaRect[] = [
    R(9.38, 14.9, 11.02, 17.58), R(12.94, 14.9, 14.51, 17.58), R(7.5, 0.37, 16.8, 5.03), R(7.88, 5.03, 16.5, 5.96),
    R(8.4, 5.96, 11.02, 6.93), R(13.05, 5.96, 15.94, 6.93), R(10.73, 9.98, 13.27, 11.55), R(3.15, 4.47, 6, 7.38),
    R(6.07, 5.89, 6.98, 7.19), R(4.31, 7.08, 5.18, 7.82), R(17.48, 4.69, 21.41, 7.75), R(16.69, 5.81, 17.17, 7.34),
    R(2.03, 8.31, 6.04, 12.44), R(18, 7.97, 22.31, 12.48), R(4.12, 12.59, 8.55, 15.87), R(15.75, 12.74, 20.17, 15.57),
    R(9.15, 7.08, 10.05, 8.57), R(13.95, 7.08, 14.85, 8.57), R(7.27, 8.57, 7.99, 10.13), R(16.01, 8.57, 16.73, 10.13),
    R(16.22, 4.38, 16.31, 4.47), R(16.59, 4.38, 16.78, 4.47), R(16.5, 4.47, 16.78, 4.66), R(6.94, 4.56, 7.03, 4.66),
    R(16.97, 4.56, 17.06, 4.66), R(17.44, 4.56, 17.62, 4.66), R(16.5, 4.66, 16.69, 4.75), R(16.5, 5.31, 16.69, 5.4),
    R(6.75, 5.4, 7.5, 5.5), R(16.5, 5.4, 17.25, 5.5), R(6.66, 5.5, 7.5, 5.77), R(16.5, 5.5, 17.34, 5.68),
    R(18.38, 5.5, 18.47, 5.59), R(18.28, 5.59, 18.56, 5.68), R(16.5, 5.68, 17.44, 6.24), R(6.56, 5.77, 7.5, 5.96),
    R(18.28, 5.87, 18.56, 5.96), R(6.75, 5.96, 7.5, 6.24), R(18.38, 5.96, 18.56, 6.15), R(6.84, 6.24, 7.5, 6.33),
    R(16.5, 6.24, 16.88, 6.33), R(17.16, 6.24, 17.25, 6.33), R(7.03, 6.33, 7.69, 6.43), R(16.31, 6.33, 16.88, 6.43),
    R(7.22, 6.43, 7.97, 6.52), R(16.12, 6.43, 16.78, 6.52), R(16.88, 6.43, 16.97, 6.52), R(17.06, 6.43, 17.16, 6.52),
    R(7.41, 6.52, 8.06, 6.61), R(15.94, 6.52, 16.59, 6.61), R(16.88, 6.52, 17.16, 6.71), R(7.59, 6.61, 8.16, 6.71),
    R(15.84, 6.61, 16.41, 6.71), R(7.78, 6.71, 8.16, 6.8), R(15.75, 6.71, 16.22, 6.8), R(16.97, 6.71, 17.16, 6.8),
    R(18.56, 6.71, 18.66, 6.8), R(7.97, 6.8, 8.34, 6.89), R(15.56, 6.8, 16.03, 6.89), R(18.56, 6.8, 18.84, 6.99),
    R(7.97, 6.89, 8.44, 6.99), R(15.38, 6.89, 16.03, 6.99), R(7.97, 6.99, 8.72, 7.08), R(15.28, 6.99, 16.03, 7.08),
    R(7.97, 7.08, 8.81, 7.17), R(15.19, 7.08, 16.03, 7.17), R(7.97, 7.17, 8.91, 7.26), R(15, 7.17, 16.03, 7.26),
    R(18.56, 7.17, 18.66, 7.26), R(7.97, 7.26, 9, 7.36), R(14.81, 7.26, 16.03, 7.45), R(18.56, 7.26, 18.84, 7.45),
    R(7.88, 7.36, 9.09, 7.45), R(7.69, 7.45, 9, 7.54), R(15, 7.45, 16.31, 7.54), R(18.56, 7.45, 18.75, 7.54),
    R(7.5, 7.54, 8.81, 7.64), R(15.19, 7.54, 16.5, 7.64), R(7.5, 7.64, 8.62, 7.73), R(15.38, 7.64, 16.59, 7.73),
    R(7.59, 7.73, 8.34, 7.82), R(15.66, 7.73, 16.41, 7.82), R(7.69, 7.82, 7.88, 7.92), R(7.97, 7.82, 8.16, 7.92),
    R(9.84, 7.82, 10.12, 7.92), R(13.97, 7.82, 14.25, 7.92), R(15.84, 7.82, 16.12, 7.92), R(16.22, 7.82, 16.31, 7.92),
    R(9.75, 7.92, 10.22, 8.01), R(13.78, 7.92, 14.25, 8.01), R(9.84, 8.01, 10.41, 8.1), R(13.59, 8.01, 14.16, 8.1),
    R(9.94, 8.1, 10.69, 8.2), R(13.41, 8.1, 14.06, 8.2), R(6.19, 8.2, 6.47, 8.29), R(9.19, 8.2, 9.38, 8.29),
    R(9.94, 8.2, 10.88, 8.38), R(13.31, 8.2, 14.16, 8.29), R(14.72, 8.2, 14.91, 8.29), R(17.72, 8.2, 17.81, 8.29),
    R(5.91, 8.29, 6.66, 8.38), R(9, 8.29, 9.28, 8.38), R(13.12, 8.29, 14.06, 8.38), R(14.72, 8.29, 15.09, 8.38),
    R(17.53, 8.29, 18, 8.38), R(5.72, 8.38, 6.75, 8.48), R(8.81, 8.38, 9.28, 8.48), R(9.94, 8.38, 10.69, 8.48),
    R(10.78, 8.38, 10.97, 8.57), R(13.12, 8.38, 13.31, 8.48), R(13.41, 8.38, 14.06, 8.48),
    R(14.72, 8.38, 15.19, 8.48), R(17.25, 8.38, 18.28, 8.48), R(5.53, 8.48, 6.84, 8.57), R(8.91, 8.48, 9.38, 8.57),
    R(9.84, 8.48, 10.69, 8.57), R(13.12, 8.48, 13.22, 8.66), R(13.41, 8.48, 14.16, 8.57), R(14.62, 8.48, 15.09, 8.57),
    R(17.25, 8.48, 18.47, 8.57), R(4.59, 8.57, 6.66, 8.66), R(9.09, 8.57, 9.56, 8.66), R(9.66, 8.57, 10.59, 8.66),
    R(10.78, 8.57, 10.88, 8.66), R(13.41, 8.57, 14.34, 8.66), R(14.44, 8.57, 14.91, 8.66),
    R(17.34, 8.57, 19.22, 8.66), R(19.41, 8.57, 19.69, 8.66), R(20.53, 8.57, 20.81, 8.66), R(4.69, 8.66, 6.47, 8.75),
    R(9.28, 8.66, 10.41, 8.75), R(13.69, 8.66, 14.72, 8.75), R(17.53, 8.66, 19.22, 8.75), R(4.78, 8.75, 6.28, 8.85),
    R(9.38, 8.75, 9.66, 8.85), R(9.75, 8.75, 10.03, 8.85), R(13.97, 8.75, 14.25, 8.85), R(14.34, 8.75, 14.62, 8.85),
    R(17.72, 8.75, 19.22, 8.85), R(4.97, 8.85, 6.09, 8.94), R(9.47, 8.85, 9.66, 8.94), R(14.44, 8.85, 14.53, 8.94),
    R(17.91, 8.85, 19.12, 8.94), R(5.25, 8.94, 5.91, 9.03), R(18.09, 8.94, 18.66, 9.03), R(18.75, 8.94, 18.94, 9.03),
    R(7.88, 9.22, 8.16, 9.31), R(15.94, 9.22, 16.22, 9.31), R(7.22, 9.31, 7.5, 9.41), R(7.78, 9.31, 8.25, 9.41),
    R(15.75, 9.31, 16.22, 9.41), R(16.5, 9.31, 16.78, 9.41), R(7.03, 9.41, 7.5, 9.5), R(7.78, 9.41, 8.34, 9.5),
    R(15.66, 9.41, 16.31, 9.5), R(16.5, 9.41, 16.97, 9.5), R(6.84, 9.5, 7.5, 9.59), R(7.78, 9.5, 8.53, 9.59),
    R(15.56, 9.5, 16.31, 9.59), R(16.5, 9.5, 17.16, 9.59), R(6.75, 9.59, 7.41, 9.78), R(7.88, 9.59, 8.44, 9.69),
    R(15.56, 9.59, 16.12, 9.69), R(16.59, 9.59, 17.25, 9.69), R(7.88, 9.69, 8.34, 9.78), R(15.66, 9.69, 16.22, 9.78),
    R(16.59, 9.69, 17.34, 9.87), R(6.66, 9.78, 7.41, 9.97), R(7.88, 9.78, 8.25, 9.87), R(15.75, 9.78, 16.22, 9.87),
    R(7.88, 9.87, 8.16, 9.97), R(15.84, 9.87, 16.12, 9.97), R(16.69, 9.87, 17.34, 9.97), R(6.66, 9.97, 7.5, 10.06),
    R(7.78, 9.97, 8.16, 10.06), R(15.84, 9.97, 16.22, 10.06), R(16.59, 9.97, 17.44, 10.06),
    R(6.66, 10.06, 8.06, 10.25), R(15.94, 10.06, 17.44, 10.15), R(16.03, 10.15, 17.44, 10.25),
    R(6.75, 10.25, 7.97, 10.34), R(16.03, 10.25, 17.25, 10.34), R(6.94, 10.34, 7.97, 10.43),
    R(11.62, 10.34, 11.81, 10.52), R(12.19, 10.34, 12.38, 10.43), R(12.47, 10.34, 12.56, 10.43),
    R(16.12, 10.34, 17.16, 10.43), R(7.12, 10.43, 7.78, 10.52), R(12.19, 10.43, 12.47, 10.52),
    R(16.22, 10.43, 16.97, 10.52), R(11.16, 10.52, 11.34, 10.62), R(11.62, 10.52, 11.91, 10.62),
    R(12.09, 10.52, 12.38, 10.62), R(12.66, 10.52, 12.84, 10.62), R(11.06, 10.62, 11.34, 10.71),
    R(12.56, 10.62, 12.94, 10.8), R(11.06, 10.71, 11.44, 10.8), R(11.06, 10.8, 11.62, 10.9),
    R(12.38, 10.8, 12.94, 10.9), R(11.25, 10.9, 11.81, 10.99), R(12.28, 10.9, 12.75, 10.99),
    R(11.34, 10.99, 12, 11.08), R(12.09, 10.99, 12.66, 11.08), R(11.62, 11.08, 12, 11.18),
    R(12.09, 11.08, 12.47, 11.18), R(7.03, 11.46, 7.88, 11.55), R(16.12, 11.46, 17.06, 11.64),
    R(6.94, 11.55, 7.88, 11.64), R(6.94, 11.64, 7.97, 11.92), R(16.03, 11.64, 17.06, 11.83),
    R(16.03, 11.83, 17.16, 11.92), R(6.84, 11.92, 8.06, 12.11), R(15.94, 11.92, 17.16, 12.11),
    R(6.84, 12.11, 8.16, 12.2), R(15.84, 12.11, 17.16, 12.2), R(6.84, 12.2, 8.25, 12.29),
    R(15.75, 12.2, 17.16, 12.29), R(7.03, 12.29, 7.12, 12.39), R(7.22, 12.29, 8.34, 12.39),
    R(15.66, 12.29, 17.06, 12.39), R(7.22, 12.39, 8.25, 12.48), R(15.75, 12.39, 16.88, 12.48),
    R(7.31, 12.48, 8.16, 12.57), R(15.84, 12.48, 16.69, 12.57), R(7.5, 12.57, 7.78, 12.67),
    R(7.88, 12.57, 8.06, 12.67), R(15.94, 12.57, 16.5, 12.67), R(7.59, 12.67, 7.78, 12.76),
    R(7.88, 12.67, 7.97, 12.76), R(16.31, 12.67, 16.41, 12.76), R(18.19, 12.85, 18.28, 12.95),
    R(18.19, 12.95, 18.38, 13.13), R(9.38, 13.13, 9.56, 13.23), R(14.44, 13.13, 14.72, 13.23),
    R(18.09, 13.13, 18.38, 13.23), R(9.56, 13.23, 9.84, 13.32), R(14.25, 13.23, 14.81, 13.32),
    R(18.19, 13.23, 18.28, 13.32), R(9.56, 13.32, 10.03, 13.41), R(13.97, 13.32, 14.91, 13.41),
    R(9.38, 13.41, 10.41, 13.5), R(13.59, 13.41, 15, 13.5), R(18.94, 13.41, 19.22, 13.5), R(9.09, 13.5, 10.78, 13.6),
    R(13.22, 13.5, 15, 13.6), R(18.75, 13.5, 18.84, 13.6), R(19.03, 13.5, 19.12, 13.6), R(9.19, 13.6, 9.94, 13.69),
    R(10.03, 13.6, 10.97, 13.69), R(13.03, 13.6, 14.91, 13.69), R(15.75, 13.6, 15.84, 13.69),
    R(19.22, 13.6, 19.31, 13.69), R(9.28, 13.69, 10.03, 13.78), R(10.12, 13.69, 10.97, 13.78),
    R(13.03, 13.69, 14.72, 13.78), R(15.66, 13.69, 15.94, 14.16), R(9.47, 13.78, 10.97, 13.88),
    R(13.03, 13.78, 14.53, 13.88), R(9.66, 13.88, 10.97, 13.97), R(13.03, 13.88, 14.34, 13.97),
    R(9.84, 13.97, 10.97, 14.06), R(13.03, 13.97, 14.16, 14.06), R(9.94, 14.06, 10.97, 14.16),
    R(13.03, 14.06, 14.06, 14.16), R(10.22, 14.16, 10.97, 14.53), R(13.12, 14.16, 13.88, 14.25),
    R(13.12, 14.25, 13.78, 14.53), R(10.22, 14.53, 10.59, 14.72), R(10.69, 14.53, 10.88, 14.72),
    R(13.12, 14.53, 13.31, 14.72), R(13.41, 14.53, 13.78, 14.72), R(10.22, 14.72, 10.5, 15),
    R(10.78, 14.72, 10.88, 14.81), R(13.5, 14.72, 13.88, 14.81), R(13.59, 14.81, 13.88, 14.9),
    R(13.5, 14.9, 13.88, 15), R(10.22, 15, 10.41, 15.09), R(13.59, 15, 13.88, 15.18), R(10.12, 15.09, 10.41, 15.27),
    R(13.69, 15.18, 13.88, 15.37), R(18.47, 15.18, 18.56, 15.37), R(10.12, 15.27, 10.31, 15.37),
    R(10.12, 15.37, 10.41, 15.46), R(13.59, 15.37, 13.88, 15.55), R(18.47, 15.37, 18.66, 15.46),
    R(10.22, 15.46, 10.41, 15.55), R(18.28, 15.46, 18.66, 15.55), R(18.38, 15.55, 18.66, 15.74),
    R(10.12, 16.21, 10.31, 16.3), R(10.03, 16.3, 10.31, 16.49), R(13.69, 16.3, 13.88, 16.49)
];
/** 캐릭터가 뒤로 지나갈 때 그림이 위를 다시 덮는 큰 물체 (건물·석상·기둥·나무) */
const OCCLUDERS: AreaRect[] = [R(9.38, 14.9, 11.02, 17.58), R(12.94, 14.9, 14.51, 17.58), R(7.5, 0.37, 16.8, 5.03), R(7.88, 5.03, 16.5, 5.96), R(8.4, 5.96, 11.02, 6.93), R(13.05, 5.96, 15.94, 6.93), R(10.73, 9.98, 13.27, 11.55), R(3.15, 4.47, 6, 7.38), R(6.07, 5.89, 6.98, 7.19), R(4.31, 7.08, 5.18, 7.82), R(17.48, 4.69, 21.41, 7.75), R(16.69, 5.81, 17.17, 7.34), R(2.03, 8.31, 6.04, 12.44), R(18, 7.97, 22.31, 12.48), R(4.12, 12.59, 8.55, 15.87), R(15.75, 12.74, 20.17, 15.57), R(9.15, 7.08, 10.05, 8.57), R(13.95, 7.08, 14.85, 8.57), R(7.27, 8.57, 7.99, 10.13), R(16.01, 8.57, 16.73, 10.13)];
/** 둥근 나무: 사각형이 아니라 타원 모양으로만 다시 덮는다 */
const TREE_OCCLUDERS: AreaRect[] = [R(7.8, 10.88, 8.36, 11.92), R(15.71, 10.88, 16.27, 11.92), R(10.61, 12.52, 11.06, 13.41), R(13.09, 12.52, 13.54, 13.41)];
const SPAWN: [number, number] = [12, 16.02];
const FOUNTAIN: [number, number, number] = [12, 10.77, 1.27];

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