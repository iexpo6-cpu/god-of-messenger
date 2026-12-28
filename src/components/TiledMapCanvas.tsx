import { mapRect, tiltMap } from '../services/mapTilt';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DoorOpen, Loader2, MapPinned } from 'lucide-react';
import { Character } from '../types';
import { isCanvasCovered } from '../services/perfMode';
import { CanvasCharacterHud } from './CanvasCharacterHud';
import { CanvasPlaceHint } from './CanvasPlaceHint';
import { UnifiedCanvasDpad } from './UnifiedCanvasDpad';
import { useCanvasZoom } from '../hooks/useCanvasZoom';
import { isCanvasTouchMoveEnabled } from '../utils/canvasTouchMove';
import { drawPartyFollowers, PartyTrail, usePartyFollowers } from '../utils/canvasPartyFollowers';
import {
    DIRECTION_ROW_MAP,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    resolveNpcRpgSprite,
    SpriteDirection
} from '../services/rpgSpriteManifest';
import {
    distanceToObject,
    drawTiledLayers,
    loadTiledMap,
    objectCenter,
    pointInObject,
    TILED_DRAW_TILE,
    TiledMapObject,
    TiledMapRuntime
} from '../services/tiledMapLoader';
import { runTiledEvent } from '../services/tiledEventRegistry';
import { getTiledMapEntry } from '../data/tiledMaps';

/** 워프 target 속성이 이 값이면 Tiled 맵을 떠나 원래(기존) 맵으로 돌아간다 */
export const TILED_RETURN_TARGET = '@return';

const T = TILED_DRAW_TILE;
const FADE_MS = 280;
const PLAYER_SPEED = 200;
const INTERACT_RANGE = T * 1.1;
const NPC_RANGE = T * 1.5;

interface TiledMapCanvasProps {
    character: Character;
    region: string;
    nation: string;
    city: string;
    mapId: string;
    spawn?: string;
    /** 맵을 떠나 원래 맵으로 돌아갈 때 (화면은 이미 어두워진 상태로 호출됨) */
    onReturn: () => void;
    onUpdateCharacter?: (next: Character, log: string) => void;
    onAction?: (action: string) => void;
}

interface NpcRuntime {
    obj: TiledMapObject;
    x: number;
    y: number;
    dir: SpriteDirection;
    spriteUrl: string;
}

interface DialogState {
    speaker?: string;
    lines: string[];
    index: number;
}

const DIRS: SpriteDirection[] = ['down', 'left', 'right', 'up'];

const splitLines = (text: string): string[] =>
    text
        .replace(/\r\n/g, '\n')
        .split(/\n{2,}|\|/) // 빈 줄 또는 | 로 대사 페이지를 나눈다
        .map(s => s.trim())
        .filter(Boolean);

