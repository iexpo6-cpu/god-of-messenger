/**
 * 실시간 횡스크롤 전투(시험판) 화면과 조작.
 * 이동: 좌우 방향키/AD, D패드 · 점프 위/W/K/Shift (아래+점프: 발판 내려가기) · 평타 J(Z) · 회피 Space
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { UnifiedCanvasDpad } from '../UnifiedCanvasDpad';
import { effectsOf, phaseTitle, surfaceColor, type Effect } from '../../services/actionRules';
import { cleared, costOf, GROUND, PLATFORMS, ROOM_WIDTH, step, surfaceBelow, tag, type Fighter, type SkillId, type Sound, type World } from '../../services/actionCombat';
import { getMonsterArt, monsterFrameOf, monsterSheetUrl, MONSTER_SHEET_FRAMES } from '../../services/monsterSheets';
import { applyBossMotion, bossFormSheetOf, bossFrame, bossSheetOf, preloadBossSheet } from '../../services/bossSheets';
import { poseFrameOf, type AttackMotion } from '../../services/unitMotion';
import { getCachedRpgSpriteImage, loadRpgSpriteImage } from '../../services/rpgSpriteManifest';
import { BOND_IDS, BOND_START } from '../../services/actionExtras';
import { getStageArt } from '../../utils/stageCanvasKit';
import { playBattleSfx } from '../../services/battleSfx';
import { isUploadedSprite, attachMeleeFx, drawHandWeapon, drawRestWeapon, restHandOf, drawWeaponFx, heldMotionOf, loadWeaponFx, type WeaponFx } from '../../services/weaponFxService';
import { getLpcActionPose, lpcAttackHasWeapon, lpcHasWeapon } from '../../services/lpcCompositeService';
import { Maximize2 } from 'lucide-react';
import { formatCompactKorean } from '../../utils/dateFormat';
import { formatKeyDisplay, loadCombatKeybinds } from '../../services/combatKeybindService';
import { getItemImage, getSkillIconComponent } from '../../services/rpgIconService';
import { getRegisteredSkillImage } from '../../services/visualManager';
import { CombatVFXOverlay, type CombatVFXData } from '../CombatVFX';
import { castSkillFx, drawSkillFx, newSkillFx, preloadFighterFx, type SkillFxState } from './skillFx';
import { handOf } from '../../services/handAnchor';
import { armedArtOf, drawArmed } from '../../services/armedSprites';

const VIEW_H = 900;
/** 세로 좌표의 기준선. 바닥은 여기서 GROUND 만큼 아래 */
const FLOOR_TOP = 576;
const KEYS: Record<string, SkillId> = { KeyJ: 'attack', KeyZ: 'attack', Space: 'dodge', KeyK: 'jump', ShiftLeft: 'jump', ShiftRight: 'jump' };
/** 평타 키를 이만큼 누르고 있으면 그때부터 연타 */
const HOLD_REPEAT = 280;
const SLOTS = Array.from({ length: 10 }, (_, i) => `s${i + 1}` as SkillId);

/** 눌린 키가 게임에서 정한 퀵슬롯 몇 번인지. 숫자 키는 따로 정하지 않았으면 그 번호의 칸 */
const slotOfKey = (e: KeyboardEvent, binds: string[]) => {
    const names = [e.key.toLowerCase(), e.code.replace(/^(Key|Digit|Numpad)/, '').toLowerCase()];
    const bound = binds.findIndex(k => names.includes(k.toLowerCase()));
    if (bound >= 0) return SLOTS[bound];
    const digit = e.code.match(/^(?:Digit|Numpad)(\d)$/)?.[1];
    return digit === undefined ? undefined : SLOTS[(Number(digit) + 9) % 10];
};
const MOVES: Record<string, [number, number]> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };

const statusAtlas = `${((import.meta as any).env?.BASE_URL || '/').replace(/\/?$/, '/')}assets/visuals/status_icons.webp`;
const stageFile = (name: string) => `${((import.meta as any).env?.BASE_URL || '/').replace(/\/?$/, '/')}assets/visuals/action/${name}`;

/**
 * 판정은 짧게 두고 보이는 동작만 길게 끈다. 동작이 0.2초에 끝나면 무기가 번쩍했다 사라진다.
 * 내려치는 칸이 타격 순간에 오도록 시작 시각을 맞춘다.
 */
const SWING_MS = 420;
const STRIKE_AT = 0.33;
const swings = new WeakMap<Fighter, number>();

const motionOf = (f: Fighter, now: number): AttackMotion | undefined => {
    const a = f.act;
    if (a?.kind === 'dodge') return undefined;
    if (f.team === 'ally') {
        if (a && (a.kind === 'attack' || a.kind === 'skill')) swings.set(f, a.hitAt ?? a.start + 80);
        const hit = swings.get(f);
        if (hit === undefined) return undefined;
        const start = Math.min(now, hit - SWING_MS * STRIKE_AT);
        // 걷거나 뛰어오르면 남은 동작은 접는다
        if (now - start >= SWING_MS || (!a && (f.walking || f.air))) { if (!a) swings.delete(f); return undefined; }
        return { start, angle: f.face > 0 ? 0 : Math.PI, ranged: false, ms: SWING_MS };
    }
    if (!a) return undefined;
    // 예고 중에는 공격 첫 칸에서 버티다가 때리는 순간 넘어간다
    if (a.kind === 'windup') {
        if (!a.hitAt || now < a.hitAt) return { start: now - 1, angle: f.face > 0 ? 0 : Math.PI, ranged: false, ms: 1000 };
        return { start: a.hitAt - 120, angle: f.face > 0 ? 0 : Math.PI, ranged: false, ms: 420 };
    }
    return { start: a.start, angle: f.face > 0 ? 0 : Math.PI, ranged: false, ms: a.until - a.start };
};

