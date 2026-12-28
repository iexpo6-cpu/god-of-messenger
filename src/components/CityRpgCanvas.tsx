import { mapRect, tiltMap, untiltMap } from '../services/mapTilt';
import { BELT_FLAT, beltPick, beltTileCamera, flatCam, standUp } from '../services/beltView';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../services/canvasDash';
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Character, CityTier, Companion, DistrictType, SocialAppointment } from '../types';
import { isCanvasCovered } from '../services/perfMode';
import { MAX_PARTY_FOLLOWERS } from '../utils/canvasPartyFollowers';
import { CanvasCharacterHud } from './CanvasCharacterHud';
import { MapLoadingOverlay, useMapAssetsReady } from './MapLoadingOverlay';
import { UnifiedCanvasDpad } from './UnifiedCanvasDpad';
import { useCanvasZoom } from '../hooks/useCanvasZoom';
import { AppointmentEncounterModal } from './AppointmentEncounterModal';
import RandomEncounterModal from './RandomEncounterModal';
import { getRandomEncounterAt } from '../services/randomEncounterService';
import { CanvasVisualEvent, drawCanvasSpeechBubble } from '../utils/canvasEventVisualizer';
import {
    buildCityTilemap,
    CITY_TILE_SIZE,
    CityNpcEntity,
    CityPortalNode,
    findPathBFS
} from '../services/cityTilemapEngine';
import {
    DIRECTION_ROW_MAP,
    drawFallbackChibiSprite,
    getCachedRpgSpriteImage,
    getRpgSpriteUrlByKey,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    RpgSpriteGenderKey,
    RpgSpriteRegionKey,
    SpriteDirection
} from '../services/rpgSpriteManifest';
import { getSpriteCssUrl } from '../services/spriteRecolorService';
import {
    CultureAssetPart,
    getBaseBuildingSpriteUrl,
    getBuildingSpriteUrl,
    getCachedCityAssetImage,
    getCultureAssetUrl,
    getPropAssetUrl,
    getTerrainTileUrl,
    loadCityAssetImage,
    TerrainTilePart
} from '../services/cityAssetManifest';
import { getGroundTileTextures } from '../services/cityGroundTextureEngine';
import { applyIllustratedCityMap, findIllustratedCityMap, isMapPointBlocked } from '../services/illustratedCityMaps';
import {
    ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Compass, CornerDownLeft,
    Map as MapIcon, MessageSquare, Sparkles, ChevronUp, ChevronDown
} from 'lucide-react';

export interface CityRpgCanvasProps {
    character: Character;
    region: string;
    nation: string;
    city: string;
    tier: CityTier;
    activeDistricts: DistrictType[];
    hasBaseInCurrentLocation: boolean;
    isElfNation: boolean;
    isBeastNation: boolean;
    isDemonNation: boolean;
    canOpenTranscendentArena?: boolean;
    canOpenAbyssTower?: boolean;
    timePeriod: 'dawn' | 'morning' | 'afternoon' | 'sunset' | 'night' | 'shingye';
    timeLabel: string;
    currentTime?: string;
    backgroundImageUrl?: string;
    backgroundFallbackUrl?: string;
    backgroundRawUrl?: string;
    backgroundFilterClass?: string;
    isMythicBoss: boolean;
    bossName?: string;
    onEnterCity: (district?: DistrictType | 'Gate', openHuntMap?: boolean) => void;
    onOpenDungeon: () => void;
    onOpenMap: () => void;
    onOpenBase?: () => void;
    onOpenElfCity?: () => void;
    onOpenDemonCity?: () => void;
    onOpenBeastCity?: () => void;
    onOpenTranscendentArena?: () => void;
    onOpenAbyssTower?: () => void;
    onInspectCompanion?: (companionId: string) => void;
    onUpdateCharacter?: (newChar: Character, logMsg?: string) => void;
    onStartBattle?: (enemy: any, type?: string, source?: string, targetCity?: string, targetNation?: string) => void;
    onAction?: (action: string, mpCost?: number, stateOverride?: Character) => void;
    onOpenRegionalAdmin?: () => void;
}

/**
 * 마지막으로 들어간 입구 기억 (구역·던전·기지 등 다른 캔버스로 나갔다가 돌아오면
 * 도시 한가운데가 아니라 그 입구 앞에서 다시 시작하게).
 * 새로고침하면 사라지고, 한 번 쓰면 지운다.
 */
let lastCityExit: { cityKey: string; portalId: string; doorX: number; doorY: number } | null = null;

/** 입구 앞(아래쪽 우선)에서 걸을 수 있는 칸을 찾는다. 못 찾으면 null */
const findTileInFrontOfDoor = (
    solid: boolean[][],
    doorX: number,
    doorY: number,
    /** 그림 맵은 칸 막힘이 아니라 픽셀 사각형으로 막으므로, 그 칸에 실제로 서도 안 끼는지 따로 확인한다 */
    canStand?: (x: number, y: number) => boolean
): { x: number; y: number } | null => {
    const rows = solid.length;
    const cols = solid[0]?.length || 0;
    const offsets = [
        [0, 1], [0, 2], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1], [2, 1], [-2, 1], [0, 3],
        [1, 2], [-1, 2], [2, 0], [-2, 0], [0, 4], [2, 2], [-2, 2], [3, 1], [-3, 1], [1, 3], [-1, 3], [3, 0], [-3, 0], [0, -2], [4, 1], [-4, 1]
    ];
    for (const [ox, oy] of offsets) {
        const x = doorX + ox;
        const y = doorY + oy;
        if (x < 0 || y < 0 || y >= rows || x >= cols) continue;
        if (!solid[y][x] && (!canStand || canStand(x, y))) return { x, y };
    }
    return null;
};

interface TrailPoint {
    x: number;
    y: number;
    dir: SpriteDirection;
}

interface DustParticle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
}

interface ActiveDialogue {
    npcName: string;
    npcRole: string;
    spriteUrl?: string;
    lines: string[];
    lineIndex: number;
}

