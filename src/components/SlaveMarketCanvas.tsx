/**
 * 마인 제국 노예 시장 감옥: 통짜 그림 위에 감방 속 노예를 세우고, 앞으로 걸어가 정보를 확인해 산다.
 */
import { installMarkIcons } from '../services/markIcons';
import { mapRect, tiltMap } from '../services/mapTilt';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { drawPartyFollowers, drawPlayerNameTag, PartyTrail, usePartyFollowers } from '../utils/canvasPartyFollowers';
import { DoorOpen, Sparkles, X } from 'lucide-react';
import { Character, Companion } from '../types';
import { getPublicUrl } from '../services/illustratedCityMaps';
import { getCachedCityAssetImage, loadCityAssetImage } from '../services/cityAssetManifest';
import { buyDemonSlave, generateDemonSlaveList, getDemonSlavePrice } from '../services/demonSlaveMarket';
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
import { coverZoom, followCamera } from '../utils/canvasFit';
import { UnifiedCanvasDpad } from './UnifiedCanvasDpad';
import ActionResultModal, { ResultData } from './ActionResultModal';

/** 그림(1152x864)을 1.25배로 놓은 월드 좌표. 아래 좌표는 모두 그림 픽셀 기준 */
const ART_W = 1152;
const ART_H = 864;
const SCALE = 1.25;
const WORLD_W = ART_W * SCALE;
const WORLD_H = ART_H * SCALE;
const MAP_URL = 'maps/area/demon_slave_prison.webp';

type Rect = [number, number, number, number];
/** 걸을 수 있는 곳: 위 복도, 가운데 통로, 아래 복도, 출입 계단 */
const WALKABLE: Rect[] = [
    [70, 282, 1085, 376],
    [532, 140, 622, 752],
    [70, 642, 1085, 748],
    [520, 740, 634, 850]
];
const DESK: Rect = [968, 690, 1064, 750];

/** 감방 속 자리(발 위치). 순서대로 노예를 채운다 */
const SPOTS: Array<[number, number]> = [
    [175, 222], [425, 222], [727, 222], [890, 222],
    [170, 580], [420, 580], [735, 580], [895, 580],
    [268, 236], [982, 236], [262, 594], [985, 594]
];
/** 감방 앞 쇠창살: [왼쪽, 오른쪽, 바닥 y] */
const BARS: Array<[number, number, number]> = [
    [118, 318, 270], [350, 508, 270], [646, 806, 270], [838, 1036, 270],
    [108, 310, 628], [342, 494, 628], [660, 812, 628], [846, 1046, 628]
];
const MERCHANT: [number, number] = [1030, 752];
const SPAWN: [number, number] = [577, 800];
const SPRITE = 66;
const REACH = 150;

interface Props {
    character: Character;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
    onClose: () => void;
}

const inRect = (x: number, y: number, [l, t, r, b]: Rect) => x >= l && x <= r && y >= t && y <= b;
const canStand = (wx: number, wy: number) => {
    const x = wx / SCALE;
    const y = wy / SCALE;
    return WALKABLE.some(r => inRect(x, y, r)) && !inRect(x, y, DESK);
};

