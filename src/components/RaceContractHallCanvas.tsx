/**
 * 종족 도시(엘프·수인·마계) 계약소 내부: 통짜 그림 위에 영입 후보를 세우고, 걸어가서 정보를 보고 영입한다.
 * 명단은 달이 바뀌어 처음 들어오면 자동으로 새로 채워진다. (노예 시장 감옥 SlaveMarketCanvas와 같은 틀)
 */
import { installMarkIcons } from '../services/markIcons';
import { mapRect, tiltMap, untiltMap } from '../services/mapTilt';
import { beltCamera, beltPick, drawBeltFront, drawBeltGround, flatCam, getBeltMap, standUp } from '../services/beltView';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { drawPartyFollowers, drawPlayerNameTag, PartyTrail, usePartyFollowers } from '../utils/canvasPartyFollowers';
import { DoorOpen, Sparkles } from 'lucide-react';
import { Character, Companion } from '../types';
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
    RaceRecruitKind,
    checkRecruitEligibility,
    getPlayerFame,
    getRaceRecruitList,
    getRecruitRequiredFame,
    getRaceRecruitMinRep,
    getRaceRecruitRefreshLog,
    getRaceRecruitRep,
    needsRaceRecruitRefresh,
    recruitRaceMember,
    refreshRaceRecruits
} from '../services/raceRecruitService';
import { COMBAT_STYLE_CONFIG } from '../constants';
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
const REACH = 150;

type Pt = [number, number];

interface HallConfig {
    mapUrl: string;
    title: string;
    icon: string;
    accent: string;
    region: string;
    nation: string;
    /** 걸을 수 있는 바닥 (다각형) */
    floor: Pt[];
    /** 영입 후보가 서는 자리(발 위치) */
    spots: Pt[];
    /** 접수 담당 NPC 자리와 정보 */
    clerk: { at: Pt; id: string; name: string; role: string; gender: 'male' | 'female'; line: string; dir: SpriteDirection };
    spawn: Pt;
    /** 이 높이(그림 y) 아래로 내려가면 밖으로 나간다 */
    exitY: number;
    offerLabel: string;
    repLabel: string;
    refreshNote: string;
    successTitle: string;
    successLine: (name: string) => string;
    denyLine: (name: string) => string;
}

