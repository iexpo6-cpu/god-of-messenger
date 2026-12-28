/**
 * 인간 세계 관아 지하 감옥: 붙잡은 수배범이 감방에 묶여 있고, 걸어가 말을 걸면 처분(취조·인계·처단) 창이 열린다.
 * 노예 시장 감옥(SlaveMarketCanvas)과 같은 틀의 통짜 그림 맵이다. 그림 크기 1152x864, 1.25배로 놓는다.
 */
import { mapRect, tiltMap } from '../services/mapTilt';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gavel, Sparkles } from 'lucide-react';
import { Character, Criminal } from '../types';
import { drawPartyFollowers, drawPlayerNameTag, PartyTrail, usePartyFollowers } from '../utils/canvasPartyFollowers';
import { getPublicUrl } from '../services/illustratedCityMaps';
import { getCachedCityAssetImage, loadCityAssetImage } from '../services/cityAssetManifest';
import {
    DIRECTION_ROW_MAP,
    drawFallbackChibiSprite,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    SpriteDirection
} from '../services/rpgSpriteManifest';
import { isCanvasCovered } from '../services/perfMode';
import { isCanvasTouchMoveEnabled } from '../utils/canvasTouchMove';
import { coverZoom, followCamera } from '../utils/canvasFit';
import { UnifiedCanvasDpad } from './UnifiedCanvasDpad';

const ART_W = 1152;
const ART_H = 864;
const SCALE = 1.25;
const WORLD_W = ART_W * SCALE;
const WORLD_H = ART_H * SCALE;
const MAP_URL = 'maps/area/human_prison.webp';

type Rect = [number, number, number, number];
/** 걸을 수 있는 곳(그림 픽셀): 감방 4칸, 감방 앞 통로 4곳, 넓은 광장, 출입 계단 */
const WALKABLE: Rect[] = [
    [160, 150, 325, 270], [350, 150, 566, 270], [590, 150, 787, 270], [820, 150, 998, 270],
    [165, 262, 246, 292], [414, 262, 496, 292], [656, 262, 738, 292], [906, 262, 986, 292],
    [70, 285, 1085, 372],
    [160, 372, 1000, 640],
    [60, 640, 1085, 746],
    [512, 740, 640, 850]
];
/** 막힌 곳: 심문 책상 */
const BLOCKED: Rect[] = [[972, 688, 1066, 756]];

/** 감방 속 죄수 자리(발 위치). 죄수마다 정해진 칸에 선다 */
const CELLS: Array<[number, number]> = [[240, 224], [458, 224], [692, 224], [912, 224]];
const SPAWN: [number, number] = [577, 800];
const SPRITE = 66;
const REACH = 150;

const inRect = (x: number, y: number, [l, t, r, b]: Rect) => x >= l && x <= r && y >= t && y <= b;
const canStand = (wx: number, wy: number) => {
    const x = wx / SCALE;
    const y = wy / SCALE;
    return WALKABLE.some(r => inRect(x, y, r)) && !BLOCKED.some(r => inRect(x, y, r));
};

const hashOf = (s: string) => {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003;
    return h;
};

interface Props {
    character: Character;
    criminal: Criminal;
    /** 죄수 앞에서 말을 걸었을 때(처분 창을 연다) */
    onApproach: () => void;
}

