/**
 * 중급학교 교외 현장 실습 — 교사 인솔로 외곽 들판에서 실전 과제
 *  과제 1) 마물 처치  2) 약초 채집  3) 정찰 깃발 꽂기  (제한 90초)
 *  Space / 확인: 바라보는 쪽으로 베기 · 깃발 앞에서는 꽂기
 */
import { dashBoost, dashInput, drawWithDash } from '../../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character } from '../../types';
import { loadRpgSpriteImage, resolveEntityRpgSprite, SpriteDirection } from '../../services/rpgSpriteManifest';
import { getMonsterInfo, getMonsterPoolForBand, NATION_THEMES } from '../../monsterfield';
import { drawFieldMonsterSprite, getFieldMonsterSprite } from '../../services/fieldMonsterSprite';
import { drawFieldMonsterSheet, monsterScale } from '../../services/monsterSheets';
import type { FieldPracticeOutcome } from '../../services/middleSchoolEventService';
import { UnifiedCanvasDpad } from '../UnifiedCanvasDpad';
import { drawChar, drawLabel, drawSchoolEventBg, Particle, Popup, spawnBurst, stepEffects, walkFrame } from './schoolEventDraw';

interface Props {
    character: Character;
    onFinish: (o: FieldPracticeOutcome) => void;
}

type Phase = 'intro' | 'countdown' | 'play' | 'final';
const W = 960;
const H = 600;
const TIME = 90;
const KILL_TARGET = 6;
const HERB_TARGET = 4;
const FLAG = { x: 840, y: 170 };
const START = { x: 140, y: 470 };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

interface Mon { name: string; url: string; x: number; y: number; hp: number; maxHp: number; vx: number; vy: number; wander: number; hurt: number; dead: number; flip: boolean; hitCd: number }
interface Sim {
    t: number;
    left: number;
    player: { x: number; y: number; dir: SpriteDirection; moving: boolean; hp: number; inv: number; swing: number };
    teacher: { x: number; y: number; dir: SpriteDirection; moving: boolean; say: string; sayT: number };
    mons: Mon[];
    herbs: Array<{ x: number; y: number; got: boolean }>;
    kills: number;
    herbsGot: number;
    scouted: boolean;
    knocked: boolean;
    endAt: number | null;
    spawnCd: number;
}

// 들판 장식 (고정)
const TREES = Array.from({ length: 16 }, (_, i) => ({ x: 30 + ((i * 263) % 900), y: i % 2 ? 40 + ((i * 71) % 60) : 560 + ((i * 37) % 30), r: 26 + (i % 3) * 6 }));
const ROCKS = Array.from({ length: 10 }, (_, i) => ({ x: 120 + ((i * 331) % 760), y: 150 + ((i * 149) % 360), r: 6 + (i % 3) * 3 }));
const FLOWERS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 137) % W, y: 110 + ((i * 89) % 450), c: ['#fde047', '#f9a8d4', '#ffffff', '#c4b5fd'][i % 4] }));

