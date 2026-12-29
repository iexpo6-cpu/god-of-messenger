/**
 * 신전 건물 안쪽: 통짜 그림 위를 걸어 다니며 작업대(station) 앞에서 그 건물의 일을 본다.
 * 작업대를 고르면 부모(TempleRpgCanvas)가 권한·잠금을 확인하고 기존 관리 창을 연다.
 */
import { installMarkIcons } from '../services/markIcons';
import { mapRect, tiltMap, untiltMap } from '../services/mapTilt';
import { beltCamera, beltPick, drawBeltFront, drawBeltGround, flatCam, getBeltMap, standUp } from '../services/beltView';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DoorOpen, Lock, Sparkles } from 'lucide-react';
import { Character } from '../types';
import { getPublicUrl } from '../services/illustratedCityMaps';
import { getCachedCityAssetImage, loadCityAssetImage } from '../services/cityAssetManifest';
import { areaOccFor } from '../services/illustratedAreaMaps';
import { drawSacredDepthOcclusion } from '../services/illustratedSacredMaps';
import {
    DIRECTION_ROW_MAP,
    drawFallbackChibiSprite,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    resolveNpcRpgSprite,
    SpriteDirection
} from '../services/rpgSpriteManifest';
import { isCanvasCovered } from '../services/perfMode';
import { isCanvasTouchMoveEnabled } from '../utils/canvasTouchMove';
import { drawPartyFollowers, drawPlayerNameTag, PartyTrail, usePartyFollowers } from '../utils/canvasPartyFollowers';
import { TempleAttendantRole, TempleInteriorDef, TempleStationAction, TempleStationDef } from '../data/templeInteriors';
import { UnifiedCanvasDpad } from './UnifiedCanvasDpad';
import ActionResultModal, { ResultData } from './ActionResultModal';

/** 그림(1152x864)을 1.25배로 놓은 월드 좌표. 정의 파일의 좌표는 모두 그림 픽셀 기준 */
const ART_W = 1152;
const ART_H = 864;
const SCALE = 1.25;
const WORLD_W = ART_W * SCALE;
const WORLD_H = ART_H * SCALE;
const SPRITE = 66;
const REACH = 140;

type Pt = [number, number];

const inPoly = (x: number, y: number, poly: Pt[]) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i];
        const [xj, yj] = poly[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
};

interface Props {
    def: TempleInteriorDef;
    character: Character;
    region: string;
    nation: string;
    /** 역할별 안내 NPC 이름 (문화권별 신전 NPC 이름표) */
    attendantNames: Record<TempleAttendantRole, string>;
    /** 작업대가 잠겨 있으면 이유를, 아니면 null */
    getLockReason: (action: TempleStationAction) => string | null;
    /** 관리 창 등이 위에 열려 있으면 걷기를 멈춘다 */
    paused: boolean;
    onOpenAction: (action: TempleStationAction) => void;
    onClose: () => void;
}

