import { installMarkIcons } from '../../services/markIcons';
import { mapRect, tiltMap, untiltMap } from '../../services/mapTilt';
import { getPublicUrl } from '../../services/illustratedCityMaps';
import { SEASONAL_BOSS_CONFIG, SEASONAL_BOSSES } from '../../mythicbossmonsters';
import { beltCamera, beltPick, drawBeltFront, drawBeltGround, flatCam, getBeltMap, standUp } from '../../services/beltView';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, Enemy } from '../../types';
import { useStandingEncounter } from '../useRandomEncounter';
import { isCanvasCovered } from '../../services/perfMode';
import { drawSacredDepthOcclusion } from '../../services/illustratedSacredMaps';
import { isCanvasTouchMoveEnabled } from '../../utils/canvasTouchMove';
import { drawPartyFollowers, PartyTrail, usePartyFollowers } from '../../utils/canvasPartyFollowers';
import {
    CITY_TILE_SIZE
} from '../../services/cityTilemapEngine';
import {
    getBuildingSpriteUrl,
    getCachedCityAssetImage,
    loadCityAssetImage,
    resolveCityCultureKey
} from '../../services/cityAssetManifest';
import {
    DIRECTION_ROW_MAP,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    resolveNpcRpgSprite,
    SpriteDirection
} from '../../services/rpgSpriteManifest';
import {
    findIllustratedCityGate,
    CITY_GATE_SCALE,
    getIllustratedAreaUrl,
    isAreaPointBlocked
} from '../../services/illustratedAreaMaps';
import { MapLoadingOverlay, useMapAssetsReady } from '../MapLoadingOverlay';
import { UnifiedCanvasDpad } from '../UnifiedCanvasDpad';
import { DIVINE_PORTAL_MIN_LEVEL, OverlandTransportKind } from './OverlandExploreCanvas';
import { Anchor, Compass, DoorOpen, Footprints, Plane, Skull, Sparkles, Tent } from 'lucide-react';

interface CityGateOutskirtsCanvasProps {
    character: Character;
    region: string;
    nation: string;
    city: string;
    onBackToCity: () => void;
    onEnterOverland: () => void;
    onBoardTransport: (kind: OverlandTransportKind, pos: { x: number; y: number }) => void;
    onExitToAtlas: () => void;
    onOpenHuntingGround?: () => void;
    onOpenDungeon?: () => void;
    /** 우연히 만난 인연과의 대화·결투 (없으면 만남이 생기지 않는다) */
    onUpdateCharacter?: (newChar: Character, logMsg: string) => void;
    onEncounterBattle?: (enemy: Enemy | Enemy[], type: string, source: string) => void;
}

interface GateHubSpot {
    id: 'city_gate' | 'overland' | 'ship' | 'airship' | 'portal' | 'hunting' | 'dungeon';
    tx: number;
    ty: number;
    icon: string;
    label: string;
    sublabel: string;
    color: string;
    propKey?: string;
    propWidth?: number;
}

const TILE = CITY_TILE_SIZE; // 40px

