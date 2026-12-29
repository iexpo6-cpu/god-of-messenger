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
import { BLEND_SACRED, BLEND_SACRED_DOMAINS, BLEND_SACRED_TEMPLES } from './blendSacredData';
import { BLEND_ELLA } from './blendEllaData';

export type SacredKind = 'temple' | 'domain';

export const SACRED_COLS = 60;
export const SACRED_ROWS = 48;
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
    /** 캐릭터가 뒤로 지나갈 때 그림을 다시 덮어 가리는 물체의 실루엣 (칸 좌표 다각형) */
    occluders: [number, number][][];
    /** 물체 실루엣 마스크 그림(흰색=서 있는 물체). 있으면 다각형 안쪽에서 마스크가 흰 곳만 다시 덮는다 */
    occluderMask?: string;
    /** 벨트스크롤 그림: 깊이 지도·솟은 높이(월드 px)·확대 배율 */
    belt?: { base: string; rise: number; zoom: number };
}

/** 신전 건물 id → 자리 번호 (마계 영지는 같은 순서로 대응) */
const TEMPLE_IDS = ['grand_altar', 'guardian_sanctum', 'knight_barracks', 'reception_hall', 'foreign_pavilion', 'divine_forge', 'elemental_shrine'] as const;
const DOMAIN_IDS = ['obsidian_throne', 'abyss_beast_pen', 'war_command', 'extraction_tower', 'torture_overseer', 'abyss_forge', 'abyss_rift_gate'] as const;

type SpotList = readonly [SacredBuildingSpot, SacredBuildingSpot, SacredBuildingSpot, SacredBuildingSpot, SacredBuildingSpot, SacredBuildingSpot, SacredBuildingSpot];

const R = (x0: number, y0: number, x1: number, y1: number): AreaRect => ({ x0, y0, x1, y1 });

