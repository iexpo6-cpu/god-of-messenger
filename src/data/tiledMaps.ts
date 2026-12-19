/**
 * Tiled로 그린 맵 목록과, 기존 맵에서 들어가는 입구 목록.
 * 새 맵을 추가하려면 src/public/maps/ 에 .tmj 파일을 저장하고 TILED_MAPS에 한 줄 추가한다.
 * 자세한 방법: docs/TILED_MAPS.md
 */

export interface TiledMapEntry {
    /** 워프의 map 속성에서 쓰는 이름 */
    id: string;
    /** src/public/maps/ 기준 파일 경로 */
    file: string;
    /** 맵 파일에 displayName이 없을 때 보여줄 이름 */
    name: string;
}

export const TILED_MAPS: TiledMapEntry[] = [
    { id: 'sample_village', file: 'sample_village.tmj', name: '바람결 마을 (샘플)' },
    { id: 'sample_shrine', file: 'sample_shrine.tmj', name: '바람의 신전 (샘플)' },
    { id: 'plaza_iso', file: 'plaza_iso.tmj', name: '사선 광장 (시험)' }
];

export const getTiledMapEntry = (id: string): TiledMapEntry | undefined => TILED_MAPS.find(m => m.id === id);

/** 기존(자동 생성) 맵에서 Tiled 맵으로 들어가는 입구 */
export type TiledEntranceHost = 'outskirts_hub';

export interface TiledMapEntrance {
    host: TiledEntranceHost;
    /** 기존 맵에서 입구 중심 위치 (칸 단위, 40px 칸 기준. 11.5 = 11번 칸 한가운데) */
    tx: number;
    ty: number;
    mapId: string;
    spawn: string;
    label: string;
    /** 이 입구를 보여줄 도시 (비우면 모든 도시) */
    cities?: string[];
}

export const TILED_MAP_ENTRANCES: TiledMapEntrance[] = [
    { host: 'outskirts_hub', tx: 13.5, ty: 11.5, mapId: 'sample_village', spawn: 'from_outskirts', label: '바람결 마을 (샘플)' },
    { host: 'outskirts_hub', tx: 10.5, ty: 11.5, mapId: 'plaza_iso', spawn: 'from_outskirts', label: '사선 광장 (시험)' }
];

export const getTiledEntrancesFor = (host: TiledEntranceHost, city?: string): TiledMapEntrance[] =>
    TILED_MAP_ENTRANCES.filter(e => e.host === host && (!e.cities?.length || (city ? e.cities.includes(city) : false)));