const TiledMapCanvas: React.FC<TiledMapCanvasProps> = ({
    character,
    region,
    nation,
    city,
    mapId: initialMapId,
    spawn: initialSpawn,
    onReturn,
    onUpdateCharacter,
    onAction
}) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [viewportSize, setViewportSize] = useState({ w: 960, h: 580 });
    const [current, setCurrent] = useState<{ mapId: string; spawn?: string }>({ mapId: initialMapId, spawn: initialSpawn });
    const [runtime, setRuntime] = useState<TiledMapRuntime | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [faded, setFaded] = useState(true); // true = 검은 화면
    const [dialog, setDialog] = useState<DialogState | null>(null);
    const [nearbyLabel, setNearbyLabel] = useState<string | null>(null);

    const characterRef = useRef(character);
    characterRef.current = character;
    const dialogRef = useRef<DialogState | null>(null);
    dialogRef.current = dialog;
    const busyRef = useRef(true); // 전환 중에는 이동·워프 금지
    const warpArmedRef = useRef(false); // 도착 후 워프 칸 밖으로 한 번 나가야 다시 워프가 작동
    const npcsRef = useRef<NpcRuntime[]>([]);
    const touchedRef = useRef<Set<number>>(new Set()); // 밟고 있는 touch 이벤트 (나갔다 다시 밟아야 재실행)

    const playerSpriteUrl = useMemo(
        () => resolveEntityRpgSprite(character as any, region, nation).url,
        [character, region, nation]
    );

    const partyFollowers = usePartyFollowers(character.companions, region, nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());

    const playerRef = useRef({
        x: 0,
        y: 0,
        dir: 'down' as SpriteDirection,
        moving: false,
        walkFrame: 1,
        animTimer: 0,
        targetX: null as number | null,
        targetY: null as number | null
    });
    const keysRef = useRef<Set<string>>(new Set());
    const dpadRef = useRef<SpriteDirection | null>(null);
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const { zoomRef } = useCanvasZoom();
    // 화면 꽉 채우기까지 반영한 실제 배율 (클릭 좌표 변환에도 같은 값을 쓴다)
    const fitZoomRef = useRef(1);
    const cameraRef = useRef({ x: 0, y: 0, snap: true });

    // ---------------------------------------------------------------- 화면 크기
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const ro = new ResizeObserver(entries => {
            for (const entry of entries) {
                const { width, height } = entry.contentRect;
                if (width > 80 && height > 80) setViewportSize({ w: Math.floor(width), h: Math.floor(height) });
            }
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    useEffect(() => {
        loadRpgSpriteImage(playerSpriteUrl);
    }, [playerSpriteUrl]);

    // ---------------------------------------------------------------- 맵 불러오기 + 등장 위치
    useEffect(() => {
        let cancelled = false;
        busyRef.current = true;
        setLoadError(null);
        const entry = getTiledMapEntry(current.mapId);
        if (!entry) {
            setLoadError(`등록되지 않은 맵입니다: "${current.mapId}" (src/data/tiledMaps.ts에 추가하세요)`);
            return;
        }
        loadTiledMap(entry.id, entry.file)
            .then(rt => {
                if (cancelled) return;
                const spawnObj =
                    rt.objects.find(o => o.type === 'spawn' && o.name === current.spawn) ||
                    rt.objects.find(o => o.type === 'spawn');
                const p = playerRef.current;
                const c = spawnObj ? objectCenter(spawnObj) : { x: (rt.cols / 2) * T, y: (rt.rows / 2) * T };
                p.x = c.x;
                p.y = c.y;
                p.targetX = null;
                p.targetY = null;
                p.moving = false;
                const d = spawnObj?.props.dir;
                if (typeof d === 'string' && (DIRS as string[]).includes(d)) p.dir = d as SpriteDirection;

                npcsRef.current = rt.objects
                    .filter(o => o.type === 'npc')
                    .map(o => {
                        const pos = objectCenter(o);
                        const url = resolveNpcRpgSprite(
                            {
                                id: `${rt.id}_${o.id}`,
                                name: o.name,
                                role: o.props.role ? String(o.props.role) : undefined,
                                gender: o.props.gender ? String(o.props.gender) : undefined,
                                race: o.props.race ? String(o.props.race) : undefined,
                                rpgSpriteKey: o.props.spriteKey ? String(o.props.spriteKey) : undefined,
                                region: o.props.region ? String(o.props.region) : undefined,
                                nation: o.props.nation ? String(o.props.nation) : undefined
                            },
                            region,
                            nation
                        ).url;
                        loadRpgSpriteImage(url);
                        const nd = o.props.dir;
                        return {
                            obj: o,
                            x: pos.x,
                            y: pos.y,
                            dir: typeof nd === 'string' && (DIRS as string[]).includes(nd) ? (nd as SpriteDirection) : 'down',
                            spriteUrl: url
                        };
                    });

                warpArmedRef.current = !rt.objects.some(o => o.type === 'warp' && pointInObject(o, p.x, p.y));
                touchedRef.current = new Set(
                    rt.objects.filter(o => o.type === 'event' && pointInObject(o, p.x, p.y)).map(o => o.id)
                );
                cameraRef.current.snap = true;
                setRuntime(rt);
                setDialog(null);
                // 한 프레임 그린 뒤 밝히기
                requestAnimationFrame(() => {
                    if (cancelled) return;
                    setFaded(false);
                    window.setTimeout(() => {
                        if (!cancelled) busyRef.current = false;
                    }, FADE_MS);
                });
            })
            .catch(err => {
                if (cancelled) return;
                console.error(err);
                setLoadError(err instanceof Error ? err.message : String(err));
                setFaded(false);
            });
        return () => {
            cancelled = true;
        };
    }, [current, region, nation]);

    // ---------------------------------------------------------------- 전환
    const fadeThen = useCallback((fn: () => void) => {
        if (busyRef.current) return;
        busyRef.current = true;
        keysRef.current.clear();
        setFaded(true);
        window.setTimeout(fn, FADE_MS);
    }, []);

    const leaveMap = useCallback(() => fadeThen(onReturn), [fadeThen, onReturn]);

    const warpTo = useCallback(
        (mapId: string, spawn?: string) => {
            if (mapId === TILED_RETURN_TARGET) {
                leaveMap();
                return;
            }
            fadeThen(() => setCurrent({ mapId, spawn }));
        },
        [fadeThen, leaveMap]
    );

    const handleWarpObject = useCallback(
        (o: TiledMapObject) => {
            const target = String(o.props.target || o.props.map || '');
            if (!target) return;
            warpTo(target, o.props.spawn ? String(o.props.spawn) : undefined);
        },
        [warpTo]
    );

    // ---------------------------------------------------------------- 대사·상호작용
    const say = useCallback((lines: string | string[], speaker?: string) => {
        const arr = (Array.isArray(lines) ? lines : splitLines(lines)).filter(Boolean);
        if (arr.length === 0) return;
        keysRef.current.clear();
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
        setDialog({ speaker, lines: arr, index: 0 });
    }, []);

    const advanceDialog = useCallback(() => {
        setDialog(d => {
            if (!d) return null;
            if (d.index + 1 < d.lines.length) return { ...d, index: d.index + 1 };
            return null;
        });
    }, []);

    const runObject = useCallback(
        (o: TiledMapObject) => {
            if (!runtime) return;
            const eventId = o.props.eventId ? String(o.props.eventId) : '';
            if (eventId) {
                const ok = runTiledEvent(eventId, {
                    character: characterRef.current,
                    mapId: runtime.id,
                    object: o,
                    say,
                    updateCharacter: (next, log) => onUpdateCharacter?.(next, log),
                    sendAction: onAction,
                    warp: warpTo
                });
                if (ok) return;
            }
            if (o.type === 'npc') {
                say(String(o.props.dialog || '...'), o.name || undefined);
                return;
            }
            if (o.type === 'sign') {
                say(String(o.props.text || o.props.dialog || ''), o.name || undefined);
                return;
            }
            if (o.type === 'chest') {
                const chestId = String(o.props.chestId || `${runtime.id}_${o.id}`);
                const ch = characterRef.current;
                const opened = ch.openedTiledChests || [];
                if (opened.includes(chestId)) {
                    say('상자는 비어 있다.');
                    return;
                }
                const gold = Number(o.props.gold || 0);
                if (!onUpdateCharacter) {
                    say('(이 화면에서는 상자를 열 수 없습니다)');
                    return;
                }
                const next: Character = {
                    ...ch,
                    money: (ch.money || 0) + (Number.isFinite(gold) ? gold : 0),
                    openedTiledChests: [...opened, chestId]
                };
                const label = gold > 0 ? `${gold.toLocaleString()} 골드를 얻었다!` : '상자를 열었다.';
                onUpdateCharacter(next, `[${runtime.displayName}] 보물상자: ${label}`);
                say(o.props.text ? [String(o.props.text), label] : label, o.name || '보물상자');
            }
        },
        [runtime, say, onUpdateCharacter, onAction, warpTo]
    );

    const findInteractable = useCallback((): TiledMapObject | null => {
        if (!runtime) return null;
        const p = playerRef.current;
        let best: TiledMapObject | null = null;
        let bestD = Infinity;
        for (const n of npcsRef.current) {
            const d = Math.hypot(n.x - p.x, n.y - p.y);
            if (d <= NPC_RANGE && d < bestD) {
                best = n.obj;
                bestD = d;
            }
        }
        for (const o of runtime.objects) {
            if (o.type !== 'sign' && o.type !== 'chest' && o.type !== 'event') continue;
            if (o.type === 'event' && String(o.props.trigger || 'action') !== 'action') continue;
            const d = distanceToObject(o, p.x, p.y);
            if (d <= INTERACT_RANGE && d < bestD) {
                best = o;
                bestD = d;
            }
        }
        return best;
    }, [runtime]);

    const faceToward = (x: number, y: number) => {
        const p = playerRef.current;
        const dx = x - p.x;
        const dy = y - p.y;
        p.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
        const npc = npcsRef.current.find(n => Math.abs(n.x - x) < 1 && Math.abs(n.y - y) < 1);
        if (npc) npc.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'up' : 'down';
    };

    const handleInteract = useCallback(() => {
        if (dialogRef.current) {
            advanceDialog();
            return;
        }
        if (busyRef.current) return;
        const o = findInteractable();
        if (!o) return;
        const c = objectCenter(o);
        faceToward(c.x, c.y);
        runObject(o);
    }, [advanceDialog, findInteractable, runObject]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const k = e.key.toLowerCase();
            if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
                if (dialogRef.current) return;
                keysRef.current.add(k);
                playerRef.current.targetX = null;
                playerRef.current.targetY = null;
            } else if (k === ' ' || k === 'enter') {
                e.preventDefault();
                if (!e.repeat) handleInteract();
            } else if (k === 'escape') {
                if (dialogRef.current) setDialog(null);
                else leaveMap();
            }
        };
        const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
        const onBlur = () => keysRef.current.clear();
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('blur', onBlur);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('blur', onBlur);
        };
    }, [handleInteract, leaveMap]);

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (dialogRef.current) {
            advanceDialog();
            return;
        }
        if (!runtime || busyRef.current) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = mapRect(canvas, e);
        const zoom = fitZoomRef.current;
        const wx = (e.clientX - rect.left + cameraRef.current.x) / zoom;
        const wy = (e.clientY - rect.top + cameraRef.current.y) / zoom;
        const p = playerRef.current;

        // 클릭한 곳의 NPC·안내판·상자가 가까우면 바로 상호작용
        for (const n of npcsRef.current) {
            if (Math.hypot(wx - n.x, wy - (n.y - 10)) <= 24 && Math.hypot(n.x - p.x, n.y - p.y) <= NPC_RANGE * 1.3) {
                faceToward(n.x, n.y);
                runObject(n.obj);
                return;
            }
        }
        for (const o of runtime.objects) {
            if (o.type !== 'sign' && o.type !== 'chest') continue;
            if (distanceToObject(o, wx, wy) <= 4 && distanceToObject(o, p.x, p.y) <= INTERACT_RANGE * 1.3) {
                const c = objectCenter(o);
                faceToward(c.x, c.y);
                runObject(o);
                return;
            }
        }
        if (!isCanvasTouchMoveEnabled() || (typeof window !== 'undefined' && window.innerWidth < 768)) return;
        p.targetX = wx;
        p.targetY = wy;
    };

    // ---------------------------------------------------------------- 게임 루프
    useEffect(() => {
        if (!runtime) return;
        const rt = runtime;
        const mapW = rt.cols * T;
        const mapH = rt.rows * T;
        let rafId = 0;
        let lastTs = performance.now();
        let labelTick = 0;

        const isBlocked = (px: number, py: number) => {
            const tx = Math.floor(px / T);
            const ty = Math.floor(py / T);
            if (tx < 0 || ty < 0 || tx >= rt.cols || ty >= rt.rows) return true;
            if (rt.solid[ty * rt.cols + tx]) return true;
            for (const b of rt.blockRects) {
                if (px >= b.x && px < b.x + b.w && py >= b.y && py < b.y + b.h) return true;
            }
            for (const n of npcsRef.current) {
                if (Math.abs(n.x - px) < T * 0.45 && Math.abs(n.y - py) < T * 0.4) return true;
            }
            return false;
        };

        const drawLayers = (ctx: CanvasRenderingContext2D, above: boolean, c0: number, r0: number, c1: number, r1: number) =>
            drawTiledLayers(ctx, rt, above, c0, r0, c1, r1);

        const drawCharacter = (
            ctx: CanvasRenderingContext2D,
            url: string,
            x: number,
            y: number,
            dir: SpriteDirection,
            frame: number,
            fallbackColor: string
        ) => {
            const ax = Math.round(x);
            const ay = Math.round(y);
            ctx.fillStyle = 'rgba(0,0,0,0.32)';
            ctx.beginPath();
            ctx.ellipse(ax, ay + 12, 12, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            const sheet = getCachedRpgSpriteImage(url);
            if (sheet && sheet.complete && sheet.naturalWidth > 0) {
                const fw = Math.floor(sheet.naturalWidth / 3);
                const fh = Math.floor(sheet.naturalHeight / 4);
                const row = DIRECTION_ROW_MAP[dir] ?? 0;
                ctx.drawImage(sheet, frame * fw, row * fh, fw, fh, ax - 20, ay - 30, 40, 44);
            } else {
                ctx.fillStyle = fallbackColor;
                ctx.beginPath();
                ctx.arc(ax, ay - 6, 11, 0, Math.PI * 2);
                ctx.fill();
            }
        };

        const drawNameTag = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, bg: string, fg: string) => {
            if (!text) return;
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            const w = Math.max(36, ctx.measureText(text).width + 10);
            ctx.fillStyle = bg;
            ctx.fillRect(Math.round(x - w / 2), Math.round(y), w, 13);
            ctx.fillStyle = fg;
            ctx.fillText(text, Math.round(x), Math.round(y + 10));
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
            const locked = busyRef.current || Boolean(dialogRef.current);

            // ---- 이동
            let vx = 0;
            let vy = 0;
            if (!locked) {
                const keys = keysRef.current;
                if (keys.has('arrowleft') || keys.has('a') || dpadRef.current === 'left') vx -= 1;
                if (keys.has('arrowright') || keys.has('d') || dpadRef.current === 'right') vx += 1;
                if (keys.has('arrowup') || keys.has('w') || dpadRef.current === 'up') vy -= 1;
                if (keys.has('arrowdown') || keys.has('s') || dpadRef.current === 'down') vy += 1;
                if (vx === 0 && vy === 0 && (dpadVectorRef.current.vx !== 0 || dpadVectorRef.current.vy !== 0)) {
                    vx = dpadVectorRef.current.vx;
                    vy = dpadVectorRef.current.vy;
                }
            }
            if (!locked) ({ vx, vy } = dashInput(vx, vy, p.targetX !== null));
            if (!locked) blinkJump(p, vx, vy, isBlocked);
            const maxStep = PLAYER_SPEED * dashBoost() * dt;
            let step = maxStep;
            if (!locked && vx === 0 && vy === 0 && p.targetX !== null && p.targetY !== null) {
                const dx = p.targetX - p.x;
                const dy = p.targetY - p.y;
                const dist = Math.hypot(dx, dy);
                if (dist <= Math.max(4, maxStep)) {
                    p.targetX = null;
                    p.targetY = null;
                } else {
                    vx = dx / dist;
                    vy = dy / dist;
                    step = Math.min(maxStep, dist);
                }
            }
            if (vx !== 0 || vy !== 0) {
                const len = Math.hypot(vx, vy) || 1;
                const ox = p.x;
                const oy = p.y;
                const nx = p.x + (vx / len) * step;
                const ny = p.y + (vy / len) * step;
                if (!isBlocked(nx, p.y)) p.x = nx;
                if (!isBlocked(p.x, ny)) p.y = ny;
                // 클릭 이동 중 벽에 막히면 목표 해제
                if (p.targetX !== null && Math.hypot(p.x - ox, p.y - oy) < 0.01) {
                    p.targetX = null;
                    p.targetY = null;
                }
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

            // ---- 워프·밟는 이벤트
            if (!busyRef.current) {
                let insideAnyWarp = false;
                for (const o of rt.objects) {
                    if (o.type !== 'warp' || !pointInObject(o, p.x, p.y)) continue;
                    insideAnyWarp = true;
                    if (warpArmedRef.current) {
                        warpArmedRef.current = false;
                        handleWarpObject(o);
                        break;
                    }
                }
                if (!insideAnyWarp) warpArmedRef.current = true;
                if (!dialogRef.current) {
                    const touched = touchedRef.current;
                    for (const o of rt.objects) {
                        if (o.type !== 'event' || String(o.props.trigger || '') !== 'touch') continue;
                        const inside = pointInObject(o, p.x, p.y);
                        if (inside && !touched.has(o.id)) {
                            touched.add(o.id);
                            runObject(o);
                        } else if (!inside) {
                            touched.delete(o.id);
                        }
                    }
                }
            }

            labelTick += dt;
            if (labelTick >= 0.2) {
                labelTick = 0;
                if (dialogRef.current || busyRef.current) setNearbyLabel(null);
                else {
                    const o = findInteractable();
                    const label = o
                        ? o.type === 'npc'
                            ? `${o.name || 'NPC'}와 대화`
                            : o.type === 'chest'
                                ? `${o.name || '상자'} 열기`
                                : `${o.name || '조사하기'}`
                        : null;
                    setNearbyLabel(prev => (prev === label ? prev : label));
                }
            }

            // ---- 카메라 (부드럽게 따라감)
            const zoom = Math.max(zoomRef.current, viewportSize.w / mapW, viewportSize.h / mapH);
            fitZoomRef.current = zoom;
            const scaledW = mapW * zoom;
            const scaledH = mapH * zoom;
            const targetCamX = scaledW < viewportSize.w
                ? -Math.floor((viewportSize.w - scaledW) / 2)
                : Math.max(0, Math.min(scaledW - viewportSize.w, p.x * zoom - viewportSize.w / 2));
            const targetCamY = scaledH < viewportSize.h
                ? -Math.floor((viewportSize.h - scaledH) / 2)
                : Math.max(0, Math.min(scaledH - viewportSize.h, p.y * zoom - viewportSize.h / 2));
            const cam = cameraRef.current;
            if (cam.snap) {
                cam.x = targetCamX;
                cam.y = targetCamY;
                cam.snap = false;
            } else {
                const k = Math.min(1, dt * 9);
                cam.x += (targetCamX - cam.x) * k;
                cam.y += (targetCamY - cam.y) * k;
            }

            // ---- 그리기
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            tiltMap(canvas, playerRef.current.x * fitZoomRef.current - cameraRef.current.x);
            if (canvas && ctx) {
                ctx.imageSmoothingEnabled = false;
                ctx.fillStyle = '#020617';
                ctx.fillRect(0, 0, viewportSize.w, viewportSize.h);
                ctx.save();
                ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
                ctx.scale(zoom, zoom);

                const c0 = Math.max(0, Math.floor(cam.x / zoom / T) - 1);
                const r0 = Math.max(0, Math.floor(cam.y / zoom / T) - 1);
                const c1 = Math.min(rt.cols - 1, Math.ceil((cam.x + viewportSize.w) / zoom / T) + 1);
                const r1 = Math.min(rt.rows - 1, Math.ceil((cam.y + viewportSize.h) / zoom / T) + 2);

                drawLayers(ctx, false, c0, r0, c1, r1);

                // 캐릭터: y 기준 정렬
                const actors: Array<{ y: number; draw: () => void }> = npcsRef.current.map(n => ({
                    y: n.y,
                    draw: () => {
                        drawCharacter(ctx, n.spriteUrl, n.x, n.y, n.dir, 1, '#60a5fa');
                        drawNameTag(ctx, n.obj.name, n.x, n.y + 14, 'rgba(15,23,42,0.85)', '#e2e8f0');
                    }
                }));
                partyTrailRef.current.update(p.x, p.y, p.dir);
                actors.push({
                    y: p.y,
                    draw: () => {
                        drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, { dx: -20, dy: -30, w: 40, h: 44, shadowDy: 12, nameDy: 16 });
                        drawWithDash(ctx, p.x, p.y, () => drawCharacter(ctx, playerSpriteUrl, p.x, p.y, p.dir, p.walkFrame, '#facc15'));
                        drawNameTag(ctx, characterRef.current.name, p.x, p.y + 14, 'rgba(180,83,9,0.92)', '#fef08a');
                    }
                });
                actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());

                drawLayers(ctx, true, c0, r0, c1, r1);

                // 워프 표시
                ctx.font = 'bold 11px sans-serif';
                ctx.textAlign = 'center';
                for (const o of rt.objects) {
                    if (o.type !== 'warp' || o.isPoint) continue;
                    const pulse = 0.35 + 0.2 * Math.sin(now / 300);
                    ctx.fillStyle = `rgba(253, 224, 71, ${pulse * 0.5})`;
                    ctx.fillRect(o.x + 2, o.y + 2, o.w - 4, o.h - 4);
                    const label = o.props.label ? String(o.props.label) : '';
                    if (label) {
                        const w = ctx.measureText(label).width + 12;
                        const ly = o.y > mapH / 2 ? o.y - 18 : o.y + o.h + 4;
                        ctx.fillStyle = 'rgba(15,23,42,0.9)';
                        ctx.fillRect(o.x + o.w / 2 - w / 2, ly, w, 15);
                        ctx.fillStyle = '#fde047';
                        ctx.fillText(label, o.x + o.w / 2, ly + 11);
                    }
                }
                ctx.restore();
            }

            rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    }, [runtime, viewportSize, playerSpriteUrl, handleWarpObject, runObject, findInteractable, zoomRef]);

    const currentDialogLine = dialog ? dialog.lines[dialog.index] : null;
    const displayName = runtime?.displayName || getTiledMapEntry(current.mapId)?.name || current.mapId;

    return (
        <div ref={containerRef} className="relative w-full h-full flex-1 min-h-0 bg-[#070b16] overflow-hidden select-none">
            <canvas
                ref={canvasRef}
                width={viewportSize.w}
                height={viewportSize.h}
                onClick={handleCanvasClick}
                style={{ touchAction: 'none' }}
                className="block w-full h-full cursor-pointer"
            />

            <CanvasPlaceHint topClass="top-[88px]" text="방향키/WASD 이동 · Space 대화·조사 · Esc 나가기" />

            {/* 상단 HUD */}
            <div className="absolute top-2 left-2 right-2 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                <div className="flex flex-col gap-1.5 mt-[44px]">
                    <div className="pointer-events-auto flex items-center gap-2 bg-[#070b16]/95 border border-sky-500/40 rounded-xl px-2.5 py-1 shadow-xl w-fit">
                        <MapPinned size={15} className="text-sky-400 shrink-0" />
                        <div className="leading-tight">
                            <div className="text-xs sm:text-sm font-black text-sky-100">
                                {city} · {displayName}
                            </div>
                        </div>
                    </div>
                {/* 나가기 버튼: 오른쪽 위는 앱 상단 버튼(☆·기능·메뉴)에 가려지므로 장소 표시 아래에 둔다 */}
                <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 w-fit">
                    <button
                        type="button"
                        onClick={leaveMap}
                        className="px-3 py-1.5 rounded-xl text-xs font-black bg-amber-700/90 hover:bg-amber-600 border border-amber-400/50 text-white flex items-center gap-1.5 shadow-lg"
                    >
                        <DoorOpen size={13} /> 나가기
                    </button>
                </div>
                    <CanvasCharacterHud character={character} defaultCollapsed />
                </div>
            </div>

            {nearbyLabel && !dialog && (
                <div className="absolute bottom-[196px] sm:bottom-20 left-1/2 -translate-x-1/2 z-20">
                    <button
                        type="button"
                        onClick={handleInteract}
                        className="px-4 py-2 rounded-full bg-[#070b16]/95 border border-sky-400/70 text-sky-100 text-xs font-black shadow-2xl"
                    >
                        [Space / 터치] {nearbyLabel}
                    </button>
                </div>
            )}

            {/* 대사 창 */}
            {dialog && currentDialogLine && (
                <div
                    className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-2xl cursor-pointer"
                    onClick={advanceDialog}
                >
                    <div className="bg-[#070b16]/95 border-2 border-sky-300/60 rounded-2xl px-5 py-4 shadow-2xl">
                        {dialog.speaker && (
                            <div className="text-xs font-black text-sky-300 mb-1.5">{dialog.speaker}</div>
                        )}
                        <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-line min-h-[2.5rem]">{currentDialogLine}</p>
                        <div className="text-right text-[10px] text-slate-400 mt-1">
                            {dialog.index + 1}/{dialog.lines.length} · Space / 클릭으로 {dialog.index + 1 < dialog.lines.length ? '다음' : '닫기'} ▼
                        </div>
                    </div>
                </div>
            )}

            {!dialog && (
                <UnifiedCanvasDpad
                    dpadDirRef={dpadRef}
                    dpadVectorRef={dpadVectorRef}
                    onInteract={handleInteract}
                />
            )}

            {/* 맵 전환 페이드 */}
            <div
                className="absolute inset-0 z-50 bg-black pointer-events-none transition-opacity ease-in-out"
                style={{ opacity: faded ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
            />
            {!runtime && !loadError && (
                <div className="absolute inset-0 z-[55] flex items-center justify-center text-slate-300 text-sm gap-2 pointer-events-none">
                    <Loader2 size={16} className="animate-spin" /> 맵 불러오는 중...
                </div>
            )}
            {loadError && (
                <div className="absolute inset-0 z-[60] flex items-center justify-center p-6">
                    <div className="max-w-md bg-[#070b16] border border-rose-500/60 rounded-2xl p-5 text-sm text-rose-100 space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                        <div className="font-black text-rose-300">맵을 불러오지 못했습니다</div>
                        <p className="text-xs leading-relaxed whitespace-pre-line">{loadError}</p>
                        <button
                            type="button"
                            onClick={onReturn}
                            className="px-3 py-1.5 rounded-lg bg-[#16203a] hover:bg-slate-700 text-xs font-bold"
                        >
                            돌아가기
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TiledMapCanvas;
