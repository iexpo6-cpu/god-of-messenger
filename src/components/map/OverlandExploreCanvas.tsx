import { installMarkIcons } from '../../services/markIcons';
import { mapRect, tiltMap } from '../../services/mapTilt';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, Enemy, Location } from '../../types';
import { WORLD_GEOGRAPHY } from '../../constants';
import { getSeasonFromDate } from '../../utils/canvasEventVisualizer';
import { isCanvasTouchMoveEnabled } from '../../utils/canvasTouchMove';
import { coverZoom, followCamera } from '../../utils/canvasFit';
import { findOverlandGroundUrl } from '../../services/illustratedAreaMaps';
import { drawPartyFollowers, PartyTrail, usePartyFollowers } from '../../utils/canvasPartyFollowers';
import { isNationAtWarWith, getNationRelation } from '../../services/cityAccessService';
import { requestOpenWarFront } from '../../utils/warFrontEvents';
import { generateWarEnemies } from '../../warbattlesystem';
import {
    getBuildingSpriteUrl,
    getCachedCityAssetImage,
    getInteriorPropSpriteUrl,
    getTerrainTileUrl,
    loadCityAssetImage,
    resolveCityCultureKey
} from '../../services/cityAssetManifest';
import {
    DIRECTION_ROW_MAP,
    drawFallbackChibiSprite,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    SpriteDirection
} from '../../services/rpgSpriteManifest';
import { getRegionalHuntStyle } from '../OutskirtsRpgCanvas';
import {
    generateBountyTargetEnemies,
    generateTravelAmbushEnemies
} from '../../services/travelEventsService';
import {
    computeOverlandRoute,
    getWalkMinutesBetweenCities,
    OVERLAND_NATION_EDGES,
    OverlandWaypoint
} from '../../services/travelCalculationService';
import { getNationRegionAndPos } from './StrategicMapCanvas';
import { UnifiedCanvasDpad } from '../UnifiedCanvasDpad';
import { useRandomEncounter } from '../useRandomEncounter';
import { drawEncounterNpc } from '../../utils/canvasEncounterNpc';
import { OVERLAND_HUNTING_SITE_TILE } from '../../utils/outskirtsEvents';
import { drawFieldMonsterSprite, getFieldMonsterSprite } from '../../services/fieldMonsterSprite';
import { drawFieldMonsterSheet, monsterScale } from '../../services/monsterSheets';
import { MONSTER_DETECT_RADIUS, drawMonsterAlertMark } from '../../utils/monsterChaseHelper';
import {
    getHuntBandsForLocation,
    getMonsterInfo,
    getMonsterPoolForBand,
    NATION_THEMES
} from '../../monsterfield';
import { ArrowLeft, Compass, Flame, ShoppingBag, Sparkles } from 'lucide-react';
import { isCanvasCovered } from '../../services/perfMode';

const CITY_TILE_SIZE = 48;

interface OverlandExploreCanvasProps {
    character: Character;
    region: string;
    nation: string;
    targetDestination?: Location | null;
    onArriveCity: (destination: Location, days: number, totalMinutes: number) => void;
    /** opts.advanceTime: 자유 탐험 국경 통과처럼 이 구간 도보 시간을 즉시 정산해야 할 때 */
    onStepWaypoint?: (waypoint: Location, days: number, totalMinutes: number, opts?: { advanceTime?: boolean }) => void;
    onApplyExploreDelta: (delta: {
        goldDelta?: number;
        expDelta?: number;
        hpPctDelta?: number;
        mpPctDelta?: number;
        reputationDelta?: number;
        markRescueDate?: string;
        companionId?: string;
        affectionDelta?: number;
        baseResourcesDelta?: { herbs?: number; manaStone?: number; iron?: number; stone?: number };
        minutesDelta?: number;
        activityName?: string;
        logMessage?: string;
    }) => void;
    onTriggerBattle: (enemies: Enemy[], logMsg: string) => void;
    /** 우연히 만난 인연과의 대화·결투 */
    onUpdateCharacter?: (newChar: Character, logMsg: string) => void;
    onEncounterBattle?: (enemy: Enemy | Enemy[], type: string, source: string) => void;
    onExitToAtlas: () => void;
    /** 도시 외곽 광장(성문·항구·공항 허브)으로 복귀 */
    onReturnToCityGate?: () => void;
    /** 현재 도시의 던전 입장 (야외 시설이라 도시 지도 대신 도보 탐험 필드에 배치) */
    onOpenDungeon?: () => void;
    /** 현재 도시의 야외 사냥터 입장 */
    onOpenHuntingGround?: (loc?: Location) => void;
    /** 필드의 항구·비행선 정류장·차원 포탈에서 탑승 → 목적지 선택. pos는 돌아올 때 설 자리(px) */
    onBoardTransport?: (kind: OverlandTransportKind, pos: { x: number; y: number }) => void;
    /** 탑승을 취소하고 필드로 돌아올 때 설 자리(px) */
    initialPlayerPos?: { x: number; y: number } | null;
}

export type OverlandTransportKind = 'ship' | 'airship' | 'portal';

/** 신계 차원 도약 포탈 이용 레벨 */
export const DIVINE_PORTAL_MIN_LEVEL = 500;

/** 필드 오른쪽 아래 바다(타일 기준). 이 칸부터 오른쪽·아래는 물이라 걸어 들어갈 수 없다 */
const SEA_C0 = 27;
const SEA_R0 = 17;

/** 탈것 정류장 — 범선은 바닷가 부두, 비행선은 착륙장, 신계 포탈은 서쪽 공터 */
const TRANSPORT_STATIONS: Array<{ kind: OverlandTransportKind; tx: number; ty: number; icon: string; color: string; name: string }> = [
    { kind: 'ship', tx: 25.6, ty: 15.8, icon: '⚓', color: '#38bdf8', name: '대형 범선 항구' },
    { kind: 'airship', tx: 19, ty: 14, icon: '🎈', color: '#facc15', name: '고속 비행선 정류장' },
    { kind: 'portal', tx: 8, ty: 9, icon: '🌌', color: '#e879f9', name: '신계 차원 도약 포탈' }
];

/** 도보 탐험 필드의 야외 시설(현재 도시 소속) — 현재 도시 포탈(16,10) 주변에 배치 */
type OverlandFieldSiteKind = 'dungeon' | 'hunting';
// 야외 사냥터·던전은 도시 외곽 캔버스(CityGateOutskirtsCanvas)로 이동됨
const FIELD_SITES: Array<{ kind: OverlandFieldSiteKind; tx: number; ty: number; icon: string; color: string; name: string }> = [];

/**
 * 필드 랜드마크 스프라이트. width는 화면에 그릴 폭(px), footY는 타일 중심 기준 스프라이트 바닥선 위치.
 * building이 있으면 도시 캔버스와 같은 문화권별 건물 PNG를, 없으면 interior_props 폴더의 key PNG를 쓴다.
 * 이미지가 없으면 기존 아이콘 그림으로 대신한다.
 */
const OVERLAND_LANDMARK_SPRITES: Record<
    OverlandFieldSiteKind | OverlandTransportKind,
    { key: string; width: number; footY: number; building?: 'hunting_field' | 'divine_dungeon' }
> = {
    hunting: { key: 'hunting_field', building: 'hunting_field', width: 104, footY: 22 },
    dungeon: { key: 'divine_dungeon', building: 'divine_dungeon', width: 100, footY: 22 },
    portal: { key: 'overland_station_portal', width: 86, footY: 24 },
    airship: { key: 'overland_station_airship', width: 120, footY: 22 },
    ship: { key: 'overland_station_port', width: 200, footY: 30 }
};

interface OverlandCityPortal {
    city: string;
    nation: string;
    region: string;
    tx: number;
    ty: number;
    isCurrent: boolean;
    isBorder?: boolean;
    durationText: string;
    days: number;
    totalMinutes: number;
}

interface OverlandGatherNode {
    id: string;
    kind: 'herb' | 'ore' | 'crystal' | 'camp';
    label: string;
    tx: number;
    ty: number;
    collected: boolean;
}

interface OverlandPropNode {
    key: string;
    tx: number;
    ty: number;
    w: number;
    h: number;
}

interface OverlandMonster {
    id: string;
    name: string;
    tierLabel: string;
    bandIndex: number;
    levelRange: [number, number];
    visualUrl?: string;
    px: number;
    py: number;
    homePx: number;
    homePy: number;
    targetPx: number | null;
    targetPy: number | null;
    dir: 'left' | 'right';
    wanderTimer: number;
    respawnTimer: number;
    isAlerted?: boolean;
}

interface BorderNotice {
    from: string;
    to: string;
    duration: string;
    nextDay: boolean;
    /** 교전 중인 적국 영토로 넘어감 */
    hostile?: boolean;
}

/** 적국 영토로 국경을 넘을 때 국경 수비대와 마주칠 확률 */
const WAR_FRONT_AMBUSH_CHANCE = 0.45;

const COLS = 34;
const ROWS = 22;

/** 우연히 만난 인연이 서 있는 길가 자리(px) */
const ENCOUNTER_POS = { x: 18.4 * CITY_TILE_SIZE, y: 8.2 * CITY_TILE_SIZE };

