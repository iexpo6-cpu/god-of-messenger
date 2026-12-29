import { installMarkIcons } from '../services/markIcons';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, Enemy } from '../types';
import { isCanvasCovered } from '../services/perfMode';
import { CanvasCharacterHud } from './CanvasCharacterHud';
import { MapLoadingOverlay, useMapAssetsReady } from './MapLoadingOverlay';
import { CanvasPlaceHint } from './CanvasPlaceHint';
import { UnifiedCanvasDpad } from './UnifiedCanvasDpad';
import { useCanvasZoom } from '../hooks/useCanvasZoom';
import { CanvasVisualEvent, drawCanvasSpeechBubble, getSeasonFromDate } from '../utils/canvasEventVisualizer';
import { isCanvasTouchMoveEnabled } from '../utils/canvasTouchMove';
import { MONSTER_DETECT_RADIUS, drawMonsterAlertMark } from '../utils/monsterChaseHelper';
import {
    getHuntBandsForLocation,
    getMonsterInfo,
    getMonsterPoolForBand,
    HuntZoneInfo,
    NATION_THEMES
} from '../monsterfield';
import { generateEnemyStats } from '../utils';
import {
    getCachedCityAssetImage,
    getArenaPropUrl,
    getInteriorPropSpriteUrl,
    getTerrainTileUrl,
    loadCityAssetImage,
    resolveCityCultureKey,
    TerrainTilePart
} from '../services/cityAssetManifest';
import {
    DIRECTION_ROW_MAP,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    SpriteDirection
} from '../services/rpgSpriteManifest';
import { CITY_TILE_SIZE } from '../services/cityTilemapEngine';
import { parseHour } from '../services/facilityOperatingService';
import { findHuntFieldGroundUrl } from '../services/illustratedAreaMaps';
import { drawFieldPortal } from './outskirts/fieldPortal';
import { drawFieldMonsterSprite, getFieldMonsterSprite } from '../services/fieldMonsterSprite';
import { drawFieldMonsterSheet, monsterScale } from '../services/monsterSheets';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Compass, DoorOpen, Footprints, Skull, Sword, X } from 'lucide-react';
import { TiledMapEntrance } from '../data/tiledMaps';
import { drawPartyFollowers, PartyTrail, usePartyFollowers } from '../utils/canvasPartyFollowers';
import { useStandingEncounter } from './useRandomEncounter';
import { HuntMinimap, type HuntMapMark } from './outskirts/HuntMinimap';
import { HuntBoard, type HuntBoardEntry } from './outskirts/HuntBoard';

/** 전장처럼 바닥만 이만큼 납작하게 눕히고, 나무·몬스터·인물은 그 위에 세워 그린다 */
const GROUND_FLAT = 0.6;
/** 숲 위로 보이는 하늘 높이 (확대 전 px) */
const SKY_H = 70;
/** 사냥터는 크게 보여 넓은 들판처럼 느끼게 한다 (휴대폰은 이미 크게 보여 조금만) */
const huntZoomFor = (viewW: number) => (viewW < 640 ? 1.2 : 1.5);

interface OutskirtsRpgCanvasProps {
    character: Character;
    region: string;
    nation: string;
    city: string;
    onExitToCity: () => void;
    /** 나가면 도시가 아니라 도보 탐험 필드로 나가는 경우 (출구 이름만 바뀜) */
    exitsToField?: boolean;
    onEnterField: (bandId: string, minLvl: number, maxLvl: number) => void;
    onStartBattle?: (enemies: Enemy[], battleType: string, sourceId?: string) => void;
    pauseEncounters?: boolean;
    /** 허브에 놓을 Tiled 맵 입구 */
    tiledEntrances?: TiledMapEntrance[];
    onEnterTiledMap?: (entrance: TiledMapEntrance) => void;
    /** 처음 설 위치 (칸 단위, Tiled 맵에서 돌아올 때) */
    initialPlayerTile?: { tx: number; ty: number } | null;
    /** 우연히 만난 인연과의 대화 (없으면 만남이 생기지 않는다) */
    onUpdateCharacter?: (newChar: Character, logMsg: string) => void;
}

interface PlacedHuntZone {
    zone: HuntZoneInfo;
    tx: number;
    ty: number;
    color: string;
}

interface FieldMonsterNode {
    id: string;
    name: string;
    level: number;
    isElite: boolean;
    visualUrl?: string;
    shinryokuType: string;
    px: number;
    py: number;
    homePx: number;
    homePy: number;
    targetPx: number | null;
    targetPy: number | null;
    wanderTimer: number;
    dir: 'left' | 'right';
    respawnTimer: number; // > 0 means defeated & waiting to respawn
    isAlerted?: boolean;
}

interface FieldPropNode {
    key: string;
    tx: number;
    ty: number;
    w: number;
    h: number;
    kind: 'tree' | 'rock' | 'nest' | 'camp' | 'pillar' | 'rift' | 'board';
}

const HUB_COLS = 24;
const HUB_ROWS = 16;
const FIELD_COLS = 28;
const FIELD_ROWS = 18;

const DIFFICULTY_COLORS = [
    '#22c55e',
    '#10b981',
    '#06b6d4',
    '#3b82f6',
    '#8b5cf6',
    '#f59e0b',
    '#ef4444',
    '#ec4899',
    '#f43f5e'
];

export function getRegionalHuntStyle(region: string, nation: string, zoneId?: string) {
    if (zoneId === 'abyss' || zoneId === 'mythic') {
        return {
            tileKey: 'hunt_tile_abyss',
            groundA: '#1e1b4b',
            groundB: '#312e81',
            trail: '#4c1d95',
            wall: '#0f172a',
            treeKind: 'rift' as const,
            rockKind: 'rock' as const,
            accent: '#c084fc',
            label: '차원 균열 지대'
        };
    }
    if (region === '마계' || nation.includes('임페리얼') || nation.includes('마계')) {
        return {
            tileKey: 'hunt_tile_magye',
            groundA: '#27171a',
            groundB: '#3b1d22',
            trail: '#451a03',
            wall: '#18181b',
            treeKind: 'rift' as const,
            rockKind: 'rock' as const,
            accent: '#ef4444',
            label: '심연 마계령'
        };
    }
    if (region === '신계' || nation.includes('신계') || nation.includes('성전')) {
        return {
            tileKey: 'hunt_tile_divine',
            groundA: '#312e81',
            groundB: '#3730a3',
            trail: '#fef3c7',
            wall: '#475569',
            treeKind: 'pillar' as const,
            rockKind: 'pillar' as const,
            accent: '#fbbf24',
            label: '성역 신계령'
        };
    }
    if (nation.includes('엘프') || nation.includes('숲') || nation.includes('실바나르')) {
        return {
            tileKey: 'hunt_tile_elf',
            groundA: '#064e3b',
            groundB: '#065f46',
            trail: '#78350f',
            wall: '#022c22',
            treeKind: 'tree' as const,
            rockKind: 'rock' as const,
            accent: '#34d399',
            label: '엘프 세계수 숲'
        };
    }
    if (nation.includes('레오니스') || nation.includes('수인') || region === '아프리카') {
        return {
            tileKey: 'hunt_tile_savanna',
            groundA: '#78350f',
            groundB: '#92400e',
            trail: '#b45309',
            wall: '#451a03',
            treeKind: 'tree' as const,
            rockKind: 'rock' as const,
            accent: '#fb923c',
            label: '야수 대평원'
        };
    }
    if (['대한민국', '일본', '중국', '아시아', '태국', '베트남', '인도'].includes(nation)) {
        return {
            tileKey: 'hunt_tile_asia',
            groundA: '#14532d',
            groundB: '#166534',
            trail: '#57534e',
            wall: '#1e293b',
            treeKind: 'tree' as const,
            rockKind: 'rock' as const,
            accent: '#818cf8',
            label: '동방 영맥지대'
        };
    }
    return {
        tileKey: 'hunt_tile_grass',
        groundA: '#166534',
        groundB: '#15803d',
        trail: '#78716c',
        wall: '#1e293b',
        treeKind: 'tree' as const,
        rockKind: 'rock' as const,
        accent: '#4ade80',
        label: '야외 변경 지대'
    };
}

