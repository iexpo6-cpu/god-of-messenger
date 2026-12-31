import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Dumbbell, Heart, Sparkles, TrendingUp, Users, X } from 'lucide-react';
import { Character, SimpleStudent, Stats } from '../types';
import { ResultData } from './ActionResultModal';
import {
    DIRECTION_ROW_MAP,
    drawFallbackChibiSprite,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    SpriteDirection,
} from '../services/rpgSpriteManifest';

interface SchoolTrainingVisualModalProps {
    character: Character;
    partner?: SimpleStudent | null;
    rejectedPartner?: SimpleStudent | null;
    statKey: keyof Stats;
    result: ResultData;
    onClose: () => void;
}

type TrainingCategory = 'sword' | 'body' | 'magic';

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    size: number;
    color: string;
    kind: 'spark' | 'sweat' | 'dust' | 'mana';
}

const STAT_LABEL_MAP: Record<string, string> = {
    str: '힘 (STR) · 검술/무예',
    agi: '민첩 (AGI) · 쾌속/보법',
    def: '체력 (DEF) · 체술/방어',
    maxHp: '생명력 (HP) · 기초 단련',
    int: '지력 (INT) · 마법/술식',
    wis: '지혜 (WIS) · 명상/정신',
    ctrl: '제어 (CTRL) · 마력 제어',
    maxMp: '마력 (MP) · 마력 증폭',
};

const getTrainingCategory = (statKey: keyof Stats): TrainingCategory => {
    if (statKey === 'int' || statKey === 'wis' || statKey === 'ctrl' || statKey === 'maxMp') {
        return 'magic';
    }
    if (statKey === 'def' || statKey === 'maxHp') {
        return 'body';
    }
    return 'sword';
};

const drawCharacterSprite = (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement | null,
    x: number,
    y: number,
    dir: SpriteDirection,
    walkFrame: number,
    fallbackRegion: ReturnType<typeof resolveEntityRpgSprite>['regionKey'],
    fallbackGender: ReturnType<typeof resolveEntityRpgSprite>['genderKey'],
    scale = 1.35
) => {
    // 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 18 * scale, 6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const drawW = Math.round(48 * scale);
    const drawH = Math.round(48 * scale);
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const cols = 3;
        const rows = 4;
        const fw = img.naturalWidth / cols;
        const fh = img.naturalHeight / rows;
        const row = DIRECTION_ROW_MAP[dir] ?? 0;
        const col = Math.abs(walkFrame) % cols;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
            img,
            col * fw,
            row * fh,
            fw,
            fh,
            Math.round(x - drawW / 2),
            Math.round(y - drawH + 8),
            drawW,
            drawH
        );
        ctx.restore();
    } else {
        drawFallbackChibiSprite(ctx, x, y + 4, drawW, dir, Math.abs(walkFrame) % 3, fallbackRegion, fallbackGender);
    }
};

const drawNameTag = (ctx: CanvasRenderingContext2D, x: number, y: number, label: string, accent: string, bg: string) => {
    ctx.save();
    ctx.font = 'bold 11px sans-serif';
    const tw = ctx.measureText(label).width;
    const boxW = tw + 16;
    const boxH = 20;
    const bx = Math.round(x - boxW / 2);
    const by = Math.round(y);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 6);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, by + boxH / 2 + 0.5);
    ctx.restore();
};

const trainingBgCache: Record<string, HTMLImageElement> = {};
const getTrainingBgImage = (category: 'sword' | 'body' | 'magic'): HTMLImageElement | null => {
    const base = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/');
    const url = `${base}assets/visuals/school_events/school_training_${category}.jpg`;
    if (!trainingBgCache[url]) {
        const img = new Image();
        img.src = url;
        trainingBgCache[url] = img;
    }
    const cached = trainingBgCache[url];
    return cached && cached.complete && cached.naturalWidth > 0 ? cached : null;
};