const TempleInteriorCanvas: React.FC<Props> = ({ def, character, region, nation, attendantNames, getLockReason, paused, onOpenAction, onClose }) => {
    const att = def.attendant;
    const attName = attendantNames[att.role];

    const playerSprite = useMemo(() => resolveEntityRpgSprite(character, region, nation), [character, region, nation]);
    const attendantUrl = useMemo(
        () => resolveNpcRpgSprite({ id: `temple_int_${def.id}`, name: attName, role: att.title, gender: att.gender }, '신계', nation).url,
        [def.id, attName, att.title, att.gender, nation]
    );

    const partyFollowers = usePartyFollowers(character.companions, region, nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());

    useEffect(() => {
        loadCityAssetImage(getPublicUrl(def.mapUrl));
        [playerSprite.url, attendantUrl].forEach(u => u && loadRpgSpriteImage(u));
    }, [def.mapUrl, playerSprite.url, attendantUrl]);

    const [nearbyId, setNearbyId] = useState<string | null>(null);
    const [result, setResult] = useState<ResultData | null>(null);
    const nearbyIdRef = useRef<string | null>(null);
    const pendingRef = useRef<string | null>(null);

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const camRef = useRef(flatCam());
    const playerRef = useRef({ x: def.spawn[0] * SCALE, y: def.spawn[1] * SCALE, dir: 'up' as SpriteDirection, frame: 1, timer: 0, target: null as [number, number] | null });
    const keysRef = useRef<Set<string>>(new Set());
    const dpadRef = useRef({ vx: 0, vy: 0 });
    const pausedRef = useRef(false);
    pausedRef.current = paused || !!result;
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;
    const onOpenRef = useRef(onOpenAction);
    onOpenRef.current = onOpenAction;

    const canStand = useCallback((wx: number, wy: number) => {
        const x = wx / SCALE;
        const y = wy / SCALE;
        if (!inPoly(x, y, def.floor)) return false;
        return !(def.blocks || []).some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r);
    }, [def]);

    const nearestStation = useCallback((): TempleStationDef | null => {
        const p = playerRef.current;
        let best: TempleStationDef | null = null;
        let bestD = REACH;
        for (const s of def.stations) {
            const d = Math.hypot(p.x - s.at[0] * SCALE, p.y - s.at[1] * SCALE);
            if (d < bestD) {
                bestD = d;
                best = s;
            }
        }
        return best;
    }, [def]);

    const talkToAttendant = useCallback(() => {
        setResult({ type: 'info', title: `${attName} · ${att.title}`, message: `"${att.line}"` });
    }, [attName, att]);

    const interact = useCallback(() => {
        if (pausedRef.current) return;
        const s = nearestStation();
        if (s) {
            onOpenRef.current(s.action);
            return;
        }
        const p = playerRef.current;
        if (Math.hypot(p.x - att.at[0] * SCALE, p.y - att.at[1] * SCALE) < REACH) talkToAttendant();
    }, [nearestStation, talkToAttendant, att]);

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            const k = e.key.toLowerCase();
            if (pausedRef.current) return;
            if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
                e.preventDefault();
                keysRef.current.add(k);
                playerRef.current.target = null;
                pendingRef.current = null;
            } else if (k === ' ' || k === 'enter') {
                e.preventDefault();
                interact();
            }
        };
        const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
        };
    }, [interact]);

    useEffect(() => {
        let raf = 0;
        let last = performance.now();
        const drawActor = (ctx: CanvasRenderingContext2D, url: string, x: number, y: number, dir: SpriteDirection, frame: number, gender: 'male' | 'female') => {
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.beginPath();
            ctx.ellipse(x, y - 2, 17, 6, 0, 0, Math.PI * 2);
            ctx.fill();
            const img = getCachedRpgSpriteImage(url);
            if (img && img.complete && img.naturalWidth > 0) {
                const cw = img.naturalWidth / 3;
                const ch = img.naturalHeight / 4;
                ctx.drawImage(img, frame * cw, (DIRECTION_ROW_MAP[dir] ?? 0) * ch, cw, ch, x - SPRITE / 2, y - SPRITE + 4, SPRITE, SPRITE);
            } else {
                drawFallbackChibiSprite(ctx, x, y, SPRITE - 6, dir, frame, 'shingye', gender);
            }
        };
        const tag = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, hot: boolean, locked: boolean) => {
            const w = ctx.measureText(text).width + 12;
            ctx.fillStyle = hot ? 'rgba(180, 83, 9, 0.95)' : locked ? 'rgba(51, 65, 85, 0.88)' : 'rgba(2, 6, 23, 0.82)';
            ctx.fillRect(Math.round(x - w / 2), Math.round(y - 12), w, 16);
            ctx.fillStyle = locked && !hot ? '#94a3b8' : '#f8fafc';
            ctx.fillText(text, Math.round(x), Math.round(y));
        };

        const loop = (now: number) => {
            raf = requestAnimationFrame(loop);
            const canvas = canvasRef.current;
            if (!canvas || isCanvasCovered(canvas)) return;
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
                canvas.width = canvas.clientWidth;
                canvas.height = canvas.clientHeight;
            }
            const ctx = canvas.getContext('2d');
            if (ctx) installMarkIcons(ctx);
            if (!ctx) return;

            const p = playerRef.current;
            let dx = 0;
            let dy = 0;
            if (!pausedRef.current) {
                const ks = keysRef.current;
                if (ks.has('w') || ks.has('arrowup')) dy -= 1;
                if (ks.has('s') || ks.has('arrowdown')) dy += 1;
                if (ks.has('a') || ks.has('arrowleft')) dx -= 1;
                if (ks.has('d') || ks.has('arrowright')) dx += 1;
                dx += dpadRef.current.vx;
                dy += dpadRef.current.vy;
                ({ vx: dx, vy: dy } = dashInput(dx, dy, !!p.target));
                blinkJump(p, dx, dy, (x, y) => !canStand(x, y), 270);
                if (dx === 0 && dy === 0 && p.target) {
                    const tx = p.target[0] - p.x;
                    const ty = p.target[1] - p.y;
                    const dist = Math.hypot(tx, ty);
                    if (dist < 10) {
                        p.target = null;
                        // 작업대를 눌러 걸어온 경우 도착하면 바로 연다
                        const pend = pendingRef.current;
                        pendingRef.current = null;
                        const st = pend ? def.stations.find(s => s.id === pend) : null;
                        if (st) onOpenRef.current(st.action);
                    } else {
                        dx = tx / dist;
                        dy = ty / dist;
                    }
                }
            }
            if (dx || dy) {
                const len = Math.hypot(dx, dy);
                dx /= len;
                dy /= len;
                const nx = p.x + dx * 300 * dashBoost() * dt;
                const ny = p.y + dy * 300 * dashBoost() * dt;
                if (canStand(nx, p.y)) p.x = nx;
                if (canStand(p.x, ny)) p.y = ny;
                p.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
                p.timer += dt;
                if (p.timer > 0.14) {
                    p.timer = 0;
                    p.frame = (p.frame + 1) % 3;
                }
                // 출입구 밖으로 내려가면 건물을 나간다
                if (p.y / SCALE >= def.exitY) onCloseRef.current();
            } else {
                p.frame = 1;
            }

            const near = nearestStation();
            const nid = near?.id || null;
            if (nearbyIdRef.current !== nid) {
                nearbyIdRef.current = nid;
                setNearbyId(nid);
            }

            const bg = getCachedCityAssetImage(getPublicUrl(def.mapUrl));
            const occDef = areaOccFor(def.mapUrl);
            const beltState = getBeltMap(bg, occDef);
            const belt = typeof beltState === 'string' ? null : beltState;
            const cam = beltCamera(belt, p.x, p.y, canvas.width, canvas.height, WORLD_W, WORLD_H, 'indoor');
            const { fz, flat } = cam;
            camRef.current = cam;
            const stand = (x: number, y: number, draw: () => void) => standUp(ctx, flat, x, y, draw);
            if (belt) untiltMap(canvas);
            else tiltMap(canvas, (p.x - cam.x) * fz);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.save();
            ctx.scale(fz, fz * flat);
            ctx.translate(-cam.x, -cam.y);
            ctx.fillStyle = '#0b0a14';
            ctx.fillRect(0, 0, WORLD_W, WORLD_H);
            if (belt) drawBeltGround(ctx, belt, WORLD_W, 12, 'indoor');
            else if (beltState !== 'wait' && bg && bg.complete && bg.naturalWidth > 0) ctx.drawImage(bg, 0, 0, WORLD_W, WORLD_H);

            // 작업대 앞 안내 (가까우면 더 밝게)
            def.stations.forEach(s => {
                const isNear = nearbyIdRef.current === s.id;
                const pulse = 0.5 + 0.5 * Math.sin(now / 420);
                ctx.fillStyle = isNear ? `rgba(251, 191, 36, ${0.3 + pulse * 0.15})` : `rgba(251, 191, 36, ${0.1 + pulse * 0.06})`;
                ctx.beginPath();
                ctx.ellipse(s.at[0] * SCALE, s.at[1] * SCALE - 2, 34, 13, 0, 0, Math.PI * 2);
                ctx.fill();
            });

            partyTrailRef.current.update(p.x, p.y, p.dir);
            const actors: Array<{ y: number; draw: () => void }> = [
                { y: att.at[1] * SCALE, draw: () => stand(att.at[0] * SCALE, att.at[1] * SCALE, () => drawActor(ctx, attendantUrl, att.at[0] * SCALE, att.at[1] * SCALE, att.dir, 1, att.gender)) },
                {
                    y: p.y,
                    draw: () => {
                        drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, { dx: -SPRITE / 2, dy: -SPRITE + 4, w: SPRITE, h: SPRITE, shadowDy: -2, nameDy: 6, fallbackFootDy: 0, stand });
                        stand(p.x, p.y, () => drawWithDash(ctx, p.x, p.y, () => drawActor(ctx, playerSprite.url, p.x, p.y, p.dir, p.frame, character.gender === '여성' ? 'female' : 'male')));
                    }
                }
            ];
            actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());
            if (belt) drawBeltFront(ctx, belt, WORLD_W, [{ x: p.x, y: p.y, ghost: true }, { x: att.at[0] * SCALE, y: att.at[1] * SCALE }], SPRITE);

            // 기둥·가구 뒤에 서면 몸이 가려지도록 마스크가 있으면 앞 물체를 다시 덮는다
            if (occDef && !belt && bg && bg.complete && bg.naturalWidth > 0) {
                drawSacredDepthOcclusion(ctx, bg, occDef, 1, [{ x: p.x, y: p.y }, { x: att.at[0] * SCALE, y: att.at[1] * SCALE }], SPRITE, { x: 0, y: 0, w: WORLD_W, h: WORLD_H });
            }

            // 이름표
            ctx.textAlign = 'center';
            ctx.font = 'bold 11px sans-serif';
            stand(att.at[0] * SCALE, att.at[1] * SCALE, () => tag(ctx, attName, att.at[0] * SCALE, att.at[1] * SCALE - SPRITE - 4, false, false));
            def.stations.forEach(s => {
                const locked = !!getLockReason(s.action);
                stand(s.at[0] * SCALE, s.at[1] * SCALE, () => tag(ctx, `${locked ? '🔒' : s.icon} ${s.label}`, s.at[0] * SCALE, s.at[1] * SCALE - 38, nearbyIdRef.current === s.id, locked));
            });
            stand(p.x, p.y, () => drawPlayerNameTag(ctx, character.name, p.x, p.y + 6));
            ctx.restore();
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [def, playerSprite, attendantUrl, attName, att, nearestStation, canStand, getLockReason, character.name, character.gender]);

    const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (pausedRef.current) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = mapRect(canvas, e);
        const p = playerRef.current;
        const { wx, gy, up } = beltPick(camRef.current, e.clientX - rect.left, e.clientY - rect.top, WORLD_W);
        // 작업대(발 자리 근처 또는 이름표)를 누르면 걸어가서 연다
        const hit = def.stations.find(s => Math.hypot(wx - s.at[0] * SCALE, up(s.at[1] * SCALE) + 20) < 56);
        if (hit) {
            if (Math.hypot(p.x - hit.at[0] * SCALE, p.y - hit.at[1] * SCALE) < REACH) {
                onOpenRef.current(hit.action);
            } else if (isCanvasTouchMoveEnabled()) {
                p.target = [hit.at[0] * SCALE, hit.at[1] * SCALE];
                pendingRef.current = hit.id;
            }
            return;
        }
        if (Math.abs(wx - att.at[0] * SCALE) < 32 && up(att.at[1] * SCALE) > -SPRITE - 16 && up(att.at[1] * SCALE) < 8) {
            talkToAttendant();
            return;
        }
        pendingRef.current = null;
        if (isCanvasTouchMoveEnabled()) p.target = [wx, gy];
    };

    const nearby = nearbyId ? def.stations.find(s => s.id === nearbyId) || null : null;
    const nearbyLock = nearby ? getLockReason(nearby.action) : null;

    return (
        <div className="absolute inset-0 z-40 bg-[#0b0a14] overflow-hidden select-none">
            <canvas ref={canvasRef} onClick={handleClick} className="w-full h-full block cursor-pointer" />

            <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center gap-2">
                <div className="bg-[#070b16]/90 border border-amber-200/25 rounded-xl px-3.5 py-2 shadow-xl">
                    <div className="text-xs font-black text-white">{def.icon} {def.title}</div>
                    <div className="text-[10px] text-slate-400">{def.stations.map(s => s.label).join(' · ')}</div>
                </div>
                <button onClick={onClose} className="bg-[#0c1324]/90 hover:bg-[#16203a] border border-amber-200/25 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 shadow-lg">
                    <DoorOpen size={14} /> 밖으로
                </button>
            </div>

            {!paused && !result && <UnifiedCanvasDpad dpadVectorRef={dpadRef} onInteract={interact} />}

            {nearby && !paused && !result && (
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5">
                    <div className="bg-[#070b16]/90 border border-amber-200/25 text-slate-200 text-[11px] px-3 py-1 rounded-full shadow-lg">
                        {nearbyLock ? `🔒 ${nearbyLock.split('\n')[0]}` : nearby.hint}
                    </div>
                    <button onClick={interact} className={`font-black text-xs px-5 py-2.5 rounded-full shadow-xl flex items-center gap-2 whitespace-nowrap ${nearbyLock ? 'bg-slate-600 hover:bg-slate-500 text-white' : 'bg-amber-500 hover:bg-amber-400 text-slate-950'}`}>
                        {nearbyLock ? <Lock size={15} /> : <Sparkles size={15} />} {nearby.label} (Space)
                    </button>
                </div>
            )}

            {result && <ActionResultModal data={result} onClose={() => setResult(null)} />}
        </div>
    );
};

export default TempleInteriorCanvas;