const CityRpgCanvas: React.FC<CityRpgCanvasProps> = ({
    character,
    region,
    nation,
    city,
    tier,
    activeDistricts,
    hasBaseInCurrentLocation,
    isElfNation,
    isBeastNation,
    isDemonNation,
    canOpenTranscendentArena,
    canOpenAbyssTower,
    timePeriod,
    timeLabel,
    currentTime = '08:00',
    backgroundImageUrl,
    backgroundFallbackUrl,
    backgroundRawUrl,
    backgroundFilterClass = '',
    isMythicBoss,
    bossName,
    onEnterCity,
    onOpenDungeon,
    onOpenMap,
    onOpenBase,
    onOpenElfCity,
    onOpenDemonCity,
    onOpenBeastCity,
    onOpenTranscendentArena,
    onOpenAbyssTower,
    onInspectCompanion,
    onUpdateCharacter,
    onStartBattle
}) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [canvasSize, setCanvasSize] = useState({ width: 960, height: 560 });
    const [dialogue, setDialogue] = useState<ActiveDialogue | null>(null);
    const [selectedAppointment, setSelectedAppointment] = useState<SocialAppointment | null>(null);
    const [selectedRandomNpc, setSelectedRandomNpc] = useState<Companion | null>(null);
    const [typedChars, setTypedChars] = useState(0);
    const [nearbyLabel, setNearbyLabel] = useState<string>('');
    const [showQuickBar, setShowQuickBar] = useState<boolean>(() =>
        typeof window !== 'undefined' ? window.innerWidth >= 640 : true
    );
    const [, setSpriteTick] = useState(0);

    // 1. 현재 도시 타일맵 생성
    const baseMapData = useMemo(
        () =>
            buildCityTilemap({
                region,
                nation,
                city,
                tier,
                activeDistricts,
                hasBaseInCurrentLocation,
                isElfNation,
                isBeastNation,
                isDemonNation,
                canOpenTranscendentArena,
                canOpenAbyssTower,
                timeLabel,
                isMythicBoss,
                bossName,
                baseLevel: character.base?.level || 1,
                playerAge: parseInt(String(character.age ?? '').replace(/[^0-9]/g, ''), 10) || undefined
            }),
        [
            region,
            nation,
            city,
            tier,
            activeDistricts.join(','),
            hasBaseInCurrentLocation,
            isElfNation,
            isBeastNation,
            isDemonNation,
            canOpenTranscendentArena,
            canOpenAbyssTower,
            timeLabel,
            isMythicBoss,
            bossName,
            character.base?.level,
            character.age
        ]
    );

    // 통짜 일러스트 맵이 정해진 도시면 그 그림 위에 같은 시설·NPC를 올린다 (illustratedCityMaps.ts)
    const mapData = useMemo(() => {
        // 시험: 주소에 belt=1 을 붙이면 수도 서울을 낱개 건물이 서는 벨트스크롤 시점으로 본다
        if (baseMapData.cultureKey === 'korea' && tier === 'Capital' && new URLSearchParams(window.location.search).get('belt') === '1') {
            return { ...baseMapData, beltTiles: true };
        }
        const def = findIllustratedCityMap(baseMapData.cultureKey, tier);
        return def ? applyIllustratedCityMap(baseMapData, def) : baseMapData;
    }, [baseMapData, tier]);
    const illustrated = Boolean(mapData.illustratedUrl);

    const playerSprite = useMemo(
        () => resolveEntityRpgSprite(character, region, nation),
        [character.rpgSpriteKey, character.customSpriteUrl, character.spriteRecolor, character.lpcAppearance, character.equipment, character.id, character.name, character.gender, character.race, region, nation]
    );
    const playerRegionKey: RpgSpriteRegionKey = playerSprite.regionKey;
    const playerGenderKey: RpgSpriteGenderKey = playerSprite.genderKey;
    const playerSpriteUrl = playerSprite.url;

    // 파티 동료(최대 5명) 팔로워 스프라이트 정보 (각 동료 고유 rpgSpriteKey 또는 개성 있는 결정적 배정)
    const followers = useMemo(() => {
        return (character.companions || []).slice(0, MAX_PARTY_FOLLOWERS).map((c, idx) => {
            const resolved = resolveEntityRpgSprite(c, region, nation);
            return {
                id: c.id || `comp_${idx}`,
                name: c.name,
                regionKey: resolved.regionKey,
                genderKey: resolved.genderKey,
                spriteUrl: resolved.url
            };
        });
    }, [character.companions, region, nation]);

    // 필요한 스프라이트 이미지 & 고품질 도시 건물/소품 PNG 프리로드
    useEffect(() => {
        const spriteUrls = new Set<string>([
            playerSpriteUrl,
            ...followers.map(f => f.spriteUrl),
            ...mapData.npcs.map(n => n.spriteUrl || getRpgSpriteUrlByKey(n.spriteKey || `${n.regionKey}_${n.gender}`))
        ]);
        const cityAssetUrls = new Set<string>([
            ...(['landmark', 'shop', 'house', 'tree', 'fountain', 'lamp'] as CultureAssetPart[]).map(part =>
                getCultureAssetUrl(mapData.cultureKey, part)
            ),
            ...(['ground', 'road', 'plaza', 'royal_road', 'wall', 'water'] as TerrainTilePart[]).map(part =>
                getTerrainTileUrl(mapData.cultureKey, part)
            ),
            ...mapData.portals
                .filter(pt => pt.actionType !== 'world_map')
                .map(pt => {
                    const customBasePack = (character.base as any)?.customBuildingPack as string | undefined;
                    if (pt.id === 'my_base' && customBasePack) {
                        return getBaseBuildingSpriteUrl(customBasePack, character.base?.level || 1);
                    }
                    return getBuildingSpriteUrl(mapData.cultureKey, pt.spriteKind);
                }),
            ...mapData.props.map(pr => getPropAssetUrl(pr.pack, pr.part)),
            ...(mapData.illustratedUrl ? [mapData.illustratedUrl] : []),
            ...(mapData.occluderMaskUrl ? [mapData.occluderMaskUrl] : [])
        ]);

        let mounted = true;
        spriteUrls.forEach(url => {
            loadRpgSpriteImage(url).then(() => {
                if (mounted) setSpriteTick(t => t + 1);
            });
        });
        cityAssetUrls.forEach(url => {
            loadCityAssetImage(url).then(img => {
                if (mounted && img) setSpriteTick(t => t + 1);
            });
        });
        return () => {
            mounted = false;
        };
    }, [playerSpriteUrl, followers, mapData.npcs, mapData.cultureKey, mapData.portals, mapData.props, (character.base as any)?.customBuildingPack, character.base?.level]);

    const isMapImageReady = useMapAssetsReady(
        mapData.illustratedUrl ? [mapData.illustratedUrl, mapData.occluderMaskUrl] : []
    );

    // 2. 런타임 게임 상태 Refs (60fps 루프용)
    const keysPressedRef = useRef<Set<string>>(new Set());
    const dpadDirRef = useRef<SpriteDirection | null>(null);
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const { zoomRef } = useCanvasZoom();
    const playerRef = useRef({
        x: mapData.spawnPos.x * CITY_TILE_SIZE + CITY_TILE_SIZE / 2,
        y: mapData.spawnPos.y * CITY_TILE_SIZE + CITY_TILE_SIZE / 2,
        dir: 'down' as SpriteDirection,
        moving: false,
        animTimer: 0,
        walkFrame: 1,
        path: [] as Array<{ x: number; y: number }>,
        pendingPortal: null as CityPortalNode | null,
        pendingNpc: null as CityNpcEntity | null
    });
    // 화면이 열릴 때의 '마지막 입구' (개발 모드에서 효과가 두 번 돌아도 같은 값을 쓰도록 처음 값만 보관)
    const returnExitRef = useRef(lastCityExit);
    const trailRef = useRef<TrailPoint[]>([]);
    const cityEvents = useMemo<CanvasVisualEvent[]>(
        () => ((character.recentCanvasEvents || []) as CanvasVisualEvent[]).filter(e => e?.domain === 'city'),
        [character.recentCanvasEvents]
    );
    const cityEventsRef = useRef<CanvasVisualEvent[]>(cityEvents);
    cityEventsRef.current = cityEvents;
    const [showCityEventDrawer, setShowCityEventDrawer] = useState(false);
    const [activeCityTicker, setActiveCityTicker] = useState<CanvasVisualEvent | null>(null);
    const cityVisualUntilRef = useRef<number>(0);
    const seenCityEvIdsRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        if (cityEvents.length === 0) return;
        const fresh = cityEvents.find(ev => !seenCityEvIdsRef.current.has(ev.id));
        cityEvents.forEach(ev => seenCityEvIdsRef.current.add(ev.id));
        if (fresh) {
            cityVisualUntilRef.current = Date.now() + 5000;
            setActiveCityTicker(fresh);
            const timer = setTimeout(() => setActiveCityTicker(null), 4800);
            return () => clearTimeout(timer);
        }
    }, [cityEvents]);

    const npcsRef = useRef<
        Array<
            CityNpcEntity & {
                px: number;
                py: number;
                targetX: number;
                targetY: number;
                waitTimer: number;
                walkFrame: number;
                animTimer: number;
                appointment?: SocialAppointment;
                randomNpc?: Companion;
            }
        >
    >([]);

    const dailyRandomNpcs = useMemo(() => {
        try {
            const met = getRandomEncounterAt(character, { region, nation, city } as any, 'city');
            return met ? [met] : [];
        } catch {
            return [];
        }
    }, [character.currentDate, character.socialNetwork, character.schoolData?.classmates, character.clubData?.clubMembers, (character as any).dismissedRandomEncounters, region, nation, city]);

    const activeAppointments = useMemo(() => {
        const isWithinOneHour = (time1?: string, time2?: string): boolean => {
            if (!time1 || !time2) return true;
            const [h1, m1] = time1.split(':').map(Number);
            const [h2, m2] = time2.split(':').map(Number);
            if (Number.isNaN(h1) || Number.isNaN(h2)) return true;
            return Math.abs(h1 * 60 + (m1 || 0) - (h2 * 60 + (m2 || 0))) <= 60;
        };
        return (character.socialAppointments || []).filter(
            appt =>
                appt.status === 'pending' &&
                appt.location.nation === nation &&
                appt.location.city === city &&
                appt.appointmentDate === character.currentDate &&
                isWithinOneHour(appt.appointmentTime, currentTime)
        );
    }, [character.socialAppointments, character.currentDate, nation, city, currentTime]);
    const cameraRef = useRef({ x: 0, y: 0, zoom: 1.5 });
    const beltCamRef = useRef(flatCam());
    const particlesRef = useRef<DustParticle[]>([]);
    // 지붕·나무 모양만 남긴 가림 그림 (그림 맵 + 마스크가 바뀔 때만 다시 만든다)
    const occluderLayerRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
    const dialogueOpenRef = useRef(false);

    useEffect(() => {
        dialogueOpenRef.current = Boolean(dialogue);
    }, [dialogue]);

    // 도시 전환 시 플레이어·트레일·NPC 초기화
    useEffect(() => {
        let sx = mapData.spawnPos.x * CITY_TILE_SIZE + CITY_TILE_SIZE / 2;
        let sy = mapData.spawnPos.y * CITY_TILE_SIZE + CITY_TILE_SIZE / 2;
        // 이 도시의 입구로 나갔다가 돌아온 경우: 그 입구 앞에서 시작
        const exit = returnExitRef.current;
        lastCityExit = null;
        if (exit && exit.cityKey === `${nation}|${city}`) {
            const door = mapData.portals.find(pt => pt.id === exit.portalId) || { doorX: exit.doorX, doorY: exit.doorY };
            // 걷는 중 충돌 검사와 같은 몸 상자(가로 ±10, 세로 ±8)가 막힘에 안 걸리는 칸만 시작 자리로 쓴다
            const standWithMargin = (tx: number, ty: number, margin: number) => {
                if (!mapData.blockRects && !mapData.walkRects) return true;
                const cx = tx * CITY_TILE_SIZE + CITY_TILE_SIZE / 2;
                const cy = ty * CITY_TILE_SIZE + CITY_TILE_SIZE / 2;
                const hw = 10 + margin;
                const hh = 8 + margin;
                return ![[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]].some(([dx, dy]) => isMapPointBlocked(mapData, cx + dx, cy + dy));
            };
            // 사방에 여유가 있는 자리를 먼저, 없으면 몸이 겨우 들어가는 자리라도 쓴다
            const tile =
                findTileInFrontOfDoor(mapData.solid, door.doorX, door.doorY, (x, y) => standWithMargin(x, y, 6)) ||
                findTileInFrontOfDoor(mapData.solid, door.doorX, door.doorY, (x, y) => standWithMargin(x, y, 0));
            if (tile) {
                sx = tile.x * CITY_TILE_SIZE + CITY_TILE_SIZE / 2;
                sy = tile.y * CITY_TILE_SIZE + CITY_TILE_SIZE / 2;
            }
        }
        playerRef.current = {
            x: sx,
            y: sy,
            dir: 'down',
            moving: false,
            animTimer: 0,
            walkFrame: 1,
            path: [],
            pendingPortal: null,
            pendingNpc: null
        };
        trailRef.current = Array.from({ length: 64 }, () => ({ x: sx, y: sy, dir: 'down' as SpriteDirection }));
        npcsRef.current = mapData.npcs.map(n => ({
            ...n,
            px: n.x * CITY_TILE_SIZE + CITY_TILE_SIZE / 2,
            py: n.y * CITY_TILE_SIZE + CITY_TILE_SIZE / 2,
            targetX: n.x,
            targetY: n.y,
            waitTimer: 1.2 + Math.random() * 2.5,
            walkFrame: 1,
            animTimer: 0
        }));
        setDialogue(null);
    }, [mapData]);

    // 약속 NPC & 우연한 만남 NPC 실시간 동기화
    useEffect(() => {
        const baseNpcs = npcsRef.current.filter(n => !n.appointment && !n.randomNpc);
        const allKnownNpcs = [
            ...(character.companions || []),
            ...(character.inactiveCompanions || []),
            ...(character.socialNetwork || []),
            ...(character.schoolData?.classmates || []),
            ...(character.clubData?.clubMembers || [])
        ];
        const findWalkableOffset = (slotIdx: number) => {
            const baseX = mapData.spawnPos.x;
            const baseY = mapData.spawnPos.y;
            const offsets = [
                [2, 1], [-2, 1], [1, 2], [-1, 2], [2, -1], [-2, -1], [3, 0], [-3, 0], [0, 3], [3, 2], [-3, 2], [2, 3], [-2, 3]
            ];
            for (let step = 0; step < offsets.length; step++) {
                const [ox, oy] = offsets[(step + slotIdx) % offsets.length];
                const cx = baseX + ox;
                const cy = baseY + oy;
                if (
                    cy >= 1 &&
                    cy < mapData.solid.length - 1 &&
                    cx >= 1 &&
                    cx < (mapData.solid[0]?.length || 0) - 1 &&
                    !mapData.solid[cy][cx]
                ) {
                    return { spawnTx: cx, spawnTy: cy };
                }
            }
            return { spawnTx: baseX, spawnTy: baseY };
        };

        const apptNpcs = activeAppointments.map((appt, idx) => {
            const matched = allKnownNpcs.find(n => n.id === appt.targetId || n.name === appt.targetName);
            const resolved = resolveEntityRpgSprite(
                (matched as any) || { id: appt.targetId || appt.id, name: appt.targetName },
                region,
                nation
            );
            const { regionKey, genderKey } = resolved;
            const { spawnTx, spawnTy } = findWalkableOffset(idx);
            return {
                id: `appt_${appt.id}`,
                name: appt.targetName,
                role: appt.type === 'duel' ? '⚔️ 결투 약속' : '📅 약속 상대',
                regionKey,
                gender: genderKey,
                spriteKey: `${regionKey}_${genderKey}`,
                spriteUrl: resolved.url,
                x: spawnTx,
                y: spawnTy,
                homeX: spawnTx,
                homeY: spawnTy,
                dir: 'down' as SpriteDirection,
                dialogues: [
                    appt.note || `${appt.targetName}: "약속 시간(${appt.appointmentTime || '지금'})에 맞춰 와주셨군요!"`
                ],
                px: spawnTx * CITY_TILE_SIZE + CITY_TILE_SIZE / 2,
                py: spawnTy * CITY_TILE_SIZE + CITY_TILE_SIZE / 2,
                targetX: spawnTx,
                targetY: spawnTy,
                waitTimer: 999,
                walkFrame: 1,
                animTimer: 0,
                appointment: appt
            };
        });

        const randomEncounterNpcs = dailyRandomNpcs.map((rNpc, idx) => {
            const resolved = resolveEntityRpgSprite(rNpc as any, region, nation);
            const { regionKey, genderKey } = resolved;
            const { spawnTx, spawnTy } = findWalkableOffset(activeAppointments.length + idx);
            return {
                id: `rand_${rNpc.id}`,
                name: rNpc.name,
                role: '✨ 우연한 만남',
                regionKey,
                gender: genderKey,
                spriteKey: `${regionKey}_${genderKey}`,
                spriteUrl: resolved.url,
                x: spawnTx,
                y: spawnTy,
                homeX: spawnTx,
                homeY: spawnTy,
                dir: 'down' as SpriteDirection,
                dialogues: [`${rNpc.name}: "어머, 이런 곳에서 우연히 마주치다니 반갑군요!"`],
                px: spawnTx * CITY_TILE_SIZE + CITY_TILE_SIZE / 2,
                py: spawnTy * CITY_TILE_SIZE + CITY_TILE_SIZE / 2,
                targetX: spawnTx,
                targetY: spawnTy,
                waitTimer: 3.0 + Math.random() * 2.0,
                walkFrame: 1,
                animTimer: 0,
                randomNpc: rNpc
            };
        });

        npcsRef.current = [...baseNpcs, ...apptNpcs, ...randomEncounterNpcs];
    }, [activeAppointments, dailyRandomNpcs, mapData, character.socialNetwork, character.schoolData, nation]);

    // 컨테이너 리사이즈 감지
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const update = () => {
            const rect = el.getBoundingClientRect();
            if (rect.width > 100 && rect.height > 100) {
                setCanvasSize({
                    width: Math.floor(rect.width),
                    height: Math.floor(rect.height)
                });
            }
        };
        update();
        const obs = new ResizeObserver(update);
        obs.observe(el);
        return () => obs.disconnect();
    }, []);

    // 포탈 실행 핸들러
    const triggerPortalAction = useCallback(
        (portal: CityPortalNode) => {
            lastCityExit = { cityKey: `${nation}|${city}`, portalId: portal.id, doorX: portal.doorX, doorY: portal.doorY };
            switch (portal.actionType) {
                case 'district':
                    onEnterCity(portal.district, portal.openHuntMap);
                    break;
                case 'dungeon':
                    onOpenDungeon();
                    break;
                case 'world_map':
                    onOpenMap();
                    break;
                case 'base':
                    onOpenBase?.();
                    break;
                case 'elf_city':
                    onOpenElfCity?.();
                    break;
                case 'beast_city':
                    onOpenBeastCity?.();
                    break;
                case 'demon_city':
                    onOpenDemonCity?.();
                    break;
                case 'transcendent_arena':
                    onOpenTranscendentArena?.();
                    break;
                case 'abyss_tower':
                    onOpenAbyssTower?.();
                    break;
            }
        },
        [
            onEnterCity,
            onOpenDungeon,
            onOpenMap,
            onOpenBase,
            onOpenElfCity,
            onOpenBeastCity,
            onOpenDemonCity,
            onOpenTranscendentArena,
            onOpenAbyssTower
        ]
    );

    // 가장 가까운 상호작용 대상 찾기 (문/포탈/NPC)
    const findNearbyInteractable = useCallback(() => {
        const p = playerRef.current;
        const tileX = Math.floor(p.x / CITY_TILE_SIZE);
        const tileY = Math.floor(p.y / CITY_TILE_SIZE);

        // 1. 포탈/건물 문 (현재 타일 또는 1칸 이내)
        let closestPortal: CityPortalNode | null = null;
        let minPortalDist = Infinity;
        for (const portal of mapData.portals) {
            const dx = portal.doorX - tileX;
            const dy = portal.doorY - tileY;
            const d = Math.hypot(dx, dy);
            // 그림 맵의 성문은 지붕 밑동이 막혀 있어 문 칸 가까이 설 수 없으므로 입장 범위를 넓힌다
            const range = mapData.illustratedUrl && portal.actionType === 'world_map' ? 3.2 : 1.6;
            if (d <= range && d < minPortalDist) {
                minPortalDist = d;
                closestPortal = portal;
            }
        }
        if (closestPortal) {
            return { type: 'portal' as const, portal: closestPortal };
        }

        // 2. NPC (1.6타일 이내)
        for (const npc of npcsRef.current) {
            const d = Math.hypot(npc.px - p.x, npc.py - p.y) / CITY_TILE_SIZE;
            if (d <= 1.65) {
                return { type: 'npc' as const, npc };
            }
        }

        return null;
    }, [mapData]);

    // 상호작용 버튼 / Space / Enter 처리
    const handleInteract = useCallback(() => {
        if (dialogue) {
            const curLine = dialogue.lines[dialogue.lineIndex] || '';
            if (typedChars < curLine.length) {
                setTypedChars(curLine.length);
                return;
            }
            if (dialogue.lineIndex + 1 < dialogue.lines.length) {
                setDialogue({ ...dialogue, lineIndex: dialogue.lineIndex + 1 });
                setTypedChars(0);
            } else {
                setDialogue(null);
                setTypedChars(0);
            }
            return;
        }

        const target = findNearbyInteractable();
        if (!target) return;
        if (target.type === 'portal') {
            triggerPortalAction(target.portal);
        } else if (target.type === 'npc') {
            // NPC가 플레이어를 바라보도록 회전
            const p = playerRef.current;
            const dx = p.x - target.npc.px;
            const dy = p.y - target.npc.py;
            if (Math.abs(dx) > Math.abs(dy)) {
                target.npc.dir = dx > 0 ? 'right' : 'left';
            } else {
                target.npc.dir = dy > 0 ? 'down' : 'up';
            }
            if ((target.npc as any).appointment) {
                setSelectedAppointment((target.npc as any).appointment);
                return;
            }
            if ((target.npc as any).randomNpc) {
                setSelectedRandomNpc((target.npc as any).randomNpc);
                return;
            }
            setDialogue({
                npcName: target.npc.name,
                npcRole: target.npc.role,
                spriteUrl: target.npc.spriteUrl || getRpgSpriteUrlByKey(target.npc.spriteKey || `${target.npc.regionKey}_${target.npc.gender}`),
                lines: target.npc.dialogues,
                lineIndex: 0
            });
            setTypedChars(0);
        }
    }, [dialogue, typedChars, findNearbyInteractable, triggerPortalAction]);

    // 타자기 텍스트 효과
    useEffect(() => {
        if (!dialogue) return;
        const curLine = dialogue.lines[dialogue.lineIndex] || '';
        if (typedChars >= curLine.length) return;
        const timer = setTimeout(() => {
            setTypedChars(c => Math.min(curLine.length, c + 2));
        }, 22);
        return () => clearTimeout(timer);
    }, [dialogue, typedChars]);

    // 키보드 입력 리스너
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const tag = (e.target as HTMLElement)?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

            const k = e.key.toLowerCase();
            if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'shift'].includes(k)) {
                e.preventDefault();
                keysPressedRef.current.add(k);
                // 키보드 조작 시 자동 이동 경로 취소
                playerRef.current.path = [];
                playerRef.current.pendingPortal = null;
                playerRef.current.pendingNpc = null;
            } else if (k === ' ' || k === 'enter' || k === 'e') {
                e.preventDefault();
                handleInteract();
            } else if (k === 'escape' && dialogueOpenRef.current) {
                setDialogue(null);
            }
        };
        const onKeyUp = (e: KeyboardEvent) => {
            keysPressedRef.current.delete(e.key.toLowerCase());
        };
        const onBlur = () => {
            keysPressedRef.current.clear();
            dpadDirRef.current = null;
        };

        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('blur', onBlur);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('blur', onBlur);
        };
    }, [handleInteract]);

    // 캔버스 클릭/터치 이동 & 건물/NPC 클릭 상호작용
    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (dialogue) {
            handleInteract();
            return;
        }
        try {
            if (localStorage.getItem('shinryoku_touch_move') === 'false') return;
        } catch {
            // ignore storage errors
        }
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = mapRect(canvas, e);
        const zoom = cameraRef.current.zoom || 1;
        let worldX = (e.clientX - rect.left) / zoom + cameraRef.current.x;
        let worldY = (e.clientY - rect.top) / zoom + cameraRef.current.y;
        const beltCam = beltCamRef.current;
        if (beltCam.flat !== 1) {
            // 서 있는 인물의 몸이나 건물 벽·지붕을 눌러도 그 인물·건물이 잡히게 한다
            const pick = beltPick(beltCam, e.clientX - rect.left, e.clientY - rect.top, mapData.cols * CITY_TILE_SIZE);
            const people = [...npcsRef.current.map(n => ({ x: n.px, y: n.py })), ...followers.map((_, i) => trailRef.current[Math.min(trailRef.current.length - 1, (i + 1) * 10)]).filter(Boolean)];
            const hit = people.filter(o => Math.abs(o.x - pick.wx) <= 18 && pick.up(o.y + 12) <= 4 && pick.up(o.y + 12) >= -52).sort((a, b) => b.y - a.y)[0];
            const door = hit ? null : mapData.portals.filter(pt => {
                if (pt.actionType === 'world_map') return false;
                const foot = (pt.buildingY + pt.buildingH) * CITY_TILE_SIZE;
                const half = pt.buildingW * CITY_TILE_SIZE * 0.6;
                const up = pick.up(foot);
                return Math.abs((pt.buildingX + pt.buildingW / 2) * CITY_TILE_SIZE - pick.wx) <= half && up <= 8 && up >= -half * 1.5;
            }).sort((a, b) => b.buildingY - a.buildingY)[0];
            worldX = hit ? hit.x : door ? (door.doorX + 0.5) * CITY_TILE_SIZE : pick.wx;
            worldY = hit ? hit.y : door ? (door.doorY + 0.5) * CITY_TILE_SIZE : pick.gy;
        }
        const tx = Math.floor(worldX / CITY_TILE_SIZE);
        const ty = Math.floor(worldY / CITY_TILE_SIZE);

        const p = playerRef.current;
        const start = {
            x: Math.floor(p.x / CITY_TILE_SIZE),
            y: Math.floor(p.y / CITY_TILE_SIZE)
        };

        // 0. 뒤따라오는 동료(팔로워) 클릭 체크 -> 즉시 동료 정보창 열기
        if (onInspectCompanion && followers.length > 0) {
            for (let idx = 0; idx < followers.length; idx++) {
                const trailIdx = Math.min(trailRef.current.length - 1, (idx + 1) * 10);
                const fpt = trailRef.current[trailIdx];
                if (!fpt) continue;
                if (Math.hypot(fpt.x - worldX, (fpt.y - 8) - worldY) <= CITY_TILE_SIZE * 0.72) {
                    onInspectCompanion(followers[idx].id);
                    return;
                }
            }
        }

        // 1. 건물 영역 클릭 체크 -> 해당 건물 문 앞으로 이동 후 자동 입장
        const clickedPortal = mapData.portals.find(
            pt =>
                tx >= pt.buildingX &&
                tx < pt.buildingX + pt.buildingW &&
                ty >= pt.buildingY &&
                ty <= pt.buildingY + pt.buildingH
        );
        if (clickedPortal) {
            const path = findPathBFS(mapData.solid, start, { x: clickedPortal.doorX, y: clickedPortal.doorY });
            if (path.length === 0 && Math.hypot(clickedPortal.doorX - start.x, clickedPortal.doorY - start.y) <= 1.5) {
                triggerPortalAction(clickedPortal);
            } else {
                p.path = path;
                p.pendingPortal = clickedPortal;
                p.pendingNpc = null;
            }
            return;
        }

        // 2. NPC 클릭 체크
        const clickedNpc = npcsRef.current.find(
            n => Math.hypot(n.px - worldX, n.py - worldY) <= CITY_TILE_SIZE * 0.85
        );
        if (clickedNpc) {
            const ntx = Math.floor(clickedNpc.px / CITY_TILE_SIZE);
            const nty = Math.floor(clickedNpc.py / CITY_TILE_SIZE);
            if (Math.hypot(ntx - start.x, nty - start.y) <= 1.6) {
                if ((clickedNpc as any).appointment) {
                    setSelectedAppointment((clickedNpc as any).appointment);
                    return;
                }
                if ((clickedNpc as any).randomNpc) {
                    setSelectedRandomNpc((clickedNpc as any).randomNpc);
                    return;
                }
                setDialogue({
                    npcName: clickedNpc.name,
                    npcRole: clickedNpc.role,
                    spriteUrl: clickedNpc.spriteUrl || getRpgSpriteUrlByKey(clickedNpc.spriteKey || `${clickedNpc.regionKey}_${clickedNpc.gender}`),
                    lines: clickedNpc.dialogues,
                    lineIndex: 0
                });
                setTypedChars(0);
            } else {
                p.path = findPathBFS(mapData.solid, start, { x: ntx, y: nty });
                p.pendingNpc = clickedNpc;
                p.pendingPortal = null;
            }
            return;
        }

        // 3. 일반 바닥 클릭 -> 최단 경로 이동
        const path = findPathBFS(mapData.solid, start, { x: tx, y: ty });
        p.path = path;
        p.pendingPortal = null;
        p.pendingNpc = null;
    };

    // 3. 메인 60fps 게임 루프 (업데이트 + 렌더링)
    useEffect(() => {
        let rafId = 0;
        let lastTs = performance.now();
        let uiSyncAccum = 0;

        const isSolidPixel = (px: number, py: number): boolean => {
            const halfW = 10;
            const halfH = 8;
            const corners = [
                [px - halfW, py - halfH],
                [px + halfW, py - halfH],
                [px - halfW, py + halfH],
                [px + halfW, py + halfH]
            ];
            for (const [cx, cy] of corners) {
                const tx = Math.floor(cx / CITY_TILE_SIZE);
                const ty = Math.floor(cy / CITY_TILE_SIZE);
                if (tx < 0 || ty < 0 || tx >= mapData.cols || ty >= mapData.rows) return true;
                // 통짜 그림 맵은 칸이 아니라 픽셀 단위 사각형으로 막는다
                if (mapData.blockRects || mapData.walkRects) {
                    if (isMapPointBlocked(mapData, cx, cy)) return true;
                } else if (mapData.solid[ty][tx]) return true;
            }
            return false;
        };

        const renderSprite = (
            ctx: CanvasRenderingContext2D,
            url: string,
            cx: number,
            footY: number,
            dir: SpriteDirection,
            walkFrame: number,
            rKey: RpgSpriteRegionKey,
            gKey: RpgSpriteGenderKey
        ) => {
            const img = getCachedRpgSpriteImage(url);
            const drawSize = 46;
            if (img && img.complete && img.naturalWidth > 0) {
                // 발밑 그림자
                ctx.fillStyle = 'rgba(0,0,0,0.32)';
                ctx.beginPath();
                ctx.ellipse(cx, footY - 2, 12, 5, 0, 0, Math.PI * 2);
                ctx.fill();

                const cellW = img.naturalWidth / 3;
                const cellH = img.naturalHeight / 4;
                const row = DIRECTION_ROW_MAP[dir] ?? 0;
                const col = Math.max(0, Math.min(2, walkFrame));
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(
                    img,
                    col * cellW,
                    row * cellH,
                    cellW,
                    cellH,
                    Math.round(cx - drawSize / 2),
                    Math.round(footY - drawSize + 4),
                    drawSize,
                    drawSize
                );
            } else {
                drawFallbackChibiSprite(ctx, cx, footY, drawSize, dir, walkFrame, rKey, gKey);
            }
        };

        const loop = (now: number) => {
            // 창에 완전히 가려진 동안은 다시 그리지 않는다
            if (isCanvasCovered(canvasRef.current)) {
                rafId = requestAnimationFrame(loop);
                return;
            }
            const dt = Math.min(0.05, (now - lastTs) / 1000);
            lastTs = now;

            const p = playerRef.current;
            const keys = keysPressedRef.current;

            // --- A. 플레이어 이동 업데이트 ---
            if (!dialogueOpenRef.current) {
                let vx = 0;
                let vy = 0;
                if (keys.has('arrowup') || keys.has('w') || dpadDirRef.current === 'up') vy -= 1;
                if (keys.has('arrowdown') || keys.has('s') || dpadDirRef.current === 'down') vy += 1;
                if (keys.has('arrowleft') || keys.has('a') || dpadDirRef.current === 'left') vx -= 1;
                if (keys.has('arrowright') || keys.has('d') || dpadDirRef.current === 'right') vx += 1;
                if (dpadVectorRef.current.vx !== 0 || dpadVectorRef.current.vy !== 0) {
                    vx = dpadVectorRef.current.vx;
                    vy = dpadVectorRef.current.vy;
                }
({ vx, vy } = dashInput(vx, vy, p.path.length > 0));
if (vx === 0 && vy === 0 && p.path.length > 0) {
    const at = Math.min(p.path.length, Math.floor(190 / CITY_TILE_SIZE)) - 1;
    const tile = p.path[at];
    if (tile && blinkJump(p, tile.x * CITY_TILE_SIZE + CITY_TILE_SIZE / 2 - p.x, tile.y * CITY_TILE_SIZE + CITY_TILE_SIZE / 2 - p.y, isSolidPixel,
        Math.hypot(tile.x * CITY_TILE_SIZE + CITY_TILE_SIZE / 2 - p.x, tile.y * CITY_TILE_SIZE + CITY_TILE_SIZE / 2 - p.y))) p.path = p.path.slice(at + 1);
} else if (blinkJump(p, vx, vy, isSolidPixel)) {
    p.path = [];
}

                const isRunning = keys.has('shift');
                const speed = (isRunning ? 225 : 148) * dashBoost() * dt;

                if (vx !== 0 || vy !== 0) {
                    const len = Math.hypot(vx, vy);
                    vx = (vx / len) * speed;
                    vy = (vy / len) * speed;

                    if (Math.abs(vx) > Math.abs(vy)) {
                        p.dir = vx > 0 ? 'right' : 'left';
                    } else {
                        p.dir = vy > 0 ? 'down' : 'up';
                    }

                    const nextX = p.x + vx;
                    const nextY = p.y + vy;
                    let moved = false;
                    if (!isSolidPixel(nextX, p.y)) {
                        p.x = nextX;
                        moved = true;
                    }
                    if (!isSolidPixel(p.x, nextY)) {
                        p.y = nextY;
                        moved = true;
                    }
                    p.moving = moved;
                } else if (p.path.length > 0) {
                    const nextTile = p.path[0];
                    const tx = nextTile.x * CITY_TILE_SIZE + CITY_TILE_SIZE / 2;
                    const ty = nextTile.y * CITY_TILE_SIZE + CITY_TILE_SIZE / 2;
                    const dx = tx - p.x;
                    const dy = ty - p.y;
                    const dist = Math.hypot(dx, dy);
                    if (dist <= speed + 1.5) {
                        p.x = tx;
                        p.y = ty;
                        p.path.shift();
                        if (p.path.length === 0) {
                            if (p.pendingPortal) {
                                const pt = p.pendingPortal;
                                p.pendingPortal = null;
                                triggerPortalAction(pt);
                            } else if (p.pendingNpc) {
                                const npc = p.pendingNpc as any;
                                p.pendingNpc = null;
                                if (npc.appointment) {
                                    setSelectedAppointment(npc.appointment);
                                } else if (npc.randomNpc) {
                                    setSelectedRandomNpc(npc.randomNpc);
                                } else {
                                    setDialogue({
                                        npcName: npc.name,
                                        npcRole: npc.role,
                                        spriteUrl: npc.spriteUrl,
                                        lines: npc.dialogues,
                                        lineIndex: 0
                                    });
                                    setTypedChars(0);
                                }
                            }
                        }
                    } else {
                        p.x += (dx / dist) * speed;
                        p.y += (dy / dist) * speed;
                        p.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
                    }
                    p.moving = true;
                } else {
                    p.moving = false;
                }

                // 걷기 애니메이션 & 트레일 & 발자국 파티클
                if (p.moving) {
                    p.animTimer += dt * (isRunning ? 10 : 6.8);
                    const seq = [0, 1, 2, 1];
                    p.walkFrame = seq[Math.floor(p.animTimer) % 4];

                    const head = trailRef.current[0];
                    if (!head || Math.hypot(head.x - p.x, head.y - p.y) >= 4) {
                        trailRef.current.unshift({ x: p.x, y: p.y, dir: p.dir });
                        if (trailRef.current.length > 80) trailRef.current.pop();
                    }

                    if (Math.random() < 0.22) {
                        particlesRef.current.push({
                            x: p.x + (Math.random() - 0.5) * 10,
                            y: p.y + 4,
                            vx: (Math.random() - 0.5) * 14,
                            vy: -Math.random() * 12,
                            life: 0.35,
                            maxLife: 0.35
                        });
                    }
                } else {
                    p.walkFrame = 1;
                }
            } else {
                p.moving = false;
                p.walkFrame = 1;
            }

            // --- B. NPC 자율 배회 업데이트 ---
            npcsRef.current.forEach(npc => {
                if (dialogueOpenRef.current) {
                    npc.walkFrame = 1;
                    return;
                }
                const tx = npc.targetX * CITY_TILE_SIZE + CITY_TILE_SIZE / 2;
                const ty = npc.targetY * CITY_TILE_SIZE + CITY_TILE_SIZE / 2;
                const dx = tx - npc.px;
                const dy = ty - npc.py;
                const dist = Math.hypot(dx, dy);

                if (dist > 2) {
                    const nSpeed = 48 * dt;
                    npc.px += (dx / dist) * Math.min(dist, nSpeed);
                    npc.py += (dy / dist) * Math.min(dist, nSpeed);
                    npc.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
                    npc.animTimer += dt * 5;
                    npc.walkFrame = [0, 1, 2, 1][Math.floor(npc.animTimer) % 4];
                } else {
                    npc.walkFrame = 1;
                    npc.waitTimer -= dt;
                    if (npc.waitTimer <= 0) {
                        npc.waitTimer = 2.0 + Math.random() * 3.0;
                        const dirs = [
                            [1, 0],
                            [-1, 0],
                            [0, 1],
                            [0, -1]
                        ];
                        const [ddx, ddy] = dirs[Math.floor(Math.random() * dirs.length)];
                        const nx = npc.targetX + ddx;
                        const ny = npc.targetY + ddy;
                        if (
                            Math.abs(nx - npc.homeX) <= 2 &&
                            Math.abs(ny - npc.homeY) <= 2 &&
                            nx > 1 &&
                            nx < mapData.cols - 2 &&
                            ny > 1 &&
                            ny < mapData.rows - 2 &&
                            !mapData.solid[ny][nx] &&
                            mapData.tiles[ny][nx] !== 'door' &&
                            mapData.tiles[ny][nx] !== 'portal'
                        ) {
                            npc.targetX = nx;
                            npc.targetY = ny;
                        }
                    }
                }
            });

            // --- C. 파티클 업데이트 ---
            particlesRef.current = particlesRef.current
                .map(pt => ({ ...pt, x: pt.x + pt.vx * dt, y: pt.y + pt.vy * dt, life: pt.life - dt }))
                .filter(pt => pt.life > 0);

            // --- D. 근접 상호작용 프롬프트 주기적 동기화 ---
            uiSyncAccum += dt;
            if (uiSyncAccum >= 0.12) {
                uiSyncAccum = 0;
                const near = findNearbyInteractable();
                if (near?.type === 'portal') {
                    setNearbyLabel(`[Space / E] ${near.portal.label} 입장`);
                } else if (near?.type === 'npc') {
                    setNearbyLabel(`[Space / E] ${near.npc.name}에게 말 걸기`);
                } else {
                    setNearbyLabel('');
                }
            }

            // --- E. 카메라 추적 (항상 캔버스 전체를 빈 여백 없이 꽉 채우는 쯔꾸르 줌) ---
            const worldW = mapData.cols * CITY_TILE_SIZE;
            const worldH = mapData.rows * CITY_TILE_SIZE;
            const viewW = canvasSize.width;
            const viewH = canvasSize.height;

            const zoom = Math.max(zoomRef.current, viewW / worldW, viewH / worldH);
            cameraRef.current.zoom = zoom;
            const visibleWorldW = viewW / zoom;
            const visibleWorldH = viewH / zoom;

            const desiredCamX = Math.max(0, Math.min(Math.max(0, worldW - visibleWorldW), p.x - visibleWorldW / 2));
            const desiredCamY = Math.max(0, Math.min(Math.max(0, worldH - visibleWorldH), p.y - visibleWorldH / 2));
            cameraRef.current.x += (desiredCamX - cameraRef.current.x) * Math.min(1, dt * 10);
            cameraRef.current.y += (desiredCamY - cameraRef.current.y) * Math.min(1, dt * 10);

            const beltOn = Boolean(mapData.beltTiles);
            const sky = 150;
            const beltCam = beltOn ? beltTileCamera(p.x, p.y, viewW, viewH, worldW, worldH, sky) : flatCam();
            beltCamRef.current = beltCam;
            const flat = beltCam.flat;

            // --- F. 캔버스 렌더링 ---
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (beltOn) untiltMap(canvas);
            else tiltMap(canvas, (playerRef.current.x - cameraRef.current.x) * (cameraRef.current.zoom || 1));
            if (ctx) {
                // 깔끔한 단색 다크 배경으로 초기화 (흐릿한 도시 일러스트 투과 제거)
                ctx.fillStyle = '#090d16';
                ctx.fillRect(0, 0, viewW, viewH);

                // 정수 픽셀로 맞춰야 타일 사이에 가는 틈(격자선)이 생기지 않는다
                const camX = beltOn ? beltCam.x : Math.round(cameraRef.current.x);
                const camY = beltOn ? beltCam.y : Math.round(cameraRef.current.y);
                const pal = mapData.palette;
                const ts = CITY_TILE_SIZE;
                const groundTex = getGroundTileTextures(mapData.cultureKey, pal);
                const waterFrameIdx = Math.floor(now / 360) % groundTex.waterFrames.length;

                ctx.save();
                if (beltOn) ctx.scale(beltCam.fz, beltCam.fz * flat);
                else ctx.scale(zoom, zoom);
                ctx.translate(-camX, -camY);
                ctx.imageSmoothingEnabled = false;

                // Layer 1: 고품질 AI 지형 타일 PNG 100% 선명하게 렌더링
                ctx.save();
                ctx.globalAlpha = 1;
                const aiGround = getCachedCityAssetImage(getTerrainTileUrl(mapData.cultureKey, 'ground'));
                const aiRoad = getCachedCityAssetImage(getTerrainTileUrl(mapData.cultureKey, 'road'));
                const aiPlaza = getCachedCityAssetImage(getTerrainTileUrl(mapData.cultureKey, 'plaza'));
                const aiRoyalRoad = getCachedCityAssetImage(getTerrainTileUrl(mapData.cultureKey, 'royal_road'));
                const aiWall = getCachedCityAssetImage(getTerrainTileUrl(mapData.cultureKey, 'wall'));
                const aiWater = getCachedCityAssetImage(getTerrainTileUrl(mapData.cultureKey, 'water'));
                const isImgReady = (img: HTMLImageElement | null): img is HTMLImageElement =>
                    Boolean(img && img.complete && img.naturalWidth > 0);

                // 통짜 일러스트 맵: 타일 대신 그림 한 장을 깐다 (아래 타일 반복문은 0번 돈다)
                if (beltOn) {
                    const hour = parseInt((currentTime || '08:00').split(':')[0], 10) || 8;
                    const tone = hour >= 20 || hour < 5 ? ['#0b1230', '#2a3a66'] : hour >= 17 ? ['#5b4a7a', '#f0a36b'] : ['#6fa8d6', '#dcebd8'];
                    const grad = ctx.createLinearGradient(0, -sky / BELT_FLAT, 0, 0);
                    grad.addColorStop(0, tone[0]);
                    grad.addColorStop(1, tone[1]);
                    ctx.fillStyle = grad;
                    ctx.fillRect(0, -sky / BELT_FLAT - 2, worldW, sky / BELT_FLAT + 3);
                } else if (illustrated) {
                    const illusImg = getCachedCityAssetImage(mapData.illustratedUrl as string);
                    if (isImgReady(illusImg)) {
                        ctx.imageSmoothingEnabled = true;
                        ctx.drawImage(illusImg, 0, 0, mapData.cols * ts, mapData.rows * ts);
                        ctx.imageSmoothingEnabled = false;
                    }
                }
                for (let y = 0; y < (illustrated ? 0 : mapData.rows); y++) {
                    for (let x = 0; x < mapData.cols; x++) {
                        const t = mapData.tiles[y][x];
                        const px = x * ts;
                        const py = y * ts;
                        const variantIdx = (x * 7 + y * 13) & 3;

                        if (t === 'royal_road') {
                            if (isImgReady(aiRoyalRoad)) ctx.drawImage(aiRoyalRoad, px, py, ts, ts);
                            else ctx.drawImage(groundTex.royalRoad, px, py);
                        } else if (t === 'road') {
                            if (isImgReady(aiRoad)) ctx.drawImage(aiRoad, px, py, ts, ts);
                            else ctx.drawImage(groundTex.road, px, py);
                            // 잔디와 맞닿는 경계에 자연스러운 연석 그림자/테두리
                            ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
                            if (y > 0 && mapData.tiles[y - 1][x] === 'grass') ctx.fillRect(px, py, ts, 2);
                            if (y < mapData.rows - 1 && mapData.tiles[y + 1][x] === 'grass') ctx.fillRect(px, py + ts - 2, ts, 2);
                            if (x > 0 && mapData.tiles[y][x - 1] === 'grass') ctx.fillRect(px, py, 2, ts);
                            if (x < mapData.cols - 1 && mapData.tiles[y][x + 1] === 'grass') ctx.fillRect(px + ts - 2, py, 2, ts);
                        } else if (t === 'plaza' || t === 'fountain') {
                            if (isImgReady(aiPlaza)) ctx.drawImage(aiPlaza, px, py, ts, ts);
                            else ctx.drawImage(groundTex.plaza, px, py);
                        } else if (t === 'water') {
                            if (isImgReady(aiWater)) {
                                ctx.drawImage(aiWater, px, py, ts, ts);
                                // 살아있는 수면 반짝임 오버레이
                                const shimmer = 0.06 + Math.sin(now * 0.004 + x * 0.9 + y * 0.7) * 0.05;
                                ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0, shimmer)})`;
                                ctx.fillRect(px + ((x * 9 + waterFrameIdx * 6) % 24), py + 10 + (y % 3) * 8, 10, 2);
                            } else {
                                ctx.drawImage(groundTex.waterFrames[waterFrameIdx], px, py);
                            }
                            // 연못 다듬기: 깊이감(가운데 진하게) + 연잎 + 가끔 퍼지는 물결 + 두꺼운 돌 테두리
                            const wTop = y > 0 && mapData.tiles[y - 1][x] !== 'water';
                            const wBottom = y < mapData.rows - 1 && mapData.tiles[y + 1][x] !== 'water';
                            const wLeft = x > 0 && mapData.tiles[y][x - 1] !== 'water';
                            const wRight = x < mapData.cols - 1 && mapData.tiles[y][x + 1] !== 'water';
                            const edgeCount = Number(wTop) + Number(wBottom) + Number(wLeft) + Number(wRight);
                            ctx.fillStyle = `rgba(8, 47, 73, ${edgeCount === 0 ? 0.32 : 0.18})`;
                            ctx.fillRect(px, py, ts, ts);
                            if (wTop) {
                                // 위쪽 돌 테두리 아래로 지는 그림자
                                ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
                                ctx.fillRect(px, py + 5, ts, 6);
                            }
                            const seedW = (x * 73856093) ^ (y * 19349663);
                            if ((seedW & 7) === 1 || (seedW & 7) === 4) {
                                // 연잎 (+ 가끔 분홍 연꽃)
                                const lx = px + 10 + (seedW & 15);
                                const ly = py + 12 + ((seedW >> 4) & 11);
                                ctx.fillStyle = '#2f7d32';
                                ctx.beginPath();
                                ctx.arc(lx, ly, 6, 0.35, Math.PI * 2 - 0.1);
                                ctx.lineTo(lx, ly);
                                ctx.fill();
                                ctx.fillStyle = 'rgba(255,255,255,0.12)';
                                ctx.fillRect(lx - 3, ly - 3, 3, 1);
                                if ((seedW & 7) === 4) {
                                    ctx.fillStyle = '#f9a8d4';
                                    ctx.beginPath();
                                    ctx.arc(lx + 1, ly - 1, 2.5, 0, Math.PI * 2);
                                    ctx.fill();
                                }
                            }
                            const ripT = ((now * 0.0004 + (seedW & 255) / 255) % 1);
                            if ((seedW & 3) === 2) {
                                ctx.strokeStyle = `rgba(224, 242, 254, ${0.35 * (1 - ripT)})`;
                                ctx.lineWidth = 1;
                                ctx.beginPath();
                                ctx.ellipse(px + ts / 2, py + ts / 2, 3 + ripT * 12, 1.5 + ripT * 5, 0, 0, Math.PI * 2);
                                ctx.stroke();
                            }
                            // 돌 테두리 (윗면 밝게, 아랫줄 어둡게)
                            const rim = 5;
                            const drawRim = (rx: number, ry: number, rw: number, rh: number) => {
                                ctx.fillStyle = '#64748b';
                                ctx.fillRect(rx, ry, rw, rh);
                                ctx.fillStyle = '#94a3b8';
                                ctx.fillRect(rx, ry, rw, 1.5);
                                ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
                                if (rw > rh) {
                                    for (let sx = rx + 9; sx < rx + rw; sx += 12) ctx.fillRect(sx, ry, 1, rh);
                                } else {
                                    for (let sy = ry + 9; sy < ry + rh; sy += 12) ctx.fillRect(rx, sy, rw, 1);
                                }
                            };
                            if (wTop) drawRim(px, py, ts, rim);
                            if (wBottom) drawRim(px, py + ts - rim, ts, rim);
                            if (wLeft) drawRim(px, py, rim, ts);
                            if (wRight) drawRim(px + ts - rim, py, rim, ts);
                        } else if (t === 'wall') {
                            if (isImgReady(aiWall)) ctx.drawImage(aiWall, px, py, ts, ts);
                            else ctx.drawImage(groundTex.wall, px, py);
                        } else if (t === 'flower') {
                            if (isImgReady(aiGround)) {
                                ctx.drawImage(aiGround, px, py, ts, ts);
                                // AI 잔디 위 작은 꽃잎 포인트
                                ctx.fillStyle = '#f472b6';
                                ctx.fillRect(px + 9, py + 11, 4, 4);
                                ctx.fillStyle = '#fde047';
                                ctx.fillRect(px + 24, py + 19, 4, 4);
                                ctx.fillStyle = '#38bdf8';
                                ctx.fillRect(px + 15, py + 28, 3, 3);
                            } else {
                                ctx.drawImage(groundTex.flower, px, py);
                            }
                        } else {
                            if (isImgReady(aiGround)) ctx.drawImage(aiGround, px, py, ts, ts);
                            else ctx.drawImage(groundTex.grassVariants[variantIdx], px, py);
                        }

                        // 중앙 분수대 디테일 (고품질 PNG가 없을 때만 기본 타일 분수 표시)
                        if (t === 'fountain') {
                            const fountainImg = getCachedCityAssetImage(getCultureAssetUrl(mapData.cultureKey, 'fountain'));
                            if (!fountainImg) {
                                ctx.fillStyle = '#64748b';
                                ctx.beginPath();
                                ctx.roundRect(px + 2, py + 4, ts - 4, ts - 8, 6);
                                ctx.fill();
                                ctx.fillStyle = pal.water2;
                                ctx.beginPath();
                                ctx.roundRect(px + 6, py + 8, ts - 12, ts - 16, 4);
                                ctx.fill();
                                ctx.fillStyle = 'rgba(255,255,255,0.65)';
                                ctx.beginPath();
                                ctx.arc(px + ts / 2, py + ts / 2 + Math.sin(now * 0.008) * 2, 4, 0, Math.PI * 2);
                                ctx.fill();
                            }
                        }
                    }
                }
                ctx.restore(); // Layer 1 alpha 복원 (건물·소품·캐릭터는 100% 선명하게)

                // 고품질 중앙 분수대 PNG가 있으면 중앙 광장에 통합 렌더링
                const customFountainImg = getCachedCityAssetImage(getCultureAssetUrl(mapData.cultureKey, 'fountain'));
                if (!illustrated && !beltOn && customFountainImg && customFountainImg.complete && customFountainImg.naturalWidth > 0) {
                    const fx = mapData.fountainCenter.x * ts;
                    const fy = mapData.fountainCenter.y * ts + ts / 2;
                    ctx.imageSmoothingEnabled = false;
                    ctx.drawImage(customFountainImg, fx - ts * 1.15, fy - ts * 1.15, ts * 2.3, ts * 2.3);
                }

                // 클릭 목표 경로 점선 표시
                if (p.path.length > 0) {
                    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)';
                    p.path.forEach(pt => {
                        ctx.beginPath();
                        ctx.arc(pt.x * ts + ts / 2, pt.y * ts + ts / 2, 3.5, 0, Math.PI * 2);
                        ctx.fill();
                    });
                }

                // 이름표 큐: 이름표는 스프라이트·지붕 가림 덮개가 다 그려진 뒤 맨 위에 그린다.
                // (지붕·나무에 가려 안 읽히거나, 서로 겹치는 일이 없게 겹치면 위로 밀어 낸다. prio 가 낮을수록 제자리를 지킨다)
                type LabelReq = { cx: number; foot: number; top: number; w: number; h: number; prio: number; paint: (top: number) => void };
                const labelQueue: LabelReq[] = [];

                // Layer 2: 건물 본체 + 지붕 + 간판 + 문/포탈
                const isNightLike = timePeriod === 'night' || timePeriod === 'dawn' || timePeriod === 'sunset';
                const standing: { y: number; draw: () => void }[] = [];
                const covers: { x0: number; x1: number; top: number; foot: number }[] = [];
                mapData.portals.forEach(pt => {
                    if (beltOn && pt.actionType !== 'world_map') {
                        const img = getCachedCityAssetImage(getBuildingSpriteUrl(mapData.cultureKey, pt.spriteKind));
                        const cx = (pt.buildingX + pt.buildingW / 2) * ts;
                        const foot = (pt.buildingY + pt.buildingH) * ts;
                        const dw = pt.buildingW * ts * 1.2;
                        const dh = img && img.naturalWidth > 0 ? dw * img.naturalHeight / img.naturalWidth : dw * 0.7;
                        covers.push({ x0: cx - dw / 2, x1: cx + dw / 2, top: foot - dh * 0.85 / BELT_FLAT, foot });
                        standing.push({
                            y: foot - 6,
                            draw: () => {
                                ctx.fillStyle = 'rgba(0,0,0,0.3)';
                                ctx.beginPath();
                                ctx.ellipse(cx, foot - 8, dw * 0.46, 16, 0, 0, Math.PI * 2);
                                ctx.fill();
                                if (!img || !img.complete || img.naturalWidth <= 0) return;
                                standUp(ctx, flat, cx, foot, () => {
                                    ctx.imageSmoothingEnabled = true;
                                    ctx.drawImage(img, cx - dw / 2, foot - dh + 6, dw, dh);
                                });
                            }
                        });
                    }
                    if (illustrated || beltOn) {
                        // 통짜 그림 맵: 건물은 그림에 이미 있으므로 문 앞 표시와 이름표만 얹는다
                        const isGate = pt.actionType === 'world_map';
                        const ix = pt.doorX * ts + ts / 2;
                        const iy = pt.doorY * ts + ts / 2;
                        const pulse = 0.5 + Math.sin(now * 0.005) * 0.2;
                        ctx.fillStyle = isGate ? `rgba(59, 130, 246, ${0.2 + pulse * 0.2})` : `rgba(251, 191, 36, ${0.18 + pulse * 0.2})`;
                        ctx.beginPath();
                        ctx.ellipse(ix, iy + 6, 16, 8, 0, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.font = 'bold 11px sans-serif';
                        const label = isGate ? '▼ 성문 / 월드맵' : `${pt.iconText} ${pt.label}`;
                        const lw = ctx.measureText(label).width + 14;
                        const accent = isGate ? '#93c5fd' : pt.accentColor;
                        labelQueue.push({
                            cx: ix, foot: iy, top: iy - 36, w: lw, h: 20, prio: 3,
                            paint: (top) => {
                                ctx.font = 'bold 11px sans-serif';
                                ctx.textAlign = 'center';
                                ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
                                ctx.beginPath();
                                ctx.roundRect(ix - lw / 2, top, lw, 20, 6);
                                ctx.fill();
                                ctx.strokeStyle = accent;
                                ctx.lineWidth = 1;
                                ctx.stroke();
                                ctx.fillStyle = '#f8fafc';
                                ctx.fillText(label, ix, top + 14);
                            }
                        });
                        return;
                    }
                    if (pt.actionType === 'world_map') {
                        // 남쪽 성문 아치 표시
                        const gx = pt.doorX * ts;
                        const gy = pt.doorY * ts;
                        ctx.fillStyle = 'rgba(59, 130, 246, 0.25)';
                        ctx.fillRect(gx, gy, ts * 2, ts);
                        ctx.fillStyle = '#93c5fd';
                        ctx.font = 'bold 11px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText('▼ 성문 / 월드맵', gx + ts, gy + 24);
                        return;
                    }

                    const bx = pt.buildingX * ts;
                    const by = pt.buildingY * ts;
                    const bw = pt.buildingW * ts;
                    const bh = pt.buildingH * ts;

                    // 건물 그림자
                    ctx.fillStyle = 'rgba(0,0,0,0.34)';
                    ctx.fillRect(bx + 6, by + bh - 4, bw, 10);

                    const customBasePack = (character.base as any)?.customBuildingPack as string | undefined;
                    const resolvedBuildingUrl =
                        pt.id === 'my_base' && customBasePack
                            ? getBaseBuildingSpriteUrl(customBasePack, character.base?.level || 1)
                            : getBuildingSpriteUrl(mapData.cultureKey, pt.spriteKind);
                    const buildingImg = getCachedCityAssetImage(resolvedBuildingUrl);
                    if (buildingImg && buildingImg.complete && buildingImg.naturalWidth > 0) {
                        // 고품질 문화권/특수 건물 PNG 렌더링 (기지 Lv.1~5는 레벨별 확대, 신계 성전은 웅장하게 추가 확대!)
                        const baseLvMatch = typeof pt.spriteKind === 'string' ? pt.spriteKind.match(/^base_lv(\d)$/) : null;
                        const extraScale =
                            pt.id === 'shingye_temple'
                                ? (pt.buildingW >= 10 ? 1.32 : 1.1)
                                : baseLvMatch
                                ? 1 + (Math.max(1, Math.min(5, Number(baseLvMatch[1]))) - 1) * 0.08
                                : 1;
                        const drawW = Math.round((bw + 14) * extraScale);
                        const drawH = Math.round((bh + 20) * extraScale);
                        const drawX = Math.round(bx + bw / 2 - drawW / 2);
                        const drawY = Math.round(by + bh - drawH + 4);
                        ctx.imageSmoothingEnabled = true;
                        ctx.imageSmoothingQuality = 'high';
                        ctx.drawImage(buildingImg, drawX, drawY, drawW, drawH);
                    } else {
                        // 국가별 건축 양식 & 특수 건물 전용 폴백 렌더링
                        const cKey = mapData.cultureKey;
                        const isSpecial = pt.spriteKind.startsWith('special_');

                        // 벽면
                        ctx.fillStyle =
                            pt.spriteKind === 'special_dungeon' ? '#334155' :
                            pt.spriteKind === 'special_abyss' ? '#1e1b4b' :
                            pt.spriteKind === 'special_base' ? '#1f2937' :
                            pal.buildingWall;
                        ctx.fillRect(bx + 2, by + ts * 0.68, bw - 4, bh - ts * 0.68);
                        ctx.strokeStyle = pal.buildingTrim;
                        ctx.lineWidth = 2;
                        ctx.strokeRect(bx + 2, by + ts * 0.68, bw - 4, bh - ts * 0.68);

                        // 유럽 하프팀버 / 신계 대리석 기둥 / 마계 철제 기둥 디테일
                        if (cKey === 'europe' && !isSpecial) {
                            ctx.fillStyle = '#78350f';
                            for (let gx = bx + ts; gx < bx + bw - 8; gx += ts) {
                                ctx.fillRect(gx, by + ts * 0.68, 4, bh - ts * 0.68);
                            }
                        } else if (cKey === 'shingye') {
                            ctx.fillStyle = '#fde68a';
                            for (let gx = bx + 8; gx < bx + bw - 6; gx += ts) {
                                ctx.fillRect(gx, by + ts * 0.68, 6, bh - ts * 0.68);
                            }
                        } else if (pt.spriteKind === 'special_base') {
                            // 내 거점 성곽 요철 + 에메랄드 깃발
                            ctx.fillStyle = '#10b981';
                            ctx.fillRect(bx + 10, by - 14, 3, 18);
                            ctx.beginPath();
                            ctx.moveTo(bx + 13, by - 14);
                            ctx.lineTo(bx + 27, by - 9);
                            ctx.lineTo(bx + 13, by - 4);
                            ctx.fill();
                        }

                        // 창문 (한국/일본은 격자 창호, 밤에는 따뜻한 불빛)
                        if (pt.spriteKind !== 'special_dungeon') {
                            const winCount = Math.max(1, pt.buildingW - 1);
                            for (let i = 0; i < winCount; i++) {
                                const wx = bx + 12 + i * ts;
                                const wy = by + ts * 0.92;
                                if (Math.abs(wx + 8 - (pt.doorX * ts + ts / 2)) < 20) continue;
                                ctx.fillStyle = isNightLike ? '#fde047' : cKey === 'korea' || cKey === 'japan' ? '#fef3c7' : '#38bdf8';
                                ctx.fillRect(wx, wy, 14, 14);
                                ctx.strokeStyle = pal.buildingTrim;
                                ctx.lineWidth = 1.5;
                                ctx.strokeRect(wx, wy, 14, 14);
                                if (cKey === 'korea' || cKey === 'japan') {
                                    ctx.beginPath();
                                    ctx.moveTo(wx + 7, wy); ctx.lineTo(wx + 7, wy + 14);
                                    ctx.moveTo(wx, wy + 7); ctx.lineTo(wx + 14, wy + 7);
                                    ctx.stroke();
                                }
                            }
                        }

                        // 지붕 (국가별 고유 실루엣)
                        ctx.fillStyle = pt.roofColor;
                        if (cKey === 'korea' || cKey === 'japan' || cKey === 'china') {
                            // 동아시아 곡선 처마 기와지붕
                            ctx.beginPath();
                            ctx.moveTo(bx - 10, by + ts * 0.82);
                            ctx.quadraticCurveTo(bx + bw / 2, by + ts * 0.55, bx + bw + 10, by + ts * 0.82);
                            ctx.lineTo(bx + bw - 4, by - 4);
                            ctx.lineTo(bx + 4, by - 4);
                            ctx.closePath();
                            ctx.fill();
                            ctx.strokeStyle = 'rgba(0,0,0,0.48)';
                            ctx.lineWidth = 2;
                            ctx.stroke();
                        } else if (cKey === 'africa') {
                            // 사막 둥근 돔 지붕
                            ctx.beginPath();
                            ctx.roundRect(bx - 2, by + ts * 0.35, bw + 4, ts * 0.52, 4);
                            ctx.fill();
                            ctx.fillStyle = '#f59e0b';
                            ctx.beginPath();
                            ctx.arc(bx + bw / 2, by + ts * 0.42, Math.min(bw * 0.28, 28), Math.PI, 0);
                            ctx.fill();
                        } else if (cKey === 'europe' || cKey === 'magye' || cKey === 'abyssalon' || pt.spriteKind === 'special_abyss') {
                            // 삼각 박공 / 고딕 첨탑 지붕
                            ctx.beginPath();
                            ctx.moveTo(bx - 6, by + ts * 0.85);
                            ctx.lineTo(bx + bw / 2, by - (pt.spriteKind === 'special_abyss' ? 22 : 10));
                            ctx.lineTo(bx + bw + 6, by + ts * 0.85);
                            ctx.closePath();
                            ctx.fill();
                            ctx.strokeStyle = 'rgba(0,0,0,0.5)';
                            ctx.lineWidth = 2;
                            ctx.stroke();
                        } else {
                            ctx.beginPath();
                            ctx.roundRect(bx - 3, by - 4, bw + 6, ts * 0.92, 6);
                            ctx.fill();
                            ctx.strokeStyle = 'rgba(0,0,0,0.45)';
                            ctx.lineWidth = 2;
                            ctx.stroke();
                        }

                        // 지붕 하이라이트 띠
                        ctx.fillStyle = pt.accentColor;
                        ctx.fillRect(bx + 2, by + ts * 0.72, bw - 4, 4);

                        // 문 / 포탈 입구
                        const dx = pt.doorX * ts;
                        const dy = pt.doorY * ts;
                        if (pt.actionType === 'dungeon' || pt.actionType === 'abyss_tower') {
                            const pulse = 0.55 + Math.sin(now * 0.006) * 0.25;
                            ctx.fillStyle = `rgba(192, 132, 252, ${pulse})`;
                            ctx.beginPath();
                            ctx.ellipse(dx + ts / 2, dy + ts / 2, 14, 16, 0, 0, Math.PI * 2);
                            ctx.fill();
                        } else {
                            ctx.fillStyle = '#451a03';
                            ctx.beginPath();
                            ctx.roundRect(dx + 8, dy + 4, ts - 16, ts - 6, [6, 6, 0, 0]);
                            ctx.fill();
                            ctx.fillStyle = '#fbbf24';
                            ctx.beginPath();
                            ctx.arc(dx + ts - 13, dy + ts / 2 + 2, 2.2, 0, Math.PI * 2);
                            ctx.fill();
                        }
                    }

                    // 시즌 보스 / 심연 탑 포탈 글로우 오버레이 (PNG 위에도 살아있는 연출)
                    if (pt.actionType === 'dungeon' || pt.actionType === 'abyss_tower') {
                        const dx = pt.doorX * ts + ts / 2;
                        const dy = pt.doorY * ts + ts / 2;
                        const pulse = 0.28 + Math.sin(now * 0.006) * 0.16;
                        ctx.fillStyle = pt.actionType === 'abyss_tower'
                            ? `rgba(192, 132, 252, ${pulse})`
                            : isMythicBoss
                                ? `rgba(232, 121, 249, ${pulse + 0.15})`
                                : `rgba(248, 113, 113, ${pulse})`;
                        ctx.beginPath();
                        ctx.arc(dx, dy, 18, 0, Math.PI * 2);
                        ctx.fill();
                    }

                    // 건물 간판 (지붕 중앙)
                    ctx.font = 'bold 11px sans-serif';
                    ctx.textAlign = 'center';
                    const title = `${pt.iconText} ${pt.label}`;
                    const tw = Math.min(bw + 24, ctx.measureText(title).width + 14);
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
                    ctx.beginPath();
                    ctx.roundRect(bx + bw / 2 - tw / 2, by + 4, tw, 20, 6);
                    ctx.fill();
                    ctx.strokeStyle = pt.accentColor;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillText(title, bx + bw / 2, by + 18);
                });

                // 바닥 위 통과 가능 소품 (화단, 마법진 등) 먼저 렌더링
                mapData.props.forEach(pr => {
                    if (!pr.walkable) return;
                    const propImg = getCachedCityAssetImage(getPropAssetUrl(pr.pack, pr.part));
                    if (!propImg || !propImg.complete || propImg.naturalWidth <= 0) return;
                    const cx = pr.x * ts + ts / 2;
                    const by = (pr.y + 1) * ts;
                    ctx.imageSmoothingEnabled = false;
                    ctx.drawImage(propImg, cx - pr.drawW / 2, by - pr.drawH, pr.drawW, pr.drawH);
                });

                // 나무 & 가로등 & 마을 오브젝트 + 캐릭터/NPC Y-Sort 엔티티 수집
                type RenderItem = { y: number; draw: () => void };
                const ySortItems: RenderItem[] = [...standing];
                if (beltOn && customFountainImg && customFountainImg.complete && customFountainImg.naturalWidth > 0) {
                    const fx = mapData.fountainCenter.x * ts;
                    const fy = mapData.fountainCenter.y * ts + ts * 1.4;
                    ySortItems.push({ y: fy - 12, draw: () => standUp(ctx, flat, fx, fy, () => ctx.drawImage(customFountainImg, fx - ts * 1.3, fy - ts * 2.6, ts * 2.6, ts * 2.6)) });
                }

                // 입체 마을 오브젝트 소품 Y-Sort 추가
                mapData.props.forEach(pr => {
                    if (pr.walkable) return;
                    const propImg = getCachedCityAssetImage(getPropAssetUrl(pr.pack, pr.part));
                    if (!propImg || !propImg.complete || propImg.naturalWidth <= 0) return;
                    const cx = pr.x * ts + ts / 2;
                    const by = (pr.y + 1) * ts;
                    ySortItems.push({
                        y: by,
                        draw: () => standUp(ctx, flat, cx, by, () => {
                            ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
                            ctx.beginPath();
                            ctx.ellipse(cx, by - 3, Math.min(24, pr.drawW * 0.34), 6, 0, 0, Math.PI * 2);
                            ctx.fill();
                            ctx.imageSmoothingEnabled = false;
                            ctx.drawImage(propImg, cx - pr.drawW / 2, by - pr.drawH, pr.drawW, pr.drawH);
                        })
                    });
                });

                const treeImg = getCachedCityAssetImage(getCultureAssetUrl(mapData.cultureKey, 'tree'));
                const lampImg = getCachedCityAssetImage(getCultureAssetUrl(mapData.cultureKey, 'lamp'));

                for (let y = 0; y < mapData.rows; y++) {
                    for (let x = 0; x < mapData.cols; x++) {
                        const t = mapData.tiles[y][x];
                        const cx = x * ts + ts / 2;
                        const by = (y + 1) * ts;
                        if (t === 'tree') {
                            ySortItems.push({
                                y: by,
                                draw: () => standUp(ctx, flat, cx, by, () => {
                                    ctx.fillStyle = 'rgba(0,0,0,0.28)';
                                    ctx.beginPath();
                                    ctx.ellipse(cx, by - 4, 14, 6, 0, 0, Math.PI * 2);
                                    ctx.fill();
                                    if (treeImg && treeImg.complete && treeImg.naturalWidth > 0) {
                                        ctx.imageSmoothingEnabled = false;
                                        ctx.drawImage(treeImg, cx - 26, by - 52, 52, 52);
                                    } else {
                                        ctx.fillStyle = pal.treeTrunk;
                                        ctx.fillRect(cx - 5, by - 22, 10, 18);
                                        ctx.fillStyle = pal.treeLeaf1;
                                        ctx.beginPath();
                                        ctx.arc(cx, by - 30, 16, 0, Math.PI * 2);
                                        ctx.fill();
                                        ctx.fillStyle = pal.treeLeaf2;
                                        ctx.beginPath();
                                        ctx.arc(cx - 5, by - 34, 9, 0, Math.PI * 2);
                                        ctx.fill();
                                    }
                                })
                            });
                        } else if (t === 'lamp') {
                            ySortItems.push({
                                y: by,
                                draw: () => standUp(ctx, flat, cx, by, () => {
                                    if (lampImg && lampImg.complete && lampImg.naturalWidth > 0) {
                                        ctx.imageSmoothingEnabled = false;
                                        ctx.drawImage(lampImg, cx - 16, by - 44, 32, 44);
                                    } else {
                                        ctx.fillStyle = '#334155';
                                        ctx.fillRect(cx - 2, by - 30, 4, 28);
                                        // 한국 청사초롱 / 중국 홍등 / 마계 화로 포인트
                                        if (mapData.cultureKey === 'korea') {
                                            ctx.fillStyle = '#ef4444';
                                            ctx.fillRect(cx - 4, by - 35, 8, 5);
                                            ctx.fillStyle = '#3b82f6';
                                            ctx.fillRect(cx - 4, by - 30, 8, 4);
                                        } else if (mapData.cultureKey === 'china') {
                                            ctx.fillStyle = '#dc2626';
                                            ctx.beginPath();
                                            ctx.arc(cx, by - 32, 6, 0, Math.PI * 2);
                                            ctx.fill();
                                        } else {
                                            ctx.fillStyle = isNightLike ? '#fef08a' : '#cbd5e1';
                                            ctx.beginPath();
                                            ctx.arc(cx, by - 32, 5, 0, Math.PI * 2);
                                            ctx.fill();
                                        }
                                    }
                                })
                            });
                        }
                    }
                }

                // NPC 추가 (각 NPC의 고유 문화권 스프라이트 사용)
                npcsRef.current.forEach(npc => {
                    const npcUrl = npc.spriteUrl || getRpgSpriteUrlByKey(npc.spriteKey || `${npc.regionKey}_${npc.gender}`);
                    loadRpgSpriteImage(npcUrl);
                    ySortItems.push({
                        y: npc.py + 8,
                        draw: () => {
                            standUp(ctx, flat, npc.px, npc.py + 12, () => renderSprite(ctx, npcUrl, npc.px, npc.py + 12, npc.dir, npc.walkFrame, npc.regionKey, npc.gender));
                            // 이름표(과 약속·우연한 만남 배지)는 지붕 가림 뒤에 맨 위에서 그린다
                            ctx.font = 'bold 10px sans-serif';
                            const appt = (npc as any).appointment;
                            const rnd = (npc as any).randomNpc;
                            const badgeText = appt ? `📅 약속 (${appt.appointmentTime || '지금'})` : rnd ? '✨ 우연한 만남' : '';
                            const bw = badgeText ? ctx.measureText(badgeText).width + 12 : 0;
                            const nw = ctx.measureText(npc.name).width + 10;
                            const px = npc.px;
                            const py = npc.py;
                            labelQueue.push({
                                cx: px,
                                foot: py + 12,
                                top: badgeText ? py - 62 : py - 44,
                                w: Math.max(bw, nw),
                                h: badgeText ? 33 : 15,
                                prio: 1,
                                paint: (top) => {
                                    ctx.font = 'bold 10px sans-serif';
                                    ctx.textAlign = 'center';
                                    let nameTop = top;
                                    if (badgeText) {
                                        ctx.fillStyle = appt ? 'rgba(131, 24, 67, 0.92)' : 'rgba(88, 28, 135, 0.92)';
                                        ctx.beginPath();
                                        ctx.roundRect(px - bw / 2, top, bw, 15, 4);
                                        ctx.fill();
                                        ctx.strokeStyle = appt ? '#f472b6' : '#c084fc';
                                        ctx.lineWidth = 1;
                                        ctx.stroke();
                                        ctx.fillStyle = appt ? '#fbcfe8' : '#f3e8ff';
                                        ctx.fillText(badgeText, px, top + 11);
                                        nameTop = top + 18;
                                    }
                                    ctx.fillStyle = appt ? 'rgba(49, 16, 46, 0.88)' : rnd ? 'rgba(59, 7, 100, 0.88)' : 'rgba(15,23,42,0.78)';
                                    ctx.beginPath();
                                    ctx.roundRect(px - nw / 2, nameTop, nw, 15, 4);
                                    ctx.fill();
                                    ctx.fillStyle = appt ? '#fde68a' : rnd ? '#e9d5ff' : '#e2e8f0';
                                    ctx.fillText(npc.name, px, nameTop + 11);
                                }
                            });
                        }
                    });
                });

                // 파티 동료 팔로워 트레일 추가 (이름표 표시 + 클릭 시 동료 정보창 열기)
                followers.forEach((f, idx) => {
                    const trailIdx = Math.min(trailRef.current.length - 1, (idx + 1) * 10);
                    const pt = trailRef.current[trailIdx];
                    if (!pt) return;
                    ySortItems.push({
                        y: pt.y + 8,
                        draw: () => {
                            standUp(ctx, flat, pt.x, pt.y + 12, () => renderSprite(
                                ctx,
                                f.spriteUrl,
                                pt.x,
                                pt.y + 12,
                                pt.dir,
                                p.moving ? p.walkFrame : 1,
                                f.regionKey,
                                f.genderKey
                            ));
                            // 동료 이름표 (에메랄드 테두리) — 맨 위에서 그린다
                            ctx.font = 'bold 10px sans-serif';
                            const fw = ctx.measureText(f.name).width + 10;
                            const fx = pt.x;
                            const fy = pt.y;
                            labelQueue.push({
                                cx: fx, foot: fy + 12, top: fy - 44, w: fw, h: 15, prio: 2,
                                paint: (top) => {
                                    ctx.font = 'bold 10px sans-serif';
                                    ctx.textAlign = 'center';
                                    ctx.fillStyle = 'rgba(6, 46, 38, 0.84)';
                                    ctx.beginPath();
                                    ctx.roundRect(fx - fw / 2, top, fw, 15, 4);
                                    ctx.fill();
                                    ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
                                    ctx.lineWidth = 1;
                                    ctx.stroke();
                                    ctx.fillStyle = '#a7f3d0';
                                    ctx.fillText(f.name, fx, top + 11);
                                }
                            });
                        }
                    });
                });

                // 통짜 그림 맵: 지붕·나무 윗부분을 캐릭터 위에 다시 덮어 그려, 건물 뒤로 걸으면 가려지게 한다
                // (밑동 y 가 기준: 그보다 위(뒤)에 선 캐릭터는 가려지고, 아래(앞)에 선 캐릭터는 그 위에 그려진다)
                const occluderImg = !beltOn && illustrated && mapData.occluderRects?.length
                    ? getCachedCityAssetImage(mapData.illustratedUrl as string)
                    : null;
                const occluderReady = Boolean(occluderImg && occluderImg.complete && occluderImg.naturalWidth > 0);
                if (occluderReady && occluderImg) {
                    const k = occluderImg.naturalWidth / (mapData.cols * ts);
                    // 마스크 그림이 있으면 지붕·나무 모양만 남긴 그림을 쓰고, 없으면 사각형 조각 그대로 쓴다
                    let occluderSrc: CanvasImageSource = occluderImg;
                    if (mapData.occluderMaskUrl) {
                        const maskImg = getCachedCityAssetImage(mapData.occluderMaskUrl);
                        if (maskImg && maskImg.complete && maskImg.naturalWidth > 0) {
                            const cacheKey = `${mapData.illustratedUrl}|${mapData.occluderMaskUrl}`;
                            let layer = occluderLayerRef.current;
                            if (!layer || layer.key !== cacheKey) {
                                const cv = document.createElement('canvas');
                                cv.width = occluderImg.naturalWidth;
                                cv.height = occluderImg.naturalHeight;
                                const lc = cv.getContext('2d');
                                if (lc) {
                                    lc.drawImage(occluderImg, 0, 0);
                                    lc.globalCompositeOperation = 'destination-in';
                                    lc.imageSmoothingEnabled = true;
                                    lc.drawImage(maskImg, 0, 0, cv.width, cv.height);
                                }
                                layer = { key: cacheKey, canvas: cv };
                                occluderLayerRef.current = layer;
                            }
                            occluderSrc = layer.canvas;
                        }
                    }
                    mapData.occluderRects!.forEach(r => {
                        ySortItems.push({
                            y: r.y + r.h,
                            draw: () => {
                                ctx.imageSmoothingEnabled = true;
                                ctx.drawImage(occluderSrc, r.x * k, r.y * k, r.w * k, r.h * k, r.x, r.y, r.w, r.h);
                                ctx.imageSmoothingEnabled = false;
                            }
                        });
                    });
                }

                // 마스크에 없는 큰 지붕(성문 누각 등): 다각형으로 오려 캐릭터 위에 덮는다
                const polyImg = !beltOn && illustrated && mapData.occluderPolys?.length
                    ? getCachedCityAssetImage(mapData.illustratedUrl as string)
                    : null;
                const polyReady = Boolean(polyImg && polyImg.complete && polyImg.naturalWidth > 0);
                if (polyReady && polyImg && mapData.occluderPolys) {
                    const pk = polyImg.naturalWidth / (mapData.cols * ts);
                    mapData.occluderPolys.forEach(poly => {
                        const xs = poly.pts.map(pt => pt[0]);
                        const ys = poly.pts.map(pt => pt[1]);
                        const minX = Math.min(...xs);
                        const minY = Math.min(...ys);
                        const maxX = Math.max(...xs);
                        const maxY = Math.max(...ys);
                        ySortItems.push({
                            y: poly.baseY,
                            draw: () => {
                                ctx.save();
                                ctx.beginPath();
                                poly.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
                                ctx.closePath();
                                ctx.clip();
                                ctx.imageSmoothingEnabled = true;
                                ctx.drawImage(polyImg, minX * pk, minY * pk, (maxX - minX) * pk, (maxY - minY) * pk, minX, minY, maxX - minX, maxY - minY);
                                ctx.restore();
                            }
                        });
                    });
                }

                // 플레이어 추가 (이름표는 따로 큐에 넣어 맨 위에 그린다. 가려져서 다시 그리는 윤곽에는 이름표를 붙이지 않는다)
                const playerDraw = (withLabel = true) => {
                    standUp(ctx, flat, p.x, p.y + 12, () => drawWithDash(ctx, p.x, p.y + 12, () => renderSprite(ctx, playerSpriteUrl, p.x, p.y + 12, p.dir, p.walkFrame, playerRegionKey, playerGenderKey)));
                    if (!withLabel) return;
                    // 플레이어 이름표 (황금 테두리)
                    const pLabel = `${character.name}`;
                    ctx.font = 'bold 11px sans-serif';
                    const pw = ctx.measureText(pLabel).width + 12;
                    const ppx = p.x;
                    labelQueue.push({
                        cx: ppx, foot: p.y + 12, top: p.y - 46, w: pw, h: 17, prio: 0,
                        paint: (top) => {
                            ctx.font = 'bold 11px sans-serif';
                            ctx.textAlign = 'center';
                            ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
                            ctx.beginPath();
                            ctx.roundRect(ppx - pw / 2, top, pw, 17, 5);
                            ctx.fill();
                            ctx.strokeStyle = '#fbbf24';
                            ctx.lineWidth = 1;
                            ctx.stroke();
                            ctx.fillStyle = '#fde68a';
                            ctx.fillText(pLabel, ppx, top + 12);
                        }
                    });
                };
                ySortItems.push({ y: p.y + 10, draw: () => playerDraw(true) });

                // Y-Sort 실행
                ySortItems.sort((a, b) => a.y - b.y);
                ySortItems.forEach(item => item.draw());

                // 건물·나무 뒤에 가려진 플레이어는 어디 있는지 알 수 있게 흐릿한 윤곽으로 다시 그린다
                {
                    const feetY = p.y + 10;
                    const behindRect = occluderReady && Boolean(mapData.occluderRects?.some(r =>
                        feetY < r.y + r.h && p.x >= r.x - 8 && p.x <= r.x + r.w + 8 && p.y + 12 >= r.y - 4
                    ));
                    const behindPoly = polyReady && Boolean(mapData.occluderPolys?.some(poly => {
                        const xs = poly.pts.map(pt => pt[0]);
                        const ys = poly.pts.map(pt => pt[1]);
                        return feetY < poly.baseY && p.x >= Math.min(...xs) - 8 && p.x <= Math.max(...xs) + 8 && p.y + 12 >= Math.min(...ys) - 4;
                    }));
                    const behindStand = beltOn && covers.some(o => p.y < o.foot - 8 && p.y > o.top && p.x > o.x0 && p.x < o.x1);
                    if (behindRect || behindPoly || behindStand) {
                        ctx.save();
                        ctx.globalAlpha = 0.45;
                        playerDraw(false);
                        ctx.restore();
                    }
                }

                // 이름표 맨 위 패스: 지붕에 가려지지 않게 하고, 서로 겹치면 아래 우선순위가 위로 밀려 난다
                {
                    const placed: Array<{ x0: number; x1: number; y0: number; y1: number }> = [];
                    labelQueue.sort((a, b) => a.prio - b.prio);
                    ctx.save();
                    ctx.scale(1, 1 / flat);
                    labelQueue.forEach(lb => {
                        const x0 = lb.cx - lb.w / 2 - 1;
                        const x1 = lb.cx + lb.w / 2 + 1;
                        let top = lb.foot * flat - (lb.foot - lb.top);
                        for (let tries = 0; tries < 8; tries++) {
                            const hit = placed.find(r => x0 < r.x1 && x1 > r.x0 && top < r.y1 + 1 && top + lb.h > r.y0 - 1);
                            if (!hit) break;
                            top = hit.y0 - lb.h - 2;
                        }
                        placed.push({ x0, x1, y0: top, y1: top + lb.h });
                        lb.paint(top);
                    });
                    ctx.restore();
                }

                // 발자국 먼지 파티클
                particlesRef.current.forEach(pt => {
                    const alpha = Math.max(0, pt.life / pt.maxLife) * 0.55;
                    ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
                    ctx.beginPath();
                    ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
                    ctx.fill();
                });

                // 문화권별 살아있는 환경 파티클 (벚꽃잎 / 눈송이 / 황금 빛가루 / 마계 불티·독포자 / 엘프 반딧불이)
                const cKey = mapData.cultureKey;
                const ambientColor =
                    cKey === 'korea' || cKey === 'japan' || cKey === 'shingye_flora' ? 'rgba(249, 168, 212, 0.72)' :
                    cKey === 'northern_europe' || cKey === 'shingye_ice' ? 'rgba(224, 242, 254, 0.85)' :
                    cKey === 'shingye_ocean' || cKey === 'shingye_thunder' || cKey === 'magye_necropolis' ? 'rgba(103, 232, 249, 0.78)' :
                    cKey === 'shingye_moon' || cKey === 'shingye_abyss' || cKey === 'magye_delirium' || cKey === 'abyssalon' ? 'rgba(192, 132, 252, 0.74)' :
                    cKey === 'magye_venomgarden' || cKey === 'sylvanar' ? 'rgba(110, 231, 183, 0.78)' :
                    cKey.startsWith('shingye') ? 'rgba(254, 240, 138, 0.78)' :
                    cKey.startsWith('magye') ? 'rgba(248, 113, 113, 0.72)' :
                    'rgba(254, 249, 195, 0.35)';
                ctx.fillStyle = ambientColor;
                const risesUp = (cKey.startsWith('shingye') && cKey !== 'shingye_ice' && cKey !== 'shingye_flora') || cKey.startsWith('magye') || cKey === 'abyssalon';
                for (let i = 0; i < 18; i++) {
                    const seed = i * 197.3;
                    const driftX = (seed * 13 + now * 0.018 * (1 + (i % 3) * 0.25)) % worldW;
                    const driftY = risesUp
                        ? (worldH - ((seed * 17 + now * 0.016) % worldH))
                        : ((seed * 17 + now * 0.014) % worldH);
                    const sway = Math.sin(now * 0.002 + i) * 8;
                    ctx.beginPath();
                    ctx.ellipse(driftX + sway, driftY, cKey === 'korea' || cKey === 'japan' ? 3 : 2, 1.8, (now * 0.001 + i) % Math.PI, 0, Math.PI * 2);
                    ctx.fill();
                }

                // Layer 4: 실제 시각(00:00~23:59) 연동 시간대 대기 조명 + 햇살/노을/별빛 + 야간 가로등 광원
                const [chStr, cmStr] = (currentTime || '08:00').split(':');
                const hourFloat = (parseInt(chStr, 10) || 8) + (parseInt(cmStr, 10) || 0) / 60;

                const drawGlow = (gx: number, gy: number, r: number, color: string) => {
                    const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, r);
                    grad.addColorStop(0, color);
                    grad.addColorStop(1, 'rgba(0,0,0,0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(gx, gy, r, 0, Math.PI * 2);
                    ctx.fill();
                };

                if (timePeriod === 'shingye') {
                    // 신계: 성전 고유의 신성한 황금/천상 광휘 (야간에는 어둡게)
                    const holyGrad = ctx.createLinearGradient(0, 0, 0, worldH);
                    holyGrad.addColorStop(0, 'rgba(254, 240, 138, 0.14)');
                    holyGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
                    holyGrad.addColorStop(1, 'rgba(251, 191, 36, 0.08)');
                    ctx.fillStyle = holyGrad;
                    ctx.fillRect(0, 0, worldW, worldH);

                    if (hourFloat >= 20 || hourFloat < 5) {
                        ctx.fillStyle = 'rgba(12, 16, 46, 0.38)';
                        ctx.fillRect(0, 0, worldW, worldH);
                        ctx.save();
                        ctx.globalCompositeOperation = 'lighter';
                        mapData.lamps.forEach(l => {
                            drawGlow(l.x * ts + ts / 2, l.y * ts + 8, 92, pal.lampGlow);
                        });
                        drawGlow(p.x, p.y - 6, 88, 'rgba(254, 243, 199, 0.24)');
                        ctx.restore();
                    }
                } else if (hourFloat >= 5 && hourFloat < 8) {
                    // 여명/일출 (05:00~07:59): 동쪽에서 퍼지는 복숭아·인디고 여명
                    const sunriseGrad = ctx.createLinearGradient(worldW, 0, 0, worldH);
                    sunriseGrad.addColorStop(0, 'rgba(251, 146, 60, 0.22)');
                    sunriseGrad.addColorStop(0.55, 'rgba(244, 114, 182, 0.12)');
                    sunriseGrad.addColorStop(1, 'rgba(49, 46, 129, 0.20)');
                    ctx.fillStyle = sunriseGrad;
                    ctx.fillRect(0, 0, worldW, worldH);

                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    mapData.lamps.forEach(l => drawGlow(l.x * ts + ts / 2, l.y * ts + 8, 64, pal.lampGlow));
                    ctx.restore();
                } else if (hourFloat >= 8 && hourFloat < 12) {
                    // 아침 (08:00~11:59): 상쾌하고 맑은 황금 아침 햇살
                    const morningGrad = ctx.createLinearGradient(0, 0, worldW, worldH);
                    morningGrad.addColorStop(0, 'rgba(254, 240, 138, 0.13)');
                    morningGrad.addColorStop(0.6, 'rgba(255, 251, 235, 0.04)');
                    morningGrad.addColorStop(1, 'rgba(56, 189, 248, 0.05)');
                    ctx.fillStyle = morningGrad;
                    ctx.fillRect(0, 0, worldW, worldH);
                } else if (hourFloat >= 12 && hourFloat < 17) {
                    // 한낮 (12:00~16:59): 화창하고 청명한 대낮 햇살
                    const noonGrad = ctx.createLinearGradient(0, 0, 0, worldH);
                    noonGrad.addColorStop(0, 'rgba(186, 230, 253, 0.10)');
                    noonGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.03)');
                    noonGrad.addColorStop(1, 'rgba(254, 249, 195, 0.06)');
                    ctx.fillStyle = noonGrad;
                    ctx.fillRect(0, 0, worldW, worldH);
                } else if (hourFloat >= 17 && hourFloat < 20) {
                    // 석양/노을 (17:00~19:59): 붉고 따뜻한 황혼 그라데이션 + 가로등 점등
                    const sunsetGrad = ctx.createLinearGradient(0, 0, worldW, worldH);
                    sunsetGrad.addColorStop(0, 'rgba(234, 88, 12, 0.24)');
                    sunsetGrad.addColorStop(0.5, 'rgba(190, 24, 93, 0.16)');
                    sunsetGrad.addColorStop(1, 'rgba(30, 27, 75, 0.24)');
                    ctx.fillStyle = sunsetGrad;
                    ctx.fillRect(0, 0, worldW, worldH);

                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    mapData.lamps.forEach(l => drawGlow(l.x * ts + ts / 2, l.y * ts + 8, 76, pal.lampGlow));
                    drawGlow(p.x, p.y - 6, 65, 'rgba(254, 215, 170, 0.14)');
                    ctx.restore();
                } else {
                    // 밤 / 심야 (20:00~04:59): 깊은 남색 밤하늘 + 반짝이는 가로등·플레이어 등불 광원
                    const isDeepMidnight = hourFloat >= 0 && hourFloat < 5;
                    ctx.fillStyle = isDeepMidnight ? 'rgba(10, 14, 42, 0.46)' : 'rgba(12, 18, 46, 0.40)';
                    ctx.fillRect(0, 0, worldW, worldH);

                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    mapData.lamps.forEach(l => {
                        drawGlow(l.x * ts + ts / 2, l.y * ts + 8, 96, pal.lampGlow);
                    });
                    drawGlow(p.x, p.y - 6, 88, 'rgba(254, 243, 199, 0.24)');
                    ctx.restore();
                }

                // TimeEngine 도시 전보/성전 말풍선 (진입 후 5초간 1회 재생)
                const curCityEvents = cityEventsRef.current;
                if (cityVisualUntilRef.current > Date.now() && curCityEvents.length > 0 && npcsRef.current.length > 0) {
                    const topEv = curCityEvents[0];
                    const targetNpc =
                        npcsRef.current.find(n => (topEv.actorName && n.name === topEv.actorName) || n.role.includes('경비') || n.role.includes('안내')) ||
                        npcsRef.current[0];
                    if (targetNpc) {
                        drawCanvasSpeechBubble(
                            ctx,
                            targetNpc.x,
                            targetNpc.y,
                            topEv.emoji,
                            topEv.bubbleText || topEv.title,
                            topEv.tone
                        );
                    }
                }

                ctx.restore();

                // Layer 5: 좌측 컴팩트 미니맵 (오른쪽 위는 앱 상단 버튼과 QUEST 창 자리) (모바일에서는 초소형 레이더로 시야 방해 최소화)
                const isMobileView = viewW < 640;
                const mmScale = isMobileView
                    ? (mapData.cols >= 34 ? 1.8 : 2.2)
                    : (mapData.cols >= 34 ? 3.2 : mapData.cols <= 22 ? 4.8 : 4);
                const mmW = Math.round(mapData.cols * mmScale);
                const mmH = Math.round(mapData.rows * mmScale);
                const mmX = isMobileView ? 12 : 16;
                const mmY = isMobileView ? 132 : 100;
                ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
                ctx.beginPath();
                ctx.roundRect(mmX - 5, mmY - 5, mmW + 10, mmH + 10, 8);
                ctx.fill();
                ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
                ctx.lineWidth = 1;
                ctx.stroke();

                for (let y = 0; y < mapData.rows; y++) {
                    for (let x = 0; x < mapData.cols; x++) {
                        const t = mapData.tiles[y][x];
                        if (t === 'road' || t === 'plaza') ctx.fillStyle = '#64748b';
                        else if (t === 'building_roof' || t === 'building_wall') ctx.fillStyle = '#d97706';
                        else if (t === 'door' || t === 'portal') ctx.fillStyle = '#38bdf8';
                        else if (t === 'water') ctx.fillStyle = '#2563eb';
                        else if (t === 'wall') ctx.fillStyle = '#1e293b';
                        else ctx.fillStyle = '#14532d';
                        ctx.fillRect(mmX + x * mmScale, mmY + y * mmScale, mmScale, mmScale);
                    }
                }
                // 미니맵 NPC & 플레이어 점
                npcsRef.current.forEach(n => {
                    ctx.fillStyle = (n as any).appointment ? '#f472b6' : (n as any).randomNpc ? '#c084fc' : '#4ade80';
                    const size = (n as any).appointment || (n as any).randomNpc ? mmScale + 1 : mmScale;
                    ctx.fillRect(
                        mmX + Math.floor(n.px / ts) * mmScale,
                        mmY + Math.floor(n.py / ts) * mmScale,
                        size,
                        size
                    );
                });
                ctx.fillStyle = '#fde047';
                ctx.fillRect(
                    mmX + Math.floor(p.x / ts) * mmScale - 1,
                    mmY + Math.floor(p.y / ts) * mmScale - 1,
                    mmScale + 2,
                    mmScale + 2
                );
            }

            rafId = requestAnimationFrame(loop);
        };

        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    }, [
        mapData,
        canvasSize,
        playerSpriteUrl,
        playerRegionKey,
        playerGenderKey,
        followers,
        character.name,
        region,
        nation,
        timePeriod,
        currentTime,
        backgroundImageUrl,
        findNearbyInteractable,
        triggerPortalAction
    ]);

    const currentDialogueText = dialogue ? (dialogue.lines[dialogue.lineIndex] || '').slice(0, typedChars) : '';

    return (
        <div
            ref={containerRef}
            className="relative w-full h-full flex-1 overflow-hidden bg-slate-950 select-none"
        >
            <MapLoadingOverlay visible={!isMapImageReady} label="도시 맵 불러오는 중..." />
            <canvas
                ref={canvasRef}
                width={canvasSize.width}
                height={canvasSize.height}
                onClick={handleCanvasClick}
                style={{ touchAction: 'none' }}
                className="relative z-10 block w-full h-full cursor-pointer"
            />

            {/* 좌상단 캐릭터 HUD */}
            <div className="pointer-events-none absolute top-[48px] left-2.5 z-20 flex flex-col gap-1.5">
                <CanvasCharacterHud character={character} defaultCollapsed />
            </div>

            {/* 근접 상호작용 플로팅 프롬프트 (모바일은 상단 중앙 고정으로 하단 패드/퀵바와 겹침 0%) */}
            {nearbyLabel && !dialogue && (
                <button
                    type="button"
                    onClick={handleInteract}
                    className="absolute top-[88px] left-2.5 max-w-[55%] sm:left-1/2 sm:-translate-x-1/2 sm:top-[88px] sm:bottom-auto px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-slate-950/92 hover:bg-amber-950/90 border-2 border-amber-400/80 text-amber-200 text-[11px] sm:text-xs font-black shadow-xl flex items-center gap-1.5 animate-bounce cursor-pointer z-20 max-w-[72%] sm:max-w-none truncate"
                >
                    <Sparkles size={13} className="text-amber-400 shrink-0" />
                    <span className="truncate">{nearbyLabel}</span>
                </button>
            )}

            {/* 쯔꾸르 정통 하단 NPC 대화창 */}
            {dialogue && (
                <div
                    onClick={handleInteract}
                    className="absolute bottom-[52px] left-2.5 right-2.5 sm:bottom-[52px] sm:left-8 sm:right-8 z-30 cursor-pointer rounded-2xl border-2 border-slate-100/90 bg-gradient-to-b from-blue-950/95 via-slate-950/95 to-slate-950/98 p-3 sm:p-4 shadow-[0_0_30px_rgba(0,0,0,0.85)]"
                >
                    <div className="flex items-start gap-3">
                        {(() => {
                            const sn = character.socialNetwork?.find(s => s.name === dialogue.npcName);
                            const cp = character.companions?.find(c => c.name === dialogue.npcName);
                            const vUrl = sn?.visualUrl || cp?.visualUrl;
                            return vUrl ? (
                                <img src={vUrl} alt={dialogue.npcName} className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover border border-amber-400/60 bg-slate-900 shrink-0" />
                            ) : dialogue.spriteUrl ? (
                                <div
                                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl border border-amber-400/60 bg-slate-900 shrink-0"
                                    style={{ backgroundImage: `url(${getSpriteCssUrl(dialogue.spriteUrl)})`, backgroundSize: '300% 400%', backgroundPosition: '50% 0%', imageRendering: 'pixelated' }}
                                />
                            ) : null;
                        })()}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1.5">
                                <div className="flex items-center gap-2">
                                    <MessageSquare size={14} className="text-amber-400" />
                                    <span className="text-xs sm:text-sm font-black text-amber-300">{dialogue.npcName}</span>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
                                        {dialogue.npcRole}
                                    </span>
                                </div>
                                <span className="text-[10px] text-slate-400 font-mono">
                                    {dialogue.lineIndex + 1} / {dialogue.lines.length}
                                </span>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-100 leading-relaxed min-h-[2.4rem] font-medium">
                                {currentDialogueText}
                            </p>
                            <div className="flex justify-end items-center gap-1 mt-1 text-[10px] text-amber-300/90 font-bold animate-pulse">
                                <CornerDownLeft size={11} />
                                <span>클릭 또는 Space / Enter 계속</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {activeCityTicker && !dialogue && (
                // 모바일: 상단 버튼 줄과 겹치지 않게 왼쪽 상태창 아래로
                <div className="absolute top-[244px] left-2.5 max-w-[52vw] sm:top-[130px] sm:left-1/2 sm:-translate-x-1/2 sm:max-w-[90vw] z-30 pointer-events-auto">
                    <button
                        type="button"
                        onClick={() => {
                            setActiveCityTicker(null);
                            setShowCityEventDrawer(true);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-slate-950/92 border border-amber-400/70 text-amber-200 text-xs font-black shadow-2xl flex items-center gap-2 backdrop-blur-sm animate-in fade-in slide-in-from-top-2"
                    >
                        <span>{activeCityTicker.emoji}</span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] text-amber-300">{activeCityTicker.badge}</span>
                        <span className="truncate max-w-[110px] sm:max-w-[360px]">{activeCityTicker.description}</span>
                    </button>
                </div>
            )}

            {cityEvents.length > 0 && !dialogue && (
                <div className="absolute top-[210px] left-2.5 z-20">
                    <button
                        type="button"
                        onClick={() => setShowCityEventDrawer(v => !v)}
                        className="px-2.5 py-1 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-amber-500/50 text-amber-200 text-[11px] font-black shadow-lg"
                    >
                        📜 도시 소식 ({cityEvents.length})
                    </button>
                </div>
            )}

            {showCityEventDrawer && cityEvents.length > 0 && (
                <div className="absolute top-[244px] left-2.5 sm:left-auto sm:top-[64px] sm:right-4 z-30 w-80 max-w-[90vw] bg-slate-950/95 border border-slate-700 rounded-2xl p-3 shadow-2xl space-y-2 backdrop-blur-md">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                        <span className="text-xs font-black text-amber-300">📜 최근 도시 · 세계 전보</span>
                        <button
                            type="button"
                            onClick={() => setShowCityEventDrawer(false)}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300"
                        >
                            닫기
                        </button>
                    </div>
                    <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                        {cityEvents.map(ev => (
                            <div key={ev.id} className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px] space-y-0.5">
                                <div className="flex items-center gap-1.5 font-bold text-white">
                                    <span>{ev.emoji}</span>
                                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] text-amber-300">{ev.badge}</span>
                                    <span className="truncate">{ev.title}</span>
                                </div>
                                <p className="text-[10px] text-slate-300 leading-snug">{ev.description}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 통합 D-Pad (8방향 드래그 + 확인 버튼) + 카메라 줌 컨트롤 */}
            {!dialogue && (
                <>
                    <UnifiedCanvasDpad
                        dpadDirRef={dpadDirRef}
                        dpadVectorRef={dpadVectorRef}
                        onInteract={handleInteract}
                    />
                </>
            )}

            {/* 하단 접이식 빠른 이동 퀵바 (걷지 않고 즉시 구역 진입 지원) — 공통 D패드(좌하단, 최대 12rem 폭)와 겹치지 않도록 그 오른쪽 영역에 배치 */}
            {!dialogue && !selectedAppointment && !selectedRandomNpc && (
                <div className="absolute bottom-[52px] sm:bottom-2 left-[13.25rem] right-2 z-20 flex flex-col items-center pointer-events-none">
                    <button
                        type="button"
                        onClick={() => setShowQuickBar(v => !v)}
                        className="pointer-events-auto mb-1 px-3 py-0.5 rounded-full bg-gradient-to-b from-slate-900/90 to-slate-950/90 border border-amber-200/25 text-[10px] font-bold text-amber-100/90 hover:text-white hover:border-amber-300/60 flex items-center gap-1 shadow-[0_4px_14px_rgba(0,0,0,.45)] backdrop-blur-md"
                    >
                        <MapIcon size={11} className="text-amber-400" />
                        <span>빠른 이동</span>
                        {showQuickBar ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
                    </button>
                    {showQuickBar && (
                        <div className="pointer-events-auto max-w-full overflow-x-auto flex items-center gap-1.5 px-2 py-1.5 rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-950/90 border border-amber-200/20 backdrop-blur-md shadow-[0_6px_20px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.06)] custom-scrollbar">
                            {mapData.portals.map(pt => (
                                <button
                                    key={pt.id}
                                    type="button"
                                    onClick={() => triggerPortalAction(pt)}
                                    className="px-2 sm:px-2.5 py-1 rounded-xl bg-white/[.04] hover:bg-white/[.09] border border-white/10 hover:border-amber-300/60 text-[10px] sm:text-[10.5px] font-bold text-slate-200 whitespace-nowrap flex items-center gap-1 transition-all active:scale-95 shrink-0"
                                >
                                    <span>{pt.iconText}</span>
                                    <span>{pt.label}</span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {selectedAppointment && (
                <AppointmentEncounterModal
                    isOpen={true}
                    character={character}
                    appointment={selectedAppointment}
                    onClose={() => setSelectedAppointment(null)}
                    onUpdateCharacter={(updater) => {
                        if (!onUpdateCharacter) return;
                        if (typeof updater === 'function') {
                            onUpdateCharacter(updater(character), '도시 약속 만남');
                        } else {
                            onUpdateCharacter(updater, '도시 약속 만남');
                        }
                    }}
                    onBattle={(enemy, type, source) => {
                        setSelectedAppointment(null);
                        if (onStartBattle) {
                            onStartBattle(enemy, type, source, city, nation);
                        }
                    }}
                />
            )}
            {selectedRandomNpc && (
                <RandomEncounterModal
                    character={character}
                    npc={selectedRandomNpc}
                    onClose={() => setSelectedRandomNpc(null)}
                    onUpdateCharacter={(newChar, logMsg) => {
                        if (onUpdateCharacter) {
                            onUpdateCharacter(newChar, logMsg || '도시 우연한 만남');
                        }
                    }}
                    onBattle={(enemy, type, source) => {
                        setSelectedRandomNpc(null);
                        if (onStartBattle) {
                            onStartBattle(enemy, type, source, city, nation);
                        }
                    }}
                />
            )}
        </div>
    );
};

export default CityRpgCanvas;
