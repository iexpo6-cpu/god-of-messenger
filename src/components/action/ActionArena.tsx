/**
 * 실시간 벨트스크롤 전투(시험판) 화면과 조작.
 * 이동: 방향키/WASD, D패드 · 평타 J(Z) · 스킬 K, L, I · 회피 Space
 */
import React, { useEffect, useRef, useState } from 'react';
import { UnifiedCanvasDpad } from '../UnifiedCanvasDpad';
import { cleared, DEPTH, ROOM_WIDTH, SKILLS, step, type Fighter, type SkillId, type Sound, type World } from '../../services/actionCombat';
import { getMonsterArt, monsterFrameOf, monsterSheetUrl, MONSTER_SHEET_FRAMES } from '../../services/monsterSheets';
import { bossFormSheetOf, bossFrame, bossSheetOf, preloadBossSheet } from '../../services/bossSheets';
import { poseFrameOf, type AttackMotion } from '../../services/unitMotion';
import { getCachedRpgSpriteImage, loadRpgSpriteImage } from '../../services/rpgSpriteManifest';
import { getStageArt } from '../../utils/stageCanvasKit';
import { playBattleSfx } from '../../services/battleSfx';
import { drawHandWeapon, heldMotionOf, loadWeaponFx } from '../../services/weaponFxService';
import { handOf } from '../../services/handAnchor';

const VIEW_H = 540;
/** 바닥의 가장 뒤쪽 줄이 화면에서 놓이는 높이 */
const FLOOR_TOP = 348;
const KEYS: Record<string, SkillId> = { KeyJ: 'attack', KeyZ: 'attack', KeyK: 'rush', KeyL: 'spin', KeyI: 'blast', Space: 'dodge' };
const MOVES: Record<string, [number, number]> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };

const background = () => `${((import.meta as any).env?.BASE_URL || '/').replace(/\/?$/, '/')}assets/visuals/action/stage_ruins.webp`;

const motionOf = (f: Fighter, now: number): AttackMotion | undefined => {
    const a = f.act;
    if (!a || a.kind === 'dodge') return undefined;
    // 예고 중에는 공격 첫 칸에서 버티다가 때리는 순간 넘어간다
    if (a.kind === 'windup') {
        if (!a.hitAt || now < a.hitAt) return { start: now - 1, angle: f.face > 0 ? 0 : Math.PI, ranged: false, ms: 1000 };
        return { start: a.hitAt - 120, angle: f.face > 0 ? 0 : Math.PI, ranged: false, ms: 420 };
    }
    return { start: a.start, angle: f.face > 0 ? 0 : Math.PI, ranged: false, ms: a.until - a.start };
};