const drawFighter = (ctx: CanvasRenderingContext2D, f: Fighter, now: number, effects: WeaponFx[]) => {
    const x = f.x;
    const foot = FLOOR_TOP + f.y;
    const dead = f.hp <= 0;
    const fade = dead ? 1 - Math.min(1, (now - (f.diedAt || now)) / 700) : 1;
    if (fade <= 0) return;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    const under = surfaceBelow(x, f.z);
    const shade = 1 / (1 + (f.z - under) / 140);
    ctx.ellipse(x, foot - under, f.size * 0.24 * shade, f.size * 0.07 * shade, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(x, foot - f.z);
    // 달릴 때는 앞으로 기운다. 떠오른 적은 뒤로 젖혀진다
    if (f.running) ctx.rotate(0.1 * f.face);
    if (f.launched) { ctx.translate(0, -f.size * 0.4); ctx.rotate(-f.face * Math.min(1.2, (f.z - under) / 110)); ctx.translate(0, f.size * 0.4); }
    if (f.act?.kind === 'windup' && f.act.hitAt && now < f.act.hitAt) ctx.translate(Math.sin(now / 22) * 3, 0);
    if (f.act?.skill === 'dodge') ctx.globalAlpha = 0.55;
    else if (f.team === 'ally' && now < f.invulnUntil && f.hurtAt && now - f.hurtAt < 450) ctx.globalAlpha = Math.floor(now / 70) % 2 ? 0.45 : 1;
    const hurt = f.hurtAt !== undefined && now - f.hurtAt < 300 ? { start: f.hurtAt, angle: f.face > 0 ? 0 : Math.PI } : undefined;
    const motion = motionOf(f, now);
    const attack = motion && f.weapon ? { ...motion, weapon: f.weapon, style: heldMotionOf(f.weapon) } : motion;
    /** 동작 칸의 손에 쥐여 줄 무기 (좌우 뒤집기를 푼 뒤에 그린다) */
    let held: (() => void) | undefined;
    if (hurt && now - f.hurtAt! < 90) ctx.filter = 'brightness(2.4)';

    if (f.team === 'enemy') {
        const size = f.size;
        const faceLeft = f.face < 0;
        const walk = f.walking ? { dx: f.face } : undefined;
        const sheet = f.role === 'boss' ? bossFormSheetOf(f.visualUrl, f.phase) || bossSheetOf(f.visualUrl) : undefined;
        const bossState = { now, faceLeft, walk, attack, hurt, drawn: size, dying: dead ? 1 - fade : -1 };
        const boss = sheet ? bossFrame(sheet, bossState) : null;
        if (boss) {
            const fw = boss.art.width / boss.frames;
            if (sheet!.mythic) applyBossMotion(ctx, 0, 0, bossState);
            if (boss.flip) ctx.scale(-1, 1);
            if (boss.ghost) {
                const alpha = ctx.globalAlpha;
                ctx.globalAlpha = alpha * boss.ghost.alpha;
                ctx.drawImage(boss.art, boss.ghost.frame * fw, 0, fw, boss.art.height, -size / 2, -size * 0.95, size, size);
                ctx.globalAlpha = alpha;
            }
            ctx.drawImage(boss.art, boss.frame * fw, 0, fw, boss.art.height, -size / 2, -size * 0.95, size, size);
        } else {
            const url = monsterSheetUrl(f.visualUrl);
            const art = url ? getMonsterArt(url, size) : null;
            if (art) {
                const pose = monsterFrameOf(now, attack, hurt, walk, faceLeft);
                const fw = art.width / MONSTER_SHEET_FRAMES;
                if (pose ? pose.flip : faceLeft) ctx.scale(-1, 1);
                ctx.drawImage(art, (pose?.frame ?? 0) * fw, 0, fw, art.height, -size / 2, -size * 0.95, size, size);
            }
        }
    } else {
        const size = f.size;
        const sheet = f.spriteUrl ? getCachedRpgSpriteImage(f.spriteUrl) : null;
        const pose = dead ? null : poseFrameOf(f.spriteUrl, now, attack, hurt ? { start: hurt.start, angle: f.face > 0 ? Math.PI : 0 } : undefined, getLpcActionPose(f.spriteUrl));
        const art = pose ? getStageArt(pose.url) : null;
        const armed = dead ? null : armedArtOf(f.spriteUrl, f.weapon, f.weaponArt);
        if (armed) {
            // 무기까지 그려 둔 인물: 덧그리지 않는다. 띠는 발이 원점 기준
            const a = attack ? (now - attack.start) / (attack.ms || 420) : -1;
            const state = a >= 0 && a < 1 ? { kind: 'attack' as const, progress: a }
                : f.walking ? { kind: 'walk' as const, step: Math.floor(now / (f.running ? 75 : 120)) }
                    : { kind: 'idle' as const };
            drawArmed(ctx, armed, state, 0, -size * 0.92, size, f.face < 0);
        } else if (pose && art) {
            const pw = art.width / pose.count;
            // 띠는 오른쪽을 보는 그림
            if (f.face < 0) ctx.scale(-1, 1);
            ctx.drawImage(art, pose.frame * pw, 0, pw, art.height, -size, -size * 0.92, size * 2, size);
            const hand = f.weapon && !isUploadedSprite(f.spriteUrl) && !lpcAttackHasWeapon(f.spriteUrl) && attack && pose.step !== undefined ? handOf(art, pose.url, pose.frame, pose.count, pose.step, pose.kind) : null;
            if (hand) {
                const at = { x: x + f.face * (hand.x - 0.5) * size * 2, y: foot - f.z - size * 0.92 + hand.y * size };
                held = () => {
                    const tip = drawHandWeapon(ctx, { kind: f.weapon!, grade: f.weaponGrade || 3, art: f.weaponArt, start: attack!.start, angle: attack!.angle }, at, f.face < 0, pose.progress!, now);
                    // 근접 효과는 손에 든 무기를 따라간다
                    if (tip) effects.forEach(e => { if (e.owner === f.id && e.flight === 0) attachMeleeFx(e, at, tip, now); });
                };
            }
        } else if (sheet) {
            const fw = sheet.width / 3;
            const fh = sheet.height / 4;
            const column = f.walking ? [0, 1, 2, 1][Math.floor(now / (f.running ? 75 : 120)) % 4] : 1;
            ctx.drawImage(sheet, column * fw, (f.face < 0 ? 1 : 2) * fh, fw, fh, -size / 2, -size * 0.92, size, size);
            const kind = f.weapon;
            if (kind && !dead && !isUploadedSprite(f.spriteUrl) && !lpcHasWeapon(f.spriteUrl)) held = () => drawRestWeapon(ctx, kind, f.weaponGrade || 3, f.weaponArt, restHandOf(x - size / 2, foot - f.z - size * 0.92, size, f.face < 0), size, f.face < 0, now);
        }
    }
    ctx.restore();
    held?.();
};

/** 값 (비율%) — 턴제 전투의 체력 표기와 같다 */
const gauge = (v: number, max: number) => `${formatCompactKorean(Math.max(0, Math.ceil(v)))} (${Math.max(0, Math.min(100, Math.ceil(v / Math.max(1, max) * 100)))}%)`;

/** 머리 위 이름·HP 바, 아군은 MP 바까지. k 는 작은 화면에서 글자를 키우는 배율 */
const drawPlate = (ctx: CanvasRenderingContext2D, f: Fighter, k: number, placed: { x: number; top: number; bottom: number }[]) => {
    const ally = f.team === 'ally';
    const w = 76;
    const h = ally ? 20 : 11;
    const bar = (y: number, height: number, rate: number, color: string, text: string, size: number) => {
        ctx.fillStyle = 'rgba(15,23,42,0.92)';
        ctx.fillRect(-w / 2, y, w, height);
        ctx.fillStyle = color;
        ctx.fillRect(-w / 2, y, w * Math.max(0, Math.min(1, rate)), height);
        ctx.font = `bold ${size}px sans-serif`;
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = 'rgba(2,6,23,0.9)';
        ctx.strokeText(text, 0, y + height / 2 + 0.5);
        ctx.fillStyle = '#fff';
        ctx.fillText(text, 0, y + height / 2 + 0.5);
    };
    // 뭉쳐 있으면 이미 놓인 이름표 위로 쌓는다
    let bottom = FLOOR_TOP + f.y - f.z - f.size * (ally ? 0.95 : 0.9) - 6;
    const height = (h + 12) * k;
    for (let hit; (hit = placed.find(o => Math.abs(o.x - f.x) < w * k && bottom > o.top && bottom - height < o.bottom));) bottom = hit.top - 1;
    placed.push({ x: f.x, top: bottom - height, bottom });
    ctx.save();
    ctx.translate(f.x, bottom);
    ctx.scale(k, k);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    bar(-h, 11, f.hp / f.maxHp, ally ? '#16a34a' : '#dc2626', gauge(f.hp, f.maxHp), 9);
    if (f.shield) { ctx.fillStyle = '#38bdf8'; ctx.fillRect(-w / 2, -h - 1, w * Math.min(1, f.shield / f.maxHp * 3), 2.5); }
    // 걸린 상태와 남은 신력 실드
    const notes = [...(f.statuses || []).map(s => ({ text: s.name, color: s.color })), ...(f.element && f.element !== '무속성' && f.maxBreak && !ally ? [{ text: '◆'.repeat(Math.max(0, f.breakGauge ?? f.maxBreak)), color: '#7dd3fc' }] : [])];
    if (notes.length) {
        ctx.font = 'bold 7.5px sans-serif';
        ctx.textAlign = 'left';
        let at = -notes.reduce((sum, n) => sum + ctx.measureText(n.text).width + 3, -3) / 2;
        for (const n of notes) {
            ctx.fillStyle = n.color;
            ctx.fillText(n.text, at, -h - 16);
            at += ctx.measureText(n.text).width + 3;
        }
        ctx.textAlign = 'center';
    }
    if (ally) bar(-h + 12, 8, f.mp / Math.max(1, f.maxMp), '#2563eb', `MP ${formatCompactKorean(Math.floor(f.mp))}`, 7.5);
    ctx.font = 'bold 9px sans-serif';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(2,6,23,0.9)';
    ctx.strokeText(f.name, 0, -h - 6);
    ctx.fillStyle = f.role === 'player' ? '#fde047' : '#f8fafc';
    ctx.fillText(f.name, 0, -h - 6);
    ctx.restore();
};

/** 방 양 끝에서는 주인공이 방향·공격 버튼에 가리지 않게 조금 더 넘어간다 */
const cameraOf = (w: World, width: number) => Math.max(-300, Math.min(ROOM_WIDTH - width + 220, w.fighters.find(f => f.role === 'player')!.x - width * 0.42));

const drawWorld = (ctx: CanvasRenderingContext2D, w: World, width: number, effects: WeaponFx[], skillFx: SkillFxState, plateK: number) => {
    const camera = cameraOf(w, width);
    ctx.clearRect(0, 0, width, VIEW_H);
    ctx.save();
    if (w.shake > 0.5) ctx.translate((Math.random() - 0.5) * w.shake, (Math.random() - 0.5) * w.shake);
    const bg = getStageArt(stageFile('stage_ruins_side.webp'));
    if (bg) {
        // 지면이 그려져 있어 인물과 같이 움직인다. 좌우를 번갈아 뒤집어 이어 붙인다
        const bw = bg.width * VIEW_H / bg.height;
        const offset = camera;
        for (let i = Math.floor(offset / bw); i * bw - offset < width + 20; i++) {
            ctx.save();
            ctx.translate(i * bw - offset, 0);
            if (i % 2) { ctx.translate(bw, 0); ctx.scale(-1, 1); }
            ctx.drawImage(bg, 0, 0, bw + 1, VIEW_H);
            ctx.restore();
        }
    } else {
        ctx.fillStyle = '#1e1b2e';
        ctx.fillRect(0, 0, width, FLOOR_TOP);
        ctx.fillStyle = '#3f3a4d';
        ctx.fillRect(0, FLOOR_TOP, width, VIEW_H - FLOOR_TOP);
    }
    ctx.translate(-camera, 0);

    // 발판
    const ledge = getStageArt(stageFile('ledge_ruins.webp'));
    for (const p of PLATFORMS) {
        const top = FLOOR_TOP + GROUND - p.h;
        if (ledge) ctx.drawImage(ledge, p.x, top - 4, p.w, ledge.height * Math.max(p.w, 360) / ledge.width);
        else { ctx.fillStyle = '#57506b'; ctx.fillRect(p.x, top, p.w, 26); }
    }

    // 남은 지면 (BG3 지면과 같은 색)
    for (const s of w.surfaces) {
        const info = surfaceColor(s);
        ctx.fillStyle = info.fill;
        ctx.strokeStyle = info.edge;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(s.x, FLOOR_TOP + s.y, s.radius, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // 위험 범위 예고: 점점 차오른다
    for (const t of w.fighters.flatMap(f => f.telegraphs || [])) {
        const p = Math.min(1, (w.now - t.start) / t.ms);
        ctx.fillStyle = 'rgba(239,68,68,0.22)';
        ctx.strokeStyle = 'rgba(248,113,113,0.95)';
        ctx.lineWidth = 2;
        if (t.kind === 'circle') {
            ctx.beginPath(); ctx.ellipse(t.x, FLOOR_TOP + t.y - t.z, t.size, t.size / 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(t.x, FLOOR_TOP + t.y - t.z, t.size * p, t.size * p / 4, 0, 0, Math.PI * 2); ctx.fill();
        } else if (t.kind === 'ring') {
            const y = FLOOR_TOP + t.y - t.z;
            ctx.beginPath();
            ctx.ellipse(t.x, y, t.size, t.size / 4, 0, 0, Math.PI * 2);
            ctx.ellipse(t.x, y, t.inner || 0, (t.inner || 0) / 4, 0, Math.PI * 2, 0, true);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath(); ctx.ellipse(t.x, y, t.size * p, t.size * p / 4, 0, 0, Math.PI * 2); ctx.stroke();
        } else if (t.kind === 'column') {
            ctx.fillRect(t.x - t.size, 0, t.size * 2, FLOOR_TOP + t.y);
            ctx.strokeRect(t.x - t.size, 0, t.size * 2, FLOOR_TOP + t.y);
            ctx.fillRect(t.x - t.size, 0, t.size * 2, (FLOOR_TOP + t.y) * p);
        } else if (t.kind === 'row') {
            const top = FLOOR_TOP + t.y - t.z - 40;
            ctx.fillRect(t.x - t.size, top, t.size * 2, 40);
            ctx.strokeRect(t.x - t.size, top, t.size * 2, 40);
            ctx.fillRect(t.x - t.size * p, top, t.size * p * 2, 40);
        } else {
            const left = t.face > 0 ? t.x : t.x - t.size;
            const top = FLOOR_TOP + t.y - t.z - 40;
            ctx.fillRect(left, top, t.size, 40);
            ctx.strokeRect(left, top, t.size, 40);
            ctx.fillRect(t.face > 0 ? left : left + t.size * (1 - p), top, t.size * p, 40);
        }
    }
    for (const r of w.rings) {
        const p = (w.now - r.born) / 380;
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = 1 - p;
        ctx.lineWidth = 10 * (1 - p) + 2;
        ctx.beginPath(); ctx.ellipse(r.x, FLOOR_TOP + r.y, r.r * (0.3 + p * 0.7), r.r * (0.3 + p * 0.7) / 1.7, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
    }
    [...w.fighters].sort((a, b) => Number(a.role === 'player') - Number(b.role === 'player')).forEach(f => drawFighter(ctx, f, w.now, effects));
    drawSkillFx(ctx, skillFx, performance.now());
    // 게임의 무기 효과 그림 (베기·찌르기·발사)
    // 근접 효과는 동작이 짧아진 만큼 두 배로 빨리 보여 준다
    for (let i = effects.length - 1; i >= 0; i--) {
        const fx = effects[i];
        // 인물이 작아진 만큼 근접 효과도 줄여 손의 무기가 가려지지 않게 한다
        ctx.save();
        if (!fx.flight && fx.at) { ctx.translate(fx.at.x, fx.at.y); ctx.scale(0.7, 0.7); ctx.translate(-fx.at.x, -fx.at.y); }
        if (!drawWeaponFx(ctx, fx, fx.flight ? w.now : fx.start + (w.now - fx.start) * 2)) effects.splice(i, 1);
        ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const s of w.sparks) {
        const p = (w.now - s.born) / 220;
        const r = (s.big ? 46 : 26) * (0.4 + p);
        ctx.strokeStyle = `rgba(255,${s.big ? 200 : 240},${s.big ? 90 : 200},${1 - p})`;
        ctx.lineWidth = s.big ? 4 : 2.5;
        for (let i = 0; i < 7; i++) {
            const a = i * 0.9 + s.born;
            ctx.beginPath();
            ctx.moveTo(s.x + Math.cos(a) * r * 0.3, FLOOR_TOP + s.y + Math.sin(a) * r * 0.3);
            ctx.lineTo(s.x + Math.cos(a) * r, FLOOR_TOP + s.y + Math.sin(a) * r);
            ctx.stroke();
        }
    }
    ctx.globalCompositeOperation = 'source-over';
    const plates: { x: number; top: number; bottom: number }[] = [];
    // 조종 중인 인물의 이름표를 먼저 제자리에 둔다
    for (const f of [...w.fighters].sort((a, b) => Number(b.role === 'player') - Number(a.role === 'player') || b.z - a.z)) if (f.hp > 0 && f.role !== 'boss') drawPlate(ctx, f, plateK, plates);
    ctx.textAlign = 'center';
    for (const p of w.popups) {
        const t = (w.now - p.born) / 750;
        ctx.font = `900 ${p.big ? 44 : 30}px sans-serif`;
        ctx.globalAlpha = 1 - t * t;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        const y = FLOOR_TOP + p.y - t * 46;
        ctx.strokeText(p.text, p.x, y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, y);
        ctx.globalAlpha = 1;
    }
    if (cleared(w) && !w.result) {
        ctx.font = '900 40px sans-serif';
        ctx.fillStyle = '#fde047';
        ctx.fillText('GO ▶', camera + width - 80 + Math.sin(w.now / 160) * 8, FLOOR_TOP - 40);
    }
    ctx.restore();
    if (w.flash > 0.01) {
        ctx.fillStyle = `rgba(255,250,230,${Math.min(0.6, w.flash)})`;
        ctx.fillRect(0, 0, width, VIEW_H);
    }

    // 화면 고정 표시
    const boss = w.fighters.find(f => f.role === 'boss' && f.hp > 0);
    if (boss) {
        const bw = Math.min(900, width - 60);
        const x = (width - bw) / 2;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(x, 66, bw, 26);
        ctx.fillStyle = boss.phase > 1 ? '#c084fc' : '#ef4444';
        ctx.fillRect(x + 2, 68, (bw - 4) * boss.hp / boss.maxHp, 22);
        if (boss.shield) { ctx.fillStyle = 'rgba(56,189,248,0.9)'; ctx.fillRect(x + 2, 68, (bw - 4) * Math.min(1, boss.shield / boss.maxHp), 6); }
        ctx.font = '800 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText(gauge(boss.hp, boss.maxHp), width / 2, 85);
        ctx.fillStyle = '#fff';
        ctx.fillText(gauge(boss.hp, boss.maxHp), width / 2, 85);
        ctx.font = '800 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.fillText(`${boss.name}${boss.phase > 1 ? ` · ${phaseTitle(boss)}` : ''}`, width / 2, 58);
    }
    if (w.now < w.hitsUntil && w.hits > 1) {
        ctx.font = 'italic 900 56px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.strokeText(`${w.hits} HIT`, width - 24, 330);
        ctx.fillText(`${w.hits} HIT`, width - 24, 330);
    }
};

interface Props {
    /** 방마다 새 싸움판을 만든다. 앞 방의 주인공·동료 상태를 넘겨받는다 */
    createRoom: (room: number, allies?: Fighter[]) => World;
    onExit: () => void;
}

const ActionArena: React.FC<Props> = ({ createRoom, onExit }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    // useRef(createRoom(0)) 로 쓰면 다시 그릴 때마다 전투판을 새로 계산한다. 처음 한 번만 만든다
    const [firstWorld] = useState(() => {
        const w = createRoom(0);
        w.bond = Object.fromEntries(w.fighters.filter(f => f.role === 'companion').map(f => [f.id, BOND_START]));
        return w;
    });
    const worldRef = useRef<World>(firstWorld);
    const held = useRef(new Set<string>());
    const pressed = useRef(new Set<SkillId>());
    const pad = useRef({ vx: 0, vy: 0 });
    const padUp = useRef(false);
    /** 평타 버튼(화면)과 키를 누르기 시작한 때. 0 이면 안 누름 */
    const holdingAttack = useRef(0);
    const holdingKey = useRef(0);
    /** 태그 요청: 'next' 는 다음 동료 */
    const tagTo = useRef('');
    const binds = useRef(loadCombatKeybinds());
    const effects = useRef<WeaponFx[]>([]);
    const seen = useRef(new WeakSet<object>());
    const skillFx = useRef(newSkillFx());
    const cast = useRef(new WeakSet<object>());
    const tap = useRef({ code: '', at: 0, running: false });
    const [hud, setHud] = useState(() => ({ effects: { buffs: [] as Effect[], ailments: [] as Effect[] }, me: worldRef.current.fighters.find(f => f.role === 'player')!, hp: 1, mp: 1, room: 1, rooms: 3, allies: [] as { id: string; name: string; rate: number; sprite?: string }[], wait: {} as Partial<Record<SkillId, number>>, result: undefined as World['result'], bond: [] as number[] }));

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) tagTo.current = 'next'; return; }
            // 이동 키가 먼저, 그다음 게임에서 정한 퀵슬롯 키
            const slot = MOVES[e.code] ? undefined : slotOfKey(e, binds.current);
            // 위 방향은 점프
            if (!slot && (e.code === 'ArrowUp' || e.code === 'KeyW')) { if (!e.repeat) pressed.current.add('jump'); e.preventDefault(); return; }
            if (slot) { if (!e.repeat) pressed.current.add(slot); e.preventDefault(); }
            else if (KEYS[e.code]) {
                if (!e.repeat) { pressed.current.add(KEYS[e.code]); if (KEYS[e.code] === 'attack') holdingKey.current = performance.now(); }
                held.current.add(e.code); e.preventDefault();
            }
            else if (MOVES[e.code]) {
                // 좌우를 두 번 빠르게 누르면 달린다
                if (!e.repeat && MOVES[e.code][0]) {
                    const t = performance.now();
                    tap.current = { code: e.code, at: t, running: tap.current.code === e.code && t - tap.current.at < 280 };
                }
                held.current.add(e.code); e.preventDefault();
            }
        };
        const up = (e: KeyboardEvent) => { held.current.delete(e.code); if (KEYS[e.code] === 'attack') holdingKey.current = 0; if (e.code === tap.current.code) tap.current.running = false; };
        const blur = () => { held.current.clear(); holdingAttack.current = 0; holdingKey.current = 0; };
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', blur);
        return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
    }, []);

    // 지금 재생 중인 스킬 애니메이션. 인물마다 하나씩 겹쳐 보여 준다
    const [vfxList, setVfxList] = useState<{ owner: string; vfx: CombatVFXData }[]>([]);
    /** 애니메이션이 붙은 전장 위의 자리. 카메라가 움직이면 그만큼 밀어 제자리에 남긴다 */
    const anchors = useRef(new Map<string, { camera: number; scale: number; follow?: { f: Fighter; x: number; z: number }; el?: HTMLDivElement | null }>());
    const showVfx = useCallback((owner: string, vfx: CombatVFXData) => {
        setVfxList(list => [...list.filter(v => v.owner !== owner), { owner, vfx }]);
        window.setTimeout(() => { anchors.current.delete(vfx.id); setVfxList(list => list.filter(v => v.vfx.id !== vfx.id)); }, vfx.duration || 650);
    }, []);

    useEffect(() => {
        let frame = 0;
        preloadFighterFx(worldRef.current.fighters);
        let last = performance.now();
        let shown = 0;
        worldRef.current.fighters.forEach(f => { if (f.spriteUrl) loadRpgSpriteImage(f.spriteUrl); if (f.role === 'boss') preloadBossSheet(f.visualUrl); if (f.weapon) loadWeaponFx(f.weapon, 3); });
        const play = (s: Sound) => playBattleSfx(s);
        const tick = (time: number) => {
            frame = requestAnimationFrame(tick);
            const dt = Math.min(40, time - last);
            last = time;
            let w = worldRef.current;
            let vx = pad.current.vx;
            let vy = pad.current.vy;
            // D패드를 위로 밀면 점프 (밀 때 한 번)
            if (vy < -0.6 && !padUp.current) pressed.current.add('jump');
            padUp.current = vy < -0.6;
            held.current.forEach(code => { const m = MOVES[code]; if (m) { vx += m[0]; vy += m[1]; } });
            // 한 번 누르면 한 번만. 계속 누르고 있을 때만 이어서 나간다
            const since = holdingAttack.current || holdingKey.current;
            if (since && time - since > HOLD_REPEAT) pressed.current.add('attack');
            if (tagTo.current && !w.result) tag(w, tagTo.current === 'next' ? undefined : tagTo.current, play);
            tagTo.current = '';
            if (!w.result) step(w, { vx: Math.max(-1, Math.min(1, vx)), vy: Math.max(-1, Math.min(1, vy)), run: tap.current.running, pressed: pressed.current }, dt, play);
            // 새로 휘두른 동작마다 무기 효과를 붙인다
            for (const f of w.fighters) {
                const a = f.act;
                if (!a || !f.weapon || (a.kind !== 'attack' && a.form !== 'rush') || seen.current.has(a)) continue;
                // 근접 효과는 타격이 나가는 순간에 손 앞에서 한 번만. 미리 띄우면 두 번 친 것처럼 보인다
                if (!f.ranged && !a.done) continue;
                seen.current.add(a);
                const from = { x: f.x + f.face * 20, y: FLOOR_TOP + f.y - f.z - f.size * 0.42 };
                const to = { x: f.x + f.face * (f.ranged ? 440 : f.reach), y: from.y };
                const at = f.ranged ? undefined : { x: f.x + f.face * f.size * 0.4, y: FLOOR_TOP + f.y - f.z - f.size * 0.36, angle: f.face > 0 ? 0 : Math.PI };
                effects.current.push({ kind: f.weapon, owner: f.id, start: w.now, flight: f.ranged ? 150 : 0, from, to, at });
            }
            pressed.current.clear();
            const player = w.fighters.find(f => f.role === 'player')!;
            if (cleared(w) && !w.result && w.room < w.rooms - 1 && player.x > ROOM_WIDTH - 90) {
                const bond = w.bond;
                w = worldRef.current = createRoom(w.room + 1, w.fighters.filter(f => f.team === 'ally' && !f.summonedBy));
                // 인연 게이지는 방을 옮겨도 남는다
                w.bond = bond || w.bond;
                effects.current = [];
                skillFx.current = newSkillFx();
                setVfxList([]);
                w.fighters.forEach(f => { if (f.role === 'boss') preloadBossSheet(f.visualUrl); });
            }
            const canvas = canvasRef.current;
            const box = boxRef.current;
            if (!canvas || !box) return;
            // 높이를 고정하고 화면 비율만큼 넓게 본다. 좁은 화면은 가로 640 까지 보이게 줄인다
            const scale = Math.min(box.clientHeight / VIEW_H, box.clientWidth / 760);
            const width = Math.min(ROOM_WIDTH, Math.round(box.clientWidth / scale));
            const ratio = Math.min(2, window.devicePixelRatio || 1);
            const cw = Math.round(width * scale * ratio);
            const ch = Math.round(VIEW_H * scale * ratio);
            if (canvas.width !== cw || canvas.height !== ch) {
                canvas.width = cw;
                canvas.height = ch;
                canvas.style.width = `${width * scale}px`;
                canvas.style.height = `${VIEW_H * scale}px`;
            }
            const ctx = canvas.getContext('2d')!;
            ctx.setTransform(scale * ratio, 0, 0, scale * ratio, 0, 0);
            drawWorld(ctx, w, width, effects.current, skillFx.current, Math.max(1.25, Math.min(2, 1.05 / scale)));
            // 스킬 타격이 나가는 순간 게임에서 정한 이펙트를 튼다
            for (const f of w.fighters) {
                const a = f.act;
                if (!a || a.kind !== 'skill' || !a.done || cast.current.has(a)) continue;
                cast.current.add(a);
                const camera = cameraOf(w, width);
                castSkillFx(skillFx.current, w, f, performance.now(), {
                    at: (x, y) => ({ x: canvas.offsetLeft + (x - camera) * scale, y: canvas.offsetTop + y * scale }),
                    scale,
                    floorTop: FLOOR_TOP
                }, vfx => {
                    // 화면 전체를 덮는 연출은 화면에 그대로 둔다. 회복·강화는 시전자를 따라간다
                    if ((vfx as any).frameAnimation?.playMode !== 'fullscreen') {
                        const form = a.skill ? f.kit?.[a.skill]?.form : undefined;
                        anchors.current.set(vfx.id, { camera, scale, follow: form === 'heal' || form === 'buff' ? { f, x: f.x, z: f.z } : undefined });
                    }
                    showVfx(f.id, vfx);
                });
            }
            const view = cameraOf(w, width);
            anchors.current.forEach(at => {
                if (!at.el) return;
                const dx = (at.camera - view + (at.follow ? at.follow.f.x - at.follow.x : 0)) * at.scale;
                const dy = at.follow ? (at.follow.z - at.follow.f.z) * at.scale : 0;
                at.el.style.transform = `translate(${dx}px, ${dy}px)`;
            });
            if (time - shown > 90) {
                shown = time;
                const me = w.fighters.find(f => f.role === 'player')!;
                setHud({
                    effects: effectsOf(w, me),
                    bond: Object.values(w.bond || {}), me, hp: me.hp, mp: me.mp, room: w.room + 1, rooms: w.rooms, result: w.result,
                    allies: w.fighters.filter(f => f.role === 'companion' && !f.summonedBy).map(f => ({ id: f.id, name: f.name, rate: f.hp / f.maxHp, sprite: f.spriteUrl })),
                    wait: Object.fromEntries((['attack', 'dodge', 'jump', ...SLOTS] as SkillId[]).map(k => [k, Math.max(0, (me.ready[k] || 0) - w.now)]))
                });
            }
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [createRoom, showVfx]);

    const button = (id: SkillId, big = false) => {
        const cost = costOf(hud.me, id);
        if (!cost) return null;
        const slot = hud.me.kit?.[id];
        const name = id === 'attack' ? '평타' : id === 'dodge' ? '회피' : id === 'jump' ? '점프' : slot!.name;
        const index = SLOTS.indexOf(id);
        const key = id === 'attack' ? 'J' : id === 'dodge' ? 'Space' : id === 'jump' ? 'K' : formatKeyDisplay(binds.current[index]);
        const wait = hud.wait[id] || 0;
        const poor = hud.mp < cost.mp || !!slot?.locked || slot?.count === 0;
        const skill = slot?.source?.skill;
        const item = slot?.source?.item;
        const art: string | undefined = skill ? skill.imageUrl || getRegisteredSkillImage(skill.id) || getRegisteredSkillImage(skill.name) : item ? getItemImage(item) : undefined;
        const Icon = skill && !art ? getSkillIconComponent(skill) : undefined;
        const cooling = wait > 0 && cost.cooldown > 1500;
        const tag = slot?.locked ? '무기' : key;
        return (
            <button
                key={id}
                title={name}
                onPointerDown={e => { e.preventDefault(); pressed.current.add(id); if (id === 'attack') holdingAttack.current = performance.now(); }}
                onPointerUp={() => { holdingAttack.current = 0; }}
                onPointerLeave={() => { if (id === 'attack') holdingAttack.current = 0; }}
                onPointerCancel={() => { holdingAttack.current = 0; }}
                className={`relative overflow-hidden rounded-full border-2 font-black text-white select-none touch-none ${big ? 'w-20 h-20 text-sm border-amber-300 bg-amber-600/80' : 'w-14 h-14 text-[10px] border-sky-300/70 bg-slate-900/80'} ${poor ? 'opacity-40' : ''}`}
            >
                {art || Icon ? (
                    <>
                        {art
                            ? <img src={art} alt={name} draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
                            : Icon && <Icon size={24} className="mx-auto text-amber-200 pointer-events-none" />}
                        {wait > 0 && cost.cooldown > 0 && <span className="absolute inset-x-0 bottom-0 bg-black/70" style={{ height: `${wait / cost.cooldown * 100}%` }} />}
                        <span className="absolute inset-x-0 top-0 z-10 text-[9px] leading-[13px] bg-black/55">{tag}</span>
                        {cooling && <span className="absolute inset-0 z-10 flex items-center justify-center text-lg drop-shadow-[0_0_3px_#000]">{Math.ceil(wait / 1000)}</span>}
                        <span className="absolute inset-x-0 bottom-0 z-10 text-[9px] leading-[13px] bg-black/65 truncate px-1">{slot?.count !== undefined ? `×${slot.count}` : name}</span>
                    </>
                ) : (
                    <>
                        <span className="relative z-10 leading-tight block px-0.5 line-clamp-3 break-keep">{name}<br /><span className="opacity-60">{cooling ? Math.ceil(wait / 1000) : tag}{slot?.count !== undefined ? ` ×${slot.count}` : ''}</span></span>
                        {wait > 0 && cost.cooldown > 0 && <span className="absolute inset-x-0 bottom-0 bg-black/65" style={{ height: `${wait / cost.cooldown * 100}%` }} />}
                    </>
                )}
            </button>
        );
    };

    // 아이콘만 두고, 마우스를 올리거나 누르면 설명을 보여 준다
    const [tip, setTip] = useState('');
    const chip = (e: Effect, side: 'left' | 'right') => {
        const art = e.skill ? e.skill.imageUrl || getRegisteredSkillImage(e.skill.id) || getRegisteredSkillImage(e.skill.name) : undefined;
        const Icon = e.skill && !art ? getSkillIconComponent(e.skill) : undefined;
        const key = side + e.name;
        return (
            <button
                key={key}
                type="button"
                aria-label={`${e.name} ${e.detail}`}
                onPointerEnter={ev => { if (ev.pointerType === 'mouse') setTip(key); }}
                onPointerLeave={ev => { if (ev.pointerType === 'mouse') setTip(''); }}
                onPointerDown={ev => { if (ev.pointerType !== 'mouse') { ev.preventDefault(); setTip(t => t === key ? '' : key); } }}
                className="pointer-events-auto relative w-8 h-8 shrink-0 rounded-md border bg-black/70 select-none touch-none"
                style={{ borderColor: e.color }}
            >
                <span className="absolute inset-0 overflow-hidden rounded-[5px] flex items-center justify-center">
                    {art ? <img src={art} alt="" draggable={false} className="w-full h-full object-cover" />
                        : Icon ? <Icon size={20} className="text-amber-200" />
                            : <span className="w-full h-full" style={{ backgroundImage: `url(${statusAtlas})`, backgroundSize: '500% 400%', backgroundPosition: `${(e.icon % 5) * 25}% ${Math.floor(e.icon / 5) * 100 / 3}%` }} />}
                </span>
                {e.left !== undefined && <span className="absolute right-0.5 bottom-0 text-[10px] leading-none font-black text-white [text-shadow:0_0_3px_#000,0_0_3px_#000]">{e.left}</span>}
                {tip === key && (
                    <span role="tooltip" className={`absolute top-9 z-30 w-max max-w-[14rem] rounded-lg border bg-slate-950/95 px-2.5 py-1.5 text-left text-[11px] leading-snug ${side === 'right' ? 'right-0' : 'left-0'}`} style={{ borderColor: e.color }}>
                        <span className="block font-black" style={{ color: e.color }}>{e.name}</span>
                        <span className="block text-slate-200 whitespace-pre-line">{e.detail}</span>
                        {e.left !== undefined && <span className="block text-slate-400">남은 시간 {e.left}초</span>}
                    </span>
                )}
            </button>
        );
    };

    return (
        <div ref={boxRef} className="relative w-full h-full overflow-hidden bg-black flex items-center justify-center select-none">
            <canvas ref={canvasRef} />
            {vfxList.map(v => (
                <div key={v.vfx.id} className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute inset-0" ref={el => { const at = anchors.current.get(v.vfx.id); if (at) at.el = el; }}><CombatVFXOverlay vfx={v.vfx} /></div>
                </div>
            ))}
            <div className="absolute top-2 left-2 z-20 w-52 max-w-[45%] space-y-1 pointer-events-none">
                <div className="relative h-4 rounded bg-black/70 border border-white/20 overflow-hidden">
                    <div className="h-full bg-rose-600" style={{ width: `${hud.hp / hud.me.maxHp * 100}%` }} />
                    <span className="absolute inset-0 flex items-center justify-center text-[10px] leading-none font-black text-white [text-shadow:0_0_3px_#000]">HP {formatCompactKorean(Math.ceil(hud.hp))} / {formatCompactKorean(hud.me.maxHp)} ({Math.ceil(hud.hp / hud.me.maxHp * 100)}%)</span>
                </div>
                <div className="relative h-3.5 rounded bg-black/70 border border-white/20 overflow-hidden">
                    <div className="h-full bg-blue-600" style={{ width: `${hud.mp / hud.me.maxMp * 100}%` }} />
                    <span className="absolute inset-0 flex items-center justify-center text-[9px] leading-none font-black text-white [text-shadow:0_0_3px_#000]">MP {formatCompactKorean(Math.floor(hud.mp))} / {formatCompactKorean(hud.me.maxMp)}</span>
                </div>
                <div className="text-[11px] font-bold text-white drop-shadow">{hud.me.name} · 방 {hud.room}/{hud.rooms}</div>
                {hud.allies.map((a, i) => (
                    <button
                        key={a.id}
                        onPointerDown={e => { e.preventDefault(); tagTo.current = a.id; }}
                        disabled={a.rate <= 0}
                        aria-label={`${a.name}(으)로 태그`}
                        className="pointer-events-auto w-full flex items-center gap-1.5 text-[10px] text-slate-200 rounded-lg border border-sky-400/40 bg-black/60 px-1.5 py-1 disabled:opacity-40 select-none touch-none"
                    >
                        <span className="w-14 truncate text-left font-bold">{a.name}</span>
                        <span className="flex-1 h-1.5 rounded bg-black/70 overflow-hidden"><span className="block h-full bg-emerald-400" style={{ width: `${a.rate * 100}%` }} /></span>
                        <span className="text-sky-300 font-black">{i === 0 ? 'Tab' : '태그'}</span>
                    </button>
                ))}
                <div className="flex flex-wrap gap-1" aria-label="상태이상">{hud.effects.ailments.map(e => chip(e, 'left'))}</div>
            </div>
            <div className="absolute top-12 right-2 z-20 flex flex-wrap justify-end gap-1 max-w-[45%] pointer-events-none" aria-label="버프">
                {hud.effects.buffs.map(e => chip(e, 'right'))}
            </div>
            <div className="absolute top-2 right-2 flex gap-2">
                <button
                    aria-label="전체 화면"
                    onClick={() => {
                        if (document.fullscreenElement) document.exitFullscreen();
                        // 휴대폰은 전체 화면에서 가로로 돌린다
                        else boxRef.current?.requestFullscreen?.().then(() => (screen.orientation as any)?.lock?.('landscape').catch(() => {})).catch(() => {});
                    }}
                    className="px-2 py-1 rounded-lg bg-black/60 border border-white/20 text-slate-200"
                ><Maximize2 size={14} /></button>
                <button onClick={onExit} className="px-3 py-1 rounded-lg text-xs font-bold bg-black/60 border border-white/20 text-slate-200">나가기</button>
            </div>
            <UnifiedCanvasDpad dpadVectorRef={pad} onInteract={() => pressed.current.add('attack')} />
            <div className="absolute bottom-4 right-3 flex flex-col items-end gap-2">
                <div className="flex flex-wrap-reverse justify-end gap-1.5 w-[19.5rem] max-w-[60vw]">{SLOTS.map(id => button(id))}</div>
                {BOND_IDS.some(id => hud.me.kit?.[id]) && (
                    <div className="flex gap-1.5">
                        {BOND_IDS.map((id, i) => hud.me.kit?.[id] && (
                            <button
                                key={id}
                                onPointerDown={e => { e.preventDefault(); pressed.current.add(id); }}
                                className={`relative overflow-hidden rounded-lg border px-3 py-1 text-[11px] font-black text-white select-none touch-none ${(hud.bond[i] || 0) >= 100 ? 'border-pink-300 bg-pink-600/80 animate-pulse' : 'border-white/20 bg-black/70'}`}
                            >
                                <span className="absolute inset-y-0 left-0 bg-pink-500/40" style={{ width: `${hud.bond[i] || 0}%` }} />
                                <span className="relative">인연 {Math.floor(hud.bond[i] || 0)}% · {hud.me.kit[id]!.name}</span>
                            </button>
                        ))}
                    </div>
                )}
                <div className="flex gap-2 items-end">{button('dodge')}{button('jump')}{button('attack', true)}</div>
            </div>
            {hud.result && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 z-50">
                    <div className={`text-4xl font-black ${hud.result === 'win' ? 'text-amber-300' : 'text-rose-400'}`}>{hud.result === 'win' ? '던전 클리어!' : '쓰러졌습니다'}</div>
                    <button onClick={onExit} className="mt-5 px-6 py-2 rounded-xl font-bold bg-amber-400 text-slate-950">다시 하기</button>
                </div>
            )}
        </div>
    );
};

export default ActionArena;