// ── 측정값 (기준 그림 temple_v2_sun 위에서 잰 값을 0.94배로 옮김) ──
const SPOTS: SpotList = [
    { tx: 18.75, ty: 0.94, w: 23.25, h: 16.38, doorTx: 30, doorTy: 19.76 },
    { tx: 7.88, ty: 11.29, w: 7.31, h: 7.53, doorTx: 14.34, doorTy: 20.52 },
    { tx: 43.69, ty: 11.86, w: 9.84, h: 7.72, doorTx: 45.56, doorTy: 19.86 },
    { tx: 5.06, ty: 20.99, w: 10.03, h: 10.45, doorTx: 15.94, doorTy: 26.92 },
    { tx: 45, ty: 20.14, w: 10.78, h: 11.39, doorTx: 44.62, doorTy: 27.58 },
    { tx: 10.31, ty: 31.81, w: 11.06, h: 8.28, doorTx: 19.12, doorTy: 40.94 },
    { tx: 38.81, ty: 32.19, w: 11.62, h: 7.15, doorTx: 45, doorTy: 40.75 }
] as unknown as SpotList;
/** 걸을 수 있는 바닥 (난간 안쪽 다각형). 이 밖은 하늘·절벽이라 막힌다 */
const FLOOR: [number, number][] = [[14.06, 12.42], [18.75, 10.35], [41.25, 10.35], [45.94, 12.42], [54.38, 16.19], [56.06, 18.45], [54, 23.34], [57.19, 29.84], [51.09, 34.26], [52.22, 36.89], [45.28, 41.6], [14.81, 41.6], [7.78, 36.89], [9.28, 33.51], [2.62, 29.74], [5.81, 23.34], [3.84, 17.69], [5.25, 15.81]];
/** 막힘보다 우선하는 통로 (다리 상판·관문) */
const WALK_EXTRA: AreaRect[] = [R(27.75, 41.41, 32.25, 43.48)];
const BLOCKS: AreaRect[] = [
    R(23.44, 37.65, 27.56, 44.42), R(32.34, 37.65, 36.28, 44.42), R(18.75, 0.94, 42, 12.71),
    R(19.69, 12.71, 41.25, 15.06), R(21, 15.06, 27.56, 17.51), R(32.62, 15.06, 39.84, 17.51),
    R(26.81, 25.22, 33.19, 29.18), R(7.88, 11.29, 15, 18.64), R(15.19, 14.87, 17.44, 18.16),
    R(10.78, 17.88, 12.94, 19.76), R(43.69, 11.86, 53.53, 19.58), R(41.72, 14.68, 42.94, 18.54),
    R(5.06, 20.99, 15.09, 31.44), R(45, 20.14, 55.78, 31.53), R(10.31, 31.81, 21.38, 40.09),
    R(39.38, 32.19, 50.44, 39.34), R(22.88, 17.88, 25.12, 21.65), R(34.88, 17.88, 37.12, 21.65),
    R(18.19, 21.65, 19.97, 25.6), R(40.03, 21.65, 41.81, 25.6), R(40.55, 11.06, 40.78, 11.29),
    R(41.48, 11.06, 41.95, 11.29), R(41.25, 11.29, 41.95, 11.76), R(17.34, 11.53, 17.58, 11.76),
    R(42.42, 11.53, 42.66, 11.76), R(43.59, 11.53, 44.06, 11.76), R(41.25, 11.76, 41.72, 12),
    R(41.25, 13.41, 41.72, 13.65), R(16.88, 13.65, 18.75, 13.88), R(41.25, 13.65, 43.12, 13.88),
    R(16.64, 13.88, 18.75, 14.59), R(41.25, 13.88, 43.36, 14.35), R(45.94, 13.88, 46.17, 14.12),
    R(45.7, 14.12, 46.41, 14.35), R(41.25, 14.35, 43.59, 15.76), R(16.41, 14.59, 18.75, 15.06),
    R(45.7, 14.82, 46.41, 15.06), R(16.88, 15.06, 18.75, 15.76), R(45.94, 15.06, 46.41, 15.53),
    R(17.11, 15.76, 18.75, 16), R(41.25, 15.76, 42.19, 16), R(42.89, 15.76, 43.12, 16), R(17.58, 16, 19.22, 16.24),
    R(40.78, 16, 42.19, 16.24), R(18.05, 16.24, 19.92, 16.47), R(40.31, 16.24, 41.95, 16.47),
    R(42.19, 16.24, 42.42, 16.47), R(42.66, 16.24, 42.89, 16.47), R(18.52, 16.47, 20.16, 16.71),
    R(39.84, 16.47, 41.48, 16.71), R(42.19, 16.47, 42.89, 16.94), R(18.98, 16.71, 20.39, 16.94),
    R(39.61, 16.71, 41.02, 16.94), R(19.45, 16.94, 20.39, 17.18), R(39.38, 16.94, 40.55, 17.18),
    R(42.42, 16.94, 42.89, 17.18), R(46.41, 16.94, 46.64, 17.18), R(19.92, 17.18, 20.86, 17.41),
    R(38.91, 17.18, 40.08, 17.41), R(46.41, 17.18, 47.11, 17.65), R(19.92, 17.41, 21.09, 17.65),
    R(38.44, 17.41, 40.08, 17.65), R(19.92, 17.65, 21.8, 17.88), R(38.2, 17.65, 40.08, 17.88),
    R(19.92, 17.88, 22.03, 18.12), R(37.97, 17.88, 40.08, 18.12), R(19.92, 18.12, 22.27, 18.35),
    R(37.5, 18.12, 40.08, 18.35), R(46.41, 18.12, 46.64, 18.35), R(19.92, 18.35, 22.5, 18.59),
    R(37.03, 18.35, 40.08, 18.82), R(46.41, 18.35, 47.11, 18.82), R(19.69, 18.59, 22.73, 18.82),
    R(19.22, 18.82, 22.5, 19.06), R(37.5, 18.82, 40.78, 19.06), R(46.41, 18.82, 46.88, 19.06),
    R(18.75, 19.06, 22.03, 19.29), R(37.97, 19.06, 41.25, 19.29), R(18.75, 19.29, 21.56, 19.53),
    R(38.44, 19.29, 41.48, 19.53), R(18.98, 19.53, 20.86, 19.76), R(39.14, 19.53, 41.02, 19.76),
    R(19.22, 19.76, 19.69, 20), R(19.92, 19.76, 20.39, 20), R(24.61, 19.76, 25.31, 20), R(34.92, 19.76, 35.62, 20),
    R(39.61, 19.76, 40.31, 20), R(40.55, 19.76, 40.78, 20), R(24.38, 20, 25.55, 20.24), R(34.45, 20, 35.62, 20.24),
    R(24.61, 20.24, 26.02, 20.47), R(33.98, 20.24, 35.39, 20.47), R(24.84, 20.47, 26.72, 20.71),
    R(33.52, 20.47, 35.16, 20.71), R(15.47, 20.71, 16.17, 20.94), R(22.97, 20.71, 23.44, 20.94),
    R(24.84, 20.71, 27.19, 21.18), R(33.28, 20.71, 35.39, 20.94), R(36.8, 20.71, 37.27, 20.94),
    R(44.3, 20.71, 44.53, 20.94), R(14.77, 20.94, 16.64, 21.18), R(22.5, 20.94, 23.2, 21.18),
    R(32.81, 20.94, 35.16, 21.18), R(36.8, 20.94, 37.73, 21.18), R(43.83, 20.94, 45, 21.18),
    R(14.3, 21.18, 16.88, 21.41), R(22.03, 21.18, 23.2, 21.41), R(24.84, 21.18, 26.72, 21.41),
    R(26.95, 21.18, 27.42, 21.65), R(32.81, 21.18, 33.28, 21.41), R(33.52, 21.18, 35.16, 21.41),
    R(36.8, 21.18, 37.97, 21.41), R(43.12, 21.18, 45.7, 21.41), R(13.83, 21.41, 17.11, 21.65),
    R(22.27, 21.41, 23.44, 21.65), R(24.61, 21.41, 26.72, 21.65), R(32.81, 21.41, 33.05, 21.88),
    R(33.52, 21.41, 35.39, 21.65), R(36.56, 21.41, 37.73, 21.65), R(43.12, 21.41, 46.17, 21.65),
    R(11.48, 21.65, 16.64, 21.88), R(22.73, 21.65, 23.91, 21.88), R(24.14, 21.65, 26.48, 21.88),
    R(26.95, 21.65, 27.19, 21.88), R(33.52, 21.65, 35.86, 21.88), R(36.09, 21.65, 37.27, 21.88),
    R(43.36, 21.65, 48.05, 21.88), R(48.52, 21.65, 49.22, 21.88), R(51.33, 21.65, 52.03, 21.88),
    R(11.72, 21.88, 16.17, 22.12), R(23.2, 21.88, 26.02, 22.12), R(34.22, 21.88, 36.8, 22.12),
    R(43.83, 21.88, 48.05, 22.12), R(11.95, 22.12, 15.7, 22.35), R(23.44, 22.12, 24.14, 22.35),
    R(24.38, 22.12, 25.08, 22.35), R(34.92, 22.12, 35.62, 22.35), R(35.86, 22.12, 36.56, 22.35),
    R(44.3, 22.12, 48.05, 22.35), R(12.42, 22.35, 15.23, 22.59), R(23.67, 22.35, 24.14, 22.59),
    R(36.09, 22.35, 36.33, 22.59), R(44.77, 22.35, 47.81, 22.59), R(13.12, 22.59, 14.77, 22.82),
    R(45.23, 22.59, 46.64, 22.82), R(46.88, 22.59, 47.34, 22.82), R(19.69, 23.29, 20.39, 23.53),
    R(39.84, 23.29, 40.55, 23.53), R(18.05, 23.53, 18.75, 23.76), R(19.45, 23.53, 20.62, 23.76),
    R(39.38, 23.53, 40.55, 23.76), R(41.25, 23.53, 41.95, 23.76), R(17.58, 23.76, 18.75, 24),
    R(19.45, 23.76, 20.86, 24), R(39.14, 23.76, 40.78, 24), R(41.25, 23.76, 42.42, 24), R(17.11, 24, 18.75, 24.24),
    R(19.45, 24, 21.33, 24.24), R(38.91, 24, 40.78, 24.24), R(41.25, 24, 42.89, 24.24), R(16.88, 24.24, 18.52, 24.71),
    R(19.69, 24.24, 21.09, 24.47), R(38.91, 24.24, 40.31, 24.47), R(41.48, 24.24, 43.12, 24.47),
    R(19.69, 24.47, 20.86, 24.71), R(39.14, 24.47, 40.55, 24.71), R(41.48, 24.47, 43.36, 24.94),
    R(16.64, 24.71, 18.52, 25.18), R(19.69, 24.71, 20.62, 24.94), R(39.38, 24.71, 40.55, 24.94),
    R(19.69, 24.94, 20.39, 25.18), R(39.61, 24.94, 40.31, 25.18), R(41.72, 24.94, 43.36, 25.18),
    R(16.64, 25.18, 18.75, 25.41), R(19.45, 25.18, 20.39, 25.41), R(39.61, 25.18, 40.55, 25.41),
    R(41.48, 25.18, 43.59, 25.41), R(16.64, 25.41, 20.16, 25.88), R(39.84, 25.41, 43.59, 25.65),
    R(40.08, 25.65, 43.59, 25.88), R(16.88, 25.88, 19.92, 26.12), R(40.08, 25.88, 43.12, 26.12),
    R(17.34, 26.12, 19.92, 26.35), R(29.06, 26.12, 29.53, 26.59), R(30.47, 26.12, 30.94, 26.35),
    R(31.17, 26.12, 31.41, 26.35), R(40.31, 26.12, 42.89, 26.35), R(17.81, 26.35, 19.45, 26.59),
    R(30.47, 26.35, 31.17, 26.59), R(40.55, 26.35, 42.42, 26.59), R(27.89, 26.59, 28.36, 26.82),
    R(29.06, 26.59, 29.77, 26.82), R(30.23, 26.59, 30.94, 26.82), R(31.64, 26.59, 32.11, 26.82),
    R(27.66, 26.82, 28.36, 27.06), R(31.41, 26.82, 32.34, 27.29), R(27.66, 27.06, 28.59, 27.29),
    R(27.66, 27.29, 29.06, 27.53), R(30.94, 27.29, 32.34, 27.53), R(28.12, 27.53, 29.53, 27.76),
    R(30.7, 27.53, 31.88, 27.76), R(28.36, 27.76, 30, 28), R(30.23, 27.76, 31.64, 28), R(29.06, 28, 30, 28.24),
    R(30.23, 28, 31.17, 28.24), R(17.58, 28.94, 19.69, 29.18), R(40.31, 28.94, 42.66, 29.41),
    R(17.34, 29.18, 19.69, 29.41), R(17.34, 29.41, 19.92, 30.12), R(40.08, 29.41, 42.66, 29.88),
    R(40.08, 29.88, 42.89, 30.12), R(17.11, 30.12, 20.16, 30.59), R(39.84, 30.12, 42.89, 30.59),
    R(17.11, 30.59, 20.39, 30.82), R(39.61, 30.59, 42.89, 30.82), R(17.11, 30.82, 20.62, 31.06),
    R(39.38, 30.82, 42.89, 31.06), R(17.58, 31.06, 17.81, 31.29), R(18.05, 31.06, 20.86, 31.29),
    R(39.14, 31.06, 42.66, 31.29), R(18.05, 31.29, 20.62, 31.53), R(39.38, 31.29, 42.19, 31.53),
    R(18.28, 31.53, 20.39, 31.76), R(39.61, 31.53, 41.72, 31.76), R(18.75, 31.76, 19.45, 32),
    R(19.69, 31.76, 20.16, 32), R(39.84, 31.76, 41.25, 32), R(18.98, 32, 19.45, 32.24), R(19.69, 32, 19.92, 32.24),
    R(40.78, 32, 41.02, 32.24), R(45.47, 32.47, 45.7, 32.71), R(45.47, 32.71, 45.94, 33.18),
    R(23.44, 33.18, 23.91, 33.41), R(36.09, 33.18, 36.8, 33.41), R(45.23, 33.18, 45.94, 33.41),
    R(23.91, 33.41, 24.61, 33.65), R(35.62, 33.41, 37.03, 33.65), R(45.47, 33.41, 45.7, 33.65),
    R(23.91, 33.65, 25.08, 33.88), R(34.92, 33.65, 37.27, 33.88), R(23.44, 33.88, 26.02, 34.12),
    R(33.98, 33.88, 37.5, 34.12), R(47.34, 33.88, 48.05, 34.12), R(22.73, 34.12, 26.95, 34.35),
    R(33.05, 34.12, 37.5, 34.35), R(46.88, 34.12, 47.11, 34.35), R(47.58, 34.12, 47.81, 34.35),
    R(22.97, 34.35, 24.84, 34.59), R(25.08, 34.35, 27.42, 34.59), R(32.58, 34.35, 37.27, 34.59),
    R(39.38, 34.35, 39.61, 34.59), R(48.05, 34.35, 48.28, 34.59), R(23.2, 34.59, 25.08, 34.82),
    R(25.31, 34.59, 27.42, 34.82), R(32.58, 34.59, 36.8, 34.82), R(39.14, 34.59, 39.84, 35.76),
    R(23.67, 34.82, 27.42, 35.06), R(32.58, 34.82, 36.33, 35.06), R(24.14, 35.06, 27.42, 35.29),
    R(32.58, 35.06, 35.86, 35.29), R(24.61, 35.29, 27.42, 35.53), R(32.58, 35.29, 35.39, 35.53),
    R(24.84, 35.53, 27.42, 35.76), R(32.58, 35.53, 35.16, 35.76), R(25.55, 35.76, 27.42, 36.71),
    R(32.81, 35.76, 34.69, 36), R(32.81, 36, 34.45, 36.71), R(25.55, 36.71, 26.48, 37.18),
    R(26.72, 36.71, 27.19, 37.18), R(32.81, 36.71, 33.28, 37.18), R(33.52, 36.71, 34.45, 37.18),
    R(25.55, 37.18, 26.25, 37.88), R(26.95, 37.18, 27.19, 37.41), R(33.75, 37.18, 34.69, 37.41),
    R(33.98, 37.41, 34.69, 37.65), R(33.75, 37.65, 34.69, 37.88), R(25.55, 37.88, 26.02, 38.12),
    R(33.98, 37.88, 34.69, 38.35), R(25.31, 38.12, 26.02, 38.59), R(34.22, 38.35, 34.69, 38.82),
    R(46.17, 38.35, 46.41, 38.82), R(25.31, 38.59, 25.78, 38.82), R(25.31, 38.82, 26.02, 39.06),
    R(33.98, 38.82, 34.69, 39.29), R(46.17, 38.82, 46.64, 39.06), R(25.55, 39.06, 26.02, 39.29),
    R(45.7, 39.06, 46.64, 39.29), R(45.94, 39.29, 46.64, 39.76), R(25.31, 40.94, 25.78, 41.18),
    R(25.08, 41.18, 25.78, 41.65), R(34.22, 41.18, 34.69, 41.65)
];
/** 캐릭터가 뒤로 지나갈 때 그림을 다시 덮는 물체의 실루엣 (칸 좌표 다각형) */
const OCCLUDERS: [number, number][][] = [
    [[10.07, 11.32], [13.39, 13.03], [14.95, 13.57], [14.95, 17.43], [15.86, 18.77], [12.86, 19.74], [10.61, 19.74], [7.5, 18.02], [7.93, 17.43], [7.93, 14.59], [8.3, 13.14]],
    [[10.98, 17.48], [12, 17.05], [12.64, 17.81], [12.7, 20.11], [12, 20.65], [10.77, 20.11], [10.77, 18.34]],
    [[15.43, 15.28], [16.07, 15.07], [17.25, 15.87], [17.2, 17.7], [17.46, 18.5], [16.55, 18.66], [15.27, 17.97], [15.27, 16.09]],
    [[5.09, 23.49], [7.5, 20.86], [9.96, 21.24], [15.27, 23.92], [15.54, 24.4], [15, 25.21], [14.95, 28.16], [16.07, 28.8], [10.29, 31.75], [4.02, 28.21], [5.09, 27.46], [4.88, 23.92]],
    [[43.93, 13.52], [45.11, 12.44], [46.18, 12.66], [46.39, 12.01], [50.25, 11.16], [51.27, 12.55], [51.7, 14.05], [53.14, 15.28], [53.2, 18.23], [51.43, 19.47], [48.48, 19.41], [47.41, 18.77], [44.2, 18.13], [43.66, 16.36], [43.66, 14.05]],
    [[41.95, 14.64], [42.91, 14.75], [42.86, 17.05], [42.54, 17.7], [42.8, 18.5], [41.89, 18.5], [42.21, 17.7], [41.89, 17.05]],
    [[46.12, 16.63], [47.3, 16.73], [47.25, 19.04], [46.82, 19.68], [47.09, 20.38], [46.18, 20.38], [46.5, 19.68], [46.18, 19.04]],
    [[50.25, 20.27], [50.79, 21.72], [52.23, 22.2], [53.68, 23.06], [52.77, 23.92], [54.21, 24.72], [55.45, 25.1], [54.27, 26.06], [54.54, 27.46], [55.18, 28], [54.32, 29.39], [50.36, 31.64], [47.04, 30.03], [45.96, 29.23], [46.07, 27.35], [46.39, 26.17], [44.84, 24.78], [46.82, 24.08], [47.68, 23.06], [46.88, 22.58], [48.48, 22.04], [49.55, 21.56]],
    [[12.21, 32.61], [13.45, 32.39], [13.88, 33.36], [14.46, 32.61], [17.79, 31.7], [18.86, 32.82], [19.39, 34.75], [20.41, 35.4], [20.25, 37.54], [21.32, 38.4], [21.54, 39.96], [18.21, 40.38], [13.66, 40.38], [10.18, 39.26], [9.64, 38.29], [9.75, 37.01], [10.29, 35.83], [10.5, 34.75], [12.21, 34]],
    [[25.61, 37.54], [26.41, 37.22], [27.27, 38.19], [27.32, 44.25], [25.61, 44.25]],
    [[32.79, 38.19], [33.64, 37.22], [34.55, 37.65], [34.55, 44.25], [32.68, 44.25]],
    [[27.21, 40.12], [30, 38.56], [32.79, 40.12], [32.79, 41.08], [27.21, 41.08]],
    [[23.79, 16.73], [24.27, 17.05], [24.8, 18.23], [24.59, 20.38], [25.07, 21.18], [24.96, 21.99], [23.14, 21.99], [23.14, 21.02], [23.57, 20.38], [23.2, 18.23]],
    [[35.79, 16.73], [36.43, 17.11], [36.91, 18.5], [36.64, 20.38], [37.18, 21.18], [37.07, 21.99], [35.36, 21.99], [35.36, 21.08], [35.79, 20.38], [35.52, 18.23]],
    [[18.91, 21.83], [19.45, 22.1], [19.61, 23.87], [19.82, 24.88], [19.77, 25.53], [18.38, 25.53], [18.38, 24.78], [18.75, 23.87], [18.75, 22.2]],
    [[40.45, 21.83], [40.98, 22.1], [41.25, 23.6], [41.41, 24.78], [41.36, 25.53], [40.02, 25.53], [40.02, 24.78], [40.29, 23.87], [40.18, 22.2]],
    [[30, 21.56], [30.38, 22.26], [30.43, 25.74], [31.66, 26.55], [32.84, 27.35], [32.73, 28.48], [30, 29.28], [27.27, 28.48], [27.27, 27.35], [28.66, 26.55], [29.62, 25.74], [29.62, 22.26]],
    [[20.09, 27.57], [20.41, 28.64], [20.52, 29.28], [20.36, 29.93], [19.82, 29.93], [19.66, 29.28], [19.77, 28.64]],
    [[39.91, 27.57], [40.23, 28.64], [40.34, 29.28], [40.18, 29.93], [39.64, 29.93], [39.48, 29.28], [39.59, 28.64]],
    [[27.05, 31.64], [27.38, 32.5], [27.48, 33.14], [27.32, 33.63], [26.79, 33.63], [26.62, 33.14], [26.73, 32.5]],
    [[33.32, 31.64], [33.64, 32.5], [33.75, 33.14], [33.59, 33.63], [33.05, 33.63], [32.89, 33.14], [33, 32.5]],
    [[25.98, 18.45], [26.3, 19.58], [26.41, 20.22], [26.25, 20.92], [25.71, 20.92], [25.55, 20.22], [25.66, 19.58]],
    [[38.36, 18.45], [38.68, 19.58], [38.79, 20.22], [38.62, 20.92], [38.09, 20.92], [37.93, 20.22], [38.04, 19.58]],
    [[42.96, 32.18], [43.45, 32.93], [43.39, 33.47], [43.66, 34.22], [43.61, 34.65], [42.32, 34.65], [42.27, 34.22], [42.54, 33.47], [42.48, 32.93]],
    [[45.43, 32.29], [45.91, 33.04], [45.86, 33.57], [46.12, 34.32], [46.07, 34.75], [44.79, 34.75], [44.73, 34.32], [45, 33.57], [44.95, 33.04]],
    [[47.3, 32.18], [47.79, 32.93], [47.73, 33.47], [48, 35.4], [47.95, 35.83], [46.66, 35.83], [46.61, 35.4], [46.88, 33.47], [46.82, 32.93]],
    [[49.29, 34.22], [49.77, 34.97], [49.71, 35.5], [49.98, 36.58], [49.93, 37.01], [48.64, 37.01], [48.59, 36.58], [48.86, 35.5], [48.8, 34.97]],
    [[49.5, 37.01], [49.98, 37.76], [49.93, 38.29], [50.2, 38.94], [50.14, 39.37], [48.86, 39.37], [48.8, 38.94], [49.07, 38.29], [49.02, 37.76]],
    [[46.18, 38.72], [46.66, 39.47], [46.61, 40.01], [46.88, 40.6], [46.82, 41.03], [45.54, 41.03], [45.48, 40.6], [45.75, 40.01], [45.7, 39.47]],
    [[42.91, 38.61], [43.39, 39.37], [43.34, 39.9], [43.61, 40.55], [43.55, 40.97], [42.27, 40.97], [42.21, 40.55], [42.48, 39.9], [42.43, 39.37]],
    [[39.64, 37.01], [40.12, 37.76], [40.07, 38.29], [40.34, 39.04], [40.29, 39.47], [39, 39.47], [38.95, 39.04], [39.21, 38.29], [39.16, 37.76]],
    [[39.48, 34.59], [39.96, 35.34], [39.91, 35.88], [40.18, 36.58], [40.12, 37.01], [38.84, 37.01], [38.79, 36.58], [39.05, 35.88], [39, 35.34]]
];
const SPAWN: [number, number] = [30, 40.47];
const FOUNTAIN: [number, number, number] = [30, 27.2, 3.19];