const CriminalPrisonCanvas: React.FC<Props> = ({ character, criminal, onApproach }) => {
    const cell = CELLS[hashOf(criminal.id || criminal.name) % CELLS.length];
    const captiveX = cell[0] * SCALE;
    const captiveY = cell[1] * SCALE;

    const playerSprite = useMemo(
        () => resolveEntityRpgSprite(character, character.currentLocation?.region, character.currentLocation?.nation),
        [character]
    );
    const captiveSprite = useMemo(
        () => resolveEntityRpgSprite(
            { id: criminal.id, name: criminal.name, gender: criminal.gender, nation: criminal.nation, visualUrl: criminal.visualUrl } as any,
            undefined,
            criminal.nation
        ),
        [criminal]
    );
    const partyFollowers = usePartyFollowers(character.companions, character.currentLocation?.region, character.currentLocation?.nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());

    useEffect(() => {
        loadCityAssetImage(getPublicUrl(MAP_URL));
        [playerSprite.url, captiveSprite.url].forEach(u => u && loadRpgSpriteImage(u));
    }, [playerSprite.url, captiveSprite.url]);

    const [nearby, setNearby] = useState(false);
    const nearbyRef = useRef(false);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const playerRef = useRef({ x: SPAWN[0] * SCALE, y: SPAWN[1] * SCALE, dir: 'up' as SpriteDirection, frame: 1, timer: 0, target: null as [number, number] | null });
    const keysRef = useRef<Set<string>>(new Set());
    const dpadRef = useRef({ vx: 0, vy: 0 });

    const isNear = useCallback(() => {
        const p = playerRef.current;
        return Math.hypot(p.x - captiveX, p.y - captiveY) < REACH;
    }, [captiveX, captiveY]);

    const interact = useCallback(() => {
        if (isNear()) onApproach();
    }, [isNear, onApproach]);

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            const k = e.key.toLowerCase();
            if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
                e.preventDefault();
                keysRef.current.add(k);
                playerRef.current.target = null;
            } else if (k === ' ' || k === 'enter' || k === 'e') {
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
        const drawActor = (ctx: CanvasRenderingContext2D, url: string, x: number, y: number, dir: SpriteDirection, frame: number) => {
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
                drawFallbackChibiSprite(ctx, x, y, SPRITE - 6, dir, frame, 'asia', criminal.gender === '여성' ? 'female' : 'male');
            }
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
            if (!ctx) return;

            const p = playerRef.current;
            let dx = 0;
            let dy = 0;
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
                if (dist < 8) p.target = null;
                else {
                    dx = tx / dist;
                    dy = ty / dist;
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
            } else {
                p.frame = 1;
            }

            const near = isNear();
            if (nearbyRef.current !== near) {
                nearbyRef.current = near;
                setNearby(near);
            }

            const fz = coverZoom(canvas.width, canvas.height, WORLD_W, WORLD_H);
            const cam = followCamera(p.x, p.y, canvas.width, canvas.height, WORLD_W, WORLD_H, fz);
            tiltMap(canvas, (p.x - cam.x) * fz);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.save();
            ctx.scale(fz, fz);
            ctx.translate(-cam.x, -cam.y);
            ctx.fillStyle = '#0b0a14';
            ctx.fillRect(0, 0, WORLD_W, WORLD_H);
            const bg = getCachedCityAssetImage(getPublicUrl(MAP_URL));
            if (bg && bg.complete && bg.naturalWidth > 0) ctx.drawImage(bg, 0, 0, WORLD_W, WORLD_H);

            drawActor(ctx, captiveSprite.url, captiveX, captiveY, 'down', 1);
            ctx.textAlign = 'center';
            ctx.font = 'bold 11px sans-serif';
            const label = `${criminal.name} · Lv.${criminal.level}`;
            const w = ctx.measureText(label).width + 10;
            const ly = captiveY - SPRITE - (near ? 8 : 4);
            ctx.fillStyle = near ? 'rgba(153, 27, 27, 0.95)' : 'rgba(2, 6, 23, 0.82)';
            ctx.fillRect(captiveX - w / 2, ly - 11, w, 15);
            ctx.fillStyle = '#f8fafc';
            ctx.fillText(label, captiveX, ly);

            partyTrailRef.current.update(p.x, p.y, p.dir);
            drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, { dx: -SPRITE / 2, dy: -SPRITE + 4, w: SPRITE, h: SPRITE, shadowDy: -2, nameDy: 6, fallbackFootDy: 0 });
            drawWithDash(ctx, p.x, p.y, () => drawActor(ctx, playerSprite.url, p.x, p.y, p.dir, p.frame));
            drawPlayerNameTag(ctx, character.name, p.x, p.y + 6);
            ctx.restore();
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [playerSprite, captiveSprite, captiveX, captiveY, criminal.name, criminal.level, criminal.gender, isNear, character.name]);

    const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = mapRect(canvas, e);
        const p = playerRef.current;
        const fz = coverZoom(canvas.width, canvas.height, WORLD_W, WORLD_H);
        const cam = followCamera(p.x, p.y, canvas.width, canvas.height, WORLD_W, WORLD_H, fz);
        const wx = (e.clientX - rect.left) / fz + cam.x;
        const wy = (e.clientY - rect.top) / fz + cam.y;
        if (Math.abs(wx - captiveX) < 30 && wy > captiveY - SPRITE - 16 && wy < captiveY + 8 && isNear()) {
            onApproach();
            return;
        }
        if (isCanvasTouchMoveEnabled()) p.target = [wx, wy];
    };

    return (
        <div className="fixed inset-0 z-[200] bg-[#0b0a14] overflow-hidden select-none">
            <canvas ref={canvasRef} onClick={handleClick} className="w-full h-full block cursor-pointer" />

            <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center gap-2">
                <div className="bg-[#070b16]/90 border border-red-500/30 rounded-xl px-3.5 py-2 shadow-xl">
                    <div className="text-xs font-black text-white">⛓️ 관아 지하 감옥 · 수배범 처분</div>
                    <div className="text-[10px] text-slate-400">붙잡은 {criminal.name}에게 다가가 말을 거세요.</div>
                </div>
            </div>

            <UnifiedCanvasDpad dpadVectorRef={dpadRef} onInteract={interact} />

            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
                {nearby ? (
                    <button onClick={interact} className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-5 py-2.5 rounded-full shadow-xl flex items-center gap-2 whitespace-nowrap">
                        <Sparkles size={15} /> {criminal.name} 처분하기 (Space)
                    </button>
                ) : (
                    <button onClick={onApproach} className="bg-[#0c1324]/90 hover:bg-[#16203a] border border-amber-200/25 text-slate-300 text-[11px] font-bold px-4 py-2 rounded-full shadow-lg flex items-center gap-1.5 whitespace-nowrap">
                        <Gavel size={13} /> 바로 처분하기
                    </button>
                )}
            </div>
        </div>
    );
};

export default CriminalPrisonCanvas;