const OutskirtsRpgCanvas: React.FC<OutskirtsRpgCanvasProps> = ({
    character,
    region,
    nation,
    city,
    onExitToCity,
    exitsToField,
    onEnterField,
    onStartBattle,
    pauseEncounters = false,
    tiledEntrances,
    onEnterTiledMap,
    initialPlayerTile,
    onUpdateCharacter
}) => {
    // 파티 동료 따라오기
    const partyFollowers = usePartyFollowers(character.companions, region, nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());
    const tiledEntrancesRef = useRef<TiledMapEntrance[]>(tiledEntrances || []);
    tiledEntrancesRef.current = tiledEntrances || [];
    const onEnterTiledMapRef = useRef(onEnterTiledMap);
    onEnterTiledMapRef.current = onEnterTiledMap;
    // 입구에서 시작했으면 한 번 벗어난 뒤에야 다시 들어가진다
    const tiledEntranceArmedRef = useRef<boolean>(!initialPlayerTile);
    const findNearTiledEntrance = (px: number, py: number, range: number): TiledMapEntrance | null => {
        for (const en of tiledEntrancesRef.current) {
            if (Math.hypot(en.tx * CITY_TILE_SIZE - px, en.ty * CITY_TILE_SIZE - py) <= range) return en;
        }
        return null;
    };
    const pauseEncountersRef = useRef(pauseEncounters);
    useEffect(() => {
        const wasPaused = pauseEncountersRef.current;
        pauseEncountersRef.current = pauseEncounters;
        if (wasPaused && !pauseEncounters) {
            battleGraceRef.current = Date.now() + 1800;
        }
    }, [pauseEncounters]);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [viewportSize, setViewportSize] = useState({ w: 960, h: 580 });
    const [activeZone, setActiveZone] = useState<PlacedHuntZone | null>(null);
    const [selectedZone, setSelectedZone] = useState<PlacedHuntZone | null>(null);
    const [nearbyLabel, setNearbyLabel] = useState<string | null>(null);
    const [aliveCount, setAliveCount] = useState<number>(0);

    const cultureKey = useMemo(() => resolveCityCultureKey(region, nation, city), [region, nation, city]);
    const playerSpriteUrl = useMemo(
        () => resolveEntityRpgSprite(character as any, region, nation).url,
        [character, region, nation]
    );
    const huntStyle = useMemo(
        () => getRegionalHuntStyle(region, nation, activeZone?.zone.id),
        [region, nation, activeZone?.zone.id]
    );
    // 사냥터 바닥 그림 (없으면 기존 타일 바닥)
    const fieldGroundUrl = useMemo(
        () => (findHuntFieldGroundUrl(huntStyle.tileKey, cultureKey)),
        [huntStyle.tileKey, cultureKey]
    );
    useEffect(() => {
        if (fieldGroundUrl) void loadCityAssetImage(fieldGroundUrl);
    }, [fieldGroundUrl]);

    const isMapImageReady = useMapAssetsReady(fieldGroundUrl ? [fieldGroundUrl] : []);

    const zones = useMemo<PlacedHuntZone[]>(() => {
        const bands = getHuntBandsForLocation(nation, region, city);
        const slots: Array<{ tx: number; ty: number }> = [
            { tx: 4, ty: 3 },
            { tx: 9, ty: 3 },
            { tx: 14, ty: 3 },
            { tx: 19, ty: 3 },
            { tx: 4, ty: 7 },
            { tx: 9, ty: 7 },
            { tx: 14, ty: 7 },
            { tx: 19, ty: 7 },
            { tx: 6, ty: 11 },
            { tx: 17, ty: 11 }
        ];
        return bands.slice(0, slots.length).map((zone, idx) => ({
            zone,
            tx: slots[idx].tx,
            ty: slots[idx].ty,
            color: DIFFICULTY_COLORS[idx % DIFFICULTY_COLORS.length]
        }));
    }, [nation, region, city]);

    const [showExploreEventDrawer, setShowExploreEventDrawer] = useState(false);
    const [boardOpen, setBoardOpen] = useState(false);
    const boardEntries = useMemo<HuntBoardEntry[]>(() => {
        if (!boardOpen) return [];
        const theme = NATION_THEMES[city] || NATION_THEMES[nation] || NATION_THEMES[region] || NATION_THEMES['default'];
        return zones.map(z => {
            const names = [...new Set(getMonsterPoolForBand(theme, z.zone.id).map(e => (typeof e === 'string' ? e : e.name)))];
            return {
                zone: z.zone,
                color: z.color,
                monsters: names.map(name => { const info = getMonsterInfo(name); return { name, visualUrl: info.visualUrl, element: info.shinryokuType || '무속성' }; })
            };
        });
    }, [boardOpen, zones, city, nation, region]);

    const exploreEvents = useMemo<CanvasVisualEvent[]>(
        () => ((character.recentCanvasEvents || []) as CanvasVisualEvent[]).filter(e => e?.domain === 'explore'),
        [character.recentCanvasEvents]
    );
    const exploreEventsRef = useRef<CanvasVisualEvent[]>(exploreEvents);
    exploreEventsRef.current = exploreEvents;
    const hasPendingAmbushRef = useRef<boolean>(false);
    hasPendingAmbushRef.current = Boolean(character.pendingAmbush);
    const currentDateRef = useRef<string | undefined>(character.currentDate);
    currentDateRef.current = character.currentDate;
    const exploreVisualUntilRef = useRef<number>(0);
    const seenExploreEvIdsRef = useRef<Set<string>>(new Set());
    const seasonParticlesRef = useRef<{ x: number; y: number; vx: number; vy: number }[] | null>(null);

    useEffect(() => {
        if (exploreEvents.length === 0) return;
        const hasFresh = exploreEvents.some(ev => !seenExploreEvIdsRef.current.has(ev.id));
        exploreEvents.forEach(ev => seenExploreEvIdsRef.current.add(ev.id));
        if (hasFresh) {
            exploreVisualUntilRef.current = Date.now() + 5000;
        }
    }, [exploreEvents]);

    const activeZoneIndex = useMemo(
        () => (activeZone ? zones.findIndex(z => z.zone.id === activeZone.zone.id) : -1),
        [activeZone, zones]
    );
    const nextZone = useMemo(
        () => (activeZoneIndex >= 0 && activeZoneIndex + 1 < zones.length ? zones[activeZoneIndex + 1] : null),
        [activeZoneIndex, zones]
    );
    const fieldDims = useMemo(() => {
        if (!activeZone) return { cols: HUB_COLS, rows: HUB_ROWS, monsterCount: 0 };
        if (activeZoneIndex <= 1) return { cols: 28, rows: 18, monsterCount: 12 };
        if (activeZoneIndex <= 4) return { cols: 34, rows: 22, monsterCount: 18 };
        if (activeZoneIndex <= 7) return { cols: 40, rows: 26, monsterCount: 24 };
        return { cols: 46, rows: 30, monsterCount: 30 };
    }, [activeZone, activeZoneIndex]);

    const fieldProps = useMemo<FieldPropNode[]>(() => {
        const tk = huntStyle.treeKind;
        const rk = huntStyle.rockKind;
        const treeKey = tk === 'rift' ? 'hunt_prop_obsidian' : tk === 'pillar' ? 'hunt_prop_ruin_pillar' : 'hunt_prop_tree';
        const spiritKey = tk === 'rift' ? 'hunt_prop_rift_stone' : 'hunt_prop_spirit_tree';
        const rockKey = rk === 'pillar' ? 'hunt_prop_ruin_pillar' : 'hunt_prop_rock';
        if (!activeZone) {
            return [
                { key: spiritKey, tx: 11, ty: 1.0, w: 2, h: 2, kind: tk },
                { key: treeKey, tx: 1.1, ty: 1.1, w: 2, h: 2, kind: tk },
                { key: treeKey, tx: 20.9, ty: 1.1, w: 2, h: 2, kind: tk },
                { key: rockKey, tx: 1.2, ty: 4.9, w: 1.6, h: 1.6, kind: rk },
                { key: rockKey, tx: 21.1, ty: 4.9, w: 1.6, h: 1.6, kind: rk },
                { key: treeKey, tx: 1.1, ty: 8.8, w: 2, h: 2, kind: tk },
                { key: treeKey, tx: 20.9, ty: 8.8, w: 2, h: 2, kind: tk },
                { key: spiritKey, tx: 2.2, ty: 11.8, w: 2, h: 2, kind: tk },
                { key: spiritKey, tx: 19.8, ty: 11.8, w: 2, h: 2, kind: tk },
                { key: 'hunt_prop_camp', tx: 9.2, ty: 10.2, w: 2, h: 2, kind: 'camp' },
                { key: 'overland_obj_wagon', tx: 2.6, ty: 12.6, w: 2.4, h: 2.4, kind: 'rock' },
                { key: 'overland_obj_bounty_board', tx: 14.6, ty: 11.6, w: 1.6, h: 1.6, kind: 'board' }
            ];
        }
        const c = fieldDims.cols;
        const r = fieldDims.rows;
        const list: FieldPropNode[] = [
            { key: treeKey, tx: 2.5, ty: 2.5, w: 2, h: 2, kind: tk },
            { key: treeKey, tx: c - 5, ty: 2.5, w: 2, h: 2, kind: tk },
            { key: spiritKey, tx: Math.floor(c * 0.28), ty: Math.floor(r * 0.25), w: 2, h: 2, kind: tk },
            { key: spiritKey, tx: Math.floor(c * 0.68), ty: Math.floor(r * 0.25), w: 2, h: 2, kind: tk },
            { key: rockKey, tx: 4.0, ty: Math.floor(r * 0.55), w: 2, h: 1.8, kind: rk },
            { key: rockKey, tx: c - 6.5, ty: Math.floor(r * 0.55), w: 2, h: 1.8, kind: rk },
            { key: 'hunt_prop_nest', tx: Math.floor(c * 0.48), ty: Math.floor(r * 0.42), w: 2, h: 1.8, kind: 'nest' },
            { key: 'hunt_prop_nest', tx: 5.0, ty: r - 5, w: 2, h: 1.8, kind: 'nest' },
            { key: 'hunt_prop_nest', tx: c - 7.5, ty: r - 5, w: 2, h: 1.8, kind: 'nest' },
            { key: 'hunt_prop_camp', tx: Math.floor(c / 2) - 2, ty: r - 3.6, w: 2, h: 1.6, kind: 'camp' },
            { key: 'overland_obj_bounty_board', tx: Math.floor(c / 2) + 2.4, ty: r - 3.6, w: 1.6, h: 1.6, kind: 'board' }
        ];
        if (c >= 34) {
            list.push(
                { key: treeKey, tx: Math.floor(c * 0.16), ty: Math.floor(r * 0.72), w: 2, h: 2, kind: tk },
                { key: treeKey, tx: Math.floor(c * 0.80), ty: Math.floor(r * 0.72), w: 2, h: 2, kind: tk },
                { key: 'hunt_prop_nest', tx: Math.floor(c * 0.34), ty: Math.floor(r * 0.68), w: 2, h: 1.8, kind: 'nest' },
                { key: 'hunt_prop_nest', tx: Math.floor(c * 0.64), ty: Math.floor(r * 0.68), w: 2, h: 1.8, kind: 'nest' }
            );
        }
        return list;
    }, [activeZone, huntStyle, fieldDims]);

    const monsterPool = useMemo(() => {
        if (!activeZone) return [];
        const theme = NATION_THEMES[city] || NATION_THEMES[nation] || NATION_THEMES[region] || NATION_THEMES['default'];
        const rawPool = getMonsterPoolForBand(theme, activeZone.zone.id);
        return rawPool.map(entry => {
            const name = typeof entry === 'string' ? entry : entry.name;
            const info = getMonsterInfo(name);
            return {
                name,
                visualUrl: info.visualUrl,
                shinryokuType: info.shinryokuType || '무속성'
            };
        });
    }, [activeZone, city, nation, region]);

    const monsterImgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    useEffect(() => {
        monsterPool.forEach(m => {
            if (!m.visualUrl || monsterImgCacheRef.current.has(m.visualUrl)) return;
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.src = m.visualUrl;
            monsterImgCacheRef.current.set(m.visualUrl, img);
        });
    }, [monsterPool]);

    const createSpawnedMonster = useCallback(
        (idx: number, slot: { tx: number; ty: number }, zone: HuntZoneInfo): FieldMonsterNode => {
            const pick = monsterPool[idx % Math.max(1, monsterPool.length)] || {
                name: '야생 마물',
                visualUrl: undefined,
                shinryokuType: '무속성'
            };
            const [minL, maxL] = zone.levelRange;
            const plv = Math.max(1, character.level || 1);
            // 구역 범위 안에서 내 레벨 근처(-3 ~ +1)로 나온다. 구역이 내 레벨보다 높으면 그 구역의 최저 레벨
            const top = Math.max(minL, Math.min(maxL, plv + 1));
            const low = Math.max(minL, Math.min(top, plv - 3));
            const lvl = low + Math.floor(Math.random() * (top - low + 1));
            const isElite = idx % 5 === 4;
            const px = (slot.tx + 0.5) * CITY_TILE_SIZE;
            const py = (slot.ty + 0.5) * CITY_TILE_SIZE;
            return {
                id: `hm_${idx}_${Date.now()}`,
                name: isElite ? `${pick.name} (우두머리)` : pick.name,
                level: isElite ? lvl + 2 : lvl,
                isElite,
                visualUrl: pick.visualUrl,
                shinryokuType: pick.shinryokuType,
                px,
                py,
                homePx: px,
                homePy: py,
                targetPx: null,
                targetPy: null,
                wanderTimer: 0.8 + Math.random() * 2.2,
                dir: Math.random() > 0.5 ? 'left' : 'right',
                respawnTimer: 0
            };
        },
        [monsterPool, character.level]
    );

    const monsterSpawnSlots = useMemo(() => {
        if (!activeZone) return [];
        const slots: Array<{ tx: number; ty: number }> = [];
        const c = fieldDims.cols;
        const r = fieldDims.rows;
        const count = fieldDims.monsterCount;
        const gridCols = Math.ceil(Math.sqrt(count * (c / r)));
        const gridRows = Math.ceil(count / gridCols);
        for (let gy = 0; gy < gridRows && slots.length < count; gy++) {
            for (let gx = 0; gx < gridCols && slots.length < count; gx++) {
                const tx = Math.max(3, Math.min(c - 4, Math.round(3 + ((gx + 0.5) / gridCols) * (c - 6))));
                const ty = Math.max(3, Math.min(r - 4, Math.round(3 + ((gy + 0.5) / gridRows) * (r - 6))));
                // Avoid top-center next-zone portal and bottom-center entrance
                if (Math.abs(tx - Math.floor(c / 2)) <= 2 && (ty <= 3 || ty >= r - 3)) continue;
                slots.push({ tx, ty });
            }
        }
        return slots;
    }, [activeZone, fieldDims]);

    const monstersRef = useRef<FieldMonsterNode[]>([]);
    useEffect(() => {
        if (!activeZone) {
            monstersRef.current = [];
            setAliveCount(0);
            return;
        }
        monstersRef.current = monsterSpawnSlots.map((slot, idx) =>
            createSpawnedMonster(idx, slot, activeZone.zone)
        );
        setAliveCount(monsterSpawnSlots.length);
    }, [activeZone, monsterSpawnSlots, createSpawnedMonster]);

    const gatePostUrl = getArenaPropUrl(huntStyle.tileKey === 'hunt_tile_magye' ? 'mana_obelisk' : huntStyle.tileKey === 'hunt_tile_divine' ? 'holy_pillar' : 'stone_pillar');
    const cols = fieldDims.cols;
    const rows = fieldDims.rows;

    /** 걷는 데 막히지 않는 꾸밈: 둘레 숲과 들판의 풀숲. 단위는 칸, y는 발 자리 */
    const scenery = useMemo(() => {
        let seed = cols * 31 + rows * 17 + (activeZone ? activeZoneIndex * 101 : 7);
        const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
        const kind = huntStyle.treeKind;
        const tree = getInteriorPropSpriteUrl(kind === 'rift' ? 'hunt_prop_obsidian' : kind === 'pillar' ? 'hunt_prop_ruin_pillar' : 'hunt_prop_tree');
        const grass = getArenaPropUrl(huntStyle.tileKey === 'hunt_tile_magye' ? 'front_thorn' : 'front_grass');
        const list: Array<{ url: string; x: number; y: number; h: number; flip: boolean }> = [];
        const put = (url: string, x: number, y: number, h: number) => list.push({ url, x, y, h: h * (0.88 + rand() * 0.28), flip: rand() < 0.5 });
        for (let x = 0; x <= cols; x += 1.5) { put(tree, x, 0.35, 3); put(tree, x + 0.8, 0.95, 2.6); }
        for (let y = 2.4; y < rows - 0.5; y += 1.9) { put(tree, 0.25, y, 2.7); put(tree, cols - 0.25, y, 2.7); put(grass, 1.3, y + 0.5, 1); put(grass, cols - 1.3, y + 0.5, 1); }
        const mid = cols / 2;
        for (let x = 0.5; x < cols; x += 1.6) if (Math.abs(x - mid) > 3.2) put(grass, x, rows + 0.15, 1.5);
        for (let k = Math.round((cols * rows) / 18); k > 0; k--) {
            const x = 1.8 + rand() * (cols - 3.6), y = 2.4 + rand() * (rows - 4);
            if (Math.abs(x - mid) < 2.2 || (activeZone && Math.abs(y - rows / 2) < 1.4)) continue;
            if (!activeZone && zones.some(z => Math.hypot(z.tx + 0.5 - x, z.ty + 0.5 - y) < 1.8)) continue;
            put(grass, x, y, 0.75);
        }
        return list;
    }, [cols, rows, activeZone, activeZoneIndex, huntStyle, zones]);
    useEffect(() => { new Set([...scenery.map(s => s.url), ...fieldProps.map(f => getInteriorPropSpriteUrl(f.key)), gatePostUrl]).forEach(url => { loadCityAssetImage(url); }); }, [scenery, fieldProps, gatePostUrl]);

    const solidSet = useMemo(() => {
        const set = new Set<string>();
        const exitMin = activeZone ? Math.floor(cols / 2) - 2 : 10;
        const exitMax = activeZone ? Math.floor(cols / 2) + 1 : 13;
        for (let x = 0; x < cols; x++) {
            set.add(`${x},0`);
            if (x < exitMin || x > exitMax) set.add(`${x},${rows - 1}`);
        }
        for (let y = 0; y < rows; y++) {
            set.add(`0,${y}`);
            set.add(`${cols - 1},${y}`);
        }
        if (activeZone) {
            fieldProps.forEach(pr => {
                if (pr.kind === 'nest' || pr.kind === 'camp' || pr.kind === 'board') return;
                for (let y = Math.floor(pr.ty); y < Math.ceil(pr.ty + pr.h - 0.3); y++) {
                    for (let x = Math.floor(pr.tx); x < Math.ceil(pr.tx + pr.w - 0.3); x++) {
                        set.add(`${x},${y}`);
                    }
                }
            });
        }
        return set;
    }, [cols, rows, activeZone, fieldProps]);

    useEffect(() => {
        loadRpgSpriteImage(playerSpriteUrl);
        (['ground', 'road', 'plaza', 'wall'] as TerrainTilePart[]).forEach(p => {
            loadCityAssetImage(getTerrainTileUrl(cultureKey, p));
        });
        [
            'hunt_tile_grass',
            'hunt_tile_trail',
            'hunt_tile_asia',
            'hunt_tile_savanna',
            'hunt_tile_elf',
            'hunt_tile_magye',
            'hunt_tile_divine',
            'hunt_tile_abyss',
            'hunt_prop_tree',
            'hunt_prop_rock',
            'hunt_prop_camp',
            'hunt_prop_nest',
            'hunt_prop_spirit_tree',
            'hunt_prop_obsidian',
            'hunt_prop_ruin_pillar',
            'hunt_prop_rift_stone'
        ].forEach(k => loadCityAssetImage(getInteriorPropSpriteUrl(k)));
    }, [playerSpriteUrl, cultureKey]);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const ro = new ResizeObserver(entries => {
            for (const entry of entries) {
                const { width, height } = entry.contentRect;
                if (width > 80 && height > 80) {
                    setViewportSize({ w: Math.floor(width), h: Math.floor(height) });
                }
            }
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const playerRef = useRef({
        x: (initialPlayerTile?.tx ?? 11.5) * CITY_TILE_SIZE,
        y: (initialPlayerTile?.ty ?? 13.5) * CITY_TILE_SIZE,
        dir: 'up' as SpriteDirection,
        moving: false,
        walkFrame: 1,
        animTimer: 0,
        targetX: null as number | null,
        targetY: null as number | null
    });
    const keysRef = useRef<Set<string>>(new Set());
    const dpadRef = useRef<SpriteDirection | null>(null);
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const { zoom: baseZoom } = useCanvasZoom();
    // 화면을 꽉 채우는 배율에 사냥터 확대를 곱한다. 그리기·클릭·작은 지도가 같은 값을 쓴다
    const mapZoom = baseZoom * Math.max(1, viewportSize.w / (cols * CITY_TILE_SIZE), viewportSize.h / (rows * CITY_TILE_SIZE * GROUND_FLAT + SKY_H)) * huntZoomFor(viewportSize.w);
    const cameraRef = useRef({ x: 0, y: 0 });
    const exitCooldownRef = useRef<number>(Date.now() + 700);
    const battleGraceRef = useRef<number>(Date.now() + 1200);

    const enterHuntZone = useCallback((z: PlacedHuntZone) => {
        setSelectedZone(null);
        const idx = zones.findIndex(item => item.zone.id === z.zone.id);
        const nextCols = idx <= 1 ? 28 : idx <= 4 ? 34 : idx <= 7 ? 40 : 46;
        const nextRows = idx <= 1 ? 18 : idx <= 4 ? 22 : idx <= 7 ? 26 : 30;
        playerRef.current.x = Math.floor(nextCols / 2) * CITY_TILE_SIZE;
        playerRef.current.y = (nextRows - 2.4) * CITY_TILE_SIZE;
        playerRef.current.dir = 'up';
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
        exitCooldownRef.current = Date.now() + 700;
        battleGraceRef.current = Date.now() + 1400;
        try {
            sessionStorage.setItem(
                'shinryoku_outskirts_resume',
                JSON.stringify({ charId: character.id, city, zoneId: z.zone.id })
            );
        } catch {}
        setActiveZone(z);
    }, [zones, character.id, city]);

    const exitFieldToHub = useCallback(() => {
        setSelectedZone(null);
        setActiveZone(null);
        playerRef.current.x = 11.5 * CITY_TILE_SIZE;
        playerRef.current.y = 13.5 * CITY_TILE_SIZE;
        playerRef.current.dir = 'up';
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
        exitCooldownRef.current = Date.now() + 700;
        try {
            sessionStorage.setItem(
                'shinryoku_outskirts_resume',
                JSON.stringify({ charId: character.id, city, zoneId: null })
            );
        } catch {}
    }, [character.id, city]);

    useEffect(() => {
        try {
            const raw = sessionStorage.getItem('shinryoku_outskirts_resume');
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed?.charId === character.id && parsed?.city === city && parsed?.zoneId) {
                const found = zones.find(z => z.zone.id === parsed.zoneId);
                if (found) {
                    enterHuntZone(found);
                }
            }
        } catch {}
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const engageMonster = useCallback(
        (m: FieldMonsterNode) => {
            if (pauseEncountersRef.current || !activeZone || m.respawnTimer > 0) return;
            m.respawnTimer = 8.5; // Respawns after 8.5s
            battleGraceRef.current = Date.now() + 1800;
            playerRef.current.targetX = null;
            playerRef.current.targetY = null;

            if (onStartBattle) {
                // 레벨 5 전에는 혼자 싸우므로 한 마리씩
                const count = (character.level || 1) < 5 ? 1 : m.isElite ? 2 : 1 + Math.floor(Math.random() * 2);
                const enemies: Enemy[] = [];
                for (let i = 0; i < count; i++) {
                    const isBossUnit = i === 0 && m.isElite;
                    const stats = generateEnemyStats(m.level, isBossUnit ? 'elite' : 'normal');
                    enemies.push({
                        name: count > 1 ? `${m.name} ${String.fromCharCode(65 + i)}` : m.name,
                        level: m.level,
                        hp: stats.maxHp,
                        maxHp: stats.maxHp,
                        stats,
                        statusEffects: [],
                        visualUrl: m.visualUrl,
                        shinryokuType: m.shinryokuType || '무속성'
                    });
                }
                onStartBattle(enemies, 'Hunt', activeZone.zone.id);
                return;
            }
            onEnterField(activeZone.zone.id, activeZone.zone.levelRange[0], activeZone.zone.levelRange[1]);
        },
        [activeZone, onStartBattle, onEnterField, character.level]
    );

    // 우연한 만남: 도시 외곽 광장(허브)에 인연이 서 있는 날이 있다
    const encounterPos = useMemo(() => {
        if (activeZone) return null;
        const sx = initialPlayerTile?.tx ?? 11.5;
        const sy = initialPlayerTile?.ty ?? 13.5;
        const farFromZones = (tx: number, ty: number) => zones.every(z => Math.hypot(z.tx + 0.5 - tx, z.ty + 0.5 - ty) > 2.4);
        for (const [dx, dy] of [[3, 0], [-3, 0], [4, -2], [-4, -2], [2, -3], [-2, -3], [5, 1], [-5, 1]]) {
            const tx = sx + dx;
            const ty = sy + dy;
            const px = tx * CITY_TILE_SIZE;
            const py = ty * CITY_TILE_SIZE;
            const blocked = tx < 1 || ty < 1 || tx > HUB_COLS - 1 || ty > HUB_ROWS - 2;
            if (!blocked && farFromZones(tx, ty)) return { x: px, y: py };
        }
        return null;
    }, [activeZone, zones, initialPlayerTile?.tx, initialPlayerTile?.ty]);
    const encounter = useStandingEncounter({
        character,
        place: activeZone ? null : 'outskirts',
        region,
        nation,
        city,
        onUpdateCharacter,
        onBattle: onStartBattle ? (enemy, type, source) => onStartBattle(Array.isArray(enemy) ? enemy : [enemy], type, source) : undefined,
        pos: encounterPos,
        reach: CITY_TILE_SIZE * 1.7
    });
    const encounterRef = useRef(encounter);
    encounterRef.current = encounter;

    const findNearestZone = useCallback(() => {
        if (activeZone) return null;
        const p = playerRef.current;
        for (const z of zones) {
            const zx = (z.tx + 0.5) * CITY_TILE_SIZE;
            const zy = (z.ty + 0.5) * CITY_TILE_SIZE;
            if (Math.hypot(zx - p.x, zy - p.y) <= CITY_TILE_SIZE * 1.65) {
                return z;
            }
        }
        return null;
    }, [zones, activeZone]);

    const isNearBoard = () => {
        const b = boardAtRef.current, p = playerRef.current;
        return !!b && Math.hypot(b.x - p.x, b.y - p.y) <= CITY_TILE_SIZE * 1.5;
    };

    const handleInteract = useCallback(() => {
        const enc = encounterRef.current;
        if (enc.openRef.current) return;
        if (!activeZone && enc.isNear(playerRef.current.x, playerRef.current.y)) {
            enc.open();
            return;
        }
        if (!activeZone) {
            const en = findNearTiledEntrance(playerRef.current.x, playerRef.current.y, CITY_TILE_SIZE * 1.6);
            if (en && onEnterTiledMapRef.current) {
                onEnterTiledMapRef.current(en);
                return;
            }
            const z = findNearestZone();
            if (z) setSelectedZone(z);
            else if (isNearBoard()) setBoardOpen(true);
            return;
        }
        const p = playerRef.current;
        if (nextZone) {
            const nx = (cols / 2) * CITY_TILE_SIZE;
            const ny = 1.7 * CITY_TILE_SIZE;
            if (Math.hypot(nx - p.x, ny - p.y) <= CITY_TILE_SIZE * 1.8) {
                enterHuntZone(nextZone);
                return;
            }
        }
        for (const m of monstersRef.current) {
            if (m.respawnTimer <= 0 && Math.hypot(m.px - p.x, m.py - p.y) <= CITY_TILE_SIZE * 1.8) {
                engageMonster(m);
                return;
            }
        }
        if (isNearBoard()) setBoardOpen(true);
    }, [activeZone, nextZone, cols, findNearestZone, enterHuntZone, engageMonster]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const k = e.key.toLowerCase();
            if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
                keysRef.current.add(k);
                playerRef.current.targetX = null;
                playerRef.current.targetY = null;
            } else if (k === ' ' || k === 'enter') {
                e.preventDefault();
                handleInteract();
            } else if (k === 'escape') {
                if (selectedZone) setSelectedZone(null);
                else if (activeZone) exitFieldToHub();
                else onExitToCity();
            }
        };
        const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
        };
    }, [handleInteract, onExitToCity, exitFieldToHub, activeZone, selectedZone]);

    // 게시판: 발 자리
    const board = fieldProps.find(f => f.kind === 'board');
    const boardAt = board ? { x: (board.tx + board.w / 2) * CITY_TILE_SIZE, y: (board.ty + board.h) * CITY_TILE_SIZE } : null;
    const boardAtRef = useRef(boardAt);
    boardAtRef.current = boardAt;

    const readMinimap = () => {
        const ts = CITY_TILE_SIZE, worldW = cols * ts, worldH = rows * ts;
        const img = fieldGroundUrl ? getCachedCityAssetImage(fieldGroundUrl) : null;
        const marks: HuntMapMark[] = [];
        if (activeZone) {
            for (const m of monstersRef.current) if (m.respawnTimer <= 0) marks.push({ x: m.px, y: m.py, color: '#fb7185', kind: 'monster' });
            if (nextZone) marks.push({ x: worldW / 2, y: 1.7 * ts, color: nextZone.color || '#22d3ee', kind: 'portal' });
            marks.push({ x: worldW / 2, y: (rows - 1) * ts, color: '#fde047', kind: 'exit' });
        } else {
            for (const z of zones) marks.push({ x: (z.tx + 0.5) * ts, y: (z.ty + 0.5) * ts, color: z.color, kind: 'portal' });
            for (const en of tiledEntrancesRef.current) marks.push({ x: en.tx * ts, y: en.ty * ts, color: '#7dd3fc', kind: 'portal' });
            marks.push({ x: 12 * ts, y: (rows - 1) * ts, color: '#fde047', kind: 'exit' });
        }
        return {
            worldW, worldH, marks,
            ground: img && img.complete && img.naturalWidth > 0 ? img : null,
            view: { x: cameraRef.current.x / mapZoom, y: cameraRef.current.y / (mapZoom * GROUND_FLAT), w: viewportSize.w / mapZoom, h: viewportSize.h / (mapZoom * GROUND_FLAT) },
            player: { x: playerRef.current.x, y: playerRef.current.y }
        };
    };

    /** 작은 지도에서 포탈을 누르면 입장 창을 연다 (큰 화면에서 포탈을 누른 것과 같다) */
    const pickOnMinimap = (x: number, y: number) => {
        if (activeZone) return;
        const far = (z: PlacedHuntZone) => Math.hypot(x - (z.tx + 0.5) * CITY_TILE_SIZE, y - (z.ty + 0.5) * CITY_TILE_SIZE);
        const near = zones.filter(z => far(z) <= 70).sort((a, b) => far(a) - far(b))[0];
        if (near) setSelectedZone(near);
    };

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const zoom = mapZoom;
        const wx = (e.clientX - rect.left + cameraRef.current.x) / zoom;
        const wy = (e.clientY - rect.top + cameraRef.current.y) / (zoom * GROUND_FLAT);
        /** 서 있는 것의 몸(발에서 위로 tall)을 눌렀는가 */
        const onBody = (x: number, footY: number, half: number, tall: number) =>
            Math.abs(wx - x) <= half && (wy - footY) * GROUND_FLAT <= 14 && (footY - wy) * GROUND_FLAT <= tall;

        if (boardAt && onBody(boardAt.x, boardAt.y, 36, 66)) {
            setBoardOpen(true);
            return;
        }
        if (!activeZone) {
            const enc = encounterRef.current;
            if (enc.present && enc.pos && onBody(enc.pos.x, enc.pos.y + 12, 24, 50) && enc.isNear(playerRef.current.x, playerRef.current.y)) {
                enc.open();
                return;
            }
            const clickedEntrance = findNearTiledEntrance(wx, wy, 30);
            if (clickedEntrance && onEnterTiledMapRef.current) {
                const p = playerRef.current;
                if (Math.hypot(clickedEntrance.tx * CITY_TILE_SIZE - p.x, clickedEntrance.ty * CITY_TILE_SIZE - p.y) <= CITY_TILE_SIZE * 2.2) {
                    onEnterTiledMapRef.current(clickedEntrance);
                    return;
                }
            }
            for (const z of zones) {
                const zx = (z.tx + 0.5) * CITY_TILE_SIZE;
                const zy = (z.ty + 0.5) * CITY_TILE_SIZE;
                if (onBody(zx, zy + 26, 36, 86)) {
                    setSelectedZone(z);
                    return;
                }
            }
            const clickExit = wx >= 10 * CITY_TILE_SIZE && wx <= 14 * CITY_TILE_SIZE && wy >= (rows - 1) * CITY_TILE_SIZE - 12;
            if (clickExit) {
                onExitToCity();
                return;
            }
        } else {
            if (nextZone) {
                const nx = (cols / 2) * CITY_TILE_SIZE;
                const ny = 1.7 * CITY_TILE_SIZE;
                if (onBody(nx, ny + 26, 38, 80)) {
                    enterHuntZone(nextZone);
                    return;
                }
            }
            for (const m of monstersRef.current) {
                if (m.respawnTimer <= 0 && onBody(m.px, m.py + 14, 28, 56)) {
                    if (Math.hypot(m.px - playerRef.current.x, m.py - playerRef.current.y) <= CITY_TILE_SIZE * 2.2) {
                        engageMonster(m);
                        return;
                    }
                    if (!isCanvasTouchMoveEnabled() || (typeof window !== 'undefined' && window.innerWidth < 768)) return;
                    playerRef.current.targetX = m.px;
                    playerRef.current.targetY = m.py;
                    return;
                }
            }
            const exitMinX = (Math.floor(cols / 2) - 2) * CITY_TILE_SIZE;
            const exitMaxX = (Math.floor(cols / 2) + 2) * CITY_TILE_SIZE;
            if (wx >= exitMinX && wx <= exitMaxX && wy >= (rows - 1) * CITY_TILE_SIZE - 12) {
                exitFieldToHub();
                return;
            }
        }
        setSelectedZone(null);
        if (!isCanvasTouchMoveEnabled() || (typeof window !== 'undefined' && window.innerWidth < 768)) return;
        playerRef.current.targetX = wx;
        playerRef.current.targetY = wy;
    };

    useEffect(() => {
        let rafId = 0;
        let lastTs = performance.now();
        let labelTick = 0;

        const isBlocked = (px: number, py: number) => {
            const tx = Math.floor(px / CITY_TILE_SIZE);
            const ty = Math.floor(py / CITY_TILE_SIZE);
            if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) return true;
            return solidSet.has(`${tx},${ty}`);
        };

        const loop = (now: number) => {
            // 창에 완전히 가려진 동안은 다시 그리지 않는다
            if (isCanvasCovered(canvasRef.current)) {
                rafId = requestAnimationFrame(loop);
                return;
            }
            const dt = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
            lastTs = now;

            const p = playerRef.current;
            let vx = 0;
            let vy = 0;
            const keys = keysRef.current;
            if (keys.has('arrowleft') || keys.has('a') || dpadRef.current === 'left') vx -= 1;
            if (keys.has('arrowright') || keys.has('d') || dpadRef.current === 'right') vx += 1;
            if (keys.has('arrowup') || keys.has('w') || dpadRef.current === 'up') vy -= 1;
            if (keys.has('arrowdown') || keys.has('s') || dpadRef.current === 'down') vy += 1;
            if (vx === 0 && vy === 0 && (dpadVectorRef.current.vx !== 0 || dpadVectorRef.current.vy !== 0)) {
                vx = dpadVectorRef.current.vx;
                vy = dpadVectorRef.current.vy;
            }
({ vx, vy } = dashInput(vx, vy, p.targetX !== null));
if (!encounterRef.current.openRef.current) blinkJump(p, vx, vy, isBlocked);

            if (encounterRef.current.openRef.current) {
                // 이야기하는 동안에는 걷지 않는다
                vx = 0;
                vy = 0;
                keys.clear();
                p.targetX = null;
                p.targetY = null;
            }
            const speed = 200 * dashBoost();
            const maxStep = speed * dt;
            let isClickMoving = false;
            let clickStepDist = maxStep;
            if (vx === 0 && vy === 0 && p.targetX !== null && p.targetY !== null) {
                const dx = p.targetX - p.x;
                const dy = p.targetY - p.y;
                const dist = Math.hypot(dx, dy);
                if (dist <= Math.max(4, maxStep)) {
                    if (!isBlocked(p.targetX, p.targetY)) {
                        p.x = p.targetX;
                        p.y = p.targetY;
                    }
                    p.targetX = null;
                    p.targetY = null;
                } else {
                    vx = dx / dist;
                    vy = dy / dist;
                    isClickMoving = true;
                    clickStepDist = Math.min(maxStep, dist);
                }
            }

            if (vx !== 0 || vy !== 0) {
                const len = Math.hypot(vx, vy) || 1;
                const step = isClickMoving ? clickStepDist : maxStep;
                const nx = p.x + (vx / len) * step;
                const ny = p.y + (vy / len) * step;
                if (!isBlocked(nx, p.y)) p.x = nx;
                if (!isBlocked(p.x, ny)) p.y = ny;
                p.dir = Math.abs(vx) >= Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up';
                p.moving = true;
                p.animTimer += dt;
                if (p.animTimer >= 0.14) {
                    p.animTimer = 0;
                    p.walkFrame = (p.walkFrame + 1) % 3;
                }
            } else {
                p.moving = false;
                p.walkFrame = 1;
            }

            const ptx = Math.floor(p.x / CITY_TILE_SIZE);
            const pty = Math.floor(p.y / CITY_TILE_SIZE);
            const exitMin = activeZone ? Math.floor(cols / 2) - 2 : 10;
            const exitMax = activeZone ? Math.floor(cols / 2) + 1 : 13;
            const atExit = pty >= rows - 1 && ptx >= exitMin && ptx <= exitMax;
            if (Date.now() > exitCooldownRef.current && atExit) {
                if (activeZone) exitFieldToHub();
                else onExitToCity();
                return;
            }
            if (activeZone && nextZone && Date.now() > exitCooldownRef.current) {
                const nx = (cols / 2) * CITY_TILE_SIZE;
                const ny = 1.7 * CITY_TILE_SIZE;
                if (Math.hypot(nx - p.x, ny - p.y) <= 28) {
                    enterHuntZone(nextZone);
                    return;
                }
            }

            // Update Monsters in Hunting Field (patrol + respawn + contact combat)
            if (activeZone) {
                let activeMonsters = 0;
                for (let idx = 0; idx < monstersRef.current.length; idx++) {
                    const m = monstersRef.current[idx];
                    if (m.respawnTimer > 0) {
                        m.respawnTimer = Math.max(0, m.respawnTimer - dt);
                        if (m.respawnTimer === 0) {
                            monstersRef.current[idx] = createSpawnedMonster(
                                idx,
                                monsterSpawnSlots[idx % monsterSpawnSlots.length],
                                activeZone.zone
                            );
                        }
                        continue;
                    }
                    activeMonsters++;
                    const distToPlayer = Math.hypot(m.px - p.x, m.py - p.y);
                    // Contact combat trigger!
                    if (!pauseEncountersRef.current && distToPlayer <= 28 && Date.now() > battleGraceRef.current) {
                        engageMonster(m);
                        break;
                    }

                    // Patrol / aggro chase when player is detected
                    if (!pauseEncountersRef.current && distToPlayer < MONSTER_DETECT_RADIUS && Date.now() > battleGraceRef.current) {
                        m.isAlerted = true;
                        const nx = m.px + ((p.x - m.px) / Math.max(1, distToPlayer)) * 62 * dt;
                        const ny = m.py + ((p.y - m.py) / Math.max(1, distToPlayer)) * 62 * dt;
                        if (!isBlocked(nx, ny)) {
                            m.px = nx;
                            m.py = ny;
                            // 플레이어와 가로 위치가 거의 같으면 방향을 바꾸지 않는다 (위아래로 쫓을 때 좌우가 깜빡이던 문제)
                            if (Math.abs(p.x - m.px) > 6) m.dir = p.x < m.px ? 'left' : 'right';
                        }
                    } else {
                        m.isAlerted = false;
                        m.wanderTimer -= dt;
                        if (m.targetPx !== null && m.targetPy !== null) {
                            const dx = m.targetPx - m.px;
                            const dy = m.targetPy - m.py;
                            const d = Math.hypot(dx, dy);
                            if (d < 4) {
                                m.targetPx = null;
                                m.targetPy = null;
                            } else {
                                const nx = m.px + (dx / d) * 34 * dt;
                                const ny = m.py + (dy / d) * 34 * dt;
                                if (!isBlocked(nx, ny)) {
                                    m.px = nx;
                                    m.py = ny;
                                    if (Math.abs(dx) > 6) m.dir = dx < 0 ? 'left' : 'right';
                                } else {
                                    m.targetPx = null;
                                    m.targetPy = null;
                                }
                            }
                        } else if (m.wanderTimer <= 0) {
                            m.wanderTimer = 1.8 + Math.random() * 2.8;
                            const a = Math.random() * Math.PI * 2;
                            const r = 28 + Math.random() * 58;
                            m.targetPx = m.homePx + Math.cos(a) * r;
                            m.targetPy = m.homePy + Math.sin(a) * r;
                        }
                    }
                }
                labelTick += dt;
                if (labelTick >= 0.25) {
                    labelTick = 0;
                    setAliveCount(activeMonsters);
                    setNearbyLabel(isNearBoard() ? '사냥터 게시판 보기' : null);
                }
            } else {
                // Tiled 맵 입구: 밟으면 들어간다 (입구에서 시작했으면 한 번 벗어난 뒤부터)
                if (onEnterTiledMapRef.current && tiledEntrancesRef.current.length > 0) {
                    const stepOn = findNearTiledEntrance(p.x, p.y, CITY_TILE_SIZE * 0.55);
                    if (stepOn && tiledEntranceArmedRef.current) {
                        tiledEntranceArmedRef.current = false;
                        onEnterTiledMapRef.current(stepOn);
                    } else if (!findNearTiledEntrance(p.x, p.y, CITY_TILE_SIZE * 0.9)) {
                        tiledEntranceArmedRef.current = true;
                    }
                }
                labelTick += dt;
                if (labelTick >= 0.2) {
                    labelTick = 0;
                    const nearEntrance = findNearTiledEntrance(p.x, p.y, CITY_TILE_SIZE * 1.6);
                    const near = findNearestZone();
                    const encNow = encounterRef.current;
                    setNearbyLabel(
                        encNow.isNear(p.x, p.y)
                            ? `✨ ${encNow.name}와(과) 이야기하기`
                            : nearEntrance
                            ? `${nearEntrance.label} 들어가기`
                            : near
                                ? `${near.zone.name} 입장 (Lv.${near.zone.levelRange[0]}~${near.zone.levelRange[1]})`
                                : isNearBoard()
                                    ? '사냥터 게시판 보기'
                                    : null
                    );
                }
            }

            const mapW = cols * CITY_TILE_SIZE;
            const mapH = rows * CITY_TILE_SIZE;
            const zoom = mapZoom;
            const scaledW = mapW * zoom;
            const scaledH = mapH * zoom * GROUND_FLAT;
            cameraRef.current.x = scaledW < viewportSize.w
                ? -Math.floor((viewportSize.w - scaledW) / 2)
                : Math.round(Math.max(0, Math.min(scaledW - viewportSize.w, p.x * zoom - viewportSize.w / 2)));
            cameraRef.current.y = Math.round(Math.max(-SKY_H * zoom, Math.min(scaledH - viewportSize.h, p.y * zoom * GROUND_FLAT - viewportSize.h * 0.58)));

            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (ctx) installMarkIcons(ctx);
            if (canvas && ctx) {
                ctx.clearRect(0, 0, viewportSize.w, viewportSize.h);
                ctx.save();
                ctx.translate(-cameraRef.current.x, -cameraRef.current.y);
                ctx.scale(zoom, zoom * GROUND_FLAT);

                // 바닥은 눕힌 채로 먼저 그리고, 서 있는 것은 모아 두었다가 뒤에서 앞으로 그린다
                const stand = (x: number, y: number, draw: () => void) => {
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.scale(1, 1 / GROUND_FLAT);
                    ctx.translate(-x, -y);
                    draw();
                    ctx.restore();
                };
                const actors: Array<{ y: number; draw: () => void }> = [];
                const raise = (x: number, y: number, draw: () => void) => { actors.push({ y, draw: () => stand(x, y, draw) }); };
                /** 발 자리(x, y)에 높이 h로 세운다. 주인공을 가리면 비쳐 보인다 */
                const raiseImage = (img: HTMLImageElement, x: number, y: number, h: number, flip = false) => raise(x, y, () => {
                    const w = (h * img.naturalWidth) / img.naturalHeight;
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
                    ctx.beginPath();
                    ctx.ellipse(x, y - 3, w * 0.36, w * 0.1, 0, 0, Math.PI * 2);
                    ctx.fill();
                    const behind = p.y + 14 < y && (y - p.y) * GROUND_FLAT < h && Math.abs(x - p.x) < w * 0.45;
                    if (behind && h > 50) ctx.globalAlpha = 0.5;
                    ctx.imageSmoothingEnabled = true;
                    ctx.translate(x, y);
                    if (flip) ctx.scale(-1, 1);
                    ctx.drawImage(img, -w / 2, -h, w, h);
                });
                const skyTop = -SKY_H / GROUND_FLAT;
                const skyHour = parseHour(character.currentTime);
                const skyTone = huntStyle.tileKey === 'hunt_tile_magye' ? ['#1c0a18', '#7a2a35'] : skyHour >= 17 && skyHour < 20 ? ['#5b4a7a', '#f0a36b'] : ['#6fa8d6', '#dcebd8'];
                const sky = ctx.createLinearGradient(0, skyTop, 0, 0);
                sky.addColorStop(0, skyTone[0]);
                sky.addColorStop(1, skyTone[1]);
                ctx.fillStyle = sky;
                ctx.fillRect(0, skyTop, mapW, -skyTop + 1);

                // 글자 판은 맵처럼 커지지 않게, (x, y)를 붙잡고 확대한 만큼 줄여 그린다
                const plate = (x: number, y: number, draw: () => void) => {
                    const k = 1 / huntZoomFor(viewportSize.w);
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.scale(k, k);
                    ctx.translate(-x, -y);
                    draw();
                    ctx.restore();
                };

                const groundImg = getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'ground'));
                const roadImg = getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'road'));
                const wallImg = getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'wall'));
                const customHuntGround = getCachedCityAssetImage(getInteriorPropSpriteUrl(huntStyle.tileKey));
                const customHuntTrail = getCachedCityAssetImage(getInteriorPropSpriteUrl('hunt_tile_trail'));

                const fieldPic = fieldGroundUrl ? getCachedCityAssetImage(fieldGroundUrl) : null;
                const fieldPicReady = !!(fieldPic && fieldPic.complete && fieldPic.naturalWidth > 0);
                if (fieldPicReady && fieldPic) {
                    ctx.imageSmoothingEnabled = true;
                    ctx.drawImage(fieldPic, 0, 0, mapW, mapH);
                    ctx.imageSmoothingEnabled = false;
                }

                for (let r = 0; r < rows && !fieldPicReady; r++) {
                    for (let c = 0; c < cols; c++) {
                        const x = c * CITY_TILE_SIZE;
                        const y = r * CITY_TILE_SIZE;
                        const isGate = r === rows - 1 && c >= exitMin && c <= exitMax;
                        const isWall = r === 0 || c === 0 || c === cols - 1 || (r === rows - 1 && !isGate);
                        if (isWall) {
                            if (wallImg?.complete && wallImg.naturalWidth > 0) ctx.drawImage(wallImg, x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                            else {
                                ctx.fillStyle = huntStyle.wall;
                                ctx.fillRect(x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                            }
                            continue;
                        }
                        const isPortalPad = !activeZone && zones.some(z => Math.abs(c - z.tx) <= 1 && Math.abs(r - z.ty) <= 1 && (Math.abs(c - z.tx) + Math.abs(r - z.ty) <= 1));
                        const isHubCrossroad = !activeZone && c >= 10 && c <= 13 && r >= 10 && r <= 12;
                        const isTrail = activeZone
                            ? (c >= Math.floor(cols / 2) - 1 && c <= Math.floor(cols / 2)) ||
                              (r === Math.floor(rows / 2) && c >= 3 && c <= cols - 4)
                            : (c >= 11 && c <= 12 && r >= 4) || (r === 5 && c >= 4 && c <= 19) || (r === 9 && c >= 4 && c <= 19) || isHubCrossroad;
                        const tile = isPortalPad && roadImg?.complete && roadImg.naturalWidth > 0
                            ? roadImg
                            : isTrail && customHuntTrail?.complete && customHuntTrail.naturalWidth > 0
                                ? customHuntTrail
                                : customHuntGround?.complete && customHuntGround.naturalWidth > 0
                                    ? customHuntGround
                                    : isTrail
                                        ? roadImg
                                        : groundImg;

                        if (tile?.complete && tile.naturalWidth > 0) {
                            ctx.drawImage(tile, x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                        } else {
                            ctx.fillStyle = isTrail ? huntStyle.trail : (r + c) % 2 === 0 ? huntStyle.groundA : huntStyle.groundB;
                            ctx.fillRect(x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                        }
                    }
                }
                // 출구 양옆에 석등을 세운다
                const lamp = getCachedCityAssetImage(gatePostUrl);
                if (lamp && lamp.complete && lamp.naturalWidth > 0) for (const c of [exitMin - 0.3, exitMax + 1.3]) {
                    raiseImage(lamp, c * CITY_TILE_SIZE, (rows - 0.35) * CITY_TILE_SIZE, 82);
                }

                const ts = CITY_TILE_SIZE;
                // Render Environment Props (both Hub & Field)
                fieldProps.forEach(pr => {
                    const px = pr.tx * ts;
                    const py = pr.ty * ts;
                    const pw = pr.w * ts;
                    const ph = pr.h * ts;
                    if (pr.kind === 'camp') {
                        const fireGlow = ctx.createRadialGradient(px + pw / 2, py + ph / 2, 4, px + pw / 2, py + ph / 2, pw * 0.9);
                        fireGlow.addColorStop(0, 'rgba(251, 146, 60, 0.35)');
                        fireGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
                        ctx.fillStyle = fireGlow;
                        ctx.beginPath();
                        ctx.arc(px + pw / 2, py + ph / 2, pw * 0.9, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    const img = getCachedCityAssetImage(getInteriorPropSpriteUrl(pr.key));
                    const tall = ph * (pr.kind === 'nest' ? 0.75 : pr.kind === 'camp' ? 1 : pr.kind === 'rock' || pr.kind === 'board' ? 1.15 : 1.7);
                    if (img && img.complete && img.naturalWidth > 0) raiseImage(img, px + pw / 2, py + ph, tall);
                });
                for (const s of scenery) {
                    const img = getCachedCityAssetImage(s.url);
                    if (img && img.complete && img.naturalWidth > 0) raiseImage(img, s.x * ts, s.y * ts, s.h * ts, s.flip);
                }

                if (!activeZone) {
                    // Hub Zone Portals (Upgraded Arcane Shrines)
                    zones.forEach((z, idx) => {
                        const cx = (z.tx + 0.5) * ts;
                        const cy = (z.ty + 0.5) * ts;
                        raise(cx, cy + 26, () => {
                            drawFieldPortal(ctx, cx, cy, z.color, now, { seed: idx });
                            ctx.textAlign = 'center';

                            // Crisp dark-glass nameplate
                            plate(cx, cy - 35, () => {
                                const title = `${z.zone.name}`;
                                const lvlText = `Lv.${z.zone.levelRange[0]}~${z.zone.levelRange[1]}`;
                                ctx.font = 'bold 10px sans-serif';
                                const tw = Math.max(76, ctx.measureText(title).width + 18);
                                ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
                                ctx.beginPath();
                                ctx.roundRect(cx - tw / 2, cy - 62, tw, 27, 6);
                                ctx.fill();
                                ctx.strokeStyle = z.color;
                                ctx.lineWidth = 1.2;
                                ctx.stroke();
                                ctx.fillStyle = '#f8fafc';
                                ctx.fillText(title, cx, cy - 48);
                                ctx.fillStyle = '#fde047';
                                ctx.fillText(lvlText, cx, cy - 38);
                            });
                        });
                    });
                } else {

                    // Field Monsters + Respawn Rings
                    monstersRef.current.forEach(m => {
                        if (m.respawnTimer > 0) {
                            ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
                            ctx.lineWidth = 1.5;
                            ctx.beginPath();
                            ctx.arc(m.homePx, m.homePy, 16, 0, Math.PI * 2);
                            ctx.stroke();
                            ctx.font = 'bold 9px sans-serif';
                            ctx.textAlign = 'center';
                            ctx.fillStyle = '#fca5a5';
                            ctx.fillText(`⏳ ${Math.ceil(m.respawnTimer)}s`, m.homePx, m.homePy + 4);
                            return;
                        }

                        const mx = Math.round(m.px);
                        const my = Math.round(m.py);
                        const bob = Math.sin(now * 0.006 + mx * 0.05) * 2;
                        raise(mx, my + 14, () => {
                            ctx.fillStyle = m.isElite ? 'rgba(239, 68, 68, 0.42)' : 'rgba(0, 0, 0, 0.34)';
                            ctx.beginPath();
                            ctx.ellipse(mx, my + 12, 14, 6, 0, 0, Math.PI * 2);
                            ctx.fill();

                            const mSprite = getFieldMonsterSprite(m.visualUrl);
                            const mImg = !mSprite && m.visualUrl ? monsterImgCacheRef.current.get(m.visualUrl) : null;
                            if (drawFieldMonsterSheet(ctx, m.visualUrl, m, mx, my, my + 14, m.isElite ? 62 : 54, m.dir === 'left')) {
                                // 동작 띠가 있는 몬스터는 걷는 그림으로
                            } else if (mSprite) {
                                drawFieldMonsterSprite(ctx, mSprite, mx, my + 13 + bob, (m.isElite ? 50 : 44) * monsterScale(m), m.dir === 'left');
                            } else if (mImg && mImg.complete && mImg.naturalWidth > 0) {
                                ctx.save();
                                ctx.translate(mx, my - 4 + bob);
                                if (m.dir === 'left') ctx.scale(-1, 1);
                                ctx.drawImage(mImg, -20, -22, 40, 40);
                                ctx.restore();
                            } else {
                                ctx.fillStyle = m.isElite ? '#dc2626' : '#f97316';
                                ctx.beginPath();
                                ctx.arc(mx, my - 6 + bob, 13, 0, Math.PI * 2);
                                ctx.fill();
                                ctx.font = '16px sans-serif';
                                ctx.textAlign = 'center';
                                ctx.fillText('👾', mx, my - 1 + bob);
                            }

                            plate(mx, my + 14, () => {
                                const mLabel = `${m.isElite ? '👑 ' : ''}${m.name} Lv.${m.level}`;
                                ctx.font = 'bold 9px sans-serif';
                                ctx.textAlign = 'center';
                                const lw = Math.max(54, ctx.measureText(mLabel).width + 8);
                                ctx.fillStyle = m.isElite ? 'rgba(127, 29, 29, 0.92)' : 'rgba(15, 23, 42, 0.88)';
                                ctx.fillRect(mx - lw / 2, my + 14, lw, 12);
                                ctx.fillStyle = m.isElite ? '#fde047' : '#fca5a5';
                                ctx.fillText(mLabel, mx, my + 23);
                            });

                            if (m.isAlerted) {
                                drawMonsterAlertMark(ctx, mx, my - 30 + bob, now);
                            }
                        });
                    });
                }

                // Next-Zone Portal at Top Center
                if (activeZone && nextZone) {
                    const nx = (cols / 2) * ts;
                    const ny = 1.7 * ts;
                    raise(nx, ny + 26, () => {
                        drawFieldPortal(ctx, nx, ny, nextZone.color || '#22d3ee', now, { seed: 11 });
                        ctx.textAlign = 'center';

                        plate(nx, ny + 30, () => {
                            const nextLabel = `다음 영역: ${nextZone.zone.name} (Lv.${nextZone.zone.levelRange[0]}~${nextZone.zone.levelRange[1]})`;
                            ctx.font = 'bold 10px sans-serif';
                            const ntw = Math.max(110, ctx.measureText(nextLabel).width + 14);
                            ctx.fillStyle = 'rgba(8, 51, 68, 0.94)';
                            ctx.fillRect(nx - ntw / 2, ny + 30, ntw, 15);
                            ctx.strokeStyle = '#22d3ee';
                            ctx.lineWidth = 1;
                            ctx.strokeRect(nx - ntw / 2, ny + 30, ntw, 15);
                            ctx.fillStyle = '#a5f3fc';
                            ctx.fillText(nextLabel, nx, ny + 41);
                        });
                    });
                }

                // Exit label
                const exitCx = (activeZone ? Math.floor(cols / 2) : 12) * ts;
                const exitBottom = (rows - 0.15) * ts;
                actors.push({ y: rows * ts + 1, draw: () => stand(exitCx, exitBottom, () => {
                    plate(exitCx, exitBottom - 2, () => {
                        ctx.font = 'bold 11px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
                        ctx.fillRect(exitCx - 66, exitBottom - 20, 132, 18);
                        ctx.fillStyle = '#fde047';
                        ctx.fillText(activeZone ? '🚪 사냥터 입구로' : (exitsToField ? '🚪 도시외곽으로' : '🚪 도시로 귀환'), exitCx, exitBottom - 7);
                    });
                }) });

                // Tiled 맵 입구 (허브에서만)
                if (!activeZone) {
                    for (const en of tiledEntrancesRef.current) {
                        const ex = en.tx * ts;
                        const ey = en.ty * ts;
                        raise(ex, ey + 22, () => {
                            drawFieldPortal(ctx, ex, ey, '#7dd3fc', now, { seed: 7, scale: 0.85 });
                            ctx.font = 'bold 10px sans-serif';
                            ctx.textAlign = 'center';
                            const lw = ctx.measureText(en.label).width + 12;
                            ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
                            ctx.fillRect(ex - lw / 2, ey - ts * 0.95, lw, 15);
                            ctx.fillStyle = '#7dd3fc';
                            ctx.fillText(en.label, ex, ey - ts * 0.95 + 11);
                        });
                    }
                }

                const met = encounterRef.current;
                if (!activeZone && met.present && met.pos) raise(met.pos.x, met.pos.y + 12, () => met.draw(ctx));

                // 파티 동료 (플레이어 발자취를 따라 걷기)
                partyTrailRef.current.update(p.x, p.y, p.dir);
                actors.push({ y: p.y + 13, draw: () => {
                    drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, { dx: -20, dy: -30, w: 40, h: 44, shadowDy: 12, nameDy: 14, stand });
                } });

                // Draw Player
                const ax = Math.round(p.x);
                const ay = Math.round(p.y);
                const sheet = getCachedRpgSpriteImage(playerSpriteUrl);
                raise(ax, ay + 14, () => {
                    ctx.fillStyle = 'rgba(0,0,0,0.32)';
                    ctx.beginPath();
                    ctx.ellipse(ax, ay + 12, 12, 5, 0, 0, Math.PI * 2);
                    ctx.fill();
                    if (sheet && sheet.complete && sheet.naturalWidth > 0) {
                        const fw = Math.floor(sheet.naturalWidth / 3);
                        const fh = Math.floor(sheet.naturalHeight / 4);
                        const row = DIRECTION_ROW_MAP[p.dir] ?? 0;
                        ctx.imageSmoothingEnabled = false;
                        drawWithDash(ctx, ax, ay + 12, () => ctx.drawImage(sheet, p.walkFrame * fw, row * fh, fw, fh, ax - 20, ay - 30, 40, 44));
                    } else {
                        ctx.fillStyle = '#facc15';
                        ctx.beginPath();
                        ctx.arc(ax, ay - 6, 11, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.font = 'bold 10px sans-serif';
                    ctx.textAlign = 'center';
                    plate(ax, ay + 14, () => {
                        const nw = Math.max(44, ctx.measureText(character.name).width + 10);
                        ctx.fillStyle = 'rgba(180, 83, 9, 0.92)';
                        ctx.fillRect(ax - nw / 2, ay + 14, nw, 13);
                        ctx.fillStyle = '#fef08a';
                        ctx.fillText(character.name, ax, ay + 24);
                    });
                });

                actors.sort((a, b) => a.y - b.y);
                for (const a of actors) a.draw();

                // Night Darkness Overlay
                const h = parseHour(character.currentTime);
                if (h >= 20 || h < 5) {
                    ctx.fillStyle = 'rgba(10, 14, 42, 0.48)';
                    ctx.fillRect(0, skyTop, mapW, mapH - skyTop);
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    const grad = ctx.createRadialGradient(p.x, p.y - 6, 6, p.x, p.y - 6, 105);
                    grad.addColorStop(0, 'rgba(254, 243, 199, 0.25)');
                    grad.addColorStop(1, 'rgba(0,0,0,0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y - 6, 105, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                } else if (h >= 17 && h < 20) {
                    ctx.fillStyle = 'rgba(190, 60, 40, 0.16)';
                    ctx.fillRect(0, skyTop, mapW, mapH - skyTop);
                }

                // 계절 파티클 25개 풀링 + 외곽 위협 말풍선
                const season = getSeasonFromDate(currentDateRef.current);
                if (!seasonParticlesRef.current) {
                    seasonParticlesRef.current = Array.from({ length: 25 }, () => ({
                        x: Math.random() * mapW,
                        y: Math.random() * mapH,
                        vx: season === 'autumn' ? 14 + Math.random() * 14 : (Math.random() - 0.5) * 14,
                        vy: season === 'summer' ? (Math.random() - 0.5) * 10 : 18 + Math.random() * 16
                    }));
                }
                const sColor =
                    season === 'spring'
                        ? 'rgba(251, 207, 232, 0.72)'
                        : season === 'summer'
                            ? 'rgba(253, 224, 71, 0.7)'
                            : season === 'autumn'
                                ? 'rgba(251, 146, 60, 0.75)'
                                : 'rgba(226, 232, 240, 0.8)';
                ctx.save();
                ctx.fillStyle = sColor;
                const sp = seasonParticlesRef.current;
                for (let si = 0; si < sp.length; si++) {
                    const pt = sp[si];
                    pt.x = (pt.x + pt.vx * dt + mapW) % mapW;
                    pt.y = (pt.y + pt.vy * dt + mapH) % mapH;
                    ctx.fillRect(Math.round(pt.x), Math.round(pt.y), season === 'summer' ? 2.5 : 3, 3);
                }
                ctx.restore();

                const curExploreEvents = exploreEventsRef.current;
                if ((exploreVisualUntilRef.current > Date.now() && curExploreEvents.length > 0) || hasPendingAmbushRef.current) {
                    const topEv = curExploreEvents[0];
                    stand(p.x, p.y, () => {
                        drawCanvasSpeechBubble(
                            ctx,
                            p.x,
                            p.y,
                            topEv?.emoji || '⚡',
                            topEv?.bubbleText || '주변에 강적의 기척이!',
                            topEv?.tone || 'warning'
                        );
                    });
                }

                ctx.restore();
            }

            rafId = requestAnimationFrame(loop);
        };

        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    }, [
        activeZone,
        nextZone,
        zones,
        fieldProps,
        scenery,
        gatePostUrl,
        monsterSpawnSlots,
        createSpawnedMonster,
        enterHuntZone,
        engageMonster,
        cultureKey,
        huntStyle,
        cols,
        rows,
        solidSet,
        viewportSize,
        mapZoom,
        playerSpriteUrl,
        character.name,
        character.currentTime,
        findNearestZone,
        onExitToCity,
    exitsToField,
        exitFieldToHub
    ]);

    return (
        <div ref={containerRef} className="relative w-full h-full flex-1 min-h-0 bg-[#070b16] overflow-hidden select-none">
            <MapLoadingOverlay visible={!isMapImageReady} label="사냥터 맵 불러오는 중..." />
            <canvas
                ref={canvasRef}
                width={viewportSize.w}
                height={viewportSize.h}
                onClick={handleCanvasClick}
                style={{ touchAction: 'none' }}
                className="block w-full h-full cursor-pointer"
            />

            <CanvasPlaceHint
                topClass="top-[88px]"
                text={activeZone
                    ? '필드 몬스터와 접촉하거나 클릭해 전투에 돌입하세요 (처치 시 일정 시간 후 리젠)'
                    : '사냥할 영역 포탈로 들어가서 몬스터들을 추적하세요 [Space]'}
            />

            {/* Top HUD */}
            <div className="absolute top-2 left-2 right-2 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                <div className="flex flex-col gap-1.5 mt-[44px]">
                    <div className="flex flex-col gap-1.5 lg:absolute lg:top-0 lg:left-[360px] lg:max-w-[360px] lg:flex-row lg:flex-wrap lg:items-center">
                    <div className="pointer-events-auto flex items-center gap-2 bg-[#070b16]/95 border border-emerald-500/40 rounded-xl px-2.5 py-1 shadow-xl w-fit">
                    {activeZone ? (
                        <Skull size={15} className="text-rose-400 shrink-0" />
                    ) : (
                        <Compass size={15} className="text-emerald-400 shrink-0" />
                    )}
                    <div className="leading-tight">
                        <div className="text-xs sm:text-sm font-black text-emerald-200 flex items-center gap-2">
                            <span>
                                {activeZone
                                    ? `${city} · ${activeZone.zone.name} (Lv.${activeZone.zone.levelRange[0]}~${activeZone.zone.levelRange[1]})`
                                    : `${city} · 야외 사냥터 입구`}
                            </span>
                            {activeZone && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-950 border border-rose-500/40 text-rose-200 inline-flex items-center gap-1">
                                    <Footprints size={10} /> 서식 몬스터 {aliveCount}마리
                                </span>
                            )}
                        </div>
                    </div>
                    </div>
                {/* 나가기 버튼: 오른쪽 위는 앱 상단 버튼(☆·기능·메뉴)에 가려지므로 장소 표시 아래에 둔다 */}
                <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 w-fit">
                    {activeZone && (
                        <button
                            type="button"
                            onClick={exitFieldToHub}
                            className="px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-700/90 hover:bg-emerald-600 border border-emerald-400/50 text-white flex items-center gap-1.5 shadow-lg"
                        >
                            <DoorOpen size={13} /> 입구로
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onExitToCity}
                        className="px-3 py-1.5 rounded-xl text-xs font-black bg-amber-700/90 hover:bg-amber-600 border border-amber-400/50 text-white flex items-center gap-1.5 shadow-lg"
                    >
                        <DoorOpen size={13} /> {exitsToField ? '도시외곽으로' : '도시 광장으로'}
                    </button>
                </div>
                    </div>
                    <CanvasCharacterHud character={character} defaultCollapsed />
                </div>
            </div>

            {nearbyLabel && !selectedZone && !boardOpen && (!activeZone || nearbyLabel === '사냥터 게시판 보기') && (
                <div className="absolute bottom-[196px] sm:bottom-20 left-1/2 -translate-x-1/2 z-20">
                    <button
                        type="button"
                        onClick={handleInteract}
                        className="px-4 py-2 rounded-full bg-[#070b16]/95 border border-emerald-400/70 text-emerald-200 text-xs font-black shadow-2xl"
                    >
                        [Space / 터치] {nearbyLabel}
                    </button>
                </div>
            )}

            {exploreEvents.length > 0 && !selectedZone && !activeZone && (
                <div className="absolute top-[64px] right-3 z-20">
                    <button
                        type="button"
                        onClick={() => setShowExploreEventDrawer(v => !v)}
                        className="px-2.5 py-1 rounded-xl bg-[#070b16]/90 hover:bg-[#0c1324] border border-amber-500/50 text-amber-200 text-[11px] font-black shadow-lg"
                    >
                        ⚡ 외곽 경보 ({exploreEvents.length})
                    </button>
                </div>
            )}

            {showExploreEventDrawer && exploreEvents.length > 0 && (
                <div className="absolute top-[100px] right-3 z-30 w-80 max-w-[90vw] bg-[#070b16]/95 border border-amber-200/15 rounded-2xl p-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] space-y-2 backdrop-blur-md">
                    <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                        <span className="text-xs font-black text-amber-300">⚡ 외곽 위험 · 라이벌 경보</span>
                        <button
                            type="button"
                            onClick={() => setShowExploreEventDrawer(false)}
                            className="px-2 py-0.5 rounded bg-[#16203a] hover:bg-slate-700 text-[10px] font-bold text-slate-300"
                        >
                            닫기
                        </button>
                    </div>
                    <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                        {exploreEvents.map(ev => (
                            <div key={ev.id} className="p-2 rounded-xl bg-[#0c1324]/80 border border-white/10 text-[11px] space-y-0.5">
                                <div className="flex items-center gap-1.5 font-bold text-white">
                                    <span>{ev.emoji}</span>
                                    <span className="px-1.5 py-0.5 rounded bg-[#16203a] text-[9px] text-amber-300">{ev.badge}</span>
                                    <span className="truncate">{ev.title}</span>
                                </div>
                                <p className="text-[10px] text-slate-300 leading-snug">{ev.description}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {!selectedZone && <HuntMinimap read={readMinimap} onPick={pickOnMinimap} />}

            {/* 통합 D-Pad + 카메라 줌 컨트롤 */}
            <UnifiedCanvasDpad
                dpadDirRef={dpadRef}
                dpadVectorRef={dpadVectorRef}
                onInteract={handleInteract}
            />

            {/* Selected Hunt Zone Entry Card */}
            {selectedZone && !activeZone && (
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-md bg-[#070b16]/95 border border-emerald-500/60 rounded-2xl p-4 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <div className="text-sm font-black text-white flex items-center gap-1.5">
                                <Sword size={14} className="text-emerald-400" />
                                {selectedZone.zone.name}
                                <span className="text-[11px] font-bold text-amber-300 bg-amber-950 px-2 py-0.5 rounded">
                                    Lv.{selectedZone.zone.levelRange[0]}~{selectedZone.zone.levelRange[1]}
                                </span>
                            </div>
                            <p className="text-xs text-slate-300 mt-2 bg-[#0c1324] px-3 py-2 rounded-lg border border-white/10 leading-relaxed">
                                {selectedZone.zone.description} (난이도: {selectedZone.zone.difficulty})
                            </p>
                        </div>
                        <button type="button" onClick={() => setSelectedZone(null)} className="text-slate-400 hover:text-white p-1">
                            <X size={16} />
                        </button>
                    </div>
                    <div className="flex gap-2 mt-3">
                        <button
                            type="button"
                            onClick={() => enterHuntZone(selectedZone)}
                            className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
                        >
                            🌿 이 사냥터 영역으로 입장
                        </button>
                        <button
                            type="button"
                            onClick={() => setSelectedZone(null)}
                            className="px-4 py-2.5 rounded-lg bg-[#16203a] hover:bg-slate-700 text-slate-200 text-xs font-bold"
                        >
                            닫기
                        </button>
                    </div>
                </div>
            )}

            {boardOpen && (
                <HuntBoard
                    entries={boardEntries}
                    level={character.level || 1}
                    currentId={activeZone?.zone.id}
                    onEnter={activeZone ? undefined : id => {
                        const z = zones.find(q => q.zone.id === id);
                        setBoardOpen(false);
                        if (z) enterHuntZone(z);
                    }}
                    onClose={() => setBoardOpen(false)}
                />
            )}

            {encounter.modal}
        </div>
    );
};

export default OutskirtsRpgCanvas;
