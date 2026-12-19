/**
 * 통짜 일러스트 도시 맵.
 *
 * 기존 도시 캔버스(CityRpgCanvas)는 건물·길을 타일로 조립해 그린다. 이 모듈은 그 대신
 * "배경 그림 한 장 + 막힌 사각형 + 문 위치"만 정해 주면 같은 캔버스가 그대로 동작하게 한다.
 * (시설 입구·NPC·성문·약속·우연한 만남 등 도시 캔버스의 역할은 그대로 유지)
 *
 * 새 도시 맵을 추가하는 방법:
 *   1. 그림을 src/public/maps/ 에 넣는다 (가로·세로를 40의 배수로 맞춘 webp)
 *   2. ILLUSTRATED_CITY_MAPS 에 정의를 하나 추가한다 (blocks는 그림 픽셀 기준 사각형)
 *   3. match(...)에 어느 나라·도시에서 쓸지 적는다
 */
import { CityPortalNode, CityTilemapData, CITY_TILE_SIZE } from './cityTilemapEngine';
import type { CityTier } from '../types';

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

export interface IllustratedCityMapDef {
    id: string;
    /** public/ 기준 경로 (예: maps/plaza_iso.webp). 그림 크기는 cols*40 × rows*40 */
    image: string;
    cols: number;
    rows: number;
    /** 걸을 수 없는 영역 (그림 픽셀 좌표) */
    blocks: PixelRect[];
    /** 시설 입구 후보 (중요한 순서대로). 이 칸 1.6칸 이내에서 상호작용 */
    doors: TileSpot[];
    /** 월드맵으로 나가는 성문 */
    gate: TileSpot;
    spawn: TileSpot;
    npcSpots: TileSpot[];
    /** 이 맵을 쓸 도시 */
    match: (nation: string, city: string, tier: CityTier) => boolean;
}

const B = (x: number, y: number, w: number, h: number): PixelRect => ({ x, y, w, h });

/** 사선 시점 분수 광장 (시험용). 시험 중에는 ?illus=plaza_iso 로 어느 도시에서나 켠다. */
const PLAZA_ISO: IllustratedCityMapDef = {
    id: 'plaza_iso',
    image: 'maps/plaza_iso.webp',
    cols: 34,
    rows: 19,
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
    ],
    match: () => {
        if (typeof window === 'undefined') return false;
        try {
            const q = new URLSearchParams(window.location.search).get('illus');
            if (q) window.localStorage.setItem('illusCityMap', q);
            return window.localStorage.getItem('illusCityMap') === 'plaza_iso';
        } catch {
            return false;
        }
    }
};

export const ILLUSTRATED_CITY_MAPS: IllustratedCityMapDef[] = [PLAZA_ISO];

export const findIllustratedCityMap = (nation: string, city: string, tier: CityTier): IllustratedCityMapDef | undefined =>
    ILLUSTRATED_CITY_MAPS.find(m => m.match(nation, city, tier));

export const getIllustratedMapUrl = (def: IllustratedCityMapDef): string => {
    const base = (import.meta as any).env?.BASE_URL || './';
    const normalized = base.endsWith('/') ? base : `${base}/`;
    return new URL(`${normalized}${def.image}`, window.location.href).toString();
};

/** 점(그림 픽셀)이 막힌 사각형 안에 있는가 */
export const isPointBlocked = (rects: PixelRect[], px: number, py: number): boolean => {
    for (const r of rects) if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return true;
    return false;
};

/**
 * 기존 도시 타일맵 데이터(시설 목록·NPC·스폰 정보 포함)를 그림 맵 위에 올린다.
 * 시설 입구·NPC·성문 위치만 새 맵에 맞게 다시 배치하고, 칸 그리기용 정보는 비운다.
 */
export const applyIllustratedCityMap = (base: CityTilemapData, def: IllustratedCityMapDef): CityTilemapData => {
    const { cols, rows } = def;
    const T = CITY_TILE_SIZE;

    // 길찾기·NPC 이동용 칸 단위 막힘: 한 칸을 4x4로 표본 추출해 절반 이상 막혔으면 막힘
    const solid: boolean[][] = Array.from({ length: rows }, (_, y) =>
        Array.from({ length: cols }, (_, x) => {
            let hit = 0;
            for (let sy = 0; sy < 4; sy++)
                for (let sx = 0; sx < 4; sx++) {
                    if (isPointBlocked(def.blocks, x * T + (sx + 0.5) * (T / 4), y * T + (sy + 0.5) * (T / 4))) hit++;
                }
            return hit >= 8;
        })
    );
    const tiles = solid.map(row => row.map(s => (s ? 'wall' : 'road') as CityTilemapData['tiles'][number][number]));

    const nearestWalkable = (spot: TileSpot): TileSpot => {
        if (!solid[spot.ty]?.[spot.tx]) return spot;
        for (let r = 1; r < 6; r++)
            for (let dy = -r; dy <= r; dy++)
                for (let dx = -r; dx <= r; dx++) {
                    const x = spot.tx + dx;
                    const y = spot.ty + dy;
                    if (x >= 1 && y >= 1 && x < cols - 1 && y < rows - 1 && !solid[y][x]) return { tx: x, ty: y };
                }
        return spot;
    };

    let doorIdx = 0;
    const portals: CityPortalNode[] = base.portals.map(p => {
        if (p.actionType === 'world_map') {
            return { ...p, doorX: def.gate.tx, doorY: def.gate.ty, buildingX: def.gate.tx - 1, buildingY: def.gate.ty - 1, buildingW: 3, buildingH: 2 };
        }
        const d = def.doors[Math.min(doorIdx, def.doors.length - 1)];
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
        blockRects: def.blocks
    };
};