const SlaveMarketCanvas: React.FC<Props> = ({ character, onUpdateCharacter, onClose }) => {
    const month = character.currentDate?.substring(0, 7) || '2000-01';
    const needsRefresh = character.lastDemonSlaveRefreshDate !== month;
    const stock = needsRefresh ? [] : character.availableDemonSlaves || [];

    // 달이 바뀌어 처음 들어오면 명단을 새로 채운다
    const refreshedRef = useRef<string | null>(null);
    const [justArrived, setJustArrived] = useState(false);
    useEffect(() => {
        if (!needsRefresh || refreshedRef.current === month) return;
        refreshedRef.current = month;
        setJustArrived(true);
        onUpdateCharacter(
            { ...character, availableDemonSlaves: generateDemonSlaveList(), lastDemonSlaveRefreshDate: month },
            '[마인 제국] 제국 노예 시장에 새로운 노예들이 끌려왔습니다.'
        );
    }, [needsRefresh, month, character, onUpdateCharacter]);

    // 팔린 자리는 비워 둔다: 한 번 정한 자리는 구매 후에도 그대로
    const spotRef = useRef<Map<string, number>>(new Map());
    const captives = useMemo(() => {
        const used = new Set(stock.map(s => spotRef.current.get(s.id)).filter(n => n !== undefined));
        return stock.slice(0, SPOTS.length).map(slave => {
            let spot = spotRef.current.get(slave.id);
            if (spot === undefined) {
                spot = SPOTS.findIndex((_, i) => !used.has(i));
                used.add(spot);
                spotRef.current.set(slave.id, spot);
            }
            const [ax, ay] = SPOTS[spot] || SPOTS[0];
            return { slave, x: ax * SCALE, y: ay * SCALE, url: resolveEntityRpgSprite(slave, undefined, slave.nation).url };
        });
    }, [stock]);
    const captivesRef = useRef(captives);
    captivesRef.current = captives;

    const playerSprite = useMemo(
        () => resolveEntityRpgSprite(character, character.currentLocation?.region, character.currentLocation?.nation),
        [character]
    );
    const partyFollowers = usePartyFollowers(character.companions, character.currentLocation?.region, character.currentLocation?.nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());
    const merchantUrl = useMemo(
        () => resolveNpcRpgSprite({ id: 'demon_slaver', name: '노예상 그라쿠스', role: '상인', gender: 'male' }, 'abyssalon', '네크로디움 제국').url,
        []
    );

    useEffect(() => {
        loadCityAssetImage(getPublicUrl(MAP_URL));
        [playerSprite.url, merchantUrl, ...captives.map(c => c.url)].forEach(u => u && loadRpgSpriteImage(u));
    }, [playerSprite.url, merchantUrl, captives]);

    const [selected, setSelected] = useState<Companion | null>(null);
    const [nearby, setNearby] = useState<Companion | null>(null);
    const [result, setResult] = useState<ResultData | null>(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;
    const nearbyIdRef = useRef<string | null>(null);

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const playerRef = useRef({ x: SPAWN[0] * SCALE, y: SPAWN[1] * SCALE, dir: 'up' as SpriteDirection, frame: 1, timer: 0, target: null as [number, number] | null });
    const keysRef = useRef<Set<string>>(new Set());
    const dpadRef = useRef({ vx: 0, vy: 0 });
    const pausedRef = useRef(false);
    pausedRef.current = !!(selected || result);

    const nearestCaptive = useCallback(() => {
        const p = playerRef.current;
        let best: Companion | null = null;
        let bestD = REACH;
        for (const c of captivesRef.current) {
            const d = Math.hypot(p.x - c.x, p.y - c.y);
            if (d < bestD) {
                bestD = d;
                best = c.slave;
            }
        }
        return best;
    }, []);

    const interact = useCallback(() => {
        if (pausedRef.current) return;
        const s = nearestCaptive();
        if (s) setSelected(s);
    }, [nearestCaptive]);

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            const k = e.key.toLowerCase();
            if (k === 'escape') {
                setSelected(null);
                return;
            }
            if (pausedRef.current) return;
            if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
                e.preventDefault();
                keysRef.current.add(k);
                playerRef.current.target = null;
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
                drawFallbackChibiSprite(ctx, x, y, SPRITE - 6, dir, frame, 'abyssalon', 'male');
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
                    if (dist < 8) p.target = null;
                    else {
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
                if (dy > 0 && p.y / SCALE >= 836 && p.x / SCALE >= 520 && p.x / SCALE <= 634) {
                    onCloseRef.current();
                    return;
                }
                p.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
                p.timer += dt;
                if (p.timer > 0.14) {
                    p.timer = 0;
                    p.frame = (p.frame + 1) % 3;
                }
            } else {
                p.frame = 1;
            }

            const near = nearestCaptive();
            if (nearbyIdRef.current !== (near?.id || null)) {
                nearbyIdRef.current = near?.id || null;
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

            captivesRef.current.forEach(c => drawActor(ctx, c.url, c.x, c.y, 'down', 1));

            // 쇠창살 (노예 앞)
            BARS.forEach(([l, r, floor]) => {
                const x0 = l * SCALE;
                const x1 = r * SCALE;
                const y1 = floor * SCALE;
                const y0 = y1 - 78;
                for (let x = x0 + 8; x < x1; x += 22) {
                    ctx.fillStyle = 'rgba(15, 12, 20, 0.85)';
                    ctx.fillRect(x, y0, 4, y1 - y0);
                    ctx.fillStyle = 'rgba(190, 180, 210, 0.45)';
                    ctx.fillRect(x, y0, 1.5, y1 - y0);
                }
                ctx.fillStyle = 'rgba(30, 24, 40, 0.95)';
                ctx.fillRect(x0, y0, x1 - x0, 5);
                ctx.fillRect(x0, y1 - 16, x1 - x0, 5);
            });

            // 이름과 가격표
            ctx.textAlign = 'center';
            ctx.font = 'bold 11px sans-serif';
            captivesRef.current.forEach(c => {
                const label = `Lv.${c.slave.level} ${c.slave.name}`;
                const w = ctx.measureText(label).width + 10;
                const ly = c.y + (c.slave.id === nearbyIdRef.current ? -SPRITE - 8 : -SPRITE - 4);
                ctx.fillStyle = c.slave.id === nearbyIdRef.current ? 'rgba(180, 83, 9, 0.95)' : 'rgba(2, 6, 23, 0.82)';
                ctx.fillRect(c.x - w / 2, ly - 11, w, 15);
                ctx.fillStyle = '#f8fafc';
                ctx.fillText(label, c.x, ly);
            });

            drawActor(ctx, merchantUrl, MERCHANT[0] * SCALE, MERCHANT[1] * SCALE, 'left', 1);
            partyTrailRef.current.update(p.x, p.y, p.dir);
            drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, { dx: -SPRITE / 2, dy: -SPRITE + 4, w: SPRITE, h: SPRITE, shadowDy: -2, nameDy: 6, fallbackFootDy: 0 });
            drawWithDash(ctx, p.x, p.y, () => drawActor(ctx, playerSprite.url, p.x, p.y, p.dir, p.frame));
            drawPlayerNameTag(ctx, character.name, p.x, p.y + 6);
            ctx.fillStyle = '#fef3c7';
            ctx.fillText('🚪 마인 도시로 (계단 아래)', 577 * SCALE, 838 * SCALE);
            ctx.restore();
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [playerSprite, merchantUrl, nearestCaptive, character.name]);

    const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (pausedRef.current) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = mapRect(canvas, e);
        const p = playerRef.current;
        const fz = coverZoom(canvas.width, canvas.height, WORLD_W, WORLD_H);
        const cam = followCamera(p.x, p.y, canvas.width, canvas.height, WORLD_W, WORLD_H, fz);
        const wx = (e.clientX - rect.left) / fz + cam.x;
        const wy = (e.clientY - rect.top) / fz + cam.y;
        // 노예를 누르면 바로 정보
        const hit = captivesRef.current.find(c => Math.abs(wx - c.x) < 30 && wy > c.y - SPRITE - 16 && wy < c.y + 8);
        if (hit) {
            setSelected(hit.slave);
            return;
        }
        if (isCanvasTouchMoveEnabled()) p.target = [wx, wy];
    };

    const buy = (slave: Companion) => {
        const res = buyDemonSlave(character, slave);
        if (res.ok === false) {
            setResult({ type: 'warning', title: '거래 불가', message: res.reason });
            return;
        }
        setSelected(null);
        onUpdateCharacter(res.character, `[노예 구매] ${res.price.toLocaleString()}G를 지불하고 ${slave.name}을(를) 소유하게 되었습니다.`);
        setResult({
            type: 'success',
            title: '계약 완료',
            message: `이제 ${slave.name}은(는) 당신의 소유입니다.`,
            items: [{ label: '구매 금액', after: `${res.price.toLocaleString()} G` }, { label: '종족', after: slave.race }]
        });
    };

    const stats = selected?.stats as any;

    return (
        <div className="absolute inset-0 z-40 bg-[#0b0a14] overflow-hidden select-none">
            <canvas ref={canvasRef} onClick={handleClick} className="w-full h-full block cursor-pointer" />

            <div className="absolute top-14 sm:top-16 left-3 right-3 z-10 flex flex-wrap items-center gap-2">
                <div className="bg-[#070b16]/90 border border-rose-400/25 rounded-xl px-3.5 py-2 shadow-xl">
                    <div className="text-xs font-black text-white">⛓️ 제국 노예 시장 · 지하 감옥</div>
                    <div className="text-[10px] text-slate-400">
                        남은 인원 {captives.length}명 · 보유 {character.money.toLocaleString()} G
                        {justArrived && <span className="text-rose-300"> · 새 명단 도착</span>}
                    </div>
                </div>
                <button onClick={onClose} className="bg-[#0c1324]/90 hover:bg-[#16203a] border border-amber-200/25 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 shadow-lg">
                    <DoorOpen size={14} /> 밖으로
                </button>
            </div>

            {!selected && !result && <UnifiedCanvasDpad dpadVectorRef={dpadRef} onInteract={interact} />}

            {nearby && !selected && !result && (
                <div className="absolute bottom-[196px] sm:bottom-5 left-1/2 -translate-x-1/2 z-10">
                    <button onClick={interact} className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-5 py-2.5 rounded-full shadow-xl flex items-center gap-2 whitespace-nowrap">
                        <Sparkles size={15} /> {nearby.name} 정보 보기 (Space)
                    </button>
                </div>
            )}

            {selected && (
                <div className="game-overlay fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
                    <div className="bg-[#0c1324] border border-rose-900/60 rounded-2xl max-w-sm w-full max-h-full overflow-y-auto p-5 space-y-3 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-start gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                {selected.visualUrl && <img src={selected.visualUrl} alt={selected.name} referrerPolicy="no-referrer" className="w-20 h-20 rounded-2xl object-cover border border-white/10 shrink-0" />}
                                <div className="min-w-0">
                                    <h3 className="text-base font-black text-white">{selected.name}</h3>
                                    <div className="text-xs text-amber-400 font-bold">Lv.{selected.level}</div>
                                    <div className="text-xs text-slate-400">{selected.race} · {selected.gender} · {selected.age}</div>
                                    {selected.nation !== '없음' && <div className="text-xs text-blue-300">{selected.nation}</div>}
                                </div>
                            </div>
                            <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white shrink-0" aria-label="닫기"><X size={18} /></button>
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 bg-black/25 rounded-xl p-3 text-xs">
                            {([['체력', stats?.maxHp], ['마력', stats?.maxMp], ['근력', stats?.str], ['지능', stats?.int], ['지혜', stats?.wis], ['방어', stats?.def], ['민첩', stats?.agi], ['제어', stats?.ctrl]] as const).map(([label, v]) => (
                                <div key={label} className="flex justify-between">
                                    <span className="text-slate-400">{label}</span>
                                    <span className="text-slate-100 font-mono font-bold">{v ?? '-'}</span>
                                </div>
                            ))}
                        </div>
                        <p className="text-xs text-slate-400 italic">"{selected.appearance}" 성격: {selected.personality}</p>
                        <div className="flex justify-between text-sm">
                            <span className="text-slate-400">가격</span>
                            <span className="font-mono font-black text-amber-400">{getDemonSlavePrice(selected).toLocaleString()} G</span>
                        </div>
                        <button
                            onClick={() => buy(selected)}
                            disabled={character.money < getDemonSlavePrice(selected)}
                            className="w-full py-3 bg-red-900/60 hover:bg-red-800 border border-red-700/60 text-red-100 rounded-xl font-black text-sm disabled:opacity-35 disabled:grayscale"
                        >
                            {character.money < getDemonSlavePrice(selected) ? '골드 부족' : '구매하기'}
                        </button>
                    </div>
                </div>
            )}

            {result && <ActionResultModal data={result} onClose={() => setResult(null)} />}
        </div>
    );
};

export default SlaveMarketCanvas;
