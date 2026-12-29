/**
 * 엘프 세계수 비기 전당 · 수인 야성 비기 연무장 내부: 걸어 들어가 사부와 말하고, 비기 석판 앞에서 전수받을 일행을 고른다.
 * (종족 계약소 RaceContractHallCanvas와 같은 틀)
 */
import { installMarkIcons } from '../services/markIcons';
import { mapRect, tiltMap, untiltMap } from '../services/mapTilt';
import { beltCamera, beltPick, drawBeltFront, drawBeltGround, flatCam, getBeltMap, standUp } from '../services/beltView';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { drawPartyFollowers, drawPlayerNameTag, PartyTrail, usePartyFollowers } from '../utils/canvasPartyFollowers';
import { DoorOpen, Sparkles } from 'lucide-react';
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
import {
    SECRET_ART_MANA_COST,
    SecretArt,
    SecretArtKind,
    getSecretArtMana,
    getSecretArtRaceLabel,
    getSecretArtRep,
    getSecretArtShinryokuLabel,
    getSecretArtTargets,
    getSecretArts,
    teachSecretArt
} from '../services/raceSecretArtService';
import { buildRaceContractScene } from '../services/lifeMomentStageScenes';
import { isCanvasCovered } from '../services/perfMode';
import { isCanvasTouchMoveEnabled } from '../utils/canvasTouchMove';
import { UnifiedCanvasDpad } from './UnifiedCanvasDpad';
import ActionResultModal, { ResultData } from './ActionResultModal';

/** 그림(1152x864)을 1.25배로 놓은 월드 좌표. 아래 좌표는 모두 그림 픽셀 기준 */
const ART_W = 1152;
const ART_H = 864;
const SCALE = 1.25;
const WORLD_W = ART_W * SCALE;
const WORLD_H = ART_H * SCALE;
const SPRITE = 66;
const REACH = 130;

type Pt = [number, number];

interface HallConfig {
    mapUrl: string;
    title: string;
    icon: string;
    region: string;
    nation: string;
    floor: Pt[];
    /** 비기 석판 앞에 서는 자리(발 위치). 비기 순서대로 */
    tablets: Pt[];
    master: { at: Pt; id: string; name: string; role: string; gender: 'male' | 'female'; line: string };
    spawn: Pt;
    exitY: number;
    buttonClass: string;
}

const CONFIGS: Record<SecretArtKind, HallConfig> = {
    elf: {
        mapUrl: 'maps/area/secret_elf.webp',
        title: '고대 세계수 비기 전당',
        icon: '✨',
        region: 'sylvanar',
        nation: '미르탈 숲연합',
        floor: [[150, 430], [290, 380], [420, 405], [670, 405], [740, 395], [880, 380], [1010, 440], [1040, 520], [1010, 600], [930, 650], [790, 680], [655, 690], [650, 805], [510, 805], [505, 690], [380, 690], [270, 660], [150, 600], [120, 520]],
        tablets: [[305, 580], [850, 580]],
        master: { at: [576, 322], id: 'elf_sage', name: '세계수의 현자 아르웬', role: '비기 전수사', gender: 'female', line: '숲의 평판이 쌓인 자에게만 세계수의 비기를 나눠 줍니다. 석판 앞에 서서 전수받을 이를 고르세요.' },
        spawn: [577, 745],
        exitY: 790,
        buttonClass: 'bg-emerald-600 hover:bg-emerald-500 text-white'
    },
    beast: {
        mapUrl: 'maps/area/secret_beast.webp',
        title: '야성 비기 연무장',
        icon: '🔥',
        region: 'feraldia',
        nation: '레오니스 투기국',
        floor: [[250, 350], [430, 345], [725, 345], [880, 350], [960, 420], [1010, 500], [1020, 600], [960, 650], [780, 655], [645, 660], [642, 810], [515, 810], [512, 660], [400, 655], [200, 650], [130, 590], [140, 500], [190, 420]],
        tablets: [[290, 565], [870, 565]],
        master: { at: [576, 298], id: 'beast_master', name: '사범 라이칸', role: '비기 전수사', gender: 'male', line: '약한 자에게는 비기를 가르치지 않는다. 평판을 쌓았다면 석판 앞으로 와라.' },
        spawn: [577, 745],
        exitY: 790,
        buttonClass: 'bg-orange-600 hover:bg-orange-500 text-white'
    }
};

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
    kind: SecretArtKind;
    character: Character;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
    onClose: () => void;
}