const drawFighter = (ctx: CanvasRenderingContext2D, f: Fighter, now: number) => {
    const x = f.x;
    const foot = FLOOR_TOP + f.y;
    const dead = f.hp <= 0;
    const fade = dead ? 1 - Math.min(1, (now - (f.diedAt || now)) / 700) : 1;
    if (fade <= 0) return;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(x, foot, f.size * 0.24, f.size * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(x, foot);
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
        const boss = sheet ? bossFrame(sheet, { now, faceLeft, walk, attack, hurt, drawn: size, dying: dead ? 1 - fade : -1 }) : null;
        if (boss) {
            const fw = boss.art.width / boss.frames;
            if (boss.flip) ctx.scale(-1, 1);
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
        const pose = dead ? null : poseFrameOf(f.spriteUrl, now, attack, hurt ? { start: hurt.start, angle: f.face > 0 ? Math.PI : 0 } : undefined);
        const art = pose ? getStageArt(pose.url) : null;
        if (pose && art) {
            const pw = art.width / pose.count;
            // 띠는 오른쪽을 보는 그림
            if (f.face < 0) ctx.scale(-1, 1);
            ctx.drawImage(art, pose.frame * pw, 0, pw, art.height, -size, -size * 0.92, size * 2, size);
            const hand = f.weapon && attack && pose.step !== undefined ? handOf(art, pose.url, pose.frame, pose.count, pose.step, pose.kind) : null;
            if (hand) {
                const at = { x: x + f.face * (hand.x - 0.5) * size * 2, y: foot - size * 0.92 + hand.y * size };
                held = () => { drawHandWeapon(ctx, { kind: f.weapon!, grade: 3, start: attack!.start, angle: attack!.angle }, at, f.face < 0, pose.progress!, now); };
            }
        } else if (sheet) {
            const fw = sheet.width / 3;
            const fh = sheet.height / 4;
            const column = f.walking ? [0, 1, 2, 1][Math.floor(now / 120) % 4] : 1;
            ctx.drawImage(sheet, column * fw, (f.face < 0 ? 1 : 2) * fh, fw, fh, -size / 2, -size * 0.92, size, size);
        }
    }
    ctx.restore();
    held?.();

    if (!dead && f.role !== 'boss') {
        const w = 56;
        const top = foot - f.size * (f.team === 'ally' ? 0.95 : 0.9) - 8;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(x - w / 2, top, w, 6);
        ctx.fillStyle = f.team === 'ally' ? '#4ade80' : '#f87171';
        ctx.fillRect(x - w / 2 + 1, top + 1, (w - 2) * f.hp / f.maxHp, 4);
    }
};

const drawWorld = (ctx: CanvasRenderingContext2D, w: World, width: number) => {
    const player = w.fighters.find(f => f.role === 'player')!;
    const camera = Math.max(0, Math.min(ROOM_WIDTH - width, player.x - width * 0.42));
    ctx.clearRect(0, 0, width, VIEW_H);
    ctx.save();
    if (w.shake > 0.5) ctx.translate((Math.random() - 0.5) * w.shake, (Math.random() - 0.5) * w.shake);
    const bg = getStageArt(background());
    if (bg) {
        // 배경은 천천히 흐르고, 좌우를 번갈아 뒤집어 이어 붙인다
        const bw = bg.width * VIEW_H / bg.height;
        const offset = camera * 0.75;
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

    // 위험 범위 예고: 점점 차오른다
    for (const f of w.fighters) {
        const t = f.telegraph;
        if (!t) continue;
        const p = Math.min(1, (w.now - t.start) / t.ms);
        ctx.fillStyle = 'rgba(239,68,68,0.22)';
        ctx.strokeStyle = 'rgba(248,113,113,0.95)';
        ctx.lineWidth = 2;
        if (t.kind === 'circle') {
            ctx.beginPath(); ctx.ellipse(t.x, FLOOR_TOP + t.y, t.size, t.size / 1.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(t.x, FLOOR_TOP + t.y, t.size * p, t.size * p / 1.6, 0, 0, Math.PI * 2); ctx.fill();
        } else {
            const left = t.face > 0 ? t.x : t.x - t.size;
            ctx.fillRect(left, FLOOR_TOP + t.y - 38, t.size, 76);
            ctx.strokeRect(left, FLOOR_TOP + t.y - 38, t.size, 76);
            ctx.fillRect(t.face > 0 ? left : left + t.size * (1 - p), FLOOR_TOP + t.y - 38, t.size * p, 76);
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
    [...w.fighters].sort((a, b) => a.y - b.y).forEach(f => drawFighter(ctx, f, w.now));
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
    ctx.textAlign = 'center';
    for (const p of w.popups) {
        const t = (w.now - p.born) / 750;
        ctx.font = `900 ${p.big ? 30 : 21}px sans-serif`;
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
        ctx.font = '900 30px sans-serif';
        ctx.fillStyle = '#fde047';
        ctx.fillText('GO ▶', camera + width - 80 + Math.sin(w.now / 160) * 8, FLOOR_TOP - 40);
    }
    ctx.restore();

    // 화면 고정 표시
    const boss = w.fighters.find(f => f.role === 'boss' && f.hp > 0);
    if (boss) {
        const bw = Math.min(520, width - 60);
        const x = (width - bw) / 2;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(x, 58, bw, 16);
        ctx.fillStyle = boss.phase > 1 ? '#c084fc' : '#ef4444';
        ctx.fillRect(x + 2, 60, (bw - 4) * boss.hp / boss.maxHp, 12);
        ctx.font = '800 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.fillText(`${boss.name}${boss.phase > 1 ? ' (각성)' : ''}`, width / 2, 52);
    }
    if (w.now < w.hitsUntil && w.hits > 1) {
        ctx.font = 'italic 900 34px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.strokeText(`${w.hits} HIT`, width - 20, 122);
        ctx.fillText(`${w.hits} HIT`, width - 20, 122);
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
    const worldRef = useRef<World>(createRoom(0));
    const held = useRef(new Set<string>());
    const pressed = useRef(new Set<SkillId>());
    const pad = useRef({ vx: 0, vy: 0 });
    const holdingAttack = useRef(false);
    const [hud, setHud] = useState({ hp: 1, maxHp: 1, mp: 100, room: 1, rooms: 3, wait: {} as Partial<Record<SkillId, number>>, result: undefined as World['result'] });

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            if (KEYS[e.code]) { if (!e.repeat) pressed.current.add(KEYS[e.code]); held.current.add(e.code); e.preventDefault(); }
            else if (MOVES[e.code]) { held.current.add(e.code); e.preventDefault(); }
        };
        const up = (e: KeyboardEvent) => held.current.delete(e.code);
        const blur = () => { held.current.clear(); holdingAttack.current = false; };
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', blur);
        return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
    }, []);

    useEffect(() => {
        let frame = 0;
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
            held.current.forEach(code => { const m = MOVES[code]; if (m) { vx += m[0]; vy += m[1]; } });
            // 평타는 누르고 있으면 이어서 나간다
            if (holdingAttack.current || held.current.has('KeyJ') || held.current.has('KeyZ')) pressed.current.add('attack');
            if (!w.result) step(w, { vx: Math.max(-1, Math.min(1, vx)), vy: Math.max(-1, Math.min(1, vy)), pressed: pressed.current }, dt, play);
            pressed.current.clear();
            const player = w.fighters.find(f => f.role === 'player')!;
            if (cleared(w) && !w.result && player.x > ROOM_WIDTH - 90) {
                w = worldRef.current = createRoom(w.room + 1, w.fighters.filter(f => f.team === 'ally'));
                w.fighters.forEach(f => { if (f.role === 'boss') preloadBossSheet(f.visualUrl); });
            }
            const canvas = canvasRef.current;
            const box = boxRef.current;
            if (!canvas || !box) return;
            // 높이를 고정하고 화면 비율만큼 넓게 본다. 좁은 화면은 가로 480 까지 보이게 줄인다
            const scale = Math.min(box.clientHeight / VIEW_H, box.clientWidth / 480);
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
            drawWorld(ctx, w, width);
            if (time - shown > 90) {
                shown = time;
                const me = w.fighters.find(f => f.role === 'player')!;
                setHud({
                    hp: me.hp, maxHp: me.maxHp, mp: me.mp, room: w.room + 1, rooms: w.rooms, result: w.result,
                    wait: Object.fromEntries((Object.keys(SKILLS) as SkillId[]).map(k => [k, Math.max(0, (me.ready[k] || 0) - w.now)]))
                });
            }
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [createRoom]);

    const button = (id: SkillId, big = false) => {
        const skill = SKILLS[id];
        const wait = hud.wait[id] || 0;
        const poor = hud.mp < skill.mp;
        return (
            <button
                key={id}
                onPointerDown={e => { e.preventDefault(); pressed.current.add(id); if (id === 'attack') holdingAttack.current = true; }}
                onPointerUp={() => { holdingAttack.current = false; }}
                onPointerLeave={() => { if (id === 'attack') holdingAttack.current = false; }}
                onPointerCancel={() => { holdingAttack.current = false; }}
                className={`relative overflow-hidden rounded-full border-2 font-black text-white select-none touch-none ${big ? 'w-20 h-20 text-sm border-amber-300 bg-amber-600/80' : 'w-14 h-14 text-[10px] border-sky-300/70 bg-slate-900/80'} ${poor ? 'opacity-40' : ''}`}
            >
                <span className="relative z-10 leading-tight block">{skill.name}<br /><span className="opacity-60">{wait > 0 && skill.cooldown > 1500 ? Math.ceil(wait / 1000) : skill.key}</span></span>
                {wait > 0 && skill.cooldown > 0 && <span className="absolute inset-x-0 bottom-0 bg-black/65" style={{ height: `${wait / skill.cooldown * 100}%` }} />}
            </button>
        );
    };

    return (
        <div ref={boxRef} className="relative w-full h-full overflow-hidden bg-black flex items-center justify-center select-none">
            <canvas ref={canvasRef} />
            <div className="absolute top-2 left-2 w-52 max-w-[45%] space-y-1 pointer-events-none">
                <div className="h-4 rounded bg-black/70 border border-white/20 overflow-hidden"><div className="h-full bg-rose-500" style={{ width: `${hud.hp / hud.maxHp * 100}%` }} /></div>
                <div className="h-2.5 rounded bg-black/70 border border-white/20 overflow-hidden"><div className="h-full bg-sky-400" style={{ width: `${hud.mp}%` }} /></div>
                <div className="text-[11px] font-bold text-white drop-shadow">HP {Math.ceil(hud.hp)} · 방 {hud.room}/{hud.rooms}</div>
            </div>
            <button onClick={onExit} className="absolute top-2 right-2 px-3 py-1 rounded-lg text-xs font-bold bg-black/60 border border-white/20 text-slate-200">다시 시작</button>
            <UnifiedCanvasDpad dpadVectorRef={pad} onInteract={() => pressed.current.add('attack')} />
            <div className="absolute bottom-4 right-3 flex flex-col items-end gap-2">
                <div className="flex gap-2">{button('rush')}{button('spin')}{button('blast')}</div>
                <div className="flex gap-2 items-end">{button('dodge')}{button('attack', true)}</div>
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