/** 그림이 만들어진 도시 키 = 도시 문화권 키 (public/maps/sacred/<temple|domain>_<키>.webp) */
export const SACRED_TEMPLE_KEYS: ReadonlySet<string> = new Set<string>(['shingye', 'shingye_abyss', 'shingye_earth', 'shingye_flame', 'shingye_flora', 'shingye_ice', 'shingye_light', 'shingye_moon', 'shingye_ocean', 'shingye_steel', 'shingye_sun', 'shingye_thunder', 'shingye_void', 'shingye_wind']);
export const SACRED_DOMAIN_KEYS: ReadonlySet<string> = new Set<string>(['magye', 'magye_bloodmoon', 'magye_carnage', 'magye_chronopol', 'magye_delirium', 'magye_endrasil', 'magye_infernos', 'magye_necropolis', 'magye_noctia', 'magye_nulbarion', 'magye_seraphiel', 'magye_venomgarden']);

/** 그림에서 따로 만든 물체 마스크가 있는 신전·영역 (public/maps/sacred/occ/<temple|domain>_<키>.png) */
export const SACRED_INTERIOR_MASKS: ReadonlySet<string> = new Set<string>(['temple_shingye', 'temple_shingye_abyss', 'temple_shingye_earth', 'temple_shingye_flame', 'temple_shingye_flora', 'temple_shingye_ice', 'temple_shingye_light', 'temple_shingye_moon', 'temple_shingye_ocean', 'temple_shingye_steel', 'temple_shingye_sun', 'temple_shingye_thunder', 'temple_shingye_void', 'temple_shingye_wind', 'domain_magye', 'domain_magye_bloodmoon', 'domain_magye_carnage', 'domain_magye_chronopol', 'domain_magye_delirium', 'domain_magye_endrasil', 'domain_magye_infernos', 'domain_magye_necropolis', 'domain_magye_noctia', 'domain_magye_nulbarion', 'domain_magye_seraphiel', 'domain_magye_venomgarden']);