const drawTrainingGroundBackground = (ctx: CanvasRenderingContext2D, w: number, h: number, category: 'sword' | 'body' | 'magic') => {
    const bgImg = getTrainingBgImage(category);
    if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, w, h);
        const shade = ctx.createLinearGradient(0, h * 0.55, 0, h);
        shade.addColorStop(0, 'rgba(0,0,0,0)');
        shade.addColorStop(1, 'rgba(15,23,42,0.45)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, h * 0.55, w, h * 0.45);
        return;
    }
    // 1. 하늘 및 연무장 담장 (폴백)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 96);
    skyGrad.addColorStop(0, '#1e293b');
    skyGrad.addColorStop(1, '#334155');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, 96);

    // 먼 산/지붕 실루엣
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, 80);
    ctx.lineTo(120, 48);
    ctx.lineTo(250, 74);
    ctx.lineTo(410, 42);
    ctx.lineTo(560, 68);
    ctx.lineTo(w, 50);
    ctx.lineTo(w, 96);
    ctx.lineTo(0, 96);
    ctx.closePath();
    ctx.fill();

    // 연무장 목조 울타리/담장
    ctx.fillStyle = '#472d1b';
    ctx.fillRect(0, 82, w, 24);
    ctx.fillStyle = '#6b4226';
    for (let x = 18; x < w; x += 68) {
        ctx.fillRect(x, 66, 10, 42);
    }
    ctx.fillStyle = '#855331';
    ctx.fillRect(0, 74, w, 5);
    ctx.fillRect(0, 92, w, 4);

    // 2. 원목 바닥 데크 (상단/하단 테두리)
    ctx.fillStyle = '#6d4427';
    ctx.fillRect(0, 106, w, h - 106);
    ctx.strokeStyle = 'rgba(40, 22, 10, 0.45)';
    ctx.lineWidth = 1;
    for (let py = 116; py < h; py += 16) {
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
        ctx.stroke();
    }

    // 3. 중앙 모래 연무장 바닥
    const sandX = 36;
    const sandY = 122;
    const sandW = w - 72;
    const sandH = h - 144;
    const sandGrad = ctx.createLinearGradient(0, sandY, 0, sandY + sandH);
    sandGrad.addColorStop(0, '#c8a165');
    sandGrad.addColorStop(0.5, '#b88e52');
    sandGrad.addColorStop(1, '#a47b42');
    ctx.fillStyle = sandGrad;
    ctx.beginPath();
    ctx.roundRect(sandX, sandY, sandW, sandH, 12);
    ctx.fill();
    ctx.strokeStyle = '#4a2c17';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 원형 결투/수련 원
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 245, 220, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(w / 2, sandY + sandH * 0.56, 175, 58, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 모래 텍스처 점 (고정 시드 느낌)
    ctx.fillStyle = 'rgba(92, 62, 28, 0.25)';
    for (let i = 0; i < 48; i++) {
        const sx = sandX + 18 + ((i * 97) % (sandW - 36));
        const sy = sandY + 14 + ((i * 53) % (sandH - 28));
        ctx.fillRect(sx, sy, 3, 2);
    }

    // 4. 무기 거치대 (좌측 & 우측)
    const drawWeaponRack = (rx: number, ry: number) => {
        ctx.save();
        // 받침대
        ctx.fillStyle = '#4a2c17';
        ctx.fillRect(rx, ry, 46, 6);
        ctx.fillRect(rx + 6, ry - 38, 5, 42);
        ctx.fillRect(rx + 35, ry - 38, 5, 42);
        ctx.fillStyle = '#6b4226';
        ctx.fillRect(rx + 4, ry - 30, 38, 5);
        // 꽂힌 무기들 (목검, 창, 지팡이)
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(rx + 14, ry - 2);
        ctx.lineTo(rx + 14, ry - 44);
        ctx.moveTo(rx + 23, ry - 2);
        ctx.lineTo(rx + 23, ry - 48);
        ctx.stroke();
        ctx.strokeStyle = '#d97706';
        ctx.beginPath();
        ctx.moveTo(rx + 32, ry - 2);
        ctx.lineTo(rx + 32, ry - 42);
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(rx + 32, ry - 44, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    };

    drawWeaponRack(54, 150);
    drawWeaponRack(w - 102, 150);
};

const drawTrainingDummyAndTarget = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    wobbleRad: number,
    hitFlash: number
) => {
    ctx.save();
    // 그림자
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 받침대 고정부
    ctx.fillStyle = '#4a2c17';
    ctx.fillRect(x - 14, y, 28, 6);

    ctx.translate(x, y);
    ctx.rotate(wobbleRad);

    // 기둥
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(-4, -56, 8, 56);
    // 가로 팔
    ctx.fillRect(-20, -40, 40, 6);
    // 짚단 몸통
    ctx.fillStyle = hitFlash > 0 ? '#fde68a' : '#d6b36a';
    ctx.beginPath();
    ctx.roundRect(-12, -46, 24, 28, 6);
    ctx.fill();
    ctx.strokeStyle = '#855331';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 머리
    ctx.beginPath();
    ctx.arc(0, -56, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 표적 과녁 문양
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -32, 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    // 옆 과녁 스탠드
    ctx.save();
    const tx = x + 46;
    const ty = y - 16;
    ctx.strokeStyle = '#5c351d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx - 10, ty + 18);
    ctx.lineTo(tx, ty - 14);
    ctx.lineTo(tx + 10, ty + 18);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(tx, ty - 12, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tx, ty - 12, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(tx, ty - 12, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
};

export const SchoolTrainingVisualModal: React.FC<SchoolTrainingVisualModalProps> = ({
    character,
    partner,
    rejectedPartner,
    statKey,
    result,
    onClose,
}) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [, setSpriteTick] = useState(0);
    const category = useMemo(() => getTrainingCategory(statKey), [statKey]);

    const region = character.currentLocation?.region;
    const nation = character.currentLocation?.nation;

    const playerSprite = useMemo(
        () => resolveEntityRpgSprite(character, region, nation),
        [character, region, nation]
    );

    const partnerSprite = useMemo(
        () => (partner ? resolveEntityRpgSprite(partner as any, region, nation) : null),
        [partner, region, nation]
    );

    useEffect(() => {
        let active = true;
        const urls = [playerSprite.url, partnerSprite?.url].filter(Boolean) as string[];
        urls.forEach(url => {
            if (!getCachedRpgSpriteImage(url)) {
                void loadRpgSpriteImage(url).then(() => {
                    if (active) setSpriteTick(t => t + 1);
                });
            }
        });
        return () => {
            active = false;
        };
    }, [playerSprite.url, partnerSprite?.url]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let rafId = 0;
        let lastTime = performance.now();
        let elapsed = 0;
        let lastStrikeIndex = -1;
        const particles: Particle[] = [];

        const spawnBurst = (x: number, y: number, kind: Particle['kind'], count: number) => {
            for (let i = 0; i < count; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = kind === 'sweat' ? 28 + Math.random() * 24 : 45 + Math.random() * 85;
                particles.push({
                    x,
                    y,
                    vx: Math.cos(angle) * speed,
                    vy: kind === 'sweat' ? -45 - Math.random() * 30 : Math.sin(angle) * speed - 20,
                    life: 0,
                    maxLife: kind === 'sweat' ? 0.75 : 0.45 + Math.random() * 0.25,
                    size: kind === 'spark' ? 2.5 + Math.random() * 2.5 : kind === 'mana' ? 3 + Math.random() * 3 : 2.5,
                    color:
                        kind === 'sweat'
                            ? '#38bdf8'
                            : kind === 'mana'
                              ? '#a855f7'
                              : kind === 'dust'
                                ? '#e7d3ad'
                                : '#fbbf24',
                    kind,
                });
            }
        };

        const render = (now: number) => {
            const dt = Math.min(0.05, (now - lastTime) / 1000);
            lastTime = now;
            elapsed += dt;

            const W = canvas.width;
            const H = canvas.height;
            ctx.clearRect(0, 0, W, H);

            // 1. 배경
            drawTrainingGroundBackground(ctx, W, H, category);

            // 훈련 사이클 (1.35초 주기)
            const cycleDur = 1.35;
            const cycleIdx = Math.floor(elapsed / cycleDur);
            const phase = (elapsed % cycleDur) / cycleDur;
            const strikeWindow = phase > 0.32 && phase < 0.56;
            const strikePulse = strikeWindow ? Math.sin(((phase - 0.32) / 0.24) * Math.PI) : 0;

            const baseY = 224;
            const playerHomeX = partner ? W * 0.34 : W * 0.36;
            const targetHomeX = partner ? W * 0.66 : W * 0.63;

            const playerDash = category === 'magic' ? 0 : strikePulse * (partner ? 34 : 44);
            const partnerDash = partner && category !== 'magic' ? -strikePulse * 34 : 0;
            const playerHop = category === 'body' ? -Math.abs(Math.sin(elapsed * 7)) * 6 : 0;
            const partnerHop = partner && category === 'body' ? -Math.abs(Math.cos(elapsed * 7)) * 6 : 0;

            const px = playerHomeX + playerDash;
            const py = baseY + playerHop;
            const tx = targetHomeX + partnerDash;
            const ty = baseY + partnerHop;

            // 타격 시점 파티클 발생
            if (phase >= 0.38 && lastStrikeIndex !== cycleIdx) {
                lastStrikeIndex = cycleIdx;
                const midX = (px + tx) / 2 + (partner ? 0 : 12);
                const midY = baseY - 26;
                if (category === 'magic') {
                    spawnBurst(tx, baseY - 28, 'mana', 14);
                    spawnBurst(px + 22, baseY - 30, 'mana', 6);
                } else {
                    spawnBurst(midX, midY, 'spark', 12);
                    spawnBurst(midX, baseY + 2, 'dust', 6);
                }
                spawnBurst(px - 10, py - 46, 'sweat', 2);
                if (partner) {
                    spawnBurst(tx + 10, ty - 46, 'sweat', 2);
                }
            }

            // 마법진 바닥 이펙트
            if (category === 'magic') {
                ctx.save();
                ctx.translate(px, baseY + 2);
                ctx.rotate(elapsed * 1.4);
                ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(0, 0, 34, 12, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();

                if (partner) {
                    ctx.save();
                    ctx.translate(tx, baseY + 2);
                    ctx.rotate(-elapsed * 1.4);
                    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.ellipse(0, 0, 34, 12, 0, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                }
            }

            // 2. 개인 훈련 시 허수아비/표적 OR 합동 훈련 시 파트너
            const pImg = getCachedRpgSpriteImage(playerSprite.url);
            const walkFrame = Math.floor(elapsed * 6) % 3;

            if (partner && partnerSprite) {
                const partnerImg = getCachedRpgSpriteImage(partnerSprite.url);
                drawCharacterSprite(
                    ctx,
                    pImg,
                    px,
                    py,
                    'right',
                    walkFrame,
                    playerSprite.regionKey,
                    playerSprite.genderKey
                );
                drawCharacterSprite(
                    ctx,
                    partnerImg,
                    tx,
                    ty,
                    'left',
                    (walkFrame + 1) % 3,
                    partnerSprite.regionKey,
                    partnerSprite.genderKey
                );
                drawNameTag(ctx, px, py + 14, character.name, '#fbbf24', 'rgba(15, 23, 42, 0.85)');
                drawNameTag(ctx, tx, ty + 14, partner.name, '#818cf8', 'rgba(15, 23, 42, 0.85)');
            } else {
                const wobble = strikeWindow ? Math.sin(elapsed * 32) * 0.16 * strikePulse : 0;
                drawTrainingDummyAndTarget(ctx, targetHomeX, baseY, wobble, strikeWindow ? 1 : 0);
                drawCharacterSprite(
                    ctx,
                    pImg,
                    px,
                    py,
                    'right',
                    walkFrame,
                    playerSprite.regionKey,
                    playerSprite.genderKey
                );
                drawNameTag(ctx, px, py + 14, character.name, '#fbbf24', 'rgba(15, 23, 42, 0.85)');
                drawNameTag(ctx, targetHomeX, baseY + 14, '훈련용 허수아비', '#94a3b8', 'rgba(15, 23, 42, 0.78)');
            }

            // 3. 훈련 동작 VFX (검기 / 충격파 / 마법 투사체)
            if (strikeWindow) {
                const midX = (px + tx) / 2 + (partner ? 0 : 12);
                const midY = baseY - 26;
                if (category === 'sword') {
                    ctx.save();
                    ctx.strokeStyle = `rgba(253, 224, 71, ${0.85 * strikePulse})`;
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.arc(midX, midY, 26, -Math.PI * 0.65, Math.PI * 0.35);
                    ctx.stroke();
                    if (partner) {
                        ctx.strokeStyle = `rgba(129, 140, 248, ${0.8 * strikePulse})`;
                        ctx.beginPath();
                        ctx.arc(midX, midY, 22, Math.PI * 0.65, Math.PI * 1.65);
                        ctx.stroke();
                    }
                    ctx.restore();
                } else if (category === 'body') {
                    ctx.save();
                    ctx.strokeStyle = `rgba(52, 211, 153, ${0.8 * strikePulse})`;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(midX, midY, 12 + (1 - strikePulse) * 26, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                } else {
                    const orbT = Math.min(1, Math.max(0, (phase - 0.32) / 0.24));
                    const orbX = px + (tx - px) * orbT;
                    const orbY = baseY - 28 - Math.sin(orbT * Math.PI) * 18;
                    ctx.save();
                    ctx.fillStyle = '#c084fc';
                    ctx.shadowColor = '#a855f7';
                    ctx.shadowBlur = 14;
                    ctx.beginPath();
                    ctx.arc(orbX, orbY, 7, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }
            }

            // 4. 기합 / 대사 말풍선
            const shoutList = partner
                ? ['호흡이 맞는다!', '좋아, 한 번 더!', '하압!']
                : category === 'magic'
                  ? ['정신 집중…!', '마력 순환!', '술식 전개!']
                  : ['하압!', '이얍!', '한계 돌파!'];
            const shout = shoutList[cycleIdx % shoutList.length];
            if (phase > 0.22 && phase < 0.72) {
                ctx.save();
                ctx.font = 'bold 11px sans-serif';
                const sw = ctx.measureText(shout).width + 14;
                const bx = px - sw / 2;
                const by = py - 78;
                ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
                ctx.beginPath();
                ctx.roundRect(bx, by, sw, 20, 8);
                ctx.fill();
                ctx.fillStyle = '#0f172a';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(shout, px, by + 10);
                ctx.restore();
            }

            // 5. 파티클 업데이트 및 렌더
            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                p.life += dt;
                if (p.life >= p.maxLife) {
                    particles.splice(i, 1);
                    continue;
                }
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                if (p.kind === 'sweat') {
                    p.vy += 120 * dt;
                }
                const alpha = 1 - p.life / p.maxLife;
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            rafId = requestAnimationFrame(render);
        };

        rafId = requestAnimationFrame(render);
        return () => cancelAnimationFrame(rafId);
    }, [character.name, partner, playerSprite, partnerSprite, category]);

    const isBonus = result.type === 'levelup';
    const isRejected = Boolean(rejectedPartner);

    return (
        <div className="game-overlay fixed inset-0 z-[110] flex items-center justify-center bg-black/90 p-2 sm:p-4 animate-in fade-in">
            <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6]   rounded-2xl sm:rounded-3xl max-w-3xl w-full  overflow-hidden flex flex-col max-h-[92vh]">
                {/* 상단 헤더 */}
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] px-4 sm:px-6 py-3 sm:py-4       flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-2 rounded-xl bg-amber-100 border border-amber-400 text-amber-700 shrink-0">
                            {partner ? <Users size={20} /> : <Dumbbell size={20} />}
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-400">
                                    {partner ? '합동 훈련' : isRejected ? '개인 훈련 전환' : '개인 훈련'}
                                </span>
                                <span className="text-[11px] text-white [text-shadow:0_1px_0_#173a66] truncate">
                                    {STAT_LABEL_MAP[String(statKey)] || String(statKey).toUpperCase()}
                                </span>
                            </div>
                            <h3 className="text-sm sm:text-lg font-bold text-white [text-shadow:0_1px_0_#173a66] truncate mt-0.5 flex items-center gap-1.5">
                                {isBonus ? (
                                    <Sparkles size={16} className="text-amber-700 shrink-0" />
                                ) : isRejected ? (
                                    <AlertTriangle size={16} className="text-yellow-700 shrink-0" />
                                ) : (
                                    <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
                                )}
                                <span className="truncate">{result.title}</span>
                            </h3>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer"
                        aria-label="닫기"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* 연무장 시각화 캔버스 */}
                <div className="p-3 sm:p-5 pb-2 bg-[#eef1f6]">
                    <div className="relative rounded-xl overflow-hidden border border-amber-400 shadow-inner bg-[#e3e8ef]">
                        <canvas
                            ref={canvasRef}
                            width={680}
                            height={280}
                            className="w-full h-auto block"
                        />
                        <div className="absolute top-2.5 left-3 px-2.5 py-1 rounded-lg bg-[#eef1f6] backdrop-blur-sm border border-[#c3cdda] text-[11px] font-bold text-amber-700 flex items-center gap-1.5">
                            <span>⚔️ 실전 연무장</span>
                            {partner && (
                                <span className="text-indigo-700 flex items-center gap-1">
                                    · <Heart size={11} className="fill-rose-400 text-rose-700" /> {partner.name}
                                </span>
                            )}
                        </div>
                        {isBonus && (
                            <div className="absolute top-2.5 right-3 px-2.5 py-1 rounded-lg bg-amber-100 backdrop-blur-sm border border-amber-400 text-[11px] font-bold text-amber-700 flex items-center gap-1">
                                <Sparkles size={12} /> 깨달음 보너스!
                            </div>
                        )}
                    </div>
                </div>

                {/* 훈련 결과 요약 & 로그 */}
                <div className="px-4 sm:px-6 py-3 sm:py-4 space-y-3 overflow-y-auto custom-scrollbar flex-1">
                    <div className="p-3 sm:p-3.5 rounded-xl bg-[#eef1f6] border border-[#c3cdda] text-xs sm:text-sm text-[#2b3648] whitespace-pre-line leading-relaxed">
                        {result.message}
                    </div>

                    {result.items && result.items.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {result.items.map((item, idx) => (
                                <div
                                    key={idx}
                                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#e3e8ef] border border-[#c3cdda] text-xs"
                                >
                                    <span className="text-[#5b6a82] font-medium flex items-center gap-1.5">
                                        <TrendingUp size={13} className="text-amber-700 shrink-0" />
                                        {item.label}
                                    </span>
                                    <span className="font-bold text-emerald-700">{item.after}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* 확인 버튼 */}
                <div className="px-4 sm:px-6 py-3 bg-[#e3e8ef] border-t border-[#c3cdda] flex justify-end">
                    <button
                        onClick={onClose}
                        className="w-full sm:w-auto px-8 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white font-bold text-sm shadow-lg active:scale-95 transition-all"
                    >
                        확인
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SchoolTrainingVisualModal;