type Focus = { type: 'master' } | { type: 'tablet'; index: number };

const RaceSecretArtHallCanvas: React.FC<Props> = ({ kind, character, onUpdateCharacter, onClose }) => {
    const cfg = CONFIGS[kind];
    const arts = getSecretArts(kind);
    const rep = getSecretArtRep(character, kind);
    const mana = getSecretArtMana(character);
    const raceLabel = getSecretArtRaceLabel(kind);

    const playerSprite = useMemo(
        () => resolveEntityRpgSprite(character, character.currentLocation?.region, character.currentLocation?.nation),
        [character]
    );
    const partyFollowers = usePartyFollowers(character.companions, character.currentLocation?.region, character.currentLocation?.nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());
    const masterUrl = useMemo(
        () => resolveNpcRpgSprite({ id: cfg.master.id, name: cfg.master.name, role: cfg.master.role, gender: cfg.master.gender }, cfg.region as any, cfg.nation).url,
        [cfg]
    );
    useEffect(() => {
        loadCityAssetImage(getPublicUrl(cfg.mapUrl));
        [playerSprite.url, masterUrl].forEach(u => u && loadRpgSpriteImage(u));
    }, [cfg, playerSprite.url, masterUrl]);

    const [panel, setPanel] = useState<Focus | null>(null);
    const [nearby, setNearby] = useState<Focus | null>(null);
    const [result, setResult] = useState<ResultData | null>(null);
    const nearbyKeyRef = useRef<string | null>(null);

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const camRef = useRef(flatCam());
    const playerRef = useRef({ x: cfg.spawn[0] * SCALE, y: cfg.spawn[1] * SCALE, dir: 'up' as SpriteDirection, frame: 1, timer: 0, target: null as [number, number] | null });
    const keysRef = useRef<Set<string>>(new Set());
    const dpadRef = useRef({ vx: 0, vy: 0 });
    const pausedRef = useRef(false);
    pausedRef.current = !!(panel || result);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const canStand = useCallback((wx: number, wy: number) => inPoly(wx / SCALE, wy / SCALE, cfg.floor), [cfg]);

    const nearestFocus = useCallback((): Focus | null => {
        const p = playerRef.current;
        let best: Focus | null = null;
        let bestD = REACH;
        const test = (f: Focus, at: Pt) => {
            const d = Math.hypot(p.x - at[0] * SCALE, p.y - at[1] * SCALE);
            if (d < bestD) {
                bestD = d;
                best = f;
            }
        };
        test({ type: 'master' }, cfg.master.at);
        cfg.tablets.forEach((t, i) => test({ type: 'tablet', index: i }, t));
        return best;
    }, [cfg]);

    const interact = useCallback(() => {
        if (pausedRef.current) return;
        const f = nearestFocus();
        if (f) setPanel(f);
    }, [nearestFocus]);

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            const k = e.key.toLowerCase();
            if (k === 'escape') {
                setPanel(null);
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
                drawFallbackChibiSprite(ctx, x, y, SPRITE - 6, dir, frame, cfg.region as any, 'male');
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
                p.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
                p.timer += dt;
                if (p.timer > 0.14) {
                    p.timer = 0;
                    p.frame = (p.frame + 1) % 3;
                }
                if (p.y / SCALE >= cfg.exitY) onCloseRef.current();
            } else {
                p.frame = 1;
            }

            const near = nearestFocus();
            const key = near ? (near.type === 'master' ? 'master' : `tablet${near.index}`) : null;
            if (nearbyKeyRef.current !== key) {
                nearbyKeyRef.current = key;
                setNearby(near);
            }

            const bg = getCachedCityAssetImage(getPublicUrl(cfg.mapUrl));
            const occDef = areaOccFor(cfg.mapUrl);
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

            // 석판 앞 안내 표시 (가까우면 더 밝게)
            cfg.tablets.forEach((t, i) => {
                const isNear = nearbyKeyRef.current === `tablet${i}`;
                const tx = t[0] * SCALE;
                const ty = t[1] * SCALE;
                ctx.fillStyle = isNear ? 'rgba(251, 191, 36, 0.35)' : 'rgba(251, 191, 36, 0.14)';
                ctx.beginPath();
                ctx.ellipse(tx, ty - 2, 34, 13, 0, 0, Math.PI * 2);
                ctx.fill();
            });

            partyTrailRef.current.update(p.x, p.y, p.dir);
            const actors: Array<{ y: number; draw: () => void }> = [
                { y: cfg.master.at[1] * SCALE, draw: () => stand(cfg.master.at[0] * SCALE, cfg.master.at[1] * SCALE, () => drawActor(ctx, masterUrl, cfg.master.at[0] * SCALE, cfg.master.at[1] * SCALE, 'down', 1)) },
                {
                    y: p.y,
                    draw: () => {
                        drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, { dx: -SPRITE / 2, dy: -SPRITE + 4, w: SPRITE, h: SPRITE, shadowDy: -2, nameDy: 6, fallbackFootDy: 0, stand });
                        stand(p.x, p.y, () => drawWithDash(ctx, p.x, p.y, () => drawActor(ctx, playerSprite.url, p.x, p.y, p.dir, p.frame)));
                    }
                }
            ];
            actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());
            if (belt) drawBeltFront(ctx, belt, WORLD_W, [{ x: p.x, y: p.y, ghost: true }, { x: cfg.master.at[0] * SCALE, y: cfg.master.at[1] * SCALE }], SPRITE);

            if (occDef && !belt && bg && bg.complete && bg.naturalWidth > 0) {
                drawSacredDepthOcclusion(ctx, bg, occDef, 1, [{ x: p.x, y: p.y }, { x: cfg.master.at[0] * SCALE, y: cfg.master.at[1] * SCALE }], SPRITE, { x: 0, y: 0, w: WORLD_W, h: WORLD_H });
            }

            // 이름표
            ctx.textAlign = 'center';
            ctx.font = 'bold 11px sans-serif';
            const label = (text: string, x: number, y: number, hot: boolean) => {
                const w = ctx.measureText(text).width + 10;
                ctx.fillStyle = hot ? 'rgba(180, 83, 9, 0.95)' : 'rgba(2, 6, 23, 0.82)';
                ctx.fillRect(x - w / 2, y - 11, w, 15);
                ctx.fillStyle = '#f8fafc';
                ctx.fillText(text, x, y);
            };
            stand(cfg.master.at[0] * SCALE, cfg.master.at[1] * SCALE, () => label(cfg.master.name, cfg.master.at[0] * SCALE, cfg.master.at[1] * SCALE - SPRITE - 4, nearbyKeyRef.current === 'master'));
            getSecretArts(kind).forEach((a, i) => {
                const t = cfg.tablets[i];
                if (t) stand(t[0] * SCALE, t[1] * SCALE, () => label(`📜 ${a.name}`, t[0] * SCALE, t[1] * SCALE - 56, nearbyKeyRef.current === `tablet${i}`));
            });
            stand(p.x, p.y, () => drawPlayerNameTag(ctx, character.name, p.x, p.y + 6));
            ctx.restore();
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [cfg, kind, playerSprite, masterUrl, nearestFocus, canStand, character.name]);

    const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (pausedRef.current) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = mapRect(canvas, e);
        const p = playerRef.current;
        const { wx, gy, up } = beltPick(camRef.current, e.clientX - rect.left, e.clientY - rect.top, WORLD_W);
        if (Math.abs(wx - cfg.master.at[0] * SCALE) < 32 && up(cfg.master.at[1] * SCALE) > -SPRITE - 16 && up(cfg.master.at[1] * SCALE) < 8) {
            setPanel({ type: 'master' });
            return;
        }
        const hit = cfg.tablets.findIndex(t => Math.abs(wx - t[0] * SCALE) < 50 && Math.abs(up(t[1] * SCALE) + 30) < 60);
        if (hit >= 0) {
            setPanel({ type: 'tablet', index: hit });
            return;
        }
        if (isCanvasTouchMoveEnabled()) p.target = [wx, gy];
    };

    const learn = (art: SecretArt, targetId: string) => {
        const res = teachSecretArt(character, kind, art, targetId);
        if (res.ok === false) {
            setResult({ type: 'warning', title: '전수 불가', message: res.message });
            return;
        }
        setPanel(null);
        onUpdateCharacter(res.character, res.logMsg);
        setResult({
            type: 'success',
            title: '기술 전수 성공',
            message: `${res.targetName}이(가) ${raceLabel}의 고대 기술을 익혔습니다.`,
            items: [
                { label: '대상', after: res.targetName },
                { label: '기술명', after: art.name },
                { label: '소모 마정석', after: SECRET_ART_MANA_COST }
            ],
            stage: buildRaceContractScene(character, kind, 'skill', { target: res.target, skillName: art.name })
        });
    };

    const nearbyLabel = nearby ? (nearby.type === 'master' ? `${cfg.master.name}와 대화 (Space)` : `${arts[nearby.index]?.name} 석판 보기 (Space)`) : '';
    const art = panel && panel.type === 'tablet' ? arts[panel.index] : null;
    const targets = art ? getSecretArtTargets(character, kind, art) : [];
    const locked = art ? rep < art.req : false;

    return (
        <div className="absolute inset-0 z-40 bg-[#0b0a14] overflow-hidden select-none">
            <canvas ref={canvasRef} onClick={handleClick} className="w-full h-full block cursor-pointer" />

            <div className="absolute top-14 sm:top-16 left-3 right-3 z-10 flex flex-wrap items-center gap-2">
                <div className="bg-[#070b16]/90 border border-amber-200/25 rounded-xl px-3.5 py-2 shadow-xl">
                    <div className="text-xs font-black text-white">{cfg.icon} {cfg.title}</div>
                    <div className="text-[10px] text-slate-400">{raceLabel} 평판 {rep} · 마정석 {mana.toLocaleString()}개</div>
                </div>
                <button onClick={onClose} className="bg-[#0c1324]/90 hover:bg-[#16203a] border border-amber-200/25 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 shadow-lg">
                    <DoorOpen size={14} /> 밖으로
                </button>
            </div>

            {!panel && !result && <UnifiedCanvasDpad dpadVectorRef={dpadRef} onInteract={interact} />}

            {nearby && !panel && !result && (
                <div className="absolute bottom-[196px] sm:bottom-5 left-1/2 -translate-x-1/2 z-10">
                    <button onClick={interact} className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-5 py-2.5 rounded-full shadow-xl flex items-center gap-2 whitespace-nowrap">
                        <Sparkles size={15} /> {nearbyLabel}
                    </button>
                </div>
            )}

            {panel?.type === 'master' && (
                <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setPanel(null)}>
                    <div className="bg-[#0c1324] border border-amber-200/25 rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div>
                            <h3 className="text-base font-black text-white">{cfg.master.name}</h3>
                            <div className="text-[11px] text-slate-400">{cfg.master.role}</div>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">"{cfg.master.line}"</p>
                        <div className="space-y-1.5">
                            {arts.map(a => (
                                <div key={a.name} className="flex justify-between items-center bg-[#070b16] rounded-xl border border-white/10 px-3 py-2 text-xs">
                                    <span className="font-bold text-slate-200">{a.name}</span>
                                    <span className={rep >= a.req ? 'text-emerald-400' : 'text-slate-500'}>{rep >= a.req ? '전수 가능' : `평판 ${a.req} 필요`}</span>
                                </div>
                            ))}
                        </div>
                        <div className="text-[11px] text-slate-400">전수에는 마정석 {SECRET_ART_MANA_COST}개가 들고, 대상은 '{getSecretArtShinryokuLabel(kind)}' 능력자여야 합니다.</div>
                        <button onClick={() => setPanel(null)} className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#16203a] text-slate-300 border border-amber-200/15">닫기</button>
                    </div>
                </div>
            )}

            {art && (
                <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setPanel(null)}>
                    <div className="bg-[#0c1324] border border-amber-200/25 rounded-2xl max-w-sm w-full max-h-full overflow-y-auto p-5 space-y-3 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div>
                            <h3 className="text-base font-black text-white flex items-center gap-1.5">📜 {art.name}</h3>
                            <p className="text-xs text-slate-400 mt-0.5">{art.desc}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-center text-[11px]">
                            <div className="bg-[#070b16] rounded-xl border border-white/10 py-2"><div className="text-slate-400">필요 평판</div><div className={`font-bold ${locked ? 'text-rose-400' : 'text-emerald-400'}`}>{art.req} (현재 {rep})</div></div>
                            <div className="bg-[#070b16] rounded-xl border border-white/10 py-2"><div className="text-slate-400">마정석</div><div className={`font-bold ${mana < SECRET_ART_MANA_COST ? 'text-rose-400' : 'text-emerald-400'}`}>{SECRET_ART_MANA_COST}개 (보유 {mana})</div></div>
                        </div>
                        {locked ? (
                            <div className="text-xs text-rose-300 bg-rose-950/30 border border-rose-900/40 rounded-xl p-3 text-center">{raceLabel} 평판이 부족합니다. 평판을 더 쌓고 다시 오세요.</div>
                        ) : targets.length === 0 ? (
                            <div className="text-xs text-slate-300 bg-[#070b16] border border-white/10 rounded-xl p-3 text-center">전수받을 '{getSecretArtShinryokuLabel(kind)}' 능력자가 일행에 없습니다.</div>
                        ) : (
                            <div className="space-y-2">
                                <div className="text-[11px] text-slate-400">전수받을 대상을 고르세요.</div>
                                {targets.map(t => (
                                    <button
                                        key={t.id}
                                        disabled={t.has}
                                        onClick={() => learn(art, t.id)}
                                        className={`w-full p-3 rounded-xl border flex justify-between items-center text-left active:scale-95 transition-all ${t.has ? 'bg-[#070b16] border-white/10 opacity-50' : 'bg-[#070b16] border-white/10 hover:border-amber-400'}`}
                                    >
                                        <span>
                                            <span className="block text-xs font-bold text-slate-200">{t.name}</span>
                                            <span className="block text-[10px] text-slate-400">Lv.{t.level} · {t.shinryokuType}</span>
                                        </span>
                                        <span className={`text-[11px] font-bold ${t.has ? 'text-slate-500' : 'text-amber-300'}`}>{t.has ? '이미 보유' : '전수'}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                        <button onClick={() => setPanel(null)} className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#16203a] text-slate-300 border border-amber-200/15">닫기</button>
                    </div>
                </div>
            )}

            {result && <ActionResultModal data={result} onClose={() => setResult(null)} />}
        </div>
    );
};

export default RaceSecretArtHallCanvas;