/** 신의 거처(엘라 성소): 건물은 각성의 제단 하나 */
export const findEllaSanctumMap = (): IllustratedSacred | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    const b = BLEND_ELLA;
    return {
        image: 'maps/sacred/belt/ella_sanctum.webp',
        cols: b.cols,
        rows: b.rows,
        blocks: b.blocks.map(([x0, y0, x1, y1]) => R(x0, y0, x1, y1)),
        floor: b.floor,
        walkExtra: [],
        buildings: { ella_awakening_altar: b.altar },
        spawn: b.spawn,
        fountain: b.fountain,
        occluders: [],
        belt: { base: 'maps/sacred/belt/base_ella.png', rise: b.rise, zoom: b.zoom }
    };
};

const build = (kind: SacredKind, key: string): IllustratedSacred => {
    const ids = kind === 'temple' ? TEMPLE_IDS : DOMAIN_IDS;
    const buildings: Record<string, SacredBuildingSpot> = {};
    if ((kind === 'temple' ? BLEND_SACRED_TEMPLES : BLEND_SACRED_DOMAINS).has(key)) {
        const b = BLEND_SACRED;
        ids.forEach((id, i) => { buildings[id] = b.spots[i]; });
        return {
            image: `maps/sacred/belt/${kind}_${key}.webp`,
            cols: b.cols,
            rows: b.rows,
            blocks: (kind === 'temple' ? b.blocks : b.domainBlocks).map(([x0, y0, x1, y1]) => R(x0, y0, x1, y1)),
            floor: b.floor,
            walkExtra: [],
            buildings,
            spawn: b.spawn,
            fountain: b.fountain,
            occluders: [],
            belt: { base: `maps/sacred/belt/base_${kind === 'temple' ? key.replace('shingye_', '') : key === 'magye' ? 'mg_magye' : key.replace('magye_', 'mg_')}.png`, rise: b.rise, zoom: b.zoom }
        };
    }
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
        occluderMask: SACRED_INTERIOR_MASKS.has(`${kind}_${key}`) ? `maps/sacred/occ/${kind}_${key}.png` : undefined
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
    snapSacredFree(def, tileSize, (oldTx * def.cols) / 140, (oldTy * def.rows) / 110);
/**
 * 캐릭터를 다 그린 뒤 호출: 발이 물체의 밑단보다 위(뒤)에 있고 몸이 물체 그림과 겹치면 그 부분만 그림으로 다시 덮는다.
 * feet = 캐릭터 발 위치(px), 첫 번째가 플레이어. 플레이어가 가려졌는지 돌려준다.
 * 그림 가로·세로 비율이 맵과 조금 달라도 어긋나지 않게 가로·세로 배율을 따로 쓴다.
 */
/** 마스크·깊이 지도를 새로 만들면 올린다. 이름이 같아도 브라우저가 예전 파일을 그대로 쓰지 않게 주소 끝에 붙인다 */
const OCC_ASSET_VERSION = '20261229c';

/** 그림 + 마스크를 합친 "물체만 남긴" 그림 (마스크가 불러와지면 만들어 두고 계속 쓴다) */
const maskedCache = new Map<string, HTMLCanvasElement | 'loading' | 'fail'>();
const getMaskedSource = (def: { image: string; occluderMask?: string }, img: HTMLImageElement): CanvasImageSource => {
    // 그림이 아직 안 불러와졌으면 크기가 0이라 합친 그림이 빈 캔버스가 된다. 불러와진 뒤에 만든다
    if (!def.occluderMask || !img.naturalWidth) return img;
    const c = maskedCache.get(def.image);
    if (c instanceof HTMLCanvasElement) return c;
    if (c === undefined) {
        maskedCache.set(def.image, 'loading');
        const m = new Image();
        m.onload = () => {
            const cv = document.createElement('canvas');
            cv.width = img.naturalWidth;
            cv.height = img.naturalHeight;
            const g = cv.getContext('2d');
            if (!g) { maskedCache.set(def.image, 'fail'); return; }
            g.drawImage(img, 0, 0);
            g.globalCompositeOperation = 'destination-in';
            g.drawImage(m, 0, 0, cv.width, cv.height);
            maskedCache.set(def.image, cv);
        };
        m.onerror = () => maskedCache.set(def.image, 'fail');
        m.src = `${getPublicUrl(def.occluderMask)}?v=${OCC_ASSET_VERSION}`;
    }
    return img;
};
export const drawSacredOcclusion = (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    def: IllustratedSacred,
    tileSize: number,
    feet: { x: number; y: number }[],
    bodyH = 64,
    dest?: SacredDepthDest
): boolean => {
    const kx = img.naturalWidth / (def.cols * tileSize);
    const ky = img.naturalHeight / (def.rows * tileSize);
    let playerHidden = false;
    const src = getMaskedSource(def, img);
    for (const poly of def.occluders) {
        const xs = poly.map(p => p[0] * tileSize);
        const ys = poly.map(p => p[1] * tileSize);
        const x0 = Math.floor(Math.min(...xs));
        const x1 = Math.ceil(Math.max(...xs));
        const y0 = Math.floor(Math.min(...ys));
        const y1 = Math.ceil(Math.max(...ys)); // 물체 밑단: 이보다 위(뒤)에 선 캐릭터만 가린다
        const hits = feet.map(f => f.y < y1 && f.y > y0 && f.x + 20 > x0 && f.x - 20 < x1 && f.y - bodyH < y1);
        if (!hits.some(Boolean)) continue;
        if (hits[0]) playerHidden = true;
        // 사각형이 아니라 물체 모양대로만 잘라서 다시 덮는다
        ctx.save();
        ctx.beginPath();
        xs.forEach((x, i) => (i ? ctx.lineTo(x, ys[i]) : ctx.moveTo(x, ys[i])));
        ctx.closePath();
        ctx.clip();
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(src, x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0, y1 - y0);
        ctx.restore();
    }
    return playerHidden;
};

/** 물체 밑단 정보(깊이 지도)로 가리는 방식을 쓰는 그림: 신의 거처처럼 난간·기둥이 서로 이어진 큰 그림용 */
export interface SacredDepthOcc {
    image: string;
    occluderMask: string;
    /** 알파=물체 여부, R·G=그 물체의 밑단 세로 위치(그림 픽셀, 16비트) */
    depthMap: string;
    /** image 가 이미 벨트 시점으로 렌더한 그림이면 true (블렌더, 밑단은 1080x720 기준) */
    pre?: boolean;
    cols?: number;
    rows?: number;
}

/** 그림이 맵 위에 놓인 자리와 크기 (월드 px). 없으면 칸 수 x 칸 크기 전체 */
export interface SacredDepthDest { x: number; y: number; w: number; h: number }

const depthCache = new Map<string, { data: Uint8ClampedArray; w: number; h: number } | 'loading' | 'fail'>();
/** 준비되면 깊이 자료, 읽는 중이면 null, 파일이 없으면 'fail' */
export const getDepthData = (def: SacredDepthOcc) => {
    const c = depthCache.get(def.depthMap);
    if (c && c !== 'loading') return c;
    if (c === undefined) {
        depthCache.set(def.depthMap, 'loading');
        const m = new Image();
        m.onload = () => {
            const cv = document.createElement('canvas');
            cv.width = m.naturalWidth;
            cv.height = m.naturalHeight;
            const g = cv.getContext('2d', { willReadFrequently: true });
            if (!g) { depthCache.set(def.depthMap, 'fail'); return; }
            g.drawImage(m, 0, 0);
            depthCache.set(def.depthMap, { data: g.getImageData(0, 0, cv.width, cv.height).data, w: cv.width, h: cv.height });
        };
        m.onerror = () => depthCache.set(def.depthMap, 'fail');
        m.src = `${getPublicUrl(def.depthMap)}?v=${OCC_ASSET_VERSION}`;
    }
    return null;
};

let depthScratch: HTMLCanvasElement | null = null;
let depthKeep: HTMLCanvasElement | null = null;

/**
 * 픽셀마다 "그 물체의 밑단이 캐릭터 발보다 아래(앞)인가"를 보고, 앞에 있는 물체 부분만 캐릭터 위에 다시 덮는다.
 * 캐릭터를 다 그린 뒤 호출. feet = 캐릭터 발 위치(px), 첫 번째가 플레이어. 플레이어가 가려졌는지 돌려준다.
 */
export const drawSacredDepthOcclusion = (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    def: SacredDepthOcc,
    tileSize: number,
    feet: { x: number; y: number }[],
    bodyH = 64,
    dest?: SacredDepthDest
): boolean => {
    const depth = getDepthData(def);
    const src = getMaskedSource(def, img);
    if (!depth || depth === 'fail' || src === img) return false;
    const dx = dest ? dest.x : 0;
    const dy = dest ? dest.y : 0;
    const dw = dest ? dest.w : (def.cols ?? 1) * tileSize;
    const dh = dest ? dest.h : (def.rows ?? 1) * tileSize;
    const sx = img.naturalWidth / dw;
    const sy = img.naturalHeight / dh;
    const bw = 48;
    if (!depthScratch) depthScratch = document.createElement('canvas');
    if (!depthKeep) depthKeep = document.createElement('canvas');
    depthScratch.width = bw;
    depthScratch.height = bodyH;
    let playerHidden = false;
    feet.forEach((f, idx) => {
        const wx0 = f.x - bw / 2;
        const wy0 = f.y - bodyH;
        const ix0 = Math.max(0, Math.floor((wx0 - dx) * sx));
        const iy0 = Math.max(0, Math.floor((wy0 - dy) * sy));
        const ix1 = Math.min(depth.w, Math.ceil((wx0 + bw - dx) * sx));
        const iy1 = Math.min(depth.h, Math.ceil((f.y - dy) * sy));
        const rw = ix1 - ix0;
        const rh = iy1 - iy0;
        if (rw <= 0 || rh <= 0) return;
        const feetImg = (f.y - dy) * sy;
        const keep = depthKeep as HTMLCanvasElement;
        keep.width = rw;
        keep.height = rh;
        const kg = keep.getContext('2d');
        if (!kg) return;
        const out = kg.createImageData(rw, rh);
        let n = 0;
        for (let yy = 0; yy < rh; yy++) {
            for (let xx = 0; xx < rw; xx++) {
                const p = ((iy0 + yy) * depth.w + (ix0 + xx)) * 4;
                if (depth.data[p + 3] === 0) continue;
                const base = (depth.data[p] << 8) | depth.data[p + 1];
                if (base > feetImg + 2) {
                    out.data[(yy * rw + xx) * 4 + 3] = 255;
                    n++;
                }
            }
        }
        if (n < 6) return;
        if (idx === 0 && n > 40) playerHidden = true;
        kg.putImageData(out, 0, 0);
        const sg = (depthScratch as HTMLCanvasElement).getContext('2d');
        if (!sg) return;
        sg.globalCompositeOperation = 'source-over';
        sg.clearRect(0, 0, bw, bodyH);
        sg.imageSmoothingEnabled = true;
        // 해당 영역의 "물체만 남긴 그림"을 캐릭터 몸 크기에 맞춰 옮기고, 앞에 있는 부분만 남긴다
        sg.drawImage(src, ix0, iy0, rw, rh, (dx + ix0 / sx - wx0), (dy + iy0 / sy - wy0), rw / sx, rh / sy);
        sg.globalCompositeOperation = 'destination-in';
        sg.drawImage(keep, 0, 0, rw, rh, (dx + ix0 / sx - wx0), (dy + iy0 / sy - wy0), rw / sx, rh / sy);
        ctx.drawImage(depthScratch as HTMLCanvasElement, wx0, wy0);
    });
    return playerHidden;
};