export const OverlandExploreCanvas: React.FC<OverlandExploreCanvasProps> = ({
    character,
    region: initialRegion,
    nation: initialNation,
    targetDestination,
    onArriveCity,
    onStepWaypoint,
    onApplyExploreDelta,
    onTriggerBattle,
    onUpdateCharacter,
    onEncounterBattle,
    onExitToAtlas,
    onReturnToCityGate,
    onOpenDungeon,
    onOpenHuntingGround,
    onBoardTransport,
    initialPlayerPos
}) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const monsterImgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const [viewport, setViewport] = useState({ w: 920, h: 540 });
    const [nearbyAction, setNearbyAction] = useState<{ label: string; kind: 'city' | 'gather' | 'merchant' | 'waypoint' } | null>(null);
    const [merchantOpen, setMerchantOpen] = useState(false);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    /** 국경 통과 안내 카드 — 자정 알림 등 일반 토스트에 덮이지 않도록 따로 띄운다 */
    const [borderNotice, setBorderNotice] = useState<BorderNotice | null>(null);
    const borderNoticeAtRef = useRef(0);
    const borderNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    // 지연 호출(전선 조우 전투)에서 최신 콜백·캐릭터를 쓰기 위한 ref
    const onTriggerBattleRef = useRef(onTriggerBattle);
    onTriggerBattleRef.current = onTriggerBattle;
    const showBorderNotice = (notice: BorderNotice) => {
        borderNoticeAtRef.current = Date.now();
        setBorderNotice(notice);
        if (borderNoticeTimerRef.current) clearTimeout(borderNoticeTimerRef.current);
        borderNoticeTimerRef.current = setTimeout(() => setBorderNotice(null), 4500);
    };
    useEffect(() => () => {
        if (borderNoticeTimerRef.current) clearTimeout(borderNoticeTimerRef.current);
    }, []);

    const routeWaypoints = useMemo<OverlandWaypoint[]>(() => {
        if (!targetDestination) return [];
        return computeOverlandRoute(
            { region: initialRegion, nation: initialNation, city: character.currentLocation?.city || initialNation },
            targetDestination
        );
    }, [initialRegion, initialNation, character.currentLocation?.city, targetDestination]);

    const [activeRegion, setActiveRegion] = useState<string>(() => {
        try {
            const raw = sessionStorage.getItem('shinryoku_overland_resume');
            const parsed = raw ? JSON.parse(raw) : null;
            if (parsed?.charId === character.id && parsed?.activeRegion) return parsed.activeRegion;
        } catch {}
        return initialRegion;
    });
    const [activeNation, setActiveNation] = useState<string>(() => {
        try {
            const raw = sessionStorage.getItem('shinryoku_overland_resume');
            const parsed = raw ? JSON.parse(raw) : null;
            if (parsed?.charId === character.id && parsed?.activeNation) return parsed.activeNation;
        } catch {}
        return initialNation;
    });
    const [hopIndex, setHopIndex] = useState<number>(() => {
        try {
            const raw = sessionStorage.getItem('shinryoku_overland_resume');
            const parsed = raw ? JSON.parse(raw) : null;
            if (parsed?.charId === character.id && typeof parsed?.hopIndex === 'number') return parsed.hopIndex;
        } catch {}
        return 0;
    });
    const region = activeRegion;
    const nation = activeNation;

    const postBattleGraceRef = useRef<boolean>((() => {
        try {
            const raw = sessionStorage.getItem('shinryoku_overland_resume');
            const parsed = raw ? JSON.parse(raw) : null;
            return Boolean(parsed?.charId === character.id && parsed?.postBattle);
        } catch {
            return false;
        }
    })());

    useEffect(() => {
        // One-shot consume: once OverlandExploreCanvas mounts back after combat, clear the resume token
        try {
            const raw = sessionStorage.getItem('shinryoku_overland_resume');
            if (raw) {
                const parsed = raw ? JSON.parse(raw) : null;
                if (parsed?.charId === character.id) {
                    sessionStorage.removeItem('shinryoku_overland_resume');
                    if (parsed?.postBattle) {
                        graceRef.current = Date.now() + 5000;
                        setToastMsg('🛡️ 전투 종료 후 5초간 몬스터 조우가 유예됩니다.');
                        const t = setTimeout(() => setToastMsg(prev => (prev?.includes('5초간 몬스터 조우') ? null : prev)), 4000);
                        return () => clearTimeout(t);
                    }
                }
            }
        } catch {}
    }, [character.id]);

    const prevOverlandDateRef = useRef<string | undefined>(character.currentDate);
    useEffect(() => {
        if (character.currentDate && prevOverlandDateRef.current && character.currentDate !== prevOverlandDateRef.current) {
            prevOverlandDateRef.current = character.currentDate;
            // 방금 국경을 넘어 날짜가 바뀐 경우엔 국경 통과 카드가 이미 알려주므로 자정 알림은 생략
            if (Date.now() - borderNoticeAtRef.current < 2000) {
                setBorderNotice(prev => (prev ? { ...prev, nextDay: true } : prev));
                return;
            }
            setToastMsg('🌙 자정이 지나 동료들과 야영하며 하루를 정리했습니다.');
            const t = setTimeout(() => setToastMsg(null), 3200);
            return () => clearTimeout(t);
        }
        prevOverlandDateRef.current = character.currentDate;
    }, [character.currentDate]);

    const nextWaypoint = useMemo<OverlandWaypoint | null>(() => {
        if (routeWaypoints.length === 0) return null;
        if (activeNation === targetDestination?.nation) return null;
        return routeWaypoints[hopIndex] || routeWaypoints[routeWaypoints.length - 1] || null;
    }, [routeWaypoints, activeNation, targetDestination?.nation, hopIndex]);

    const waypointPortalPos = useMemo(() => {
        if (!nextWaypoint) return { tx: 30.5, ty: 10.5, enterTx: 3.5, enterTy: 10.5, dirLabel: '동쪽' };
        const key = `${activeNation}->${nextWaypoint.nation}:${nextWaypoint.city}`;
        let h = 0;
        for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
        const side = h % 4;
        if (side === 0) return { tx: 30.5, ty: 10.5, enterTx: 3.5, enterTy: 10.5, dirLabel: '동쪽' };
        if (side === 1) return { tx: 2.5, ty: 10.5, enterTx: 29.5, enterTy: 10.5, dirLabel: '서쪽' };
        if (side === 2) return { tx: 16.5, ty: 2.5, enterTx: 16.5, enterTy: 18.5, dirLabel: '북쪽' };
        return { tx: 16.5, ty: 18.5, enterTx: 16.5, enterTy: 3.5, dirLabel: '남쪽' };
    }, [nextWaypoint, activeNation]);

    const curCity =
        activeNation === (character.currentLocation?.nation || initialNation)
            ? (character.currentLocation?.city || WORLD_GEOGRAPHY[region]?.[nation]?.capital || '서울')
            : (WORLD_GEOGRAPHY[region]?.[nation]?.capital || WORLD_GEOGRAPHY[region]?.[nation]?.cities?.[0] || nation);
    const initialOriginRef = useRef<Location>(
        character.currentLocation || { region: initialRegion, nation: initialNation, city: curCity }
    );
    const cultureKey = useMemo(() => resolveCityCultureKey(region, nation, curCity), [region, nation, curCity]);
    const getLandmarkUrl = useCallback(
        (kind: OverlandFieldSiteKind | OverlandTransportKind) => {
            const spec = OVERLAND_LANDMARK_SPRITES[kind];
            return spec.building ? getBuildingSpriteUrl(cultureKey, spec.building) : getInteriorPropSpriteUrl(spec.key);
        },
        [cultureKey]
    );
    const huntStyle = useMemo(() => getRegionalHuntStyle(region, nation), [region, nation]);
    // 바닥 그림 (없으면 기존 타일 바닥)
    const groundPicUrl = useMemo(() => findOverlandGroundUrl(cultureKey), [cultureKey]);
    const spriteInfo = useMemo(
        () => resolveEntityRpgSprite(character as any, region, nation),
        [character, region, nation]
    );
    const playerSpriteUrl = spriteInfo.url;
    const partyFollowers = usePartyFollowers(character.companions, region, nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());

    // Preload tiles, props, and player RPG spritesheet
    useEffect(() => {
        loadRpgSpriteImage(playerSpriteUrl);
        if (groundPicUrl) loadCityAssetImage(groundPicUrl);
        loadCityAssetImage(getTerrainTileUrl(cultureKey, 'ground'));
        loadCityAssetImage(getTerrainTileUrl(cultureKey, 'road'));
        loadCityAssetImage(getTerrainTileUrl(cultureKey, 'wall'));
        loadCityAssetImage(getInteriorPropSpriteUrl(huntStyle.tileKey));
        loadCityAssetImage(getInteriorPropSpriteUrl('hunt_tile_trail'));
        loadCityAssetImage(getInteriorPropSpriteUrl('hunt_prop_tree'));
        loadCityAssetImage(getInteriorPropSpriteUrl('hunt_prop_rock'));
        loadCityAssetImage(getInteriorPropSpriteUrl('hunt_prop_camp'));
        loadCityAssetImage(getInteriorPropSpriteUrl('hunt_prop_spirit_tree'));
        loadCityAssetImage(getInteriorPropSpriteUrl('hunt_prop_obsidian'));
        loadCityAssetImage(getInteriorPropSpriteUrl('hunt_prop_ruin_pillar'));
        loadCityAssetImage(getInteriorPropSpriteUrl('hunt_prop_rift_stone'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_npc_merchant'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_npc_rescue'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_npc_bounty'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_obj_herb'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_obj_spirit_herb'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_obj_ore'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_obj_crystal'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_city_gate'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_station_portal'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_obj_camp'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_obj_wagon'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_obj_bounty_board'));
        loadCityAssetImage(getInteriorPropSpriteUrl('overland_obj_portal'));
        (Object.keys(OVERLAND_LANDMARK_SPRITES) as Array<keyof typeof OVERLAND_LANDMARK_SPRITES>).forEach(k => loadCityAssetImage(getLandmarkUrl(k)));
    }, [playerSpriteUrl, cultureKey, huntStyle.tileKey, getLandmarkUrl]);

    // Build city portals from WORLD_GEOGRAPHY[region][nation].cities + nearby nations in the region
    const cityPortals = useMemo<OverlandCityPortal[]>(() => {
        const nationData = WORLD_GEOGRAPHY[region]?.[nation];
        const rawCities: string[] = Array.isArray(nationData?.cities) ? nationData.cities : [];
        const sortedCities = [...rawCities].sort((a, b) => (a === curCity ? -1 : b === curCity ? 1 : 0));

        const slots = [
            { tx: 16, ty: 10 }, // Current city hub center-south
            { tx: 6, ty: 5 },
            { tx: 27, ty: 5 },
            { tx: 5, ty: 12 },
            { tx: 28, ty: 12 },
            { tx: 7, ty: 18 },
            { tx: 23.5, ty: 18.5 }, // 오른쪽 아래는 바다·부두라 안쪽으로
            { tx: 16, ty: 3 }
        ];

        const portals: OverlandCityPortal[] = sortedCities.slice(0, slots.length - 1).map((cName, idx) => {
            const dest: Location = { region, nation, city: cName };
            const walkInfo = getWalkMinutesBetweenCities(initialOriginRef.current, dest, character);
            return {
                city: cName,
                nation,
                region,
                tx: slots[idx].tx,
                ty: slots[idx].ty,
                isCurrent: cName === curCity && nation === initialOriginRef.current.nation,
                durationText: walkInfo.durationText,
                days: walkInfo.days,
                totalMinutes: walkInfo.totalMinutes
            };
        });

        // Add 1 neighboring nation border gate if space remains (목적지 안내 모드 전용 — 자유 탐험은 사방 국경 관문 사용)
        const regionNations = Object.keys(WORLD_GEOGRAPHY[region] || {}).filter(n => n !== nation);
        if (targetDestination && regionNations.length > 0 && portals.length < slots.length) {
            const nextNation = regionNations[0];
            const cap = WORLD_GEOGRAPHY[region][nextNation]?.capital || WORLD_GEOGRAPHY[region][nextNation]?.cities?.[0];
            if (cap) {
                const dest: Location = { region, nation: nextNation, city: cap };
                const walkInfo = getWalkMinutesBetweenCities(character.currentLocation, dest, character);
                const slot = slots[portals.length];
                portals.push({
                    city: cap,
                    nation: nextNation,
                    region,
                    tx: slot.tx,
                    ty: slot.ty,
                    isCurrent: false,
                    isBorder: true,
                    durationText: walkInfo.durationText,
                    days: walkInfo.days,
                    totalMinutes: walkInfo.totalMinutes
                });
            }
        }
        return portals;
    }, [region, nation, curCity, character, targetDestination]);

    // 자유 도보 탐험(목적지 없음): 인접 국가마다 실제 방향 쪽 가장자리에 국경 관문을 둔다.
    const borderGates = useMemo(() => {
        if (targetDestination) return [] as Array<OverlandWaypoint & { tx: number; ty: number; enterTx: number; enterTy: number; isWar: boolean }>;
        const neighbors = (OVERLAND_NATION_EDGES[nation] || []).filter(n => {
            const reg = getNationRegionAndPos(n).region;
            return Boolean(WORLD_GEOGRAPHY[reg]?.[n]);
        });
        const here = getNationRegionAndPos(nation);
        const sideSlots: Record<'E' | 'W' | 'N' | 'S', number[]> = {
            // 동쪽·남쪽 끝 오른쪽 아래는 바다라 관문을 두지 않는다
            E: [10.5, 5.5, 15.5, 3.5, 13],
            W: [10.5, 5.5, 15.5, 3.5, 18.5],
            N: [16.5, 10.5, 22.5, 5.5, 27.5],
            S: [16.5, 10.5, 22.5, 5.5, 13.5]
        };
        const used: Record<'E' | 'W' | 'N' | 'S', number> = { E: 0, W: 0, N: 0, S: 0 };
        const order: Array<'E' | 'W' | 'N' | 'S'> = ['E', 'W', 'N', 'S'];
        return neighbors.map(n => {
            const there = getNationRegionAndPos(n);
            const dx = there.x - here.x;
            const dy = there.y - here.y;
            let side: 'E' | 'W' | 'N' | 'S' = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'E' : 'W') : dy >= 0 ? 'S' : 'N';
            // 한쪽 변이 꽉 차면 남은 변으로
            if (used[side] >= sideSlots[side].length) side = order.find(s => used[s] < sideSlots[s].length) || side;
            const along = sideSlots[side][used[side] % sideSlots[side].length];
            used[side] += 1;
            const geo = WORLD_GEOGRAPHY[there.region]?.[n];
            const city = geo?.capital || geo?.cities?.[0] || n;
            const pos =
                side === 'E'
                    ? { tx: COLS - 2.5, ty: along, enterTx: 5, enterTy: along }
                    : side === 'W'
                        ? { tx: 2.5, ty: along, enterTx: COLS - 5, enterTy: along }
                        : side === 'N'
                            ? { tx: along, ty: 2.5, enterTx: along, enterTy: ROWS - 5 }
                            : { tx: along, ty: ROWS - 2.5, enterTx: along, enterTy: 5 };
            // 도착 지점은 되돌아가는 관문과 겹치지 않게 가장자리에서 조금 안쪽
            // isWar: 우리와 교전 중인 나라로 가는 관문 → 전선 관문으로 표시
            return { region: there.region, nation: n, city, ...pos, isWar: isNationAtWarWith(character, n) };
        });
    }, [targetDestination, nation, character.militaryData?.diplomacy]);

    /** 전선 관문 옆 아군 전선 진지 — 관문에서 필드 안쪽으로 조금 들어온 자리 */
    const warCamps = useMemo(
        () =>
            borderGates
                .filter(g => g.isWar)
                .map(g => {
                    const cx = COLS / 2;
                    const cy = ROWS / 2;
                    const dx = cx - g.tx;
                    const dy = cy - g.ty;
                    const len = Math.hypot(dx, dy) || 1;
                    // 안쪽으로 2.6칸 + 길을 막지 않게 옆으로 1.6칸
                    return {
                        nation: g.nation,
                        tx: g.tx + (dx / len) * 2.6 + (-dy / len) * 1.6,
                        ty: g.ty + (dy / len) * 2.6 + (dx / len) * 1.6
                    };
                }),
        [borderGates]
    );

    const fieldProps = useMemo<OverlandPropNode[]>(() => {
        const tk = huntStyle.treeKind;
        const rk = huntStyle.rockKind;
        const treeKey = tk === 'rift' ? 'hunt_prop_obsidian' : tk === 'pillar' ? 'hunt_prop_ruin_pillar' : 'hunt_prop_tree';
        const spiritKey = tk === 'rift' ? 'hunt_prop_rift_stone' : 'hunt_prop_spirit_tree';
        const rockKey = rk === 'pillar' ? 'hunt_prop_ruin_pillar' : 'hunt_prop_rock';
        return [
            { key: 'hunt_prop_camp', tx: 14, ty: 10, w: 2, h: 2 },
            { key: spiritKey, tx: 11, ty: 4, w: 2, h: 2 },
            { key: spiritKey, tx: 21, ty: 4, w: 2, h: 2 },
            { key: treeKey, tx: 2, ty: 2, w: 2, h: 2 },
            { key: treeKey, tx: 30, ty: 2, w: 2, h: 2 },
            { key: treeKey, tx: 2, ty: 18, w: 2, h: 2 },
            { key: rockKey, tx: 9, ty: 14, w: 1.6, h: 1.6 },
            { key: rockKey, tx: 23, ty: 14, w: 1.6, h: 1.6 },
            { key: treeKey, tx: 12, ty: 17, w: 2, h: 2 },
            { key: treeKey, tx: 20, ty: 17, w: 2, h: 2 }
        ];
    }, [huntStyle]);

    const gatherNodesRef = useRef<OverlandGatherNode[]>([
        { id: 'camp_center', kind: 'camp', label: '여로의 모닥불 야영지', tx: 14.5, ty: 11.2, collected: false },
        { id: 'herb_1', kind: 'herb', label: '야생 약초 군락', tx: 10, ty: 7, collected: false },
        { id: 'ore_1', kind: 'ore', label: '노천 철광맥', tx: 23, ty: 7, collected: false },
        { id: 'crystal_1', kind: 'crystal', label: '마력석 노두', tx: 11, ty: 15, collected: false },
        { id: 'herb_2', kind: 'herb', label: '희귀 영초', tx: 22, ty: 15, collected: false }
    ]);

    const rescueNpcRef = useRef({ tx: 12.5, ty: 8.5, rescued: false });
    const bountyNpcRef = useRef({ tx: 22.5, ty: 11.5, defeated: false });

    // 조난자와 현상수배범은 늘 있지 않고 날짜·나라별로 가끔 나타난다 (같은 날에는 결과가 같다)
    const eventKey = `${character.currentDate || '2026-01-01'}|${activeNation}`;
    const rollEvent = (salt: string) => {
        let h = 2166136261;
        for (const ch of `${salt}|${eventKey}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
        return (h >>> 0) % 100;
    };
    const rescueToday = rollEvent('rescue') < 20;
    // 한 번 쫓아간 수배범은 그날 다시 나타나지 않는다
    const bountyToday = rollEvent('bounty') < 12 && sessionStorage.getItem(`shinryoku_bounty_done|${eventKey}`) !== '1';

    const merchantPos = useMemo(() => ({ tx: 18.2, ty: 11.2, name: '유랑 상단장' }), []);

    // 야외 사냥터는 현재 탐험 중인 지역/도시 기준으로 항상 표시하고, 던전은 현재 위치 도시 기준으로 표시
    const fieldSites = useMemo(() => {
        const loc = character.currentLocation;
        const isAtCurrentCity = Boolean(loc && loc.nation === nation && loc.city === curCity);
        return FIELD_SITES.filter(s => {
            if (s.kind === 'hunting') return Boolean(onOpenHuntingGround);
            return isAtCurrentCity && Boolean(onOpenDungeon);
        }).map(s => ({
            ...s,
            label: `${curCity} ${s.name}`
        }));
    }, [character.currentLocation, nation, curCity, onOpenDungeon, onOpenHuntingGround]);

    // 고속 비행선·대형 범선 항구·신계 포탈은 도시 외곽 광장(CityGateOutskirtsCanvas)으로 분리됨
    const transportStations = useMemo(() => ([] as typeof TRANSPORT_STATIONS), []);

    const monstersRef = useRef<OverlandMonster[]>([]);
    useEffect(() => {
        const theme = NATION_THEMES[curCity] || NATION_THEMES[nation] || NATION_THEMES['default'];
        const tiers: Array<{ key: 'beginner' | 'intermediate' | 'advanced' | 'elite'; label: string }> = [
            { key: 'beginner', label: '초보' },
            { key: 'intermediate', label: '중급' },
            { key: 'advanced', label: '상급' },
            { key: 'elite', label: '정예' }
        ];
        const slots = [
            { tx: 9, ty: 5 },
            { tx: 23, ty: 5 },
            { tx: 9, ty: 12 }, // (8,9)는 신계 차원 도약 포탈 자리
            { tx: 25, ty: 9 },
            { tx: 8, ty: 15 },
            { tx: 25, ty: 15 },
            { tx: 13, ty: 18 },
            { tx: 20, ty: 18 },
            { tx: 4, ty: 8 },
            { tx: 29, ty: 8 },
            { tx: 12, ty: 3 },
            { tx: 21, ty: 3 },
            { tx: 4, ty: 15 },
            { tx: 29, ty: 15 },
            { tx: 16, ty: 15 },
            { tx: 18, ty: 6 }
        ];

        const bands = getHuntBandsForLocation(nation, region, curCity);
        monstersRef.current = slots.map((s, idx) => {
            const bandIdx = bands.length > 0 ? idx % bands.length : 0;
            const band = bands[bandIdx];
            const pool = band
                ? getMonsterPoolForBand(theme, band.id)
                : theme.monsters?.['beginner'] || ['야생 마물'];
            const raw = pool[Math.floor(Math.random() * pool.length)];
            const info = getMonsterInfo(raw);
            if (info.visualUrl && !monsterImgCacheRef.current.has(info.visualUrl)) {
                const img = new Image();
                img.src = info.visualUrl;
                monsterImgCacheRef.current.set(info.visualUrl, img);
            }
            const px = (s.tx + 0.5) * CITY_TILE_SIZE;
            const py = (s.ty + 0.5) * CITY_TILE_SIZE;
            return {
                id: `over_mob_${idx}`,
                name: info.name,
                tierLabel: band ? band.name : tiers[idx % tiers.length].label,
                bandIndex: bandIdx,
                levelRange: band ? band.levelRange : [1, 10],
                visualUrl: info.visualUrl,
                px,
                py,
                homePx: px,
                homePy: py,
                targetPx: null,
                targetPy: null,
                dir: idx % 2 === 0 ? 'left' : 'right',
                wanderTimer: 1 + Math.random() * 2,
                respawnTimer: 0
            };
        });
    }, [curCity, nation]);

    const startCityPortal = cityPortals.find(p => p.isCurrent) || cityPortals[0];
    const playerRef = useRef((() => {
        try {
            const raw = sessionStorage.getItem('shinryoku_overland_resume');
            const parsed = raw ? JSON.parse(raw) : null;
            if (
                parsed?.charId === character.id &&
                parsed?.activeNation === activeNation &&
                typeof parsed?.playerX === 'number' &&
                typeof parsed?.playerY === 'number'
            ) {
                return {
                    x: parsed.playerX as number,
                    y: parsed.playerY as number,
                    dir: (parsed.playerDir as SpriteDirection) || 'down',
                    frame: 1,
                    animTimer: 0,
                    targetX: null as number | null,
                    targetY: null as number | null
                };
            }
        } catch {}
        if (initialPlayerPos) {
            return {
                x: initialPlayerPos.x,
                y: initialPlayerPos.y,
                dir: 'down' as SpriteDirection,
                frame: 1,
                animTimer: 0,
                targetX: null as number | null,
                targetY: null as number | null
            };
        }
        return {
            x: ((startCityPortal?.tx ?? 16) + 0.5) * CITY_TILE_SIZE,
            y: ((startCityPortal?.ty ?? 10) + 1.2) * CITY_TILE_SIZE,
            dir: 'down' as SpriteDirection,
            frame: 1,
            animTimer: 0,
            targetX: null as number | null,
            targetY: null as number | null
        };
    })());
    const keysRef = useRef<Set<string>>(new Set());
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const cameraRef = useRef({ x: 0, y: 0, zoom: 1 });
    const graceRef = useRef<number>(Date.now() + (postBattleGraceRef.current ? 5000 : 1200));

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const update = () => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
                setViewport({ w: Math.floor(r.width), h: Math.floor(r.height) });
            }
        };
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // 우연한 만남: 같은 나라에 사는 지인이 길가에 서 있는 날이 있다
    const encounter = useRandomEncounter({
        character,
        place: 'overland',
        region,
        nation,
        city: curCity,
        onUpdateCharacter,
        onBattle: onEncounterBattle
            ? (enemy, type, source) => {
                  const p = playerRef.current;
                  try {
                      sessionStorage.setItem(
                          'shinryoku_overland_resume',
                          JSON.stringify({
                              charId: character.id,
                              savedLocationKey: `${character.currentLocation?.nation}|${character.currentLocation?.city}`,
                              activeRegion,
                              activeNation,
                              hopIndex,
                              targetDestination: targetDestination || null,
                              playerX: p.x,
                              playerY: p.y,
                              playerDir: p.dir,
                              postBattle: true
                          })
                      );
                  } catch {}
                  onEncounterBattle(enemy, type, source);
              }
            : undefined
    });
    const { npc: encounterNpc, spriteUrl: encounterSprite, open: openEncounter, openRef: encounterOpenRef } = encounter;
    const encounterName = encounterNpc?.name || '';
    useEffect(() => {
        if (encounterSprite) loadRpgSpriteImage(encounterSprite);
    }, [encounterSprite]);
    const isNearEncounter = (p: { x: number; y: number }) =>
        Boolean(encounterName) && Math.hypot(ENCOUNTER_POS.x - p.x, ENCOUNTER_POS.y - p.y) <= CITY_TILE_SIZE * 1.5;

    const showToast = (msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(prev => (prev === msg ? null : prev)), 2600);
    };

    const handleInteract = useCallback(() => {
        if (encounterOpenRef.current) return;
        const p = playerRef.current;
        if (isNearEncounter(p)) {
            openEncounter();
            return;
        }
        // 0. Check Next Waypoint Portal (multi-hop overland route)
        if (nextWaypoint) {
            const wx = waypointPortalPos.tx * CITY_TILE_SIZE;
            const wy = waypointPortalPos.ty * CITY_TILE_SIZE;
            if (Math.hypot(wx - p.x, wy - p.y) <= CITY_TILE_SIZE * 1.7) {
                const walkInfo = getWalkMinutesBetweenCities(
                    { region, nation, city: curCity },
                    { region: nextWaypoint.region, nation: nextWaypoint.nation, city: nextWaypoint.city },
                    character
                );
                onStepWaypoint?.(
                    { region: nextWaypoint.region, nation: nextWaypoint.nation, city: nextWaypoint.city },
                    walkInfo.days,
                    walkInfo.totalMinutes
                );
                setActiveRegion(nextWaypoint.region);
                setActiveNation(nextWaypoint.nation);
                setHopIndex(idx => idx + 1);
                playerRef.current.x = waypointPortalPos.enterTx * CITY_TILE_SIZE;
                playerRef.current.y = waypointPortalPos.enterTy * CITY_TILE_SIZE;
                playerRef.current.targetX = null;
                playerRef.current.targetY = null;
                graceRef.current = Date.now() + 1400;
                showToast(`🧭 ${nextWaypoint.nation} (${nextWaypoint.city} 방면) 진입! (${walkInfo.durationText} 경과)`);
                return;
            }
        }
        // 0-0. 아군 전선 진지 → 전선 상황실
        for (const wc of warCamps) {
            if (Math.hypot(wc.tx * CITY_TILE_SIZE - p.x, wc.ty * CITY_TILE_SIZE - p.y) <= CITY_TILE_SIZE * 1.6) {
                requestOpenWarFront({ nation: wc.nation, view: 'frontline' });
                return;
            }
        }
        // 0-1. 자유 탐험 국경 관문 → 인접 국가 필드로 넘어감
        for (const g of borderGates) {
            if (Math.hypot(g.tx * CITY_TILE_SIZE - p.x, g.ty * CITY_TILE_SIZE - p.y) <= CITY_TILE_SIZE * 1.7) {
                const walkInfo = getWalkMinutesBetweenCities(
                    { region, nation, city: curCity },
                    { region: g.region, nation: g.nation, city: g.city },
                    character
                );
                const crossed: Location = { region: g.region, nation: g.nation, city: g.city };
                onStepWaypoint?.(crossed, walkInfo.days, walkInfo.totalMinutes, { advanceTime: true });
                // 국경 통과 시점에 도보 시간을 이미 정산했으므로, 이후 도시 포탈 소요 시간은 새 국가 수도 기준으로 계산
                initialOriginRef.current = crossed;
                setActiveRegion(g.region);
                setActiveNation(g.nation);
                playerRef.current.x = g.enterTx * CITY_TILE_SIZE;
                playerRef.current.y = g.enterTy * CITY_TILE_SIZE;
                playerRef.current.targetX = null;
                playerRef.current.targetY = null;
                graceRef.current = Date.now() + 1400;
                showBorderNotice({ from: nation, to: g.nation, duration: walkInfo.durationText, nextDay: false, hostile: g.isWar });
                if (g.isWar && Math.random() < WAR_FRONT_AMBUSH_CHANCE) {
                    // 적국 영토로 넘어가면 국경 수비대와 마주칠 수 있다. 국경 통과(시간 경과) 반영 뒤 전투를 건다
                    const occ = getNationRelation(character, g.nation)?.occupation || 0;
                    const enemies = generateWarEnemies(g.nation, character.level || 1, false, occ);
                    window.setTimeout(() => {
                        onTriggerBattleRef.current(enemies, `[전선 조우] ${g.nation} 국경 수비대가 앞을 가로막았습니다!`);
                    }, 900);
                }
                return;
            }
        }
        for (const st of transportStations) {
            if (Math.hypot((st.tx + 0.5) * CITY_TILE_SIZE - p.x, (st.ty + 0.5) * CITY_TILE_SIZE - p.y) <= CITY_TILE_SIZE * 1.55) {
                if (st.kind === 'portal' && (character.level || 0) < DIVINE_PORTAL_MIN_LEVEL) {
                    showToast(`🔒 신계 차원 도약 포탈은 Lv.${DIVINE_PORTAL_MIN_LEVEL} 이상만 이용할 수 있습니다. (현재 Lv.${character.level || 0})`);
                    return;
                }
                onBoardTransport?.(st.kind, { x: p.x, y: p.y });
                return;
            }
        }
        for (const fs of fieldSites) {
            if (Math.hypot((fs.tx + 0.5) * CITY_TILE_SIZE - p.x, (fs.ty + 0.5) * CITY_TILE_SIZE - p.y) <= CITY_TILE_SIZE * 1.55) {
                if (fs.kind === 'dungeon') onOpenDungeon?.();
                else onOpenHuntingGround?.({ region, nation, city: curCity });
                return;
            }
        }
        for (const cp of cityPortals) {
            const cx = (cp.tx + 0.5) * CITY_TILE_SIZE;
            const cy = (cp.ty + 0.5) * CITY_TILE_SIZE;
            if (Math.hypot(cx - p.x, cy - p.y) <= CITY_TILE_SIZE * 1.55) {
                onArriveCity(
                    { region: cp.region, nation: cp.nation, city: cp.city },
                    cp.days,
                    cp.totalMinutes
                );
                return;
            }
        }
        const mx = (merchantPos.tx + 0.5) * CITY_TILE_SIZE;
        const my = (merchantPos.ty + 0.5) * CITY_TILE_SIZE;
        if (Math.hypot(mx - p.x, my - p.y) <= CITY_TILE_SIZE * 1.6) {
            setMerchantOpen(true);
            return;
        }
        // 2-1. Check Stranded Traveler (Rescue - 1/day limit, +2 reputation)
        const todayDate = character.currentDate || '2026-01-01';
        if (rescueToday && !rescueNpcRef.current.rescued && character.lastTravelRescueDate !== todayDate) {
            const rx = (rescueNpcRef.current.tx + 0.5) * CITY_TILE_SIZE;
            const ry = (rescueNpcRef.current.ty + 0.5) * CITY_TILE_SIZE;
            if (Math.hypot(rx - p.x, ry - p.y) <= CITY_TILE_SIZE * 1.55) {
                rescueNpcRef.current.rescued = true;
                const rescueGold = 350 + character.level * 40;
                onApplyExploreDelta({
                    goldDelta: rescueGold,
                    reputationDelta: 2,
                    markRescueDate: todayDate,
                    expDelta: 30 + character.level * 10,
                    logMessage: `[도보 구조] 조난당한 여행자를 도와주어 명성 +2, ${rescueGold.toLocaleString()}G를 획득했습니다.`
                });
                showToast(`🆘 조난자 구조 완료! (+${rescueGold.toLocaleString()}G · 명성 +2)`);
                return;
            }
        }
        // 2-2. Check Bounty Target
        if (bountyToday && !bountyNpcRef.current.defeated) {
            const bx = (bountyNpcRef.current.tx + 0.5) * CITY_TILE_SIZE;
            const by = (bountyNpcRef.current.ty + 0.5) * CITY_TILE_SIZE;
            if (Math.hypot(bx - p.x, by - p.y) <= CITY_TILE_SIZE * 1.55) {
                bountyNpcRef.current.defeated = true;
                sessionStorage.setItem(`shinryoku_bounty_done|${eventKey}`, '1');
                try {
                    sessionStorage.setItem(
                        'shinryoku_overland_resume',
                        JSON.stringify({
                            charId: character.id,
                            savedLocationKey: `${character.currentLocation?.nation}|${character.currentLocation?.city}`,
                            activeRegion,
                            activeNation,
                            hopIndex,
                            targetDestination: targetDestination || null,
                            playerX: p.x,
                            playerY: p.y,
                            playerDir: p.dir,
                            postBattle: true
                        })
                    );
                } catch {}
                const enemies = generateBountyTargetEnemies({ region, nation, city: curCity }, character);
                onTriggerBattle(enemies, `[도보 수배] ${nation} 외곽에 숨어있던 현상수배범을 추적해 전투에 돌입합니다!`);
                return;
            }
        }
        for (const gn of gatherNodesRef.current) {
            const gx = (gn.tx + 0.5) * CITY_TILE_SIZE;
            const gy = (gn.ty + 0.5) * CITY_TILE_SIZE;
            if (Math.hypot(gx - p.x, gy - p.y) <= CITY_TILE_SIZE * 1.55) {
                if (gn.kind === 'camp') {
                    const comps = character.companions || [];
                    const comp = comps.length > 0 ? comps[Math.floor(Math.random() * comps.length)] : null;
                    onApplyExploreDelta({
                        hpPctDelta: 40,
                        mpPctDelta: 40,
                        minutesDelta: 240,
                        activityName: '모닥불 야영 휴식',
                        companionId: comp?.id,
                        affectionDelta: comp ? 2 : undefined,
                        logMessage: comp
                            ? `[도보 야영] 모닥불 휴식 중 ${comp.name}와(과) 대화를 나누어 HP/MP +40%, ${comp.name} 친밀도 +2! (4시간 경과)`
                            : '[도보 탐험] 여로의 모닥불에서 휴식을 취해 체력과 마력을 회복했습니다. (4시간 경과)'
                    });
                    showToast(comp ? `🔥 야영 휴식 (HP/MP +40% · ${comp.name} 친밀도 +2 · 4시간 경과)` : '🔥 야영지에서 체력/마력 +40% 회복! (4시간 경과)');
                } else if (!gn.collected) {
                    gn.collected = true;
                    if (!character.base) {
                        showToast(`⚠️ ${gn.label}: 기지가 없어 자원을 보관할 수 없습니다.`);
                        return;
                    }
                    if (gn.kind === 'herb') {
                        const qty = gn.id === 'herb_2' ? 5 : 3;
                        onApplyExploreDelta({
                            baseResourcesDelta: { herbs: qty },
                            logMessage: `[도보 채집] ${gn.label}에서 기지 자원 약초 +${qty}개를 수집했습니다.`
                        });
                        showToast(`🌿 ${gn.label} 수집 (기지 약초 +${qty})`);
                    } else if (gn.kind === 'crystal') {
                        const qty = 3;
                        onApplyExploreDelta({
                            baseResourcesDelta: { manaStone: qty },
                            logMessage: `[도보 채집] ${gn.label}에서 기지 자원 마석 +${qty}개를 수집했습니다.`
                        });
                        showToast(`💎 ${gn.label} 수집 (기지 마석 +${qty})`);
                    } else if (gn.kind === 'ore') {
                        onApplyExploreDelta({
                            baseResourcesDelta: { iron: 3, stone: 2 },
                            logMessage: `[도보 채집] ${gn.label}에서 기지 자원 철광석 +3, 석재 +2개를 수집했습니다.`
                        });
                        showToast(`🪨 ${gn.label} 수집 (기지 철광석 +3 · 석재 +2)`);
                    }
                }
                return;
            }
        }
    }, [cityPortals, borderGates, warCamps, fieldSites, transportStations, onBoardTransport, onOpenDungeon, onOpenHuntingGround, merchantPos, onArriveCity, onStepWaypoint, onApplyExploreDelta, character, region, nation, curCity, encounterName, openEncounter]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (encounterOpenRef.current) return;
            const k = e.key.toLowerCase();
            if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
                keysRef.current.add(k);
            } else if (k === ' ' || k === 'enter' || k === 'e') {
                e.preventDefault();
                handleInteract();
            }
        };
        const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
        };
    }, [handleInteract]);

    useEffect(() => {
        let rafId = 0;
        let last = performance.now();
        let uiTick = 0;

        const loop = (now: number) => {
            // 창에 완전히 가려진 동안은 다시 그리지 않는다
            if (isCanvasCovered(canvasRef.current)) {
                last = now;
                rafId = requestAnimationFrame(loop);
                return;
            }
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const p = playerRef.current;
            if (encounterOpenRef.current) {
                // 이야기하는 동안에는 걷지 않고, 마물도 덤벼들지 않는다
                keysRef.current.clear();
                p.targetX = null;
                p.targetY = null;
                graceRef.current = Math.max(graceRef.current, Date.now() + 1500);
            }

            let vx = 0;
            let vy = 0;
            const keys = keysRef.current;
            if (keys.has('arrowleft') || keys.has('a')) vx -= 1;
            if (keys.has('arrowright') || keys.has('d')) vx += 1;
            if (keys.has('arrowup') || keys.has('w')) vy -= 1;
            if (keys.has('arrowdown') || keys.has('s')) vy += 1;
            if (dpadVectorRef.current.vx !== 0 || dpadVectorRef.current.vy !== 0) {
                vx = dpadVectorRef.current.vx;
                vy = dpadVectorRef.current.vy;
            }
({ vx, vy } = dashInput(vx, vy, p.targetX !== null));
blinkJump(p, vx, vy, (x, y) => x < CITY_TILE_SIZE * 1.2 || y < CITY_TILE_SIZE * 1.2 || x > (COLS - 1.2) * CITY_TILE_SIZE || y > (ROWS - 1.2) * CITY_TILE_SIZE
    || (x > SEA_C0 * CITY_TILE_SIZE - 10 && y > SEA_R0 * CITY_TILE_SIZE - 4));

            const prevX = p.x;
            const prevY = p.y;
            let moving = false;
            if (vx !== 0 || vy !== 0) {
                p.targetX = null;
                p.targetY = null;
                const len = Math.hypot(vx, vy);
                p.x += (vx / len) * 190 * dashBoost() * dt;
                p.y += (vy / len) * 190 * dashBoost() * dt;
                moving = true;
                if (Math.abs(vx) >= Math.abs(vy)) p.dir = vx < 0 ? 'left' : 'right';
                else p.dir = vy < 0 ? 'up' : 'down';
            } else if (p.targetX !== null && p.targetY !== null) {
                const dx = p.targetX - p.x;
                const dy = p.targetY - p.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 6) {
                    p.targetX = null;
                    p.targetY = null;
                } else {
                    p.x += (dx / dist) * 190 * dashBoost() * dt;
                    p.y += (dy / dist) * 190 * dashBoost() * dt;
                    moving = true;
                    if (Math.abs(dx) >= Math.abs(dy)) p.dir = dx < 0 ? 'left' : 'right';
                    else p.dir = dy < 0 ? 'up' : 'down';
                }
            }

            if (moving) {
                p.animTimer += dt;
                if (p.animTimer >= 0.14) {
                    p.animTimer = 0;
                    p.frame = (p.frame + 1) % 3;
                }
            } else {
                p.frame = 1;
            }

            p.x = Math.max(CITY_TILE_SIZE * 1.2, Math.min((COLS - 1.2) * CITY_TILE_SIZE, p.x));
            p.y = Math.max(CITY_TILE_SIZE * 1.2, Math.min((ROWS - 1.2) * CITY_TILE_SIZE, p.y));

            // 바다에는 들어갈 수 없음 — 막힌 축만 되돌려 해안선을 따라 미끄러지게 한다
            const inSea = (x: number, y: number) => x > SEA_C0 * CITY_TILE_SIZE - 10 && y > SEA_R0 * CITY_TILE_SIZE - 4;
            if (inSea(p.x, p.y)) {
                if (!inSea(prevX, p.y)) p.x = prevX;
                else if (!inSea(p.x, prevY)) p.y = prevY;
                else {
                    p.x = prevX;
                    p.y = prevY;
                }
                if (inSea(p.x, p.y)) {
                    p.x = Math.min(p.x, SEA_C0 * CITY_TILE_SIZE - 12);
                }
                p.targetX = null;
                p.targetY = null;
            }

            for (const m of monstersRef.current) {
                if (m.respawnTimer > 0) {
                    m.respawnTimer = Math.max(0, m.respawnTimer - dt);
                    m.isAlerted = false;
                    continue;
                }
                const distToPlayer = Math.hypot(m.px - p.x, m.py - p.y);
                const canEngage = Date.now() > graceRef.current;
                if (canEngage && distToPlayer <= CITY_TILE_SIZE * 0.72) {
                    m.respawnTimer = 10;
                    m.isAlerted = false;
                    graceRef.current = Date.now() + 5000;
                    p.targetX = null;
                    p.targetY = null;
                    try {
                        sessionStorage.setItem(
                            'shinryoku_overland_resume',
                            JSON.stringify({
                                charId: character.id,
                                savedLocationKey: `${character.currentLocation?.nation}|${character.currentLocation?.city}`,
                                activeRegion,
                                activeNation,
                                hopIndex,
                                targetDestination: targetDestination || null,
                                playerX: p.x,
                                playerY: p.y,
                                playerDir: p.dir,
                                postBattle: true
                            })
                        );
                    } catch {}
                    const enemies = generateTravelAmbushEnemies({ region, nation, city: curCity }, character, m.bandIndex);
                    onTriggerBattle(enemies, `[도보 탐험] ${nation} 가도를 배회하던 ${m.name} 무리와 조우했습니다!`);
                    break;
                }

                if (canEngage && distToPlayer < MONSTER_DETECT_RADIUS) {
                    m.isAlerted = true;
                    const nx = m.px + ((p.x - m.px) / Math.max(1, distToPlayer)) * 60 * dt;
                    const ny = m.py + ((p.y - m.py) / Math.max(1, distToPlayer)) * 60 * dt;
                    if (!inSea(nx, ny)) {
                        m.px = Math.max(CITY_TILE_SIZE, Math.min((COLS - 1) * CITY_TILE_SIZE, nx));
                        m.py = Math.max(CITY_TILE_SIZE, Math.min((ROWS - 1) * CITY_TILE_SIZE, ny));
                        m.dir = p.x < m.px ? 'left' : 'right';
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
                            const nx = m.px + (dx / d) * 38 * dt;
                            const ny = m.py + (dy / d) * 38 * dt;
                            if (!inSea(nx, ny)) {
                                m.px = nx;
                                m.py = ny;
                                m.dir = dx < 0 ? 'left' : 'right';
                            } else {
                                m.targetPx = null;
                                m.targetPy = null;
                            }
                        }
                    } else if (m.wanderTimer <= 0) {
                        m.wanderTimer = 2 + Math.random() * 2.5;
                        const ang = Math.random() * Math.PI * 2;
                        m.targetPx = m.homePx + Math.cos(ang) * 52;
                        m.targetPy = m.homePy + Math.sin(ang) * 52;
                    }
                }
            }

            uiTick += dt;
            if (uiTick >= 0.18) {
                uiTick = 0;
                let found: { label: string; kind: 'city' | 'gather' | 'merchant' | 'waypoint' } | null = null;
                if (isNearEncounter(p)) found = { label: `✨ ${encounterName}와(과) 이야기하기 [Space]`, kind: 'city' };
                if (!found && nextWaypoint) {
                    const wx = waypointPortalPos.tx * CITY_TILE_SIZE;
                    const wy = waypointPortalPos.ty * CITY_TILE_SIZE;
                    if (Math.hypot(wx - p.x, wy - p.y) <= CITY_TILE_SIZE * 1.7) {
                        found = {
                            label: `🌀 다음 경유지: ${nextWaypoint.nation} (${nextWaypoint.city} 방면) [Space]`,
                            kind: 'waypoint'
                        };
                    }
                }
                if (!found) for (const wc of warCamps) {
                    if (Math.hypot(wc.tx * CITY_TILE_SIZE - p.x, wc.ty * CITY_TILE_SIZE - p.y) <= CITY_TILE_SIZE * 1.6) {
                        found = { label: `⛺ 아군 전선 진지 — ${wc.nation} 전선 상황실·거점 습격 [Space]`, kind: 'city' };
                        break;
                    }
                }
                if (!found) for (const g of borderGates) {
                    if (Math.hypot(g.tx * CITY_TILE_SIZE - p.x, g.ty * CITY_TILE_SIZE - p.y) <= CITY_TILE_SIZE * 1.7) {
                        found = g.isWar
                            ? { label: `⚔️ 전선 돌파: 적국 ${g.nation} 영토로 (수비대 조우 주의) [Space]`, kind: 'waypoint' }
                            : { label: `🚩 국경 넘기: ${g.nation} 필드로 [Space]`, kind: 'waypoint' };
                        break;
                    }
                }
                if (!found) for (const st of transportStations) {
                    if (Math.hypot((st.tx + 0.5) * CITY_TILE_SIZE - p.x, (st.ty + 0.5) * CITY_TILE_SIZE - p.y) <= CITY_TILE_SIZE * 1.55) {
                        const label =
                            st.kind === 'ship'
                                ? '⛵ 대형 범선 승선 — 항로 목적지 선택 [Space]'
                                : st.kind === 'airship'
                                    ? '🎈 고속 비행선 탑승 — 목적지 선택 [Space]'
                                    : (character.level || 0) < DIVINE_PORTAL_MIN_LEVEL
                                        ? `🔒 신계 차원 도약 포탈 (Lv.${DIVINE_PORTAL_MIN_LEVEL} 필요)`
                                        : '🌌 신계 차원 도약 — 성역 선택 [Space]';
                        found = { label, kind: 'city' };
                        break;
                    }
                }
                if (!found) for (const fs of fieldSites) {
                    if (Math.hypot((fs.tx + 0.5) * CITY_TILE_SIZE - p.x, (fs.ty + 0.5) * CITY_TILE_SIZE - p.y) <= CITY_TILE_SIZE * 1.55) {
                        found = { label: `${fs.icon} ${fs.label} 입장 [Space]`, kind: 'city' };
                        break;
                    }
                }
                if (!found) for (const cp of cityPortals) {
                    const cx = (cp.tx + 0.5) * CITY_TILE_SIZE;
                    const cy = (cp.ty + 0.5) * CITY_TILE_SIZE;
                    if (Math.hypot(cx - p.x, cy - p.y) <= CITY_TILE_SIZE * 1.55) {
                        found = {
                            label: cp.isBorder
                                ? `🚩 국경 이동: ${cp.nation} ${cp.city} (${cp.durationText}) [Space]`
                                : `🏰 ${cp.city} 입장 (${cp.isCurrent ? '현재 도시' : cp.durationText}) [Space]`,
                            kind: 'city'
                        };
                        break;
                    }
                }
                if (!found) {
                    const mx = (merchantPos.tx + 0.5) * CITY_TILE_SIZE;
                    const my = (merchantPos.ty + 0.5) * CITY_TILE_SIZE;
                    if (Math.hypot(mx - p.x, my - p.y) <= CITY_TILE_SIZE * 1.6) {
                        found = { label: `🛒 ${merchantPos.name} 거래 [Space]`, kind: 'merchant' };
                    }
                }
                if (!found && rescueToday && !rescueNpcRef.current.rescued && character.lastTravelRescueDate !== (character.currentDate || '2026-01-01')) {
                    const rx = (rescueNpcRef.current.tx + 0.5) * CITY_TILE_SIZE;
                    const ry = (rescueNpcRef.current.ty + 0.5) * CITY_TILE_SIZE;
                    if (Math.hypot(rx - p.x, ry - p.y) <= CITY_TILE_SIZE * 1.55) {
                        found = { label: '🆘 조난당한 여행자 구조 [Space]', kind: 'gather' };
                    }
                }
                if (!found && bountyToday && !bountyNpcRef.current.defeated) {
                    const bx = (bountyNpcRef.current.tx + 0.5) * CITY_TILE_SIZE;
                    const by = (bountyNpcRef.current.ty + 0.5) * CITY_TILE_SIZE;
                    if (Math.hypot(bx - p.x, by - p.y) <= CITY_TILE_SIZE * 1.55) {
                        found = { label: '📜 현상수배범 토벌 [Space]', kind: 'gather' };
                    }
                }
                if (!found) {
                    for (const gn of gatherNodesRef.current) {
                        const gx = (gn.tx + 0.5) * CITY_TILE_SIZE;
                        const gy = (gn.ty + 0.5) * CITY_TILE_SIZE;
                        if (Math.hypot(gx - p.x, gy - p.y) <= CITY_TILE_SIZE * 1.55 && (gn.kind === 'camp' || !gn.collected)) {
                            found = { label: `✨ ${gn.label} [Space]`, kind: 'gather' };
                            break;
                        }
                    }
                }
                setNearbyAction(found);
            }

            const mapW = COLS * CITY_TILE_SIZE;
            const mapH = ROWS * CITY_TILE_SIZE;
            // 화면 꽉 채우기: 맵이 화면보다 작으면 키운다
            // 도보 탐험은 인물과 몬스터가 작게 보여 한 번 더 키운다 (좁은 화면은 덜)
            const fz = coverZoom(viewport.w, viewport.h, mapW, mapH, viewport.w < 700 ? 1.7 : 2.2);
            const cam = followCamera(p.x, p.y, viewport.w, viewport.h, mapW, mapH, fz);
            cameraRef.current.x = cam.x;
            cameraRef.current.y = cam.y;
            cameraRef.current.zoom = fz;

            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (ctx) installMarkIcons(ctx);
            tiltMap(canvas, (playerRef.current.x - cameraRef.current.x) * (cameraRef.current.zoom || 1));
            if (canvas && ctx) {
                ctx.clearRect(0, 0, viewport.w, viewport.h);
                ctx.save();
                ctx.scale(fz, fz);
                ctx.translate(-cam.x, -cam.y);

                const customGround = getCachedCityAssetImage(getInteriorPropSpriteUrl(huntStyle.tileKey));
                const customTrail = getCachedCityAssetImage(getInteriorPropSpriteUrl('hunt_tile_trail'));
                const groundImg = customGround?.complete && customGround.naturalWidth > 0 ? customGround : getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'ground'));
                const trailImg = customTrail?.complete && customTrail.naturalWidth > 0 ? customTrail : getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'road'));
                const wallImg = getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'wall'));

                const groundPic = groundPicUrl ? getCachedCityAssetImage(groundPicUrl) : null;
                const groundPicReady = !!(groundPic && groundPic.complete && groundPic.naturalWidth > 0);
                if (groundPicReady && groundPic) {
                    ctx.imageSmoothingEnabled = true;
                    ctx.drawImage(groundPic, 0, 0, mapW, mapH);
                    ctx.imageSmoothingEnabled = false;
                }

                for (let r = 0; r < ROWS; r++) {
                    for (let c = 0; c < COLS; c++) {
                        const x = c * CITY_TILE_SIZE;
                        const y = r * CITY_TILE_SIZE;
                        if (c >= SEA_C0 && r >= SEA_R0) {
                            // 바다: 물결 무늬 + 해안 쪽 모래·포말
                            ctx.fillStyle = (r + c) % 2 === 0 ? '#0c4a6e' : '#0e5a85';
                            ctx.fillRect(x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                            ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
                            ctx.lineWidth = 1.5;
                            const wave = Math.sin(now * 0.002 + c * 0.9 + r * 0.6) * 4;
                            ctx.beginPath();
                            ctx.moveTo(x + 8, y + 18 + wave);
                            ctx.quadraticCurveTo(x + 24, y + 12 + wave, x + 40, y + 18 + wave);
                            ctx.stroke();
                            ctx.fillStyle = '#d9c38c';
                            if (c === SEA_C0) ctx.fillRect(x, y, 5, CITY_TILE_SIZE);
                            if (r === SEA_R0) ctx.fillRect(x, y, CITY_TILE_SIZE, 5);
                            ctx.fillStyle = 'rgba(240, 249, 255, 0.55)';
                            if (c === SEA_C0) ctx.fillRect(x + 5, y, 2, CITY_TILE_SIZE);
                            if (r === SEA_R0) ctx.fillRect(x, y + 5, CITY_TILE_SIZE, 2);
                            continue;
                        }
                        const isBorder = r === 0 || c === 0 || r === ROWS - 1 || c === COLS - 1;
                        if (isBorder) {
                            if (wallImg?.complete && wallImg.naturalWidth > 0) ctx.drawImage(wallImg, x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                            else {
                                ctx.fillStyle = huntStyle.wall;
                                ctx.fillRect(x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                            }
                            continue;
                        }
                        if (groundPicReady) continue; // 바닥은 그림이 이미 그렸다
                        const isRoad = r === 10 || c === 16 || (r >= 5 && r <= 18 && (c === 6 || c === 27));
                        const tile = isRoad ? trailImg : groundImg;
                        if (tile?.complete && tile.naturalWidth > 0) {
                            // 무늬가 촘촘한 사냥터 타일이 40px마다 반복되면 격자처럼 보임 → 한 장을 2×2칸에 걸쳐 4등분해서 그림
                            const half = tile.naturalWidth / 2;
                            const halfH = tile.naturalHeight / 2;
                            ctx.drawImage(tile, (c % 2) * half, (r % 2) * halfH, half, halfH, x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                        } else {
                            ctx.fillStyle = isRoad ? huntStyle.trail : (r + c) % 2 === 0 ? huntStyle.groundA : huntStyle.groundB;
                            ctx.fillRect(x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                        }
                    }
                }

                const ts = CITY_TILE_SIZE;
                // Scenic Props (Trees, Rocks, Spirit Trees, Campfire)
                fieldProps.forEach(pr => {
                    const px = pr.tx * ts;
                    const py = pr.ty * ts;
                    const pw = pr.w * ts;
                    const ph = pr.h * ts;
                    const img = getCachedCityAssetImage(getInteriorPropSpriteUrl(pr.key));
                    if (img && img.complete && img.naturalWidth > 0) {
                        const scale = Math.min(pw / img.naturalWidth, ph / img.naturalHeight);
                        const dw = img.naturalWidth * scale;
                        const dh = img.naturalHeight * scale;
                        ctx.drawImage(img, px + (pw - dw) / 2, py + ph - dh, dw, dh);
                    }
                });

                // City & Border Portals
                cityPortals.forEach(cp => {
                    const cx = (cp.tx + 0.5) * ts;
                    const cy = (cp.ty + 0.5) * ts;
                    const color = cp.isCurrent ? '#38bdf8' : cp.isBorder ? '#c084fc' : '#fbbf24';
                    const portalImg = getCachedCityAssetImage(
                        getInteriorPropSpriteUrl(cp.isBorder ? 'overland_station_portal' : 'overland_city_gate')
                    );
                    if (portalImg?.complete && portalImg.naturalWidth > 0) {
                        const dw = 68;
                        const dh = dw * (portalImg.naturalHeight / portalImg.naturalWidth);
                        ctx.fillStyle = `${color}2b`;
                        ctx.beginPath();
                        ctx.ellipse(cx, cy + 16, 26, 10, 0, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.strokeStyle = color;
                        ctx.lineWidth = 1.6;
                        ctx.stroke();
                        ctx.drawImage(portalImg, Math.round(cx - dw / 2), Math.round(cy + 18 - dh), dw, dh);
                    } else {
                        ctx.fillStyle = `${color}33`;
                        ctx.beginPath();
                        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.strokeStyle = color;
                        ctx.lineWidth = 2.2;
                        ctx.stroke();
                        ctx.font = '20px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText(cp.isBorder ? '🚩' : '🏰', cx, cy + 7);
                    }

                    const label = cp.isBorder ? `${cp.nation}·${cp.city}` : cp.city;
                    const subLabel = cp.isCurrent ? '현재 위치' : cp.durationText;
                    ctx.font = 'bold 10px sans-serif';
                    const labelW = ctx.measureText(label).width;
                    ctx.font = '9px sans-serif';
                    const subW = ctx.measureText(subLabel).width;
                    const tw = Math.max(58, Math.max(labelW, subW) + 14);
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                    ctx.beginPath();
                    ctx.roundRect(cx - tw / 2, cy - 42, tw, 22, 5);
                    ctx.fill();
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.textAlign = 'center';
                    ctx.font = 'bold 10px sans-serif';
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillText(label, cx, cy - 31);
                    ctx.fillStyle = '#fde047';
                    ctx.font = '9px sans-serif';
                    ctx.fillText(subLabel, cx, cy - 22);
                });

                // 야외 시설 (현재 도시의 던전·야외 사냥터)
                /** 랜드마크 스프라이트를 바닥선 기준으로 그린다. 이미지가 아직 없으면 false */
                const drawLandmarkSprite = (kind: OverlandFieldSiteKind | OverlandTransportKind, cx: number, cy: number, dx = 0, dy = 0): boolean => {
                    const spec = OVERLAND_LANDMARK_SPRITES[kind];
                    const img = getCachedCityAssetImage(getLandmarkUrl(kind));
                    if (!img?.complete || img.naturalWidth <= 0) return false;
                    const dw = spec.width;
                    const dh = dw * (img.naturalHeight / img.naturalWidth);
                    const footY = cy + spec.footY + dy;
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
                    ctx.beginPath();
                    ctx.ellipse(cx + dx, footY - 3, dw * 0.38, 7, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.drawImage(img, cx + dx - dw / 2, footY - dh, dw, dh);
                    return true;
                };

                fieldSites.forEach(fs => {
                    const cx = (fs.tx + 0.5) * ts;
                    const cy = (fs.ty + 0.5) * ts;
                    const spriteDrawn = drawLandmarkSprite(fs.kind, cx, cy);
                    if (!spriteDrawn) {
                    ctx.fillStyle = `${fs.color}33`;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.strokeStyle = fs.color;
                    ctx.lineWidth = 2.2;
                    ctx.stroke();
                    ctx.font = '20px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText(fs.icon, cx, cy + 7);
                    }
                    const fsSpec = OVERLAND_LANDMARK_SPRITES[fs.kind];
                    const fsImg = getCachedCityAssetImage(getLandmarkUrl(fs.kind));
                    const fsTop = spriteDrawn && fsImg
                        ? cy + fsSpec.footY - fsSpec.width * (fsImg.naturalHeight / fsImg.naturalWidth)
                        : cy - 24;
                    const fsLy = fsTop - 20;
                    ctx.font = 'bold 10px sans-serif';
                    ctx.textAlign = 'center';
                    const tw = Math.max(58, ctx.measureText(fs.label).width + 12);
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                    ctx.beginPath();
                    ctx.roundRect(cx - tw / 2, fsLy, tw, 18, 5);
                    ctx.fill();
                    ctx.strokeStyle = fs.color;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillText(fs.label, cx, fsLy + 13);
                });

                // 탈것 정류장 (대형 범선 항구 · 고속 비행선 정류장 · 신계 차원 도약 포탈)
                transportStations.forEach(st => {
                    const cx = (st.tx + 0.5) * ts;
                    const cy = (st.ty + 0.5) * ts;
                    const stSpec = OVERLAND_LANDMARK_SPRITES[st.kind];
                    // 항구 그림은 자체 물판이 있어 바다 모서리(SEA_C0, SEA_R0)에 걸치게 오른쪽 아래로 민다
                    const stDx = st.kind === 'ship' ? (SEA_C0 + 0.6) * ts - cx : 0;
                    const stDy = st.kind === 'airship' ? Math.sin(now * 0.003) * 2 : st.kind === 'ship' ? (SEA_R0 + 1.6) * ts - (cy + OVERLAND_LANDMARK_SPRITES.ship.footY) : 0;
                    const portalLocked = st.kind === 'portal' && (character.level || 0) < DIVINE_PORTAL_MIN_LEVEL;
                    // 잠긴 포탈은 잿빛으로 죽여서 그린다
                    if (portalLocked) ctx.filter = 'grayscale(0.85) brightness(0.7)';
                    const stSpriteDrawn = drawLandmarkSprite(st.kind, cx, cy, stDx, stDy);
                    ctx.filter = 'none';
                    const stImg = getCachedCityAssetImage(getLandmarkUrl(st.kind));
                    if (stSpriteDrawn) {
                        if (portalLocked) {
                            ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
                            ctx.beginPath();
                            ctx.arc(cx, cy - 8, 15, 0, Math.PI * 2);
                            ctx.fill();
                            ctx.font = '18px sans-serif';
                            ctx.textAlign = 'center';
                            ctx.fillStyle = '#f8fafc';
                            ctx.fillText('🔒', cx, cy - 2);
                        }
                    } else if (st.kind === 'ship') {
                        // 부두(나무 잔교)와 정박한 범선
                        const pierY = SEA_R0 * ts + ts * 0.9;
                        ctx.fillStyle = '#7c4a1e';
                        ctx.fillRect(cx - 6, cy + 10, 12, pierY - cy - 6);
                        ctx.fillRect(cx - 6, pierY, (SEA_C0 + 2.2) * ts - cx, 12);
                        ctx.strokeStyle = 'rgba(41, 22, 6, 0.6)';
                        ctx.lineWidth = 1;
                        for (let px = cx; px < (SEA_C0 + 2.2) * ts; px += 9) {
                            ctx.beginPath();
                            ctx.moveTo(px, pierY);
                            ctx.lineTo(px, pierY + 12);
                            ctx.stroke();
                        }
                        ctx.fillStyle = `${st.color}33`;
                        ctx.beginPath();
                        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.strokeStyle = st.color;
                        ctx.lineWidth = 2;
                        ctx.stroke();
                        ctx.font = '20px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText(st.icon, cx, cy + 7);
                        const bob = Math.sin(now * 0.003) * 3;
                        ctx.font = '64px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText('⛵', (SEA_C0 + 3.4) * ts, pierY + 30 + bob);
                    } else if (st.kind === 'airship') {
                        ctx.fillStyle = 'rgba(120, 113, 108, 0.55)';
                        ctx.beginPath();
                        ctx.ellipse(cx, cy + 6, 30, 14, 0, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.strokeStyle = '#facc15';
                        ctx.lineWidth = 1.5;
                        ctx.stroke();
                        const bob = Math.sin(now * 0.004) * 4;
                        ctx.font = '40px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText('🎈', cx, cy - 2 + bob);
                    } else {
                        const pulse = 0.6 + 0.4 * Math.sin(now * 0.005);
                        ctx.fillStyle = `rgba(217, 70, 239, ${0.22 * pulse})`;
                        ctx.beginPath();
                        ctx.arc(cx, cy, 30, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.strokeStyle = st.color;
                        ctx.lineWidth = 2.5;
                        ctx.beginPath();
                        ctx.ellipse(cx, cy, 20, 26, 0, 0, Math.PI * 2);
                        ctx.stroke();
                        ctx.font = '24px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText((character.level || 0) < DIVINE_PORTAL_MIN_LEVEL ? '🔒' : st.icon, cx, cy + 8);
                    }
                    const label = st.kind === 'portal' && (character.level || 0) < DIVINE_PORTAL_MIN_LEVEL
                        ? `${st.name} (Lv.${DIVINE_PORTAL_MIN_LEVEL}+)`
                        : st.name;
                    ctx.font = 'bold 10px sans-serif';
                    ctx.textAlign = 'center';
                    const tw = Math.max(58, ctx.measureText(label).width + 12);
                    const ly = stSpriteDrawn && stImg
                        ? cy + stSpec.footY - stSpec.width * (stImg.naturalHeight / stImg.naturalWidth) - 20
                        : st.kind === 'airship' ? cy - 56 : cy - 46;
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                    ctx.beginPath();
                    ctx.roundRect(cx - tw / 2, ly, tw, 18, 5);
                    ctx.fill();
                    ctx.strokeStyle = st.color;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillText(label, cx, ly + 13);
                });

                // Gather & Camp Nodes (Custom 2D Sprites)
                gatherNodesRef.current.forEach(gn => {
                    if (gn.collected && gn.kind !== 'camp') return;
                    const gx = (gn.tx + 0.5) * ts;
                    const gy = (gn.ty + 0.5) * ts;
                    const spriteKey =
                        gn.kind === 'camp'
                            ? 'overland_obj_camp'
                            : gn.id === 'herb_2'
                                ? 'overland_obj_spirit_herb'
                                : gn.kind === 'herb'
                                    ? 'overland_obj_herb'
                                    : gn.kind === 'ore'
                                        ? 'overland_obj_ore'
                                        : 'overland_obj_crystal';
                    const img = getCachedCityAssetImage(getInteriorPropSpriteUrl(spriteKey));
                    if (img && img.complete && img.naturalWidth > 0) {
                        const targetSize = gn.kind === 'camp' ? 54 : 46;
                        const scale = Math.min(targetSize / img.naturalWidth, targetSize / img.naturalHeight);
                        const dw = img.naturalWidth * scale;
                        const dh = img.naturalHeight * scale;
                        ctx.drawImage(img, gx - dw / 2, gy - dh / 2, dw, dh);
                    } else {
                        ctx.font = '22px sans-serif';
                        ctx.textAlign = 'center';
                        const icon = gn.kind === 'camp' ? '🔥' : gn.kind === 'herb' ? '🌿' : gn.kind === 'ore' ? '🪨' : '💎';
                        ctx.fillText(icon, gx, gy + 8);
                    }
                    ctx.font = 'bold 9px sans-serif';
                    ctx.fillStyle = '#fde68a';
                    ctx.textAlign = 'center';
                    ctx.fillText(gn.label, gx, gy - 26);
                });

                // Wandering Merchant (Wagon + Merchant NPC)
                const mx = (merchantPos.tx + 0.5) * ts;
                const my = (merchantPos.ty + 0.5) * ts;
                const wagonImg = getCachedCityAssetImage(getInteriorPropSpriteUrl('overland_obj_wagon'));
                if (wagonImg && wagonImg.complete && wagonImg.naturalWidth > 0) {
                    const scale = Math.min(62 / wagonImg.naturalWidth, 62 / wagonImg.naturalHeight);
                    const dw = wagonImg.naturalWidth * scale;
                    const dh = wagonImg.naturalHeight * scale;
                    ctx.drawImage(wagonImg, mx + 12 - dw / 2, my - 10 - dh / 2, dw, dh);
                }
                const merchImg = getCachedCityAssetImage(getInteriorPropSpriteUrl('overland_npc_merchant'));
                if (merchImg && merchImg.complete && merchImg.naturalWidth > 0) {
                    const scale = Math.min(46 / merchImg.naturalWidth, 46 / merchImg.naturalHeight);
                    const dw = merchImg.naturalWidth * scale;
                    const dh = merchImg.naturalHeight * scale;
                    ctx.drawImage(merchImg, mx - 10 - dw / 2, my - dh / 2 + 4, dw, dh);
                } else {
                    ctx.font = '24px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('🧳', mx, my + 8);
                }
                ctx.font = 'bold 10px sans-serif';
                ctx.fillStyle = '#6ee7b7';
                ctx.textAlign = 'center';
                ctx.fillText(merchantPos.name, mx, my - 28);

                // Rescue NPC & Bounty Target (Custom 2D Sprites)
                if (rescueToday && !rescueNpcRef.current.rescued && character.lastTravelRescueDate !== (character.currentDate || '2026-01-01')) {
                    const rx = (rescueNpcRef.current.tx + 0.5) * ts;
                    const ry = (rescueNpcRef.current.ty + 0.5) * ts;
                    const rImg = getCachedCityAssetImage(getInteriorPropSpriteUrl('overland_npc_rescue'));
                    if (rImg && rImg.complete && rImg.naturalWidth > 0) {
                        const scale = Math.min(44 / rImg.naturalWidth, 44 / rImg.naturalHeight);
                        const dw = rImg.naturalWidth * scale;
                        const dh = rImg.naturalHeight * scale;
                        ctx.drawImage(rImg, rx - dw / 2, ry - dh / 2, dw, dh);
                    } else {
                        ctx.font = '22px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText('🆘', rx, ry + 8);
                    }
                    ctx.font = 'bold 10px sans-serif';
                    ctx.fillStyle = '#93c5fd';
                    ctx.textAlign = 'center';
                    ctx.fillText('조난 여행자', rx, ry - 26);
                }
                if (bountyToday && !bountyNpcRef.current.defeated) {
                    const bx = (bountyNpcRef.current.tx + 0.5) * ts;
                    const by = (bountyNpcRef.current.ty + 0.5) * ts;
                    const boardImg = getCachedCityAssetImage(getInteriorPropSpriteUrl('overland_obj_bounty_board'));
                    if (boardImg && boardImg.complete && boardImg.naturalWidth > 0) {
                        const scale = Math.min(44 / boardImg.naturalWidth, 44 / boardImg.naturalHeight);
                        const dw = boardImg.naturalWidth * scale;
                        const dh = boardImg.naturalHeight * scale;
                        ctx.drawImage(boardImg, bx + 20 - dw / 2, by - 6 - dh / 2, dw, dh);
                    }
                    const bImg = getCachedCityAssetImage(getInteriorPropSpriteUrl('overland_npc_bounty'));
                    if (bImg && bImg.complete && bImg.naturalWidth > 0) {
                        const scale = Math.min(46 / bImg.naturalWidth, 46 / bImg.naturalHeight);
                        const dw = bImg.naturalWidth * scale;
                        const dh = bImg.naturalHeight * scale;
                        ctx.drawImage(bImg, bx - 6 - dw / 2, by - dh / 2, dw, dh);
                    } else {
                        ctx.font = '22px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText('📜', bx, by + 8);
                    }
                    ctx.font = 'bold 10px sans-serif';
                    ctx.fillStyle = '#fda4af';
                    ctx.textAlign = 'center';
                    ctx.fillText('현상수배범', bx, by - 28);
                }

                if (encounterName) drawEncounterNpc(ctx, encounterSprite, encounterName, ENCOUNTER_POS.x, ENCOUNTER_POS.y);

                // Monsters (cached Image + flip)
                monstersRef.current.forEach(m => {
                    if (m.respawnTimer > 0) return;
                    const bob = Math.sin(now * 0.006 + m.px * 0.05) * 2;
                    ctx.fillStyle = 'rgba(0,0,0,0.35)';
                    ctx.beginPath();
                    ctx.ellipse(m.px, m.py + 12, 14, 6, 0, 0, Math.PI * 2);
                    ctx.fill();

                    const sprite = getFieldMonsterSprite(m.visualUrl);
                    const img = !sprite && m.visualUrl ? monsterImgCacheRef.current.get(m.visualUrl) : null;
                    if (drawFieldMonsterSheet(ctx, m.visualUrl, m, m.px, m.py, m.py + 15, 54, m.dir === 'left')) {
                        // 동작 띠가 있는 몬스터는 걷는 그림으로
                    } else if (sprite) {
                        drawFieldMonsterSprite(ctx, sprite, m.px, m.py + 14 + bob, 44 * monsterScale(m), m.dir === 'left');
                    } else if (img && img.complete && img.naturalWidth > 0) {
                        ctx.save();
                        ctx.translate(m.px, m.py - 4 + bob);
                        if (m.dir === 'left') ctx.scale(-1, 1);
                        ctx.drawImage(img, -20, -22, 40, 40);
                        ctx.restore();
                    } else {
                        ctx.font = '22px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText('👾', m.px, m.py + 6 + bob);
                    }
                    const mLabel = `${m.name} (Lv.${m.levelRange[0]}~${m.levelRange[1]})`;
                    ctx.font = 'bold 9px sans-serif';
                    const mtw = ctx.measureText(mLabel).width + 10;
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
                    ctx.beginPath();
                    ctx.roundRect(m.px - mtw / 2, m.py + 12, mtw, 14, 4);
                    ctx.fill();
                    ctx.fillStyle = '#fca5a5';
                    ctx.textAlign = 'center';
                    ctx.fillText(mLabel, m.px, m.py + 22);
                    if (m.isAlerted) {
                        drawMonsterAlertMark(ctx, m.px, m.py - 30 + bob, now);
                    }
                });

                // Next Waypoint Gate Portal (varies by route direction)
                if (nextWaypoint) {
                    const wx = waypointPortalPos.tx * ts;
                    const wy = waypointPortalPos.ty * ts;
                    const pulse = 0.65 + 0.35 * Math.sin(now * 0.005);
                    ctx.fillStyle = `rgba(16, 185, 129, ${0.28 * pulse})`;
                    ctx.beginPath();
                    ctx.arc(wx, wy, 28, 0, Math.PI * 2);
                    ctx.fill();
                    const pGateImg = getCachedCityAssetImage(getInteriorPropSpriteUrl('overland_obj_portal'));
                    if (pGateImg && pGateImg.complete && pGateImg.naturalWidth > 0) {
                        const scale = Math.min(60 / pGateImg.naturalWidth, 60 / pGateImg.naturalHeight);
                        const dw = pGateImg.naturalWidth * scale;
                        const dh = pGateImg.naturalHeight * scale;
                        ctx.drawImage(pGateImg, wx - dw / 2, wy - dh / 2, dw, dh);
                    } else {
                        ctx.strokeStyle = '#34d399';
                        ctx.lineWidth = 2.5;
                        ctx.stroke();
                        ctx.font = '20px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText('🌀', wx, wy + 7);
                    }
                    const wLabel = `다음 경유지: ${nextWaypoint.nation}`;
                    ctx.font = 'bold 10px sans-serif';
                    const tw = Math.max(88, ctx.measureText(wLabel).width + 14);
                    ctx.fillStyle = 'rgba(6, 78, 59, 0.94)';
                    ctx.beginPath();
                    ctx.roundRect(wx - tw / 2, wy - 50, tw, 22, 5);
                    ctx.fill();
                    ctx.strokeStyle = '#34d399';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.fillStyle = '#a7f3d0';
                    ctx.textAlign = 'center';
                    ctx.fillText(wLabel, wx, wy - 35);
                }

                // 자유 탐험 국경 관문 (인접 국가 방향)
                // 아군 전선 진지 (교전국 방향 관문 옆)
                warCamps.forEach(wc => {
                    const cx = wc.tx * ts;
                    const cy = wc.ty * ts;
                    const campImg = getCachedCityAssetImage(getInteriorPropSpriteUrl('hunt_prop_camp'));
                    ctx.fillStyle = 'rgba(0,0,0,0.25)';
                    ctx.beginPath();
                    ctx.ellipse(cx, cy + 18, 34, 9, 0, 0, Math.PI * 2);
                    ctx.fill();
                    if (campImg?.complete && campImg.naturalWidth > 0) {
                        const dw = 80;
                        const dh = dw * (campImg.naturalHeight / campImg.naturalWidth);
                        ctx.drawImage(campImg, cx - dw / 2, cy + 20 - dh, dw, dh);
                    } else {
                        ctx.font = '34px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText('⛺', cx, cy + 12);
                    }
                    // 군기 (펄럭이는 아군 깃발)
                    const wave = Math.sin(now * 0.006) * 3;
                    ctx.strokeStyle = '#78350f';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.moveTo(cx + 30, cy + 18);
                    ctx.lineTo(cx + 30, cy - 34);
                    ctx.stroke();
                    ctx.fillStyle = '#2563eb';
                    ctx.beginPath();
                    ctx.moveTo(cx + 31, cy - 34);
                    ctx.quadraticCurveTo(cx + 44, cy - 31 + wave, cx + 56, cy - 28);
                    ctx.lineTo(cx + 31, cy - 20);
                    ctx.closePath();
                    ctx.fill();
                    const cLabel = '⛺ 아군 전선 진지';
                    ctx.font = 'bold 10px sans-serif';
                    ctx.textAlign = 'center';
                    const cw = ctx.measureText(cLabel).width + 14;
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
                    ctx.beginPath();
                    ctx.roundRect(cx - cw / 2, cy - 52, cw, 18, 5);
                    ctx.fill();
                    ctx.strokeStyle = '#60a5fa';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.fillStyle = '#dbeafe';
                    ctx.fillText(cLabel, cx, cy - 39);
                });

                borderGates.forEach(g => {
                    const gx = g.tx * ts;
                    const gy = g.ty * ts;
                    const pulse = 0.65 + 0.35 * Math.sin(now * 0.005);
                    ctx.fillStyle = g.isWar ? `rgba(220, 38, 38, ${0.38 * pulse})` : `rgba(245, 158, 11, ${0.24 * pulse})`;
                    ctx.beginPath();
                    ctx.arc(gx, gy, g.isWar ? 32 : 24, 0, Math.PI * 2);
                    ctx.fill();
                    if (g.isWar) {
                        // 바리케이드: 관문 둘레 나무 말뚝
                        ctx.strokeStyle = '#57301a';
                        ctx.lineWidth = 4;
                        for (let i = 0; i < 6; i++) {
                            const a = (Math.PI * 2 * i) / 6 + Math.PI / 6;
                            const bx = gx + Math.cos(a) * 30;
                            const by = gy + Math.sin(a) * 22;
                            ctx.beginPath();
                            ctx.moveTo(bx - 6, by + 6);
                            ctx.lineTo(bx + 6, by - 8);
                            ctx.moveTo(bx + 6, by + 6);
                            ctx.lineTo(bx - 6, by - 8);
                            ctx.stroke();
                        }
                    }
                    const gImg = getCachedCityAssetImage(getInteriorPropSpriteUrl('overland_obj_portal'));
                    if (gImg && gImg.complete && gImg.naturalWidth > 0) {
                        const scale = Math.min(48 / gImg.naturalWidth, 48 / gImg.naturalHeight);
                        ctx.drawImage(gImg, gx - (gImg.naturalWidth * scale) / 2, gy - (gImg.naturalHeight * scale) / 2, gImg.naturalWidth * scale, gImg.naturalHeight * scale);
                    } else {
                        ctx.font = '18px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText('🚩', gx, gy + 6);
                    }
                    const gLabel = g.isWar ? `⚔️ 전선: ${g.nation}` : `🚩 ${g.nation}`;
                    ctx.font = 'bold 10px sans-serif';
                    const gw = ctx.measureText(gLabel).width + 14;
                    const labelY = g.ty < 4 ? gy + 26 : gy - 44;
                    ctx.fillStyle = g.isWar ? 'rgba(69, 10, 10, 0.95)' : 'rgba(69, 26, 3, 0.94)';
                    ctx.beginPath();
                    ctx.roundRect(gx - gw / 2, labelY, gw, 18, 5);
                    ctx.fill();
                    ctx.strokeStyle = g.isWar ? '#ef4444' : '#f59e0b';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.fillStyle = g.isWar ? '#fecaca' : '#fde68a';
                    ctx.textAlign = 'center';
                    ctx.fillText(gLabel, gx, labelY + 13);
                });

                // 동료는 발자취를 따라 뒤에서 걷는다
                partyTrailRef.current.update(p.x, p.y, p.dir);
                drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, { dx: -23, dy: -42, w: 46, h: 46, shadowDy: -2, nameDy: 4, fallbackFootDy: 0 });

                // Player (3x4 RPG Spritesheet Slicing matching CityRpgCanvas)
                const pImg = getCachedRpgSpriteImage(playerSpriteUrl);
                const drawSize = 46;
                ctx.fillStyle = 'rgba(0,0,0,0.34)';
                ctx.beginPath();
                ctx.ellipse(p.x, p.y - 2, 12, 5, 0, 0, Math.PI * 2);
                ctx.fill();
                if (pImg && pImg.complete && pImg.naturalWidth > 0) {
                    const cellW = pImg.naturalWidth / 3;
                    const cellH = pImg.naturalHeight / 4;
                    const row = DIRECTION_ROW_MAP[p.dir] ?? 0;
                    const col = Math.max(0, Math.min(2, p.frame));
                    ctx.imageSmoothingEnabled = false;
                    drawWithDash(ctx, p.x, p.y, () => ctx.drawImage(pImg, col * cellW, row * cellH, cellW, cellH, Math.round(p.x - drawSize / 2), Math.round(p.y - drawSize + 4), drawSize, drawSize));
                } else {
                    drawWithDash(ctx, p.x, p.y, () => drawFallbackChibiSprite(ctx, p.x, p.y, 46, p.dir, p.frame, spriteInfo.regionKey, spriteInfo.genderKey));
                }
                ctx.font = 'bold 10px sans-serif';
                ctx.fillStyle = '#fde047';
                ctx.textAlign = 'center';
                ctx.fillText(character.name, p.x, p.y + 14);

                // 계절 파티클 25개 경량 풀링 오버레이
                const season = getSeasonFromDate(character.currentDate);
                const sColor =
                    season === 'spring'
                        ? 'rgba(251, 207, 232, 0.7)'
                        : season === 'summer'
                            ? 'rgba(253, 224, 71, 0.65)'
                            : season === 'autumn'
                                ? 'rgba(251, 146, 60, 0.75)'
                                : 'rgba(226, 232, 240, 0.8)';
                ctx.fillStyle = sColor;
                const tSec = Date.now() / 1000;
                for (let si = 0; si < 25; si++) {
                    const px = ((si * 97 + tSec * (season === 'autumn' ? 22 : 12)) % mapW + mapW) % mapW;
                    const py = ((si * 67 + tSec * (season === 'summer' ? 8 : 24)) % mapH + mapH) % mapH;
                    ctx.fillRect(Math.round(px), Math.round(py), 2.5, 2.5);
                }

                ctx.restore();
            }

            rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    }, [viewport, cultureKey, huntStyle, playerSpriteUrl, spriteInfo, cityPortals, borderGates, warCamps, fieldSites, transportStations, character.level, fieldProps, merchantPos, nextWaypoint, waypointPortalPos, curCity, nation, region, character.name, character.currentDate, onTriggerBattle, encounterName, encounterSprite]);

    const supplyCost = Math.max(150, character.level * 25);

    return (
        <div className="relative flex-1 flex flex-col w-full h-full bg-[#070b16] overflow-hidden rounded-xl border border-white/10">
            <div className="px-4 py-2.5 bg-gradient-to-b from-amber-500/[.08] via-[#0f1830] to-[#0c1324] border-b border-white/10 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                    <Compass size={18} className="text-emerald-400" />
                    <div>
                        <div className="text-sm font-black text-emerald-300 flex items-center gap-2 flex-wrap">
                            <span>{region} · {nation} 도보 탐험 필드</span>
                            {targetDestination && routeWaypoints.length > 0 && (
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/40 text-emerald-200">
                                    목표: {targetDestination.nation} {targetDestination.city} ({Math.min(hopIndex + 1, routeWaypoints.length)}/{routeWaypoints.length} 구간)
                                </span>
                            )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                            {nextWaypoint
                                ? `${waypointPortalPos.dirLabel} 관문(🌀 ${nextWaypoint.nation} 방면)으로 이동해 다음 국가를 거쳐가세요! · 상단(🧳)·채집(🌿🔥) [Space]`
                                : onReturnToCityGate
                                    ? 'WASD/방향키 또는 클릭 이동 · 도시(🏰)/국경(🚩) 도보 이동 · 상단(🧳)·채집(🌿🔥) [Space] (항구·공항은 도시 외곽)'
                                    : 'WASD/방향키 또는 클릭 이동 · 도시 포탈(🏰)/국경(🚩) 입장 시 도보 시간 경과 · 상단(🧳)·채집(🌿🔥) [Space]'}
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-1.5">
                    {onReturnToCityGate && (
                        <button
                            onClick={onReturnToCityGate}
                            className="px-3 py-1.5 rounded-lg bg-amber-950/70 hover:bg-amber-900/80 border border-amber-500/40 text-xs font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer"
                        >
                            <span>🏰</span>
                            도시 외곽으로
                        </button>
                    )}
                    <button
                        onClick={onExitToAtlas}
                        className="px-3 py-1.5 rounded-lg bg-[#16203a] hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                    >
                        <ArrowLeft size={14} />
                        세계지도로
                    </button>
                </div>
            </div>

            <div ref={containerRef} className="relative flex-1 w-full min-h-[360px]">
                <canvas
                    ref={canvasRef}
                    width={viewport.w}
                    height={viewport.h}
                    className="w-full h-full block cursor-crosshair"
                    onClick={e => {
                        if (!isCanvasTouchMoveEnabled()) return;
                        const rect = mapRect(e.currentTarget, e);
                        const fz = cameraRef.current.zoom || 1;
                        playerRef.current.targetX = (e.clientX - rect.left) / fz + cameraRef.current.x;
                        playerRef.current.targetY = (e.clientY - rect.top) / fz + cameraRef.current.y;
                    }}
                />

                {!merchantOpen && (
                    <UnifiedCanvasDpad dpadVectorRef={dpadVectorRef} onInteract={handleInteract} />
                )}

                {nearbyAction && (
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
                        <button
                            onClick={handleInteract}
                            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-xl cursor-pointer flex items-center gap-2"
                        >
                            {nearbyAction.kind === 'city' ? <Compass size={15} /> : nearbyAction.kind === 'merchant' ? <ShoppingBag size={15} /> : <Flame size={15} />}
                            {nearbyAction.label}
                        </button>
                    </div>
                )}

                {borderNotice && (
                    <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 pointer-events-none animate-in fade-in slide-in-from-top-2 duration-300">
                        <div className={`min-w-[240px] px-5 py-3 rounded-2xl bg-[#070b16]/95 border shadow-2xl text-center space-y-1 ${borderNotice.hostile ? 'border-red-500/80' : 'border-amber-400/60'}`}>
                            <div className={`text-[11px] font-bold tracking-wide ${borderNotice.hostile ? 'text-red-400' : 'text-amber-300'}`}>
                                {borderNotice.hostile ? '⚔️ 전선 돌파 — 적국 영토 진입' : '🚩 국경 통과'}
                            </div>
                            <div className="text-sm font-black text-white">
                                {borderNotice.from} <span className="text-amber-400">→</span> {borderNotice.to}
                            </div>
                            <div className="text-xs font-bold text-emerald-300">⏱ 도보 {borderNotice.duration} 소요</div>
                            {borderNotice.nextDay && (
                                <div className="text-[11px] text-sky-300">🌙 걷는 동안 날짜가 바뀌었습니다</div>
                            )}
                        </div>
                    </div>
                )}

                {toastMsg && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-emerald-950/90 border border-emerald-400/50 text-xs font-bold text-emerald-200 shadow-lg flex items-center gap-2">
                        <Sparkles size={14} className="text-emerald-400" />
                        {toastMsg}
                    </div>
                )}

                {encounter.modal}

                {merchantOpen && (
                    <div className="game-overlay absolute inset-0 z-40 bg-[#070b16]/75 flex items-center justify-center p-4">
                        <div className="w-full max-w-md bg-[#0c1324] border border-emerald-500/40 rounded-2xl p-4 space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                            <div className="flex items-center justify-between">
                                <h4 className="text-sm font-black text-emerald-300 flex items-center gap-2">
                                    <ShoppingBag size={16} />
                                    {merchantPos.name} — 야외 보급 상단
                                </h4>
                                <button onClick={() => setMerchantOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">
                                    닫기
                                </button>
                            </div>
                            <p className="text-xs text-slate-300">
                                &ldquo;{nation} 일대는 최근 마물 출몰이 잦습니다. 길 떠나기 전 보급품을 챙기시겠소?&rdquo;
                            </p>
                            <button
                                disabled={character.money < supplyCost}
                                onClick={() => {
                                    onApplyExploreDelta({
                                        goldDelta: -supplyCost,
                                        hpPctDelta: 50,
                                        mpPctDelta: 50,
                                        logMessage: `[유랑 상단] ${supplyCost.toLocaleString()}G로 보급 비약을 구매해 HP/MP 50%를 회복했습니다.`
                                    });
                                    showToast('🧪 야외 보급 완료 (HP/MP +50%)');
                                    setMerchantOpen(false);
                                }}
                                className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-[#16203a] disabled:text-slate-600 text-white font-black text-xs cursor-pointer"
                            >
                                여정 보급 비약 구매 (-{supplyCost.toLocaleString()}G · HP/MP +50%)
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default OverlandExploreCanvas;