const FieldPracticeCanvas: React.FC<Props> = ({ character, onFinish }) => {
    const loc = character.currentLocation;
    const stats = (character.stats || {}) as any;
    const str = stats.str || 10;
    const def = stats.def || 10;
    const agi = stats.agi || 10;
    const teacherData = character.schoolData?.homeroomTeacher;
    const teacherName = teacherData?.name || '담임 선생님';

    const playerUrl = useMemo(() => resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url, [character, loc?.region, loc?.nation]);
    const teacherUrl = useMemo(
        () => resolveEntityRpgSprite((teacherData || { id: 'fp_teacher', name: '담임 선생님', gender: '여성' }) as any, loc?.region, loc?.nation).url,
        [teacherData, loc?.region, loc?.nation]
    );
    const monsterPool = useMemo(() => {
        const theme = NATION_THEMES[loc?.city || ''] || NATION_THEMES[loc?.nation || ''] || NATION_THEMES[loc?.region || ''] || NATION_THEMES['default'];
        const raw = getMonsterPoolForBand(theme, 'beginner');
        const list = raw.map(e => {
            const name = typeof e === 'string' ? e : e.name;
            return { name, url: getMonsterInfo(name).visualUrl || '' };
        });
        return list.length ? list : [{ name: '슬라임', url: getMonsterInfo('슬라임').visualUrl || '' }];
    }, [loc?.city, loc?.nation, loc?.region]);

    useEffect(() => {
        [playerUrl, teacherUrl].forEach(u => u && loadRpgSpriteImage(u));
        monsterPool.forEach(m => getFieldMonsterSprite(m.url));
    }, [playerUrl, teacherUrl, monsterPool]);

    const [phase, setPhase] = useState<Phase>('intro');
    const [countdown, setCountdown] = useState(3);
    const [outcome, setOutcome] = useState<FieldPracticeOutcome | null>(null);
    const phaseRef = useRef<Phase>('intro');
    phaseRef.current = phase;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const wrapRef = useRef<HTMLDivElement>(null);
    const keysRef = useRef<Set<string>>(new Set());
    const dpadDirRef = useRef<SpriteDirection | null>(null);
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const particlesRef = useRef<Particle[]>([]);
    const popupsRef = useRef<Popup[]>([]);
    const finishedRef = useRef(false);

    const makeMon = useCallback((): Mon => {
        const m = monsterPool[Math.floor(Math.random() * monsterPool.length)];
        const hp = 3;
        // 플레이어 근처는 피해서 생성
        let x = 0, y = 0;
        for (let i = 0; i < 10; i++) { x = rand(260, 900); y = rand(150, 540); if (Math.hypot(x - START.x, y - START.y) > 220) break; }
        return { name: m.name, url: m.url, x, y, hp, maxHp: hp, vx: 0, vy: 0, wander: 0, hurt: 0, dead: 0, flip: false, hitCd: 0 };
    }, [monsterPool]);

    const simRef = useRef<Sim | null>(null);
    useEffect(() => {
        simRef.current = {
            t: 0, left: TIME,
            player: { x: START.x, y: START.y, dir: 'right', moving: false, hp: 100, inv: 0, swing: 0 },
            teacher: { x: START.x - 50, y: START.y + 10, dir: 'right', moving: false, say: '자, 오늘 과제는 세 가지다. 다치지 않게 조심해!', sayT: 4 },
            mons: Array.from({ length: 5 }, () => makeMon()),
            herbs: [[300, 200], [520, 520], [700, 330], [880, 470], [420, 360], [620, 170]].map(([x, y]) => ({ x, y, got: false })),
            kills: 0, herbsGot: 0, scouted: false, knocked: false, endAt: null, spawnCd: 3
        };
    }, [makeMon]);

    useEffect(() => {
        if (phase !== 'countdown') return;
        setCountdown(3);
        let n = 3;
        const id = window.setInterval(() => {
            n -= 1;
            if (n <= 0) { window.clearInterval(id); setPhase('play'); } else setCountdown(n);
        }, 700);
        return () => window.clearInterval(id);
    }, [phase]);

    const say = (s: Sim, text: string) => { s.teacher.say = text; s.teacher.sayT = 3; };
    const popup = (x: number, y: number, text: string, c = '#fde047') => popupsRef.current.push({ x, y, text, c, life: 1.2 });

    const endPractice = useCallback((s: Sim) => {
        if (finishedRef.current) return;
        finishedRef.current = true;
        s.endAt = s.t;
        const o: FieldPracticeOutcome = { kills: s.kills, killTarget: KILL_TARGET, herbs: s.herbsGot, herbTarget: HERB_TARGET, scouted: s.scouted, knockedOut: s.knocked };
        setOutcome(o);
        window.setTimeout(() => setPhase('final'), 1300);
    }, []);

    const interact = useCallback(() => {
        if (phaseRef.current === 'intro') { setPhase('countdown'); return; }
        if (phaseRef.current !== 'play') return;
        const s = simRef.current;
        if (!s || s.endAt !== null || s.knocked) return;
        const p = s.player;
        // 깃발 꽂기
        if (!s.scouted && Math.hypot(p.x - FLAG.x, p.y - FLAG.y) < 50) {
            s.scouted = true;
            popup(FLAG.x, FLAG.y - 70, '정찰 깃발 설치!', '#a7f3d0');
            spawnBurst(particlesRef.current, FLAG.x, FLAG.y - 40, 24, ['#34d399', '#fde047', '#fff']);
            say(s, '좋아, 정찰 지점 확보! 잘했다.');
            return;
        }
        if (p.swing > 0) return;
        p.swing = 0.28;
        const fx = p.dir === 'left' ? -1 : p.dir === 'right' ? 1 : 0;
        const fy = p.dir === 'up' ? -1 : p.dir === 'down' ? 1 : 0;
        const cx = p.x + fx * 30;
        const cy = p.y - 16 + fy * 26;
        const dmg = str >= 40 ? 2 : 1;
        for (const m of s.mons) {
            if (m.dead > 0) continue;
            if (Math.hypot(m.x - cx, m.y - 16 - cy) < 44) {
                m.hp -= dmg;
                m.hurt = 0.2;
                m.vx = fx * 220 + (m.x - p.x) * 2;
                m.vy = fy * 220 + (m.y - p.y) * 2;
                spawnBurst(particlesRef.current, m.x, m.y - 20, 6, ['#fff', '#fca5a5'], 0.5);
                if (m.hp <= 0) {
                    m.dead = 0.6;
                    s.kills++;
                    popup(m.x, m.y - 50, `${m.name} 처치! (${s.kills}/${KILL_TARGET})`);
                    spawnBurst(particlesRef.current, m.x, m.y - 20, 18, ['#fde047', '#fff', '#a3e635']);
                    if (s.kills === KILL_TARGET) say(s, '처치 과제 완료! 무리하지 말고 다음 과제로.');
                }
            }
        }
    }, [str]);

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            if ([' ', 'Enter', 'e', 'E'].includes(e.key)) { e.preventDefault(); if (!e.repeat) interact(); return; }
            if (e.key.startsWith('Arrow')) e.preventDefault();
            keysRef.current.add(e.key);
        };
        const up = (e: KeyboardEvent) => keysRef.current.delete(e.key);
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
    }, [interact]);

    const moveInput = () => {
        const k = keysRef.current;
        let vx = 0, vy = 0;
        if (k.has('ArrowLeft') || k.has('a') || k.has('A')) vx -= 1;
        if (k.has('ArrowRight') || k.has('d') || k.has('D')) vx += 1;
        if (k.has('ArrowUp') || k.has('w') || k.has('W')) vy -= 1;
        if (k.has('ArrowDown') || k.has('s') || k.has('S')) vy += 1;
        if (vx === 0 && vy === 0) { vx = dpadVectorRef.current.vx; vy = dpadVectorRef.current.vy; }
        ({ vx, vy } = dashInput(vx, vy));
        const len = Math.hypot(vx, vy);
        return len > 0 ? { vx: vx / len, vy: vy / len } : { vx: 0, vy: 0 };
    };
    const dirOf = (vx: number, vy: number, prev: SpriteDirection): SpriteDirection =>
        vx === 0 && vy === 0 ? prev : Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';

    const update = (s: Sim, dt: number) => {
        s.t += dt;
        if (s.endAt !== null) return;
        s.left = Math.max(0, s.left - dt);
        const p = s.player;
        p.inv = Math.max(0, p.inv - dt);
        p.swing = Math.max(0, p.swing - dt);
        if (!s.knocked) {
            const { vx, vy } = moveInput();
            p.moving = vx !== 0 || vy !== 0;
            p.dir = dirOf(vx, vy, p.dir);
            const sp = 140 + Math.min(40, agi * 0.4);
            p.x = clamp(p.x + vx * sp * dashBoost() * dt, 30, W - 30);
            p.y = clamp(p.y + vy * sp * dashBoost() * dt, 120, H - 20);
        }
        // 약초
        for (const h of s.herbs) {
            if (h.got || Math.hypot(h.x - p.x, h.y - p.y) > 24) continue;
            h.got = true;
            s.herbsGot++;
            popup(h.x, h.y - 40, `약초 채집 (${Math.min(s.herbsGot, HERB_TARGET)}/${HERB_TARGET})`, '#86efac');
            spawnBurst(particlesRef.current, h.x, h.y - 10, 10, ['#86efac', '#fff'], 0.5);
            if (s.herbsGot === HERB_TARGET) say(s, '약초는 충분하다. 수고했어!');
        }
        // 교사: 조금 떨어져서 따라온다
        const tc = s.teacher;
        const tdx = p.x - 60 - tc.x, tdy = p.y + 10 - tc.y, td = Math.hypot(tdx, tdy);
        tc.moving = td > 40;
        if (tc.moving) { tc.x += (tdx / td) * 120 * dt; tc.y += (tdy / td) * 120 * dt; tc.dir = dirOf(tdx, tdy, tc.dir); }
        tc.sayT = Math.max(0, tc.sayT - dt);
        // 마물
        for (const m of s.mons) {
            if (m.dead > 0) { m.dead -= dt; continue; }
            m.hurt = Math.max(0, m.hurt - dt);
            m.hitCd = Math.max(0, m.hitCd - dt);
            const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 1;
            if (Math.abs(m.vx) + Math.abs(m.vy) > 5) {
                // 넉백
                m.x += m.vx * dt; m.y += m.vy * dt;
                m.vx *= 1 - 6 * dt; m.vy *= 1 - 6 * dt;
            } else if (d < 190 && !s.knocked) {
                m.x += (dx / d) * 62 * dt; m.y += (dy / d) * 62 * dt;
                if (Math.abs(dx) > 6) m.flip = dx < 0; // 가로 위치가 거의 같으면 방향을 유지 (좌우 깜빡임 방지)
            } else {
                m.wander -= dt;
                if (m.wander <= 0) { m.wander = rand(1, 2.5); m.vx = rand(-30, 30); m.vy = rand(-30, 30); }
                m.x += m.vx * dt * 0.6; m.y += m.vy * dt * 0.6;
            }
            m.x = clamp(m.x, 30, W - 30);
            m.y = clamp(m.y, 130, H - 20);
            if (!s.knocked && d < 28 && p.inv <= 0 && m.hitCd <= 0) {
                const dmg = Math.max(3, 10 - Math.floor(def / 8));
                p.hp = Math.max(0, p.hp - dmg);
                p.inv = 0.8;
                m.hitCd = 1;
                popup(p.x, p.y - 56, `-${dmg}`, '#f87171');
                if (p.hp <= 0) {
                    s.knocked = true;
                    say(s, '괜찮니?! 실습은 여기까지다, 내가 데려가마.');
                    endPractice(s);
                } else if (p.hp < 40) say(s, '체력이 위험해! 거리를 벌려!');
            }
        }
        s.mons = s.mons.filter(m => m.hp > 0 || m.dead > 0);
        s.spawnCd -= dt;
        const alive = s.mons.filter(m => m.hp > 0).length;
        if (alive < 4 && s.spawnCd <= 0) { s.mons.push(makeMon()); s.spawnCd = 2.5; }
        if (s.kills >= KILL_TARGET && s.herbsGot >= HERB_TARGET && s.scouted) {
            say(s, '세 과제 모두 완료! 오늘 실습은 우수다!');
            endPractice(s);
        } else if (s.left <= 0) {
            say(s, '시간 종료! 모두 집합!');
            endPractice(s);
        }
    };

    const drawField = (ctx: CanvasRenderingContext2D, t: number): boolean => {
        const hasBg = drawSchoolEventBg(ctx, 'school_field_practice.jpg', W, H);
        if (!hasBg) {
            const g = ctx.createLinearGradient(0, 0, 0, H);
            g.addColorStop(0, '#4d7c0f');
            g.addColorStop(1, '#3f6212');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);
            // 흙길
            ctx.strokeStyle = '#a16207';
            ctx.lineWidth = 34;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(START.x - 120, START.y + 30);
            ctx.bezierCurveTo(380, 520, 460, 260, FLAG.x, FLAG.y + 20);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(253,230,138,0.25)';
            ctx.lineWidth = 20;
            ctx.stroke();
            for (const f of FLOWERS) { ctx.fillStyle = f.c; ctx.fillRect(f.x, f.y, 3, 3); }
            for (const r of ROCKS) {
                ctx.fillStyle = '#78716c';
                ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 1.3, r.r, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#a8a29e';
                ctx.beginPath(); ctx.ellipse(r.x - 2, r.y - 2, r.r * 0.7, r.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
            }
        }
        // 정찰 지점 (언덕 + 깃발)
        if (!hasBg) {
            ctx.fillStyle = '#65a30d';
            ctx.beginPath(); ctx.ellipse(FLAG.x, FLAG.y + 10, 70, 26, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#5b3a1a';
        ctx.fillRect(FLAG.x - 2, FLAG.y - 60, 4, 68);
        const sim = simRef.current;
        const wave = Math.sin(t * 5) * 4;
        ctx.fillStyle = sim?.scouted ? '#10b981' : 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.moveTo(FLAG.x + 2, FLAG.y - 60); ctx.lineTo(FLAG.x + 40, FLAG.y - 50 + wave); ctx.lineTo(FLAG.x + 2, FLAG.y - 38); ctx.closePath(); ctx.fill();
        if (!sim?.scouted) {
            ctx.strokeStyle = `rgba(253,224,71,${0.55 + 0.4 * Math.sin(t * 5)})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 5]);
            ctx.beginPath(); ctx.ellipse(FLAG.x, FLAG.y + 8, 50, 18, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.setLineDash([]);
        }
        drawLabel(ctx, '정찰 지점', FLAG.x, FLAG.y + 44, 'rgba(6,78,59,0.9)');
        // 실습 출발 천막 (폴백 전용) + 본부 라벨
        if (!hasBg) {
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath(); ctx.moveTo(40, 560); ctx.lineTo(90, 500); ctx.lineTo(140, 560); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(84, 530, 12, 30);
        }
        drawLabel(ctx, '실습 본부', 90, 584, 'rgba(30,58,138,0.9)');
        return hasBg;
    };

    const drawTrees = (ctx: CanvasRenderingContext2D) => {
        for (const tr of TREES) {
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.beginPath(); ctx.ellipse(tr.x, tr.y + tr.r * 0.6, tr.r, tr.r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#713f12';
            ctx.fillRect(tr.x - 4, tr.y, 8, tr.r * 0.6);
            ctx.fillStyle = '#166534';
            ctx.beginPath(); ctx.arc(tr.x, tr.y - 4, tr.r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#15803d';
            ctx.beginPath(); ctx.arc(tr.x - tr.r * 0.3, tr.y - tr.r * 0.35, tr.r * 0.55, 0, Math.PI * 2); ctx.fill();
        }
    };

    const draw = (ctx: CanvasRenderingContext2D, s: Sim, t: number) => {
        const hasBg = drawField(ctx, t);
        // 약초
        for (const h of s.herbs) {
            if (h.got) continue;
            const glow = 0.5 + 0.5 * Math.sin(t * 4 + h.x);
            ctx.fillStyle = `rgba(134,239,172,${0.25 * glow})`;
            ctx.beginPath(); ctx.arc(h.x, h.y - 6, 16, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 2;
            for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.quadraticCurveTo(h.x + i * 8, h.y - 10, h.x + i * 6, h.y - 16); ctx.stroke(); }
            ctx.fillStyle = '#f0abfc';
            ctx.beginPath(); ctx.arc(h.x, h.y - 16, 3.5, 0, Math.PI * 2); ctx.fill();
        }
        const p = s.player;
        const list: Array<{ y: number; f: () => void }> = [];
        for (const m of s.mons) {
            list.push({
                y: m.y,
                f: () => {
                    const spr = getFieldMonsterSprite(m.url);
                    ctx.save();
                    if (m.dead > 0) { ctx.globalAlpha = m.dead / 0.6; }
                    ctx.fillStyle = 'rgba(0,0,0,0.28)';
                    ctx.beginPath(); ctx.ellipse(m.x, m.y, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
                    const bob = Math.sin(t * 6 + m.x) * 2;
                    if (drawFieldMonsterSheet(ctx, m.url, m, m.x, m.y, m.y + 2, 54, m.flip, m.hurt > 0)) { /* 동작 띠로 그림 */ }
                    else if (spr) drawFieldMonsterSprite(ctx, spr, m.x, m.y + bob * 0.3, 44 * monsterScale(m), m.flip);
                    else { ctx.fillStyle = '#84cc16'; ctx.beginPath(); ctx.ellipse(m.x, m.y - 12 + bob, 16, 13, 0, 0, Math.PI * 2); ctx.fill(); }
                    if (m.hurt > 0) {
                        ctx.globalCompositeOperation = 'lighter';
                        ctx.fillStyle = 'rgba(255,255,255,0.35)';
                        ctx.beginPath(); ctx.arc(m.x, m.y - 20, 20, 0, Math.PI * 2); ctx.fill();
                        ctx.globalCompositeOperation = 'source-over';
                    }
                    ctx.restore();
                    if (m.dead <= 0 && m.hp < m.maxHp) {
                        ctx.fillStyle = 'rgba(15,23,42,0.8)'; ctx.fillRect(m.x - 16, m.y - 52, 32, 5);
                        ctx.fillStyle = '#ef4444'; ctx.fillRect(m.x - 15, m.y - 51, 30 * (m.hp / m.maxHp), 3);
                    }
                }
            });
        }
        const tc = s.teacher;
        list.push({ y: tc.y, f: () => { drawChar(ctx, teacherUrl, tc.x, tc.y, tc.dir, walkFrame(tc.moving, t)); drawLabel(ctx, `선생님 · ${teacherName}`, tc.x, tc.y - 52, 'rgba(30,58,138,0.9)'); } });
        list.push({
            y: p.y,
            f: () => {
                const blink = p.inv > 0 && Math.floor(t * 16) % 2 === 0;
                drawWithDash(ctx, p.x, p.y, () => drawChar(ctx, playerUrl, p.x, p.y, s.knocked ? 'down' : p.dir, walkFrame(p.moving, t), { alpha: blink ? 0.4 : 1 }));
                drawLabel(ctx, character.name || '나', p.x, p.y - 52, 'rgba(180,83,9,0.95)');
                if (p.swing > 0) {
                    const k = 1 - p.swing / 0.28;
                    const base = p.dir === 'right' ? 0 : p.dir === 'left' ? Math.PI : p.dir === 'up' ? -Math.PI / 2 : Math.PI / 2;
                    ctx.strokeStyle = `rgba(255,255,255,${0.9 - k * 0.6})`;
                    ctx.lineWidth = 5;
                    ctx.beginPath(); ctx.arc(p.x, p.y - 18, 32, base - 1.1 + k * 0.6, base + 0.3 + k * 0.8); ctx.stroke();
                }
                if (!s.scouted && Math.hypot(p.x - FLAG.x, p.y - FLAG.y) < 50) drawLabel(ctx, 'Space / 확인 → 깃발 꽂기', p.x, p.y - 70, 'rgba(6,95,70,0.95)');
            }
        });
        list.sort((a, b) => a.y - b.y).forEach(o => o.f());
        if (!hasBg) drawTrees(ctx);
        // 교사 말풍선
        if (tc.sayT > 0) {
            ctx.font = 'bold 12px sans-serif';
            const w = ctx.measureText(tc.say).width + 16;
            const bx = clamp(tc.x, w / 2 + 6, W - w / 2 - 6);
            ctx.fillStyle = 'rgba(255,255,255,0.95)';
            ctx.beginPath(); ctx.roundRect(bx - w / 2, tc.y - 92, w, 24, 8); ctx.fill();
            ctx.fillStyle = '#1e293b';
            ctx.textAlign = 'center';
            ctx.fillText(tc.say, bx, tc.y - 75);
        }
        // HUD: 과제 목록·체력·시간
        ctx.fillStyle = 'rgba(15,23,42,0.85)';
        ctx.beginPath(); ctx.roundRect(12, 12, 230, 96, 10); ctx.fill();
        ctx.textAlign = 'left';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillStyle = '#fde68a';
        ctx.fillText('📋 현장 실습 과제', 24, 32);
        const row = (y: number, ok: boolean, text: string) => { ctx.fillStyle = ok ? '#86efac' : '#e2e8f0'; ctx.font = '12px sans-serif'; ctx.fillText(`${ok ? '✅' : '⬜'} ${text}`, 24, y); };
        row(52, s.kills >= KILL_TARGET, `마물 처치 ${Math.min(s.kills, KILL_TARGET)}/${KILL_TARGET}`);
        row(72, s.herbsGot >= HERB_TARGET, `약초 채집 ${Math.min(s.herbsGot, HERB_TARGET)}/${HERB_TARGET}`);
        row(92, s.scouted, '정찰 지점에 깃발 꽂기');
        ctx.fillStyle = 'rgba(15,23,42,0.85)';
        ctx.beginPath(); ctx.roundRect(W - 232, 12, 220, 52, 10); ctx.fill();
        ctx.fillStyle = '#fca5a5'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('HP', W - 220, 34);
        ctx.fillStyle = '#334155'; ctx.fillRect(W - 194, 25, 170, 10);
        ctx.fillStyle = p.hp > 40 ? '#22c55e' : '#ef4444'; ctx.fillRect(W - 194, 25, 170 * (p.hp / 100), 10);
        ctx.fillStyle = s.left < 15 ? '#fca5a5' : '#fef3c7'; ctx.font = 'bold 13px sans-serif';
        ctx.fillText(`⏱ 남은 시간 ${Math.ceil(s.left)}초`, W - 220, 56);
        if (s.knocked) { ctx.fillStyle = 'rgba(15,23,42,0.45)'; ctx.fillRect(0, 0, W, H); }
    };

    useEffect(() => {
        const canvas = canvasRef.current;
        const wrap = wrapRef.current;
        if (!canvas || !wrap) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        let raf = 0;
        let last = performance.now();
        const resize = () => {
            const r = wrap.getBoundingClientRect();
            const scale = Math.min(r.width / W, r.height / H);
            const dpr = window.devicePixelRatio || 1;
            canvas.style.width = `${W * scale}px`;
            canvas.style.height = `${H * scale}px`;
            canvas.width = Math.round(W * scale * dpr);
            canvas.height = Math.round(H * scale * dpr);
            ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(wrap);
        const loop = (now: number) => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const s = simRef.current;
            if (s) {
                if (phaseRef.current === 'play') update(s, dt);
                draw(ctx, s, now / 1000);
            }
            stepEffects(ctx, particlesRef.current, popupsRef.current, dt);
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => { cancelAnimationFrame(raf); ro.disconnect(); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [playerUrl, teacherUrl]);

    const done = outcome ? (outcome.kills >= KILL_TARGET ? 1 : 0) + (outcome.herbs >= HERB_TARGET ? 1 : 0) + (outcome.scouted ? 1 : 0) : 0;
    const grade = !outcome ? '' : done >= 3 && !outcome.knockedOut ? '우수' : done >= 2 ? '양호' : '미흡';

    return (
        <div className="fixed inset-0 z-[1080] bg-[#0b1220] flex flex-col">
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 bg-[#0c1324] border-b border-emerald-400/20">
                <span className="text-[11px] sm:text-xs font-black text-emerald-100">🌲 중급학교 교외 현장 실습 · {loc?.city || ''} 외곽 들판</span>
                <span className="text-[10px] sm:text-[11px] font-bold text-sky-200">인솔: {teacherName}</span>
            </div>
            <div ref={wrapRef} className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
                <canvas ref={canvasRef} className="block rounded-lg shadow-2xl" />
                {phase === 'intro' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-emerald-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-emerald-300">오늘 수업은 교실 밖에서!</div>
                            <div className="text-xl font-black text-white">🌲 교외 현장 실습</div>
                            <ul className="text-left text-xs text-slate-200 space-y-1.5">
                                <li>• {teacherName}의 인솔로 외곽 들판에서 세 가지 과제를 수행합니다. (제한 {TIME}초)</li>
                                <li>• ⚔ 마물 {KILL_TARGET}마리 처치 — Space / 확인 으로 바라보는 쪽 베기</li>
                                <li>• 🌿 빛나는 약초 {HERB_TARGET}개 채집 — 위로 걸어가면 줍기</li>
                                <li>• 🚩 오른쪽 위 정찰 지점에서 Space / 확인 으로 깃발 꽂기</li>
                                <li className="text-amber-200">• 마물과 부딪히면 체력이 깎이고, 쓰러지면 실습이 끝납니다.</li>
                            </ul>
                            <button onClick={() => setPhase('countdown')} className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-sm">
                                실습 시작! (Space)
                            </button>
                        </div>
                    </div>
                )}
                {phase === 'countdown' && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div key={countdown} className="text-7xl font-black text-emerald-300 drop-shadow-[0_4px_0_rgba(0,0,0,0.6)] animate-pulse">{countdown}</div>
                    </div>
                )}
                {phase === 'final' && outcome && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-emerald-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-emerald-300">현장 실습 평가</div>
                            <div className={`text-4xl font-black ${grade === '우수' ? 'text-amber-300' : grade === '양호' ? 'text-emerald-300' : 'text-slate-300'}`}>{grade}</div>
                            <div className="grid grid-cols-3 gap-2 text-xs">
                                <div className="p-2 rounded-xl bg-white/5 border border-white/10"><div className="text-slate-400">⚔ 처치</div><div className="font-black text-white">{outcome.kills}/{KILL_TARGET}</div></div>
                                <div className="p-2 rounded-xl bg-white/5 border border-white/10"><div className="text-slate-400">🌿 약초</div><div className="font-black text-white">{Math.min(outcome.herbs, HERB_TARGET)}/{HERB_TARGET}</div></div>
                                <div className="p-2 rounded-xl bg-white/5 border border-white/10"><div className="text-slate-400">🚩 정찰</div><div className="font-black text-white">{outcome.scouted ? '완료' : '미완'}</div></div>
                            </div>
                            {outcome.knockedOut && <div className="text-[11px] text-rose-300">도중에 쓰러져 선생님이 데려왔습니다.</div>}
                            <button onClick={() => onFinish(outcome)} className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black text-sm">
                                학교로 돌아가기
                            </button>
                        </div>
                    </div>
                )}
                {(phase === 'play' || phase === 'countdown') && (
                    <UnifiedCanvasDpad dpadDirRef={dpadDirRef} dpadVectorRef={dpadVectorRef} onInteract={interact} />
                )}
            </div>
        </div>
    );
};

export default FieldPracticeCanvas;