const CONFIGS: Record<RaceRecruitKind, HallConfig> = {
    elf: {
        mapUrl: 'maps/area/contract_elf.webp',
        title: '숲의 정찰대 병영',
        icon: '🏹',
        accent: 'emerald',
        region: 'sylvanar',
        nation: '미르탈 숲연합',
        floor: [[340, 372], [440, 362], [715, 362], [830, 366], [940, 420], [975, 500], [975, 580], [930, 640], [800, 652], [645, 652], [642, 802], [512, 802], [512, 652], [420, 650], [290, 625], [215, 590], [190, 520], [220, 450]],
        spots: [[410, 470], [576, 450], [742, 470], [330, 560], [576, 560], [830, 560]],
        clerk: { at: [578, 374], id: 'elf_captain', name: '정찰대장 실피드', role: '엘프 전사 영입관', gender: 'female', line: '숲의 정예 궁수와 정령사들이 합류를 기다리고 있습니다.', dir: 'down' },
        spawn: [577, 745],
        exitY: 790,
        offerLabel: '영입 제안',
        repLabel: '엘프 평판',
        refreshNote: '새 명단 도착',
        successTitle: '영입 성공',
        successLine: n => `${n}이(가) 당신을 숲의 친구로 인정했습니다.`,
        denyLine: n => `${n}: "아직 당신을 완전히 믿을 수 없군요. 숲을 위한 헌신을 더 보여주세요."`
    },
    beast: {
        mapUrl: 'maps/area/contract_beast.webp',
        title: '투사 훈련소',
        icon: '🪓',
        accent: 'orange',
        region: 'feraldia',
        nation: '레오니스 투기국',
        floor: [[290, 350], [430, 345], [725, 345], [810, 352], [870, 385], [935, 440], [980, 500], [995, 570], [985, 640], [760, 652], [655, 655], [652, 802], [500, 802], [498, 655], [330, 650], [215, 630], [185, 560], [200, 480], [240, 400]],
        spots: [[410, 470], [576, 450], [742, 470], [330, 560], [576, 560], [830, 560]],
        clerk: { at: [578, 372], id: 'beast_trainer', name: '야수 교관 바르가스', role: '전사 영입관', gender: 'male', line: '거친 야성을 지닌 맹수 전사들이 네 동료가 되길 원한다.', dir: 'down' },
        spawn: [577, 745],
        exitY: 790,
        offerLabel: '영입 제안',
        repLabel: '수인 평판',
        refreshNote: '새 명단 도착',
        successTitle: '전사 합류',
        successLine: n => `${n}: "너라면 내 등을 맡길 수 있겠군."`,
        denyLine: n => `${n}: "약한 자와는 함께하지 않는다. 투기장에서 더 많은 승리를 거두어라."`
    },
    demon: {
        mapUrl: 'maps/area/contract_demon.webp',
        title: '마인 계약관',
        icon: '🦇',
        accent: 'purple',
        region: 'abyssalon',
        nation: '네크로디움 제국',
        floor: [[270, 362], [410, 358], [745, 358], [880, 362], [920, 420], [955, 500], [940, 590], [880, 630], [700, 630], [642, 640], [640, 802], [530, 802], [528, 640], [440, 630], [280, 628], [220, 590], [200, 520], [215, 440]],
        spots: [[410, 470], [576, 450], [742, 470], [330, 560], [576, 560], [830, 560]],
        clerk: { at: [578, 376], id: 'demon_broker', name: '계약관 리리스', role: '마인 고용 중개인', gender: 'female', line: '피의 계약을 맺을 준비가 된 강력한 마족 용병들이 대기 중입니다.', dir: 'down' },
        spawn: [577, 745],
        exitY: 790,
        offerLabel: '계약 제안',
        repLabel: '마인 신용도',
        refreshNote: '새 명단 도착',
        successTitle: '계약 성립',
        successLine: n => `${n}: "좋아, 당신의 야망에 내 힘을 빌려주지."`,
        denyLine: n => `${n}: "이익이 보장되지 않는 계약은 맺지 않는다."`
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
    kind: RaceRecruitKind;
    character: Character;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
    onClose: () => void;
}

const RaceContractHallCanvas: React.FC<Props> = ({ kind, character, onUpdateCharacter, onClose }) => {
    const cfg = CONFIGS[kind];
    const month = character.currentDate?.substring(0, 7) || '2000-01';
    const needsRefresh = needsRaceRecruitRefresh(character, kind);
    const stock = needsRefresh ? [] : getRaceRecruitList(character, kind);
    const rep = getRaceRecruitRep(character, kind);
    const minRep = getRaceRecruitMinRep(kind);

    // 달이 바뀌어 처음 들어오면 명단을 새로 채운다
    const refreshedRef = useRef<string | null>(null);
    const [justArrived, setJustArrived] = useState(false);
    useEffect(() => {
        if (!needsRefresh || refreshedRef.current === month) return;
        refreshedRef.current = month;
        setJustArrived(true);
        const city = character.currentLocation?.city;
        onUpdateCharacter(
            refreshRaceRecruits(character, kind, { isCapital: city === '레오폴리스', isHowlgar: city === '하울가르' }),
            getRaceRecruitRefreshLog(kind)
        );
    }, [needsRefresh, month, character, kind, onUpdateCharacter]);

    // 영입돼 빠진 자리는 비워 둔다: 한 번 정한 자리는 그대로
    const spotRef = useRef<Map<string, number>>(new Map());
    const candidates = useMemo(() => {
        const used = new Set(stock.map(s => spotRef.current.get(s.id)).filter(n => n !== undefined));
        return stock.slice(0, cfg.spots.length).map(member => {
            let spot = spotRef.current.get(member.id);
            if (spot === undefined) {
                spot = cfg.spots.findIndex((_, i) => !used.has(i));
                used.add(spot);
                spotRef.current.set(member.id, spot);
            }
            const [ax, ay] = cfg.spots[spot] || cfg.spots[0];
            return { member, x: ax * SCALE, y: ay * SCALE, url: resolveEntityRpgSprite(member, undefined, member.nation).url };
        });
    }, [stock, cfg]);
    const candidatesRef = useRef(candidates);
    candidatesRef.current = candidates;

    const playerSprite = useMemo(
        () => resolveEntityRpgSprite(character, character.currentLocation?.region, character.currentLocation?.nation),
        [character]
    );
    const partyFollowers = usePartyFollowers(character.companions, character.currentLocation?.region, character.currentLocation?.nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());
    const clerkUrl = useMemo(
        () => resolveNpcRpgSprite({ id: cfg.clerk.id, name: cfg.clerk.name, role: cfg.clerk.role, gender: cfg.clerk.gender }, cfg.region as any, cfg.nation).url,
        [cfg]
    );

    useEffect(() => {
        loadCityAssetImage(getPublicUrl(cfg.mapUrl));
        [playerSprite.url, clerkUrl, ...candidates.map(c => c.url)].forEach(u => u && loadRpgSpriteImage(u));
    }, [cfg, playerSprite.url, clerkUrl, candidates]);

    const [selected, setSelected] = useState<Companion | null>(null);
    const [nearby, setNearby] = useState<Companion | null>(null);
    const [result, setResult] = useState<ResultData | null>(null);
    const nearbyIdRef = useRef<string | null>(null);

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const camRef = useRef(flatCam());
    const playerRef = useRef({ x: cfg.spawn[0] * SCALE, y: cfg.spawn[1] * SCALE, dir: 'up' as SpriteDirection, frame: 1, timer: 0, target: null as [number, number] | null });
    const keysRef = useRef<Set<string>>(new Set());
    const dpadRef = useRef({ vx: 0, vy: 0 });
    const pausedRef = useRef(false);
    pausedRef.current = !!(selected || result);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const canStand = useCallback((wx: number, wy: number) => inPoly(wx / SCALE, wy / SCALE, cfg.floor), [cfg]);

    const nearestCandidate = useCallback(() => {
        const p = playerRef.current;
        let best: Companion | null = null;
        let bestD = REACH;
        for (const c of candidatesRef.current) {
            const d = Math.hypot(p.x - c.x, p.y - c.y);
            if (d < bestD) {
                bestD = d;
                best = c.member;
            }
        }
        return best;
    }, []);

    const talkToClerk = useCallback(() => {
        setResult({
            type: 'info',
            title: `${cfg.clerk.name} · ${cfg.clerk.role}`,
            message: `"${cfg.clerk.line}"\n\n명단은 매달 새로 올라옵니다. 마음에 드는 인물에게 다가가 영입을 제안하세요.`,
            items: [{ label: cfg.repLabel, after: `${rep} (영입 조건 ${minRep} 이상)` }, { label: '이번 달 영입 대기', after: `${candidatesRef.current.length}명` }]
        });
    }, [cfg, rep, minRep]);

    const interact = useCallback(() => {
        if (pausedRef.current) return;
        const s = nearestCandidate();
        if (s) {
            setSelected(s);
            return;
        }
        const p = playerRef.current;
        if (Math.hypot(p.x - cfg.clerk.at[0] * SCALE, p.y - cfg.clerk.at[1] * SCALE) < REACH) talkToClerk();
    }, [nearestCandidate, talkToClerk, cfg]);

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
                // 출입구 밖으로 내려가면 계약소를 나간다
                if (p.y / SCALE >= cfg.exitY) onCloseRef.current();
            } else {
                p.frame = 1;
            }

            const near = nearestCandidate();
            if (nearbyIdRef.current !== (near?.id || null)) {
                nearbyIdRef.current = near?.id || null;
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

            partyTrailRef.current.update(p.x, p.y, p.dir);
            // 뒤에 있는 사람부터 그려서 앞사람이 위에 오게 한다
            const actors: Array<{ y: number; draw: () => void }> = [
                { y: cfg.clerk.at[1] * SCALE, draw: () => stand(cfg.clerk.at[0] * SCALE, cfg.clerk.at[1] * SCALE, () => drawActor(ctx, clerkUrl, cfg.clerk.at[0] * SCALE, cfg.clerk.at[1] * SCALE, cfg.clerk.dir, 1)) },
                ...candidatesRef.current.map(c => ({ y: c.y, draw: () => stand(c.x, c.y, () => drawActor(ctx, c.url, c.x, c.y, 'down', 1)) })),
                {
                    y: p.y,
                    draw: () => {
                        drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, { dx: -SPRITE / 2, dy: -SPRITE + 4, w: SPRITE, h: SPRITE, shadowDy: -2, nameDy: 6, fallbackFootDy: 0, stand });
                        stand(p.x, p.y, () => drawWithDash(ctx, p.x, p.y, () => drawActor(ctx, playerSprite.url, p.x, p.y, p.dir, p.frame)));
                    }
                }
            ];
            actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());
            if (belt) drawBeltFront(ctx, belt, WORLD_W, [{ x: p.x, y: p.y, ghost: true }, { x: cfg.clerk.at[0] * SCALE, y: cfg.clerk.at[1] * SCALE }, ...candidatesRef.current.map(c => ({ x: c.x, y: c.y }))], SPRITE);

            // 기둥·책상·가구 뒤에 서면 몸이 가려지도록, 마스크가 있는 그림이면 앞 물체를 다시 덮는다
            if (occDef && !belt && bg && bg.complete && bg.naturalWidth > 0) {
                const feet = [{ x: p.x, y: p.y }, { x: cfg.clerk.at[0] * SCALE, y: cfg.clerk.at[1] * SCALE }, ...candidatesRef.current.map(c => ({ x: c.x, y: c.y }))];
                drawSacredDepthOcclusion(ctx, bg, occDef, 1, feet, SPRITE, { x: 0, y: 0, w: WORLD_W, h: WORLD_H });
            }

            // 이름표
            ctx.textAlign = 'center';
            ctx.font = 'bold 11px sans-serif';
            candidatesRef.current.forEach(c => {
                const label = `Lv.${c.member.level} ${c.member.name}`;
                const w = ctx.measureText(label).width + 10;
                const ly = c.y + (c.member.id === nearbyIdRef.current ? -SPRITE - 8 : -SPRITE - 4);
                stand(c.x, c.y, () => {
                    ctx.fillStyle = c.member.id === nearbyIdRef.current ? 'rgba(180, 83, 9, 0.95)' : 'rgba(2, 6, 23, 0.82)';
                    ctx.fillRect(c.x - w / 2, ly - 11, w, 15);
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillText(label, c.x, ly);
                });
            });
            stand(p.x, p.y, () => drawPlayerNameTag(ctx, character.name, p.x, p.y + 6));
            ctx.restore();
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [cfg, playerSprite, clerkUrl, nearestCandidate, canStand, character.name]);

    const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (pausedRef.current) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = mapRect(canvas, e);
        const p = playerRef.current;
        const { wx, gy, up } = beltPick(camRef.current, e.clientX - rect.left, e.clientY - rect.top, WORLD_W);
        const hit = candidatesRef.current.find(c => Math.abs(wx - c.x) < 30 && up(c.y) > -SPRITE - 16 && up(c.y) < 8);
        if (hit) {
            setSelected(hit.member);
            return;
        }
        if (Math.abs(wx - cfg.clerk.at[0] * SCALE) < 30 && up(cfg.clerk.at[1] * SCALE) > -SPRITE - 16 && up(cfg.clerk.at[1] * SCALE) < 8) {
            talkToClerk();
            return;
        }
        if (isCanvasTouchMoveEnabled()) p.target = [wx, gy];
    };

    const recruit = (member: Companion) => {
        const res = recruitRaceMember(character, kind, member);
        if (res.ok === false) {
            setSelected(null);
            if (res.reason === 'level' || res.reason === 'fame') {
                setResult({ type: 'warning', title: res.block.title, message: res.block.message, items: res.block.items });
                return;
            }
            setResult(res.reason === 'rep'
                ? { type: 'warning', title: '영입 불가', message: cfg.denyLine(member.name), items: [{ label: `요구 ${cfg.repLabel}`, after: `${res.required} 이상` }] }
                : { type: 'warning', title: '영입 불가', message: '파티가 가득 찼습니다. 파티 자리를 비운 뒤 다시 찾아오세요.' });
            return;
        }
        setSelected(null);
        onUpdateCharacter(res.character, res.logMsg);
        setResult({ type: 'success', title: cfg.successTitle, message: cfg.successLine(member.name), items: [{ label: '종족', after: member.race }] });
    };

    const stats = selected?.stats as any;
    const canRecruit = rep >= minRep;
    const eligibility = selected ? checkRecruitEligibility(character, selected) : null;

    return (
        <div className="absolute inset-0 z-40 bg-[#0b0a14] overflow-hidden select-none">
            <canvas ref={canvasRef} onClick={handleClick} className="w-full h-full block cursor-pointer" />

            <div className="absolute top-14 sm:top-16 left-3 right-3 z-10 flex flex-wrap items-center gap-2">
                <div className="bg-[#070b16]/90 border border-amber-200/25 rounded-xl px-3.5 py-2 shadow-xl">
                    <div className="text-xs font-black text-white">{cfg.icon} {cfg.title}</div>
                    <div className="text-[10px] text-slate-400">
                        영입 대기 {candidates.length}명 · {cfg.repLabel} {rep}/{minRep}
                        {justArrived && <span className="text-amber-300"> · {cfg.refreshNote}</span>}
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
                    <div className="bg-[#0c1324] border border-amber-200/25 rounded-2xl max-w-sm w-full max-h-full overflow-y-auto p-5 space-y-3 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 min-w-0">
                            {selected.visualUrl && <img src={selected.visualUrl} alt={selected.name} referrerPolicy="no-referrer" className="w-20 h-20 rounded-2xl object-cover border border-white/10 shrink-0" />}
                            <div className="min-w-0">
                                <h3 className="text-base font-black text-white">{selected.name}</h3>
                                <div className="flex gap-1 items-center mt-1 flex-wrap">
                                    <span className="text-[10px] text-amber-400 font-bold bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-800/40">Lv.{selected.level}</span>
                                    <span className="text-[10px] text-slate-200 font-bold bg-white/5 px-1.5 py-0.5 rounded border border-white/10">{selected.classType}</span>
                                    <span className="text-[10px] text-slate-300 bg-white/5 px-1.5 py-0.5 rounded border border-white/10">{selected.race}</span>
                                    {selected.combatStyle && COMBAT_STYLE_CONFIG[selected.combatStyle] && (
                                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${COMBAT_STYLE_CONFIG[selected.combatStyle].bgColor} ${COMBAT_STYLE_CONFIG[selected.combatStyle].borderColor} ${COMBAT_STYLE_CONFIG[selected.combatStyle].color}`}>
                                            {COMBAT_STYLE_CONFIG[selected.combatStyle].label}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                        <p className="text-xs text-slate-400 italic leading-relaxed">"{selected.appearance}"</p>
                        <div className="grid grid-cols-3 gap-1.5 bg-[#070b16] p-2 rounded-xl text-center border border-white/10">
                            {[['힘', stats?.str, 'text-rose-400'], ['지능', stats?.int, 'text-purple-400'], ['지혜', stats?.wis, 'text-blue-400'], ['방어', stats?.def, 'text-emerald-400'], ['민첩', stats?.agi, 'text-yellow-400'], ['제어', stats?.ctrl, 'text-cyan-400']].map(([label, val, color]) => (
                                <div key={label as string} className="flex flex-col">
                                    <span className="text-[9px] text-slate-400 font-bold">{label}</span>
                                    <span className={`text-xs font-bold font-mono ${color}`}>{val ?? '-'}</span>
                                </div>
                            ))}
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-center text-[11px]">
                            <div className="bg-[#070b16] rounded-xl border border-white/10 py-2"><div className="text-slate-400">레벨 (내 Lv.{character.level})</div><div className={`font-bold ${character.level < selected.level ? 'text-rose-400' : 'text-emerald-400'}`}>Lv.{selected.level}</div></div>
                            <div className="bg-[#070b16] rounded-xl border border-white/10 py-2"><div className="text-slate-400">필요 명성 (내 {getPlayerFame(character).toLocaleString()})</div><div className={`font-bold ${getPlayerFame(character) < getRecruitRequiredFame(selected) ? 'text-rose-400' : 'text-emerald-400'}`}>{getRecruitRequiredFame(selected).toLocaleString()}</div></div>
                        </div>
                        <div className="flex gap-2">
                            <button onClick={() => setSelected(null)} className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-[#16203a] text-slate-300 border border-amber-200/15">닫기</button>
                            <button
                                onClick={() => recruit(selected)}
                                className={`flex-1 py-2.5 rounded-xl text-xs font-black active:scale-95 transition-all ${canRecruit ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-[#16203a] text-slate-500 border border-amber-200/15'}`}
                            >
                                {!canRecruit ? `${cfg.repLabel} ${minRep} 필요` : eligibility ? (eligibility.reason === 'level' ? '레벨 부족' : '명성 부족') : cfg.offerLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {result && <ActionResultModal data={result} onClose={() => setResult(null)} />}
        </div>
    );
};

export default RaceContractHallCanvas;