export const CityGateOutskirtsCanvas: React.FC<CityGateOutskirtsCanvasProps> = ({
    character,
    region,
    nation,
    city,
    onBackToCity,
    onEnterOverland,
    onBoardTransport,
    onExitToAtlas,
    onOpenHuntingGround,
    onOpenDungeon,
    onUpdateCharacter,
    onEncounterBattle
}) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [viewport, setViewport] = useState({ w: 960, h: 580 });
    const [nearbySpot, setNearbySpot] = useState<GateHubSpot | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const prevNearIdRef = useRef<string | null>(null);

    const cultureKey = useMemo(() => resolveCityCultureKey(region, nation, city), [region, nation, city]);
    const gateIllus = useMemo(() => findIllustratedCityGate(cultureKey), [cultureKey]);
    const COLS = gateIllus?.cols ?? 24;
    const ROWS = gateIllus?.rows ?? 16;
    const gateIllusUrl = useMemo(() => (gateIllus ? getIllustratedAreaUrl(gateIllus) : null), [gateIllus]);
    const isMapReady = useMapAssetsReady(gateIllusUrl ? [gateIllusUrl] : []);

    const playerSpriteUrl = useMemo(
        () => resolveEntityRpgSprite(character as any, region, nation).url,
        [character, region, nation]
    );
    const partyFollowers = usePartyFollowers(character.companions, region, nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());

    // 우연한 만남: 성문 앞 길목에 인연이 서 있는 날이 있다
    const encounterPos = useMemo(() => {
        const sx = gateIllus?.spawn[0] ?? 12.0;
        const sy = gateIllus?.spawn[1] ?? 5.2;
        for (const [dx, dy] of [[3, 1.5], [-3, 1.5], [4, 3], [-4, 3], [0, 3.5], [5, 0.5], [-5, 0.5]]) {
            const px = (sx + dx) * TILE;
            const py = (sy + dy) * TILE;
            if (!gateIllus || !isAreaPointBlocked(gateIllus, TILE, px, py)) return { x: px, y: py };
        }
        return { x: (sx + 3) * TILE, y: (sy + 1.5) * TILE };
    }, [gateIllus]);
    const encounter = useStandingEncounter({
        character,
        place: 'gate',
        region,
        nation,
        city,
        onUpdateCharacter,
        onBattle: onEncounterBattle,
        pos: encounterPos,
        reach: TILE * 1.7
    });
    const encounterRef = useRef(encounter);
    const camRef = useRef(flatCam());
    encounterRef.current = encounter;
    const [nearEncounter, setNearEncounter] = useState(false);

    // 신계 성문 앞에는 도시로 돌아가는 성문, 차원 포탈, 성스러운 사냥터, 던전만 둔다
    const isDivine = region === '신계';
    // 이달의 신화 보스가 머무는 곳은 던전 입구가 차원의 균열로 바뀐다 (도시 화면과 같은 판정)
    const month = character.currentDate ? parseInt(character.currentDate.split('-')[1], 10) : 3;
    const riftConfig = SEASONAL_BOSS_CONFIG[month]?.find(cfg => cfg.nation === nation && cfg.city === city);
    const riftBoss = riftConfig ? SEASONAL_BOSSES[riftConfig.bossKey]?.name ?? riftConfig.bossKey : undefined;

    const spots = useMemo<GateHubSpot[]>(
        () => {
            const sp = gateIllus?.spots ?? {
                city_gate: [12.4, 4.2] as [number, number],
                airship: [5.2, 5.2] as [number, number],
                ship: [19.0, 12.2] as [number, number],
                portal: [3.4, 13.4] as [number, number],
                overland: [11.8, 14.3] as [number, number],
                hunting: [20.2, 7.2] as [number, number],
                dungeon: [8.4, 2.8] as [number, number]
            };
            const all: GateHubSpot[] = [
            {
                id: 'city_gate',
                tx: sp.city_gate[0],
                ty: sp.city_gate[1],
                icon: '🏰',
                label: `${city} 성문 안으로`,
                sublabel: '도시로 복귀',
                color: '#fbbf24'
            },
            {
                id: 'airship',
                tx: sp.airship[0],
                ty: sp.airship[1],
                icon: '🎈',
                label: '고속 비행선 공항',
                sublabel: '대륙·해외 고속 비행선 탑승',
                color: '#facc15'
            },
            {
                id: 'ship',
                tx: sp.ship[0],
                ty: sp.ship[1],
                icon: '⚓',
                label: '대형 범선 항구',
                sublabel: '연안·대양 범선 탑승',
                color: '#38bdf8'
            },
            {
                id: 'portal',
                tx: sp.portal[0],
                ty: sp.portal[1],
                icon: '🌌',
                label: '신계 차원 도약 포탈',
                sublabel: character.level >= DIVINE_PORTAL_MIN_LEVEL ? '신계 이동 가능' : `Lv.${DIVINE_PORTAL_MIN_LEVEL}+ 필요`,
                color: '#e879f9'
            },
            {
                id: 'overland',
                tx: sp.overland[0],
                ty: sp.overland[1],
                icon: '🚶',
                label: '도보 탐험으로 나가기',
                sublabel: `${nation} 도보 탐험 필드`,
                color: '#34d399'
            },
            ...(onOpenHuntingGround
                ? [
                      {
                          id: 'hunting' as const,
                          tx: sp.hunting[0],
                          ty: sp.hunting[1],
                          icon: '🏕️',
                          label: isDivine ? '성스러운 사냥터' : '야외 사냥터',
                          sublabel: `${city} 외곽 사냥터`,
                          color: '#fdba74'
                      }
                  ]
                : []),
            ...(onOpenDungeon
                ? [
                      {
                          id: 'dungeon' as const,
                          tx: sp.dungeon[0],
                          ty: sp.dungeon[1],
                          icon: riftBoss ? '🌀' : '🏛️',
                          label: riftBoss ? '차원의 균열' : '던전 입구',
                          sublabel: riftBoss ? `신화 보스 ${riftBoss}` : `${city} 인근 던전`,
                          color: riftBoss ? '#e879f9' : '#a78bfa'
                      }
                  ]
                : [])
            ];
            return isDivine ? all.filter(s => s.id === 'city_gate' || s.id === 'portal' || s.id === 'hunting' || s.id === 'dungeon') : all;
        },
        [gateIllus, city, nation, character.level, onOpenHuntingGround, onOpenDungeon, isDivine, riftBoss]
    );

    // 신계 성문 그림에는 던전 입구가 그려져 있어 소품을 덧그리지 않는다
    const dungeonSpriteUrl = useMemo(() => riftBoss ? getPublicUrl('assets/visuals/city_tiles/special/dimensional_rift.png')
        : region === '신계' ? undefined : getBuildingSpriteUrl(cultureKey, 'divine_dungeon'), [cultureKey, region, riftBoss]);
    // 신계 성문 그림에는 포탈이 없어 소품으로 세운다
    const portalSpriteUrl = region === '신계' ? getPublicUrl('assets/visuals/city_tiles/interior_props/overland_station_portal.png') : undefined;
    const propUrlFor = (id: GateHubSpot['id']) => id === 'dungeon' ? dungeonSpriteUrl : id === 'portal' ? portalSpriteUrl : undefined;

    const ambientNpcs = useMemo(
        () => {
            const sp = gateIllus?.spots;
            return [
            {
                id: 'gate_captain',
                name: '성문 경비대장',
                tx: (sp?.city_gate[0] ?? 12.4) - 2.2 * CITY_GATE_SCALE,
                ty: (sp?.city_gate[1] ?? 4.2) + 0.5 * CITY_GATE_SCALE,
                dir: 'down' as SpriteDirection,
                spriteUrl: resolveNpcRpgSprite({ id: 'gate_captain', name: '성문 경비대장', role: '경비대장', gender: 'male' }, region, nation).url,
                line: isDivine ? `${city} 성문 밖입니다. 차원 포탈, 성스러운 사냥터, ${riftBoss ? '차원의 균열로' : '던전으로'} 가는 길입니다.` : `${city} 성문 밖입니다. 도보 탐험이나 항구·비행선 공항으로 이동할 수 있습니다.`
            },
            {
                id: 'harbor_guide',
                name: '항구 안내원',
                tx: (sp?.ship[0] ?? 19.0) - 1.6 * CITY_GATE_SCALE,
                ty: (sp?.ship[1] ?? 12.2) - 1.2 * CITY_GATE_SCALE,
                dir: 'left' as SpriteDirection,
                spriteUrl: resolveNpcRpgSprite({ id: 'harbor_guide', name: '항구 안내원', role: '항구 안내원', gender: 'female' }, region, nation).url,
                line: '바다 건너 국가는 항구에서 대형 범선으로 출항하세요! (1회 탑승 가능)'
            },
            {
                id: 'airship_crew',
                name: '비행선 정비사',
                tx: (sp?.airship[0] ?? 5.2) + 1.8 * CITY_GATE_SCALE,
                ty: (sp?.airship[1] ?? 5.2) + 0.3 * CITY_GATE_SCALE,
                dir: 'right' as SpriteDirection,
                spriteUrl: resolveNpcRpgSprite({ id: 'airship_crew', name: '비행선 정비사', role: '비행선 정비사', gender: 'male' }, region, nation).url,
                line: '장거리·해외 이동은 고속 비행선 공항을 이용하면 빠릅니다!'
            }
        ].filter(n => !isDivine || n.id === 'gate_captain');
        },
        [gateIllus, city, region, nation, isDivine]
    );

    useEffect(() => {
        if (gateIllusUrl) void loadCityAssetImage(gateIllusUrl);
        if (dungeonSpriteUrl) void loadCityAssetImage(dungeonSpriteUrl);
        if (portalSpriteUrl) void loadCityAssetImage(portalSpriteUrl);
        loadRpgSpriteImage(playerSpriteUrl);
        partyFollowers.forEach(f => loadRpgSpriteImage(f.spriteUrl));
        ambientNpcs.forEach(n => loadRpgSpriteImage(n.spriteUrl));
    }, [gateIllusUrl, dungeonSpriteUrl, portalSpriteUrl, playerSpriteUrl, partyFollowers, ambientNpcs]);

    const playerRef = useRef({
        x: (gateIllus?.spawn[0] ?? 12.0) * TILE,
        y: (gateIllus?.spawn[1] ?? 5.2) * TILE,
        dir: 'down' as SpriteDirection,
        walkFrame: 1,
        animTimer: 0,
        targetX: null as number | null,
        targetY: null as number | null,
        pendingSpotId: null as GateHubSpot['id'] | null
    });
    const keysRef = useRef<Set<string>>(new Set());
    const dpadDirRef = useRef<SpriteDirection | null>(null);
    const dpadVecRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });

    const showToast = useCallback((msg: string) => {
        setToastMsg(msg);
        window.setTimeout(() => setToastMsg(prev => (prev === msg ? null : prev)), 2600);
    }, []);

    const activateSpot = useCallback(
        (spot: GateHubSpot) => {
            if (spot.id === 'city_gate') {
                onBackToCity();
                return;
            }
            if (spot.id === 'overland') {
                onEnterOverland();
                return;
            }
            if (spot.id === 'hunting') {
                onOpenHuntingGround?.();
                return;
            }
            if (spot.id === 'dungeon') {
                try { sessionStorage.setItem('shinryoku_return_city_gate', '1'); } catch {}
                onOpenDungeon?.();
                return;
            }
            if (spot.id === 'portal' && character.level < DIVINE_PORTAL_MIN_LEVEL) {
                showToast(`신계 차원 도약 포탈은 Lv.${DIVINE_PORTAL_MIN_LEVEL} 이상부터 이용할 수 있습니다.`);
                return;
            }
            onBoardTransport(spot.id, { x: playerRef.current.x, y: playerRef.current.y });
        },
        [onBackToCity, onEnterOverland, onOpenHuntingGround, onOpenDungeon, onBoardTransport, character.level, showToast]
    );

    const activateRef = useRef(activateSpot);
    activateRef.current = activateSpot;

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        // 화면 크기 그대로 그린다. 최소값을 두면 좁은 화면에서 옆으로 눌려 보인다
        const update = () => setViewport({ w: el.clientWidth || 480, h: el.clientHeight || 360 });
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const tag = (e.target as HTMLElement)?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA') return;
            const k = e.key.toLowerCase();
            if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
                keysRef.current.add(k);
                playerRef.current.targetX = null;
                playerRef.current.targetY = null;
                playerRef.current.pendingSpotId = null;
            } else if (k === ' ' || k === 'e' || k === 'enter') {
                const enc = encounterRef.current;
                if (enc.openRef.current) return;
                if (enc.isNear(playerRef.current.x, playerRef.current.y)) {
                    e.preventDefault();
                    enc.open();
                    return;
                }
                const near = spots.find(
                    s => Math.hypot(playerRef.current.x - s.tx * TILE, playerRef.current.y - s.ty * TILE) < TILE * 2.0
                );
                if (near) {
                    e.preventDefault();
                    activateRef.current(near);
                }
            }
        };
        const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
        };
    }, [spots]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = viewport.w;
        canvas.height = viewport.h;
    }, [viewport]);

    useEffect(() => {
        let rafId = 0;
        let last = performance.now();
        const mapW = COLS * TILE;
        const mapH = ROWS * TILE;

        const isBlocked = (px: number, py: number) => {
            if (gateIllus) return isAreaPointBlocked(gateIllus, TILE, px, py);
            return px < TILE * 0.8 || py < TILE * 1.2 || px > mapW - TILE * 0.8 || py > mapH - TILE * 0.8;
        };

        const loop = (now: number) => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;

            if (!isCanvasCovered(canvasRef.current)) {
                const p = playerRef.current;
                const keys = keysRef.current;
                let vx = 0;
                let vy = 0;
                if (keys.has('w') || keys.has('arrowup')) vy -= 1;
                if (keys.has('s') || keys.has('arrowdown')) vy += 1;
                if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
                if (keys.has('d') || keys.has('arrowright')) vx += 1;
                if (vx === 0 && vy === 0 && (dpadVecRef.current.vx !== 0 || dpadVecRef.current.vy !== 0)) {
                    vx = dpadVecRef.current.vx;
                    vy = dpadVecRef.current.vy;
                } else if (vx === 0 && vy === 0 && dpadDirRef.current) {
                    if (dpadDirRef.current === 'up') vy = -1;
                    if (dpadDirRef.current === 'down') vy = 1;
                    if (dpadDirRef.current === 'left') vx = -1;
                    if (dpadDirRef.current === 'right') vx = 1;
                }
({ vx, vy } = dashInput(vx, vy, p.targetX !== null));
if (!encounterRef.current.openRef.current) blinkJump(p, vx, vy, isBlocked);

                const speed = 185 * dashBoost();
                if (encounterRef.current.openRef.current) {
                    // 이야기하는 동안에는 걷지 않는다
                    vx = 0;
                    vy = 0;
                    keys.clear();
                    p.targetX = null;
                    p.targetY = null;
                    p.pendingSpotId = null;
                }
                if (vx !== 0 || vy !== 0) {
                    const len = Math.hypot(vx, vy) || 1;
                    const stepX = (vx / len) * speed * dt;
                    const stepY = (vy / len) * speed * dt;
                    const stuck = isBlocked(p.x, p.y);
                    if (stuck || !isBlocked(p.x + stepX, p.y)) p.x = Math.max(TILE * 0.5, Math.min(mapW - TILE * 0.5, p.x + stepX));
                    if (stuck || !isBlocked(p.x, p.y + stepY)) p.y = Math.max(TILE * 0.5, Math.min(mapH - TILE * 0.5, p.y + stepY));
                    p.dir = Math.abs(vx) >= Math.abs(vy) ? (vx >= 0 ? 'right' : 'left') : (vy >= 0 ? 'down' : 'up');
                    p.animTimer += dt;
                    if (p.animTimer >= 0.14) {
                        p.animTimer = 0;
                        p.walkFrame = (p.walkFrame + 1) % 3;
                    }
                } else if (p.targetX !== null && p.targetY !== null) {
                    const dx = p.targetX - p.x;
                    const dy = p.targetY - p.y;
                    const dist = Math.hypot(dx, dy);
                    if (dist < 10) {
                        const pending = p.pendingSpotId ? spots.find(s => s.id === p.pendingSpotId) : null;
                        p.targetX = null;
                        p.targetY = null;
                        p.pendingSpotId = null;
                        p.walkFrame = 1;
                        if (pending) activateRef.current(pending);
                    } else {
                        const step = Math.min(dist, speed * dt);
                        const nx = p.x + (dx / dist) * step;
                        const ny = p.y + (dy / dist) * step;
                        if (!isBlocked(nx, p.y)) p.x = nx;
                        if (!isBlocked(p.x, ny)) p.y = ny;
                        p.dir = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'down' : 'up');
                        p.animTimer += dt;
                        if (p.animTimer >= 0.14) {
                            p.animTimer = 0;
                            p.walkFrame = (p.walkFrame + 1) % 3;
                        }
                    }
                } else {
                    p.walkFrame = 1;
                }

                const isNearEnc = encounterRef.current.isNear(p.x, p.y);
                setNearEncounter(prev => (prev === isNearEnc ? prev : isNearEnc));

                // Nearby spot hint
                const near = spots.find(s => Math.hypot(p.x - s.tx * TILE, p.y - s.ty * TILE) < TILE * 2.0) || null;
                if (prevNearIdRef.current !== (near?.id || null)) {
                    prevNearIdRef.current = near?.id || null;
                    setNearbySpot(near);
                }

                const canvas = canvasRef.current;
                const ctx = canvas?.getContext('2d');
                if (ctx) installMarkIcons(ctx);
                if (canvas && ctx) {
                    const bgImg = gateIllusUrl ? getCachedCityAssetImage(gateIllusUrl) : null;
                    const chHour = parseInt((character.currentTime || '08:00').split(':')[0], 10) || 0;
                    const beltState = getBeltMap(bgImg, gateIllus?.occ);
                    const belt = typeof beltState === 'string' ? null : beltState;
                    const cam = beltCamera(belt, p.x, p.y, canvas.width, canvas.height, mapW, mapH, 'sky', 0, gateIllus ? CITY_GATE_SCALE : 1);
                    const { fz, flat } = cam;
                    camRef.current = cam;
                    const stand = (x: number, y: number, draw: () => void) => standUp(ctx, flat, x, y, draw);
                    if (belt) untiltMap(canvas);
                    else tiltMap(canvas, (p.x - cam.x) * fz);

                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    ctx.save();
                    ctx.scale(fz, fz * flat);
                    ctx.translate(-cam.x, -cam.y);

                    if (belt) {
                        drawBeltGround(ctx, belt, mapW, chHour, /magye|abyssalon/.test(gateIllusUrl || '') ? 'magye' : 'sky');
                    } else if (beltState !== 'wait' && bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
                        ctx.drawImage(bgImg, 0, 0, mapW, mapH);
                    } else {
                        ctx.fillStyle = '#1e293b';
                        ctx.fillRect(0, 0, mapW, mapH);
                    }

                    // Draw interactive hub markers & dungeon prop
                    const pulse = (Math.sin(now * 0.004) + 1) * 0.5;
                    spots.forEach(s => {
                        const sx = s.tx * TILE;
                        const sy = s.ty * TILE;
                        const propUrl = propUrlFor(s.id);
                        const dngImg = propUrl ? getCachedCityAssetImage(propUrl) : null;
                        // 던전·포탈 건물은 인물과 함께 앞뒤를 가려 그린다 (아래 actors)
                        if (!(dngImg && dngImg.complete && dngImg.naturalWidth > 0)) {
                            ctx.save();
                            ctx.strokeStyle = s.color;
                            ctx.lineWidth = 2.5;
                            ctx.globalAlpha = 0.45 + pulse * 0.45;
                            ctx.beginPath();
                            ctx.ellipse(sx, sy + 6, 26 + pulse * 4, 13 + pulse * 2, 0, 0, Math.PI * 2);
                            ctx.stroke();
                            ctx.restore();
                        }

                        ctx.font = 'bold 11px sans-serif';
                        ctx.textAlign = 'center';
                        const badge = `${s.icon} ${s.label}`;
                        const bw = Math.max(96, ctx.measureText(badge).width + 16);
                        stand(sx, sy + 16, () => {
                            ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
                            ctx.fillRect(sx - bw / 2, sy + 16, bw, 18);
                            ctx.strokeStyle = s.color;
                            ctx.lineWidth = 1;
                            ctx.strokeRect(sx - bw / 2, sy + 16, bw, 18);
                            ctx.fillStyle = '#f8fafc';
                            ctx.fillText(badge, sx, sy + 29);
                        });
                    });

                    encounterRef.current.draw(ctx, stand);

                    // Sort & draw actors
                    type Actor =
                        | { kind: 'player'; y: number }
                        | { kind: 'npc'; y: number; n: (typeof ambientNpcs)[number] }
                        | { kind: 'prop'; y: number; x: number; base: number; img: HTMLImageElement };
                    const actors: Actor[] = [
                        { kind: 'player', y: p.y },
                        ...ambientNpcs.map(n => ({ kind: 'npc' as const, y: n.ty * TILE, n })),
                        ...spots.flatMap(s => {
                            const propUrl = propUrlFor(s.id);
                            const img = propUrl ? getCachedCityAssetImage(propUrl) : null;
                            return img && img.complete && img.naturalWidth > 0
                                ? [{ kind: 'prop' as const, y: s.ty * TILE - 6, x: s.tx * TILE, base: s.ty * TILE, img }]
                                : [];
                        })
                    ];
                    actors.sort((a, b) => a.y - b.y);

                    actors.forEach(act => {
                        if (act.kind === 'prop') {
                            stand(act.x, act.base, () => {
                                const pw = 72 * CITY_GATE_SCALE;
                                const ph = pw * (act.img.naturalHeight / Math.max(1, act.img.naturalWidth));
                                ctx.drawImage(act.img, act.x - pw / 2, act.base - ph * 0.82, pw, ph);
                            });
                        } else if (act.kind === 'player') {
                            partyTrailRef.current.update(p.x, p.y, p.dir);
                            drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, {
                                dx: -20,
                                dy: -30,
                                w: 40,
                                h: 44,
                                shadowDy: 12,
                                nameDy: 16,
                                stand
                            });
                            const sheet = getCachedRpgSpriteImage(playerSpriteUrl);
                            stand(p.x, p.y + 12, () => {
                                ctx.fillStyle = 'rgba(0,0,0,0.32)';
                                ctx.beginPath();
                                ctx.ellipse(p.x, p.y + 12, 12, 5, 0, 0, Math.PI * 2);
                                ctx.fill();
                                if (sheet && sheet.complete && sheet.naturalWidth > 0) {
                                    const fw = Math.floor(sheet.naturalWidth / 3);
                                    const fh = Math.floor(sheet.naturalHeight / 4);
                                    const row = DIRECTION_ROW_MAP[p.dir] ?? 0;
                                    ctx.imageSmoothingEnabled = false;
                                    drawWithDash(ctx, p.x, p.y + 12, () => ctx.drawImage(sheet, p.walkFrame * fw, row * fh, fw, fh, p.x - 20, p.y - 30, 40, 44));
                                }
                            });
                            if (belt) drawBeltFront(ctx, belt, mapW, [{ x: p.x, y: p.y + 14, ghost: true }]);
                            stand(p.x, p.y + 12, () => {
                                ctx.font = 'bold 10px sans-serif';
                                ctx.textAlign = 'center';
                                const nw = Math.max(44, ctx.measureText(character.name).width + 10);
                                ctx.fillStyle = 'rgba(180, 83, 9, 0.92)';
                                ctx.fillRect(p.x - nw / 2, p.y + 14, nw, 13);
                                ctx.fillStyle = '#fef08a';
                                ctx.fillText(character.name, p.x, p.y + 24);
                            });
                        } else {
                            const n = act.n;
                            const nx = n.tx * TILE;
                            const ny = n.ty * TILE;
                            const sheet = getCachedRpgSpriteImage(n.spriteUrl);
                            stand(nx, ny + 12, () => {
                                ctx.fillStyle = 'rgba(0,0,0,0.28)';
                                ctx.beginPath();
                                ctx.ellipse(nx, ny + 12, 12, 5, 0, 0, Math.PI * 2);
                                ctx.fill();
                                if (sheet && sheet.complete && sheet.naturalWidth > 0) {
                                    const fw = Math.floor(sheet.naturalWidth / 3);
                                    const fh = Math.floor(sheet.naturalHeight / 4);
                                    const row = DIRECTION_ROW_MAP[n.dir] ?? 0;
                                    ctx.imageSmoothingEnabled = false;
                                    ctx.drawImage(sheet, fw, row * fh, fw, fh, nx - 20, ny - 30, 40, 44);
                                }
                            });
                            if (belt) drawBeltFront(ctx, belt, mapW, [{ x: nx, y: ny + 14 }]);
                            stand(nx, ny + 12, () => {
                                ctx.font = 'bold 10px sans-serif';
                                ctx.textAlign = 'center';
                                const nw = Math.max(52, ctx.measureText(n.name).width + 10);
                                ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
                                ctx.fillRect(nx - nw / 2, ny + 14, nw, 13);
                                ctx.fillStyle = '#e2e8f0';
                                ctx.fillText(n.name, nx, ny + 24);

                                if (Math.hypot(nx - p.x, ny - p.y) < TILE * 3.4) {
                                    // 카메라가 확대하므로 글씨는 작게, 긴 말은 줄을 바꿔 상자 안에 담는다
                                    ctx.font = '7px sans-serif';
                                    const lines: string[] = [];
                                    n.line.split(' ').forEach(word => {
                                        const last = lines[lines.length - 1];
                                        if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= 130) lines[lines.length - 1] = `${last} ${word}`;
                                        else lines.push(word);
                                    });
                                    const bw = Math.max(...lines.map(l => ctx.measureText(l).width)) + 8;
                                    const bh = lines.length * 9 + 4;
                                    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                                    ctx.fillRect(nx - bw / 2, ny - 34 - bh, bw, bh);
                                    ctx.fillStyle = '#bae6fd';
                                    lines.forEach((l, i) => ctx.fillText(l, nx, ny - 34 - bh + 9 + i * 9));
                                }
                            });
                        }
                    });

                    // 성문·하단 문 아치 겹침 처리: 아치 뒤를 지나는 캐릭터는 아치에 자연스럽게 가려지도록
                    if (belt) {
                        // 세운 그림은 인물마다 바로 가림을 처리했다
                    } else if (bgImg && bgImg.complete && bgImg.naturalWidth > 0 && gateIllus?.occ) {
                        // 그림에서 따로 만든 마스크 + 밑단 깊이 지도: 발보다 앞에 있는 성문·누각·나무 윗부분만 다시 덮는다
                        drawSacredDepthOcclusion(ctx, bgImg, gateIllus.occ, TILE, [{ x: p.x, y: p.y + 14 }], 56, { x: 0, y: 0, w: mapW, h: mapH });
                    } else if (bgImg && bgImg.complete && bgImg.naturalWidth > 0 && gateIllus?.occluders?.length) {
                        const kx = bgImg.naturalWidth / mapW;
                        const ky = bgImg.naturalHeight / mapH;
                        for (const occ of gateIllus.occluders) {
                            const ox0 = occ.x0 * TILE;
                            const oy0 = occ.y0 * TILE;
                            const ox1 = occ.x1 * TILE;
                            const oy1 = occ.y1 * TILE;
                            if (p.y < oy1 + 10 && p.y > oy0 - 20 && p.x > ox0 - 28 && p.x < ox1 + 28) {
                                ctx.drawImage(
                                    bgImg,
                                    ox0 * kx,
                                    oy0 * ky,
                                    (ox1 - ox0) * kx,
                                    (oy1 - oy0) * ky,
                                    ox0,
                                    oy0,
                                    ox1 - ox0,
                                    oy1 - oy0
                                );
                            }
                        }
                    }

                    ctx.restore();

                    // 시간대별 밤/노을/새벽 조명 오버레이 (화면 전체)
                    const isNight = chHour >= 20 || chHour < 5;
                    const isDusk = chHour >= 17 && chHour < 20;
                    const isDawn = chHour >= 5 && chHour < 7;
                    if (isNight || isDusk || isDawn) {
                        ctx.save();
                        if (isNight) {
                            ctx.fillStyle = 'rgba(7, 11, 28, 0.46)';
                            ctx.fillRect(0, 0, canvas.width, canvas.height);
                            // 야간에 성문·공항·항구·포탈 주변에 은은한 등불 빛 추가
                            ctx.save();
                            ctx.scale(fz, fz * flat);
                            ctx.translate(-cam.x, -cam.y);
                            spots.forEach(s => {
                                const sx = s.tx * TILE;
                                const sy = s.ty * TILE;
                                const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, 78);
                                g.addColorStop(0, s.id === 'portal' ? 'rgba(192, 132, 252, 0.28)' : 'rgba(251, 191, 36, 0.26)');
                                g.addColorStop(1, 'rgba(0, 0, 0, 0)');
                                ctx.fillStyle = g;
                                ctx.beginPath();
                                ctx.arc(sx, sy, 78, 0, Math.PI * 2);
                                ctx.fill();
                            });
                            ctx.restore();
                        } else if (isDusk) {
                            ctx.fillStyle = 'rgba(180, 83, 9, 0.16)';
                            ctx.fillRect(0, 0, canvas.width, canvas.height);
                        } else {
                            ctx.fillStyle = 'rgba(30, 58, 138, 0.15)';
                            ctx.fillRect(0, 0, canvas.width, canvas.height);
                        }
                        ctx.restore();
                    }
                }
            }

            rafId = requestAnimationFrame(loop);
        };

        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    }, [gateIllus, gateIllusUrl, dungeonSpriteUrl, portalSpriteUrl, spots, ambientNpcs, playerSpriteUrl, character.name, character.currentTime]);

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = mapRect(canvas, e);
        const sx = ((e.clientX - rect.left) / rect.width) * canvas.width;
        const sy = ((e.clientY - rect.top) / rect.height) * canvas.height;
        const { wx, wy, gy } = beltPick(camRef.current, sx, sy, COLS * TILE);

        const clickedSpot = spots.find(s => Math.min(Math.hypot(wx - s.tx * TILE, wy - s.ty * TILE), Math.hypot(wx - s.tx * TILE, gy - s.ty * TILE)) < TILE * 1.8) || null;
        playerRef.current.targetX = clickedSpot ? clickedSpot.tx * TILE : wx;
        playerRef.current.targetY = clickedSpot ? clickedSpot.ty * TILE : gy;
        playerRef.current.pendingSpotId = clickedSpot ? clickedSpot.id : null;
    };

    return (
        <div ref={containerRef} className="relative flex-1 w-full h-full bg-[#070b16] overflow-hidden select-none">
            <canvas ref={canvasRef} onClick={handleCanvasClick} className="block w-full h-full cursor-pointer" />
            <MapLoadingOverlay visible={!isMapReady} label="도시 외곽 광장 불러오는 중..." />

            {/* 상단 HUD: 현재 도시 외곽 안내 + 빠른 이동 버튼 */}
            <div className="absolute top-3 left-3 right-3 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0c1324]/92 border border-amber-500/40 shadow-xl backdrop-blur-md">
                    <span className="text-xs font-black text-amber-300">🏰 {city} 성문 외곽</span>
                    <span className="hidden sm:inline text-[11px] text-slate-300">· {isDivine ? `차원 포탈, 성스러운 사냥터, ${riftBoss ? '차원의 균열' : '던전'}` :'도보 탐험, 항구, 비행선 공항을 선택하세요'}</span>
                </div>

                <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
                    {!isDivine && (<>
                    <button
                        type="button"
                        onClick={onEnterOverland}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-700/90 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 border border-emerald-400/40 shadow-lg cursor-pointer"
                    >
                        <Footprints size={13} />
                        <span>도보 탐험</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => onBoardTransport('ship', { x: playerRef.current.x, y: playerRef.current.y })}
                        className="px-2.5 py-1.5 rounded-xl bg-sky-700/90 hover:bg-sky-600 text-white text-xs font-bold flex items-center gap-1 border border-sky-400/40 shadow-lg cursor-pointer"
                    >
                        <Anchor size={13} />
                        <span>항구(범선)</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => onBoardTransport('airship', { x: playerRef.current.x, y: playerRef.current.y })}
                        className="px-2.5 py-1.5 rounded-xl bg-amber-700/90 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1 border border-amber-400/40 shadow-lg cursor-pointer"
                    >
                        <Plane size={13} />
                        <span>비행선 공항</span>
                    </button>
                    </>)}
                    <button
                        type="button"
                        onClick={() => {
                            if (character.level < DIVINE_PORTAL_MIN_LEVEL) {
                                showToast(`신계 차원 도약 포탈은 Lv.${DIVINE_PORTAL_MIN_LEVEL} 이상부터 이용할 수 있습니다.`);
                                return;
                            }
                            onBoardTransport('portal', { x: playerRef.current.x, y: playerRef.current.y });
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-fuchsia-800/90 hover:bg-fuchsia-700 text-white text-xs font-bold flex items-center gap-1 border border-fuchsia-400/40 shadow-lg cursor-pointer"
                    >
                        <Sparkles size={13} />
                        <span>신계 포탈</span>
                    </button>
                    {onOpenHuntingGround && (
                        <button
                            type="button"
                            onClick={onOpenHuntingGround}
                            className="px-2.5 py-1.5 rounded-xl bg-orange-800/90 hover:bg-orange-700 text-white text-xs font-bold flex items-center gap-1 border border-orange-400/40 shadow-lg cursor-pointer"
                        >
                            <Tent size={13} />
                            <span>{isDivine ? '성스러운 사냥터' : '야외 사냥터'}</span>
                        </button>
                    )}
                    {onOpenDungeon && (
                        <button
                            type="button"
                            onClick={() => {
                                try { sessionStorage.setItem('shinryoku_return_city_gate', '1'); } catch {}
                                onOpenDungeon();
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-violet-800/90 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1 border border-violet-400/40 shadow-lg cursor-pointer"
                        >
                            <Skull size={13} />
                            <span>{riftBoss ? '차원의 균열' : '던전'}</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onExitToAtlas}
                        className="px-2.5 py-1.5 rounded-xl bg-[#16203a]/95 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 border border-white/15 shadow-lg cursor-pointer"
                    >
                        <Compass size={13} />
                        <span>세계지도</span>
                    </button>
                    <button
                        type="button"
                        onClick={onBackToCity}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-800/95 hover:bg-slate-700 text-amber-200 text-xs font-bold flex items-center gap-1 border border-amber-500/30 shadow-lg cursor-pointer"
                    >
                        <DoorOpen size={13} />
                        <span>성문 복귀</span>
                    </button>
                </div>
            </div>

            {nearEncounter && encounter.present && (
                <div className="absolute bottom-28 left-1/2 -translate-x-1/2 z-30">
                    <button
                        type="button"
                        onClick={() => encounter.open()}
                        className="px-4 py-2 rounded-xl bg-purple-950/95 hover:bg-purple-900 text-purple-100 text-xs font-black border-2 border-purple-400 shadow-2xl cursor-pointer"
                    >
                        ✨ {encounter.name}와(과) 이야기하기 [Space / E]
                    </button>
                </div>
            )}

            {/* 근접 상호작용 버튼 */}
            {nearbySpot && (
                <div className="absolute bottom-[196px] sm:bottom-14 left-1/2 -translate-x-1/2 z-30">
                    <button
                        type="button"
                        onClick={() => activateSpot(nearbySpot)}
                        className="px-4 py-2 rounded-xl bg-[#0c1324]/95 hover:bg-slate-800 text-white text-xs font-black border-2 shadow-2xl flex items-center gap-2 animate-bounce cursor-pointer"
                        style={{ borderColor: nearbySpot.color }}
                    >
                        <span>{nearbySpot.icon}</span>
                        <span>{nearbySpot.label} [Space / E]</span>
                    </button>
                </div>
            )}

            {toastMsg && (
                <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-rose-950/95 border border-rose-500/50 text-rose-200 text-xs font-bold shadow-2xl">
                    {toastMsg}
                </div>
            )}

            {isCanvasTouchMoveEnabled() && (
                <UnifiedCanvasDpad
                    dpadVectorRef={dpadVecRef}
                    onInteract={() => {
                        const enc = encounterRef.current;
                        if (enc.openRef.current) return;
                        if (enc.isNear(playerRef.current.x, playerRef.current.y)) {
                            enc.open();
                            return;
                        }
                        const near = spots.find(
                            s => Math.hypot(playerRef.current.x - s.tx * TILE, playerRef.current.y - s.ty * TILE) < TILE * 2.0
                        );
                        if (near) activateRef.current(near);
                    }}
                />
            )}

            {encounter.modal}
        </div>
    );
};

export default CityGateOutskirtsCanvas;
