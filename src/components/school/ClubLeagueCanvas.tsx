/**
 * 중급학교 동아리 대항전 — 3인 파티 실시간 교류전 (8강 → 4강 → 결승)
 *  Space / 확인: 기본 공격 (동아리에 따라 근접 베기 / 원거리 사격)
 *  Q / 스킬 버튼: 동아리 전용 기술 (게이지가 차면 사용)
 */
import { dashBoost, dashInput, drawWithDash } from '../../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, ClubType, SimpleStudent } from '../../types';
import { loadRpgSpriteImage, resolveEntityRpgSprite, SpriteDirection } from '../../services/rpgSpriteManifest';
import { LEAGUE_STAGES, LeagueStage, RivalSchoolTeam } from '../../services/middleSchoolEventService';
import { UnifiedCanvasDpad } from '../UnifiedCanvasDpad';
import { drawChar, drawLabel, drawSchoolEventBg, Particle, Popup, spawnBurst, stepEffects, walkFrame } from './schoolEventDraw';

export interface LeagueRunResult {
    reached: LeagueStage;
    championship: boolean;
    friend: SimpleStudent | null;
}

interface Props {
    character: Character;
    partners: SimpleStudent[];
    bracket: RivalSchoolTeam[];
    onFinish: (r: LeagueRunResult) => void;
}

type Phase = 'intro' | 'countdown' | 'play' | 'result' | 'final';
type Style = 'melee' | 'ranged';
const W = 960;
const H = 600;
const MATCH_TIME = 60;
const ARENA = { x0: 90, y0: 160, x1: 870, y1: 560 };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const CLUB_SKILL: Record<string, { name: string; emoji: string; desc: string; color: string; style: Style }> = {
    [ClubType.MELEE]: { name: '회전 베기', emoji: '🌀', desc: '주변 모든 상대를 크게 벤다', color: '#f97316', style: 'melee' },
    [ClubType.RANGED]: { name: '부채꼴 3연사', emoji: '🏹', desc: '화살 세 발을 부채꼴로 쏜다', color: '#22d3ee', style: 'ranged' },
    [ClubType.MAGIC_ENG]: { name: '마도 화염구', emoji: '🔥', desc: '맞은 곳 주변이 폭발한다', color: '#a855f7', style: 'ranged' },
    [ClubType.COUNCIL]: { name: '단결의 구호', emoji: '📣', desc: '우리 팀 체력 회복 + 공격력 상승', color: '#facc15', style: 'melee' },
    [ClubType.DISCIPLINARY]: { name: '방패 돌진', emoji: '🛡', desc: '앞으로 돌진해 부딪힌 상대를 기절시킨다', color: '#60a5fa', style: 'melee' }
};

interface Unit {
    key: string;
    name: string;
    url: string;
    team: 'our' | 'opp';
    style: Style;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    atk: number;
    atkCd: number;
    dir: SpriteDirection;
    moving: boolean;
    hurt: number;
    stun: number;
    down: boolean;
    isPlayer: boolean;
    captain: boolean;
    student?: SimpleStudent;
    swing: number;
}
interface Shot { x: number; y: number; vx: number; vy: number; team: 'our' | 'opp'; dmg: number; life: number; kind: 'arrow' | 'orb' | 'fire' }
interface Sim {
    t: number;
    left: number;
    units: Unit[];
    shots: Shot[];
    skill: number; // 0~1
    buff: number;
    dash: number;
    dashDir: { x: number; y: number };
    endAt: number | null;
}

const ClubLeagueCanvas: React.FC<Props> = ({ character, partners, bracket, onFinish }) => {
    const loc = character.currentLocation;
    const stats = (character.stats || {}) as any;
    const club = character.clubData?.joinedClub || ClubType.MELEE;
    const skillInfo = CLUB_SKILL[club] || CLUB_SKILL[ClubType.MELEE];
    const ourSchool = character.schoolData?.schoolName || `${loc?.city || ''} 중급학교`;

    const urlOf = useCallback((s: any) => resolveEntityRpgSprite(s, loc?.region, loc?.nation).url, [loc?.region, loc?.nation]);
    const playerUrl = useMemo(() => urlOf(character), [character, urlOf]);
    useEffect(() => {
        [playerUrl, ...partners.map(urlOf), ...bracket.flatMap(b => b.members.map(urlOf))].forEach(u => u && loadRpgSpriteImage(u));
    }, [playerUrl, partners, bracket, urlOf]);

    const [round, setRound] = useState(0);
    const [phase, setPhase] = useState<Phase>('intro');
    const [countdown, setCountdown] = useState(3);
    const [won, setWon] = useState<boolean | null>(null);
    const [skillReady, setSkillReady] = useState(false);
    const phaseRef = useRef<Phase>('intro');
    phaseRef.current = phase;
    const team = bracket[round];

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const wrapRef = useRef<HTMLDivElement>(null);
    const keysRef = useRef<Set<string>>(new Set());
    const dpadDirRef = useRef<SpriteDirection | null>(null);
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const particlesRef = useRef<Particle[]>([]);
    const popupsRef = useRef<Popup[]>([]);
    const simRef = useRef<Sim | null>(null);
    const finishedRef = useRef(false);

    const popup = (x: number, y: number, text: string, c = '#fde047') => popupsRef.current.push({ x, y, text, c, life: 1.1 });

    // 경기 준비
    useEffect(() => {
        const t = bracket[round];
        if (!t) return;
        const playerAtk = 9 + Math.floor((skillInfo.style === 'melee' ? stats.str || 10 : club === ClubType.MAGIC_ENG ? stats.int || 10 : stats.agi || 10) / 5);
        const playerHp = 100 + Math.floor((stats.def || 10) / 2);
        const units: Unit[] = [
            { key: 'me', name: character.name || '나', url: playerUrl, team: 'our', style: skillInfo.style, x: 200, y: 360, hp: playerHp, maxHp: playerHp, atk: playerAtk, atkCd: 0, dir: 'right', moving: false, hurt: 0, stun: 0, down: false, isPlayer: true, captain: true, swing: 0 },
            ...partners.slice(0, 2).map((p, i): Unit => ({
                key: `ally${i}`, name: p.name, url: urlOf(p), team: 'our', style: i === 0 ? 'melee' : 'ranged',
                x: 170, y: i === 0 ? 260 : 460, hp: 90, maxHp: 90, atk: 7 + Math.floor((p.level || 15) / 6), atkCd: rand(0.3, 1),
                dir: 'right', moving: false, hurt: 0, stun: 0, down: false, isPlayer: false, captain: false, student: p, swing: 0
            })),
            ...t.members.map((m, i): Unit => {
                const hp = 80 + t.power * 15 + (i === 0 ? 20 : 0);
                return {
                    key: `opp${i}`, name: m.name, url: urlOf(m), team: 'opp', style: i === 2 ? 'ranged' : 'melee',
                    x: 770, y: [360, 260, 460][i], hp, maxHp: hp, atk: 5 + t.power * 2 + (i === 0 ? 2 : 0), atkCd: rand(0.6, 1.4),
                    dir: 'left', moving: false, hurt: 0, stun: 0, down: false, isPlayer: false, captain: i === 0, student: m, swing: 0
                };
            })
        ];
        simRef.current = { t: 0, left: MATCH_TIME, units, shots: [], skill: 0.3, buff: 0, dash: 0, dashDir: { x: 1, y: 0 }, endAt: null };
        particlesRef.current = [];
        popupsRef.current = [];
        finishedRef.current = false;
        setSkillReady(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [round, bracket]);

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

    const hitUnit = (s: Sim, u: Unit, dmg: number, from?: Unit) => {
        if (u.down) return;
        u.hp = Math.max(0, u.hp - dmg);
        u.hurt = 0.18;
        popup(u.x, u.y - 52, `-${dmg}`, u.team === 'our' ? '#fca5a5' : '#fde047');
        if (from?.team === 'our') s.skill = Math.min(1, s.skill + 0.07);
        if (u.hp <= 0) {
            u.down = true;
            spawnBurst(particlesRef.current, u.x, u.y - 24, 16, u.team === 'opp' ? ['#f87171', '#fff'] : ['#38bdf8', '#fff']);
            popup(u.x, u.y - 70, u.isPlayer ? '전투 불능!' : `${u.name} 탈락`, '#f8fafc');
        }
    };

    const nearestFoe = (s: Sim, u: Unit) => {
        let best: Unit | null = null, bd = Infinity;
        for (const o of s.units) {
            if (o.down || o.team === u.team) continue;
            const d = Math.hypot(o.x - u.x, o.y - u.y);
            if (d < bd) { bd = d; best = o; }
        }
        return { foe: best, dist: bd };
    };

    const facingVec = (u: Unit) => ({ x: u.dir === 'left' ? -1 : u.dir === 'right' ? 1 : 0, y: u.dir === 'up' ? -1 : u.dir === 'down' ? 1 : 0 });

    const attack = (s: Sim, u: Unit, target?: Unit | null) => {
        const buff = u.team === 'our' && s.buff > 0 ? 1.4 : 1;
        const dmg = Math.round(u.atk * buff * rand(0.85, 1.15));
        if (u.style === 'melee') {
            u.swing = 0.25;
            const f = target ? { x: Math.sign(target.x - u.x), y: 0 } : facingVec(u);
            const cx = u.x + f.x * 28, cy = u.y - 16 + f.y * 24;
            for (const o of s.units) {
                if (o.down || o.team === u.team) continue;
                if (Math.hypot(o.x - cx, o.y - 16 - cy) < 40) hitUnit(s, o, dmg, u);
            }
        } else {
            let vx: number, vy: number;
            if (target) { const d = Math.hypot(target.x - u.x, target.y - u.y) || 1; vx = (target.x - u.x) / d; vy = (target.y - u.y) / d; }
            else { const f = facingVec(u); vx = f.x; vy = f.y; }
            const kind: Shot['kind'] = u.isPlayer && club === ClubType.MAGIC_ENG ? 'orb' : 'arrow';
            s.shots.push({ x: u.x, y: u.y - 22, vx: vx * 420, vy: vy * 420, team: u.team, dmg, life: 0.8, kind });
        }
    };

    const triggerSkill = useCallback(() => {
        const s = simRef.current;
        if (!s || phaseRef.current !== 'play' || s.skill < 1 || s.endAt !== null) return;
        const me = s.units.find(u => u.isPlayer)!;
        if (me.down) return;
        s.skill = 0;
        setSkillReady(false);
        const buff = s.buff > 0 ? 1.4 : 1;
        popup(me.x, me.y - 80, `${skillInfo.emoji} ${skillInfo.name}!`, skillInfo.color);
        if (club === ClubType.MELEE) {
            me.swing = 0.5;
            spawnBurst(particlesRef.current, me.x, me.y - 20, 30, ['#f97316', '#fde047', '#fff'], 1);
            s.units.forEach(o => { if (!o.down && o.team === 'opp' && Math.hypot(o.x - me.x, o.y - me.y) < 110) hitUnit(s, o, Math.round(me.atk * 2.2 * buff), me); });
        } else if (club === ClubType.RANGED) {
            const { foe } = nearestFoe(s, me);
            const base = foe ? Math.atan2(foe.y - me.y, foe.x - me.x) : me.dir === 'left' ? Math.PI : 0;
            [-0.25, 0, 0.25].forEach(a => s.shots.push({ x: me.x, y: me.y - 22, vx: Math.cos(base + a) * 480, vy: Math.sin(base + a) * 480, team: 'our', dmg: Math.round(me.atk * 1.6 * buff), life: 0.9, kind: 'arrow' }));
        } else if (club === ClubType.MAGIC_ENG) {
            const { foe } = nearestFoe(s, me);
            const base = foe ? Math.atan2(foe.y - me.y, foe.x - me.x) : me.dir === 'left' ? Math.PI : 0;
            s.shots.push({ x: me.x, y: me.y - 22, vx: Math.cos(base) * 360, vy: Math.sin(base) * 360, team: 'our', dmg: Math.round(me.atk * 2.4 * buff), life: 1.2, kind: 'fire' });
        } else if (club === ClubType.COUNCIL) {
            s.buff = 6;
            s.units.forEach(u => { if (u.team === 'our' && !u.down) { u.hp = Math.min(u.maxHp, u.hp + 30); spawnBurst(particlesRef.current, u.x, u.y - 30, 12, ['#facc15', '#86efac', '#fff'], 0.6); } });
        } else {
            s.dash = 0.4;
            const f = facingVec(me);
            s.dashDir = f.x === 0 && f.y === 0 ? { x: 1, y: 0 } : f;
        }
    }, [club, skillInfo]);

    const interact = useCallback(() => {
        if (phaseRef.current === 'intro') { setPhase('countdown'); return; }
        if (phaseRef.current !== 'play') return;
        const s = simRef.current;
        if (!s || s.endAt !== null) return;
        const me = s.units.find(u => u.isPlayer)!;
        if (me.down || me.atkCd > 0 || me.stun > 0) return;
        me.atkCd = me.style === 'melee' ? 0.35 : 0.45;
        // 원거리는 가까운 상대 자동 조준
        attack(s, me, me.style === 'ranged' ? nearestFoe(s, me).foe : null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            if ([' ', 'Enter', 'e', 'E'].includes(e.key)) { e.preventDefault(); if (!e.repeat) interact(); return; }
            if ((e.key === 'q' || e.key === 'Q') && !e.repeat) { triggerSkill(); return; }
            if (e.key.startsWith('Arrow')) e.preventDefault();
            keysRef.current.add(e.key);
        };
        const up = (e: KeyboardEvent) => keysRef.current.delete(e.key);
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
    }, [interact, triggerSkill]);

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

    const finishMatch = (s: Sim, victory: boolean) => {
        if (finishedRef.current) return;
        finishedRef.current = true;
        s.endAt = s.t;
        setWon(victory);
        if (victory) for (let i = 0; i < 4; i++) spawnBurst(particlesRef.current, rand(200, 760), rand(160, 300), 24, ['#fde047', '#38bdf8', '#fff', '#f472b6'], 1.1);
        window.setTimeout(() => setPhase('result'), 1200);
    };

    const update = (s: Sim, dt: number) => {
        s.t += dt;
        if (s.endAt !== null) return;
        s.left = Math.max(0, s.left - dt);
        s.buff = Math.max(0, s.buff - dt);
        const prevReady = s.skill >= 1;
        s.skill = Math.min(1, s.skill + dt * 0.05);
        if (!prevReady && s.skill >= 1) setSkillReady(true);
        for (const u of s.units) {
            u.atkCd = Math.max(0, u.atkCd - dt);
            u.hurt = Math.max(0, u.hurt - dt);
            u.stun = Math.max(0, u.stun - dt);
            u.swing = Math.max(0, u.swing - dt);
            if (u.down) continue;
            if (u.isPlayer) {
                if (s.dash > 0) {
                    s.dash -= dt;
                    u.x += s.dashDir.x * 520 * dt;
                    u.y += s.dashDir.y * 520 * dt;
                    for (const o of s.units) {
                        if (!o.down && o.team === 'opp' && o.stun <= 0 && Math.hypot(o.x - u.x, o.y - u.y) < 40) {
                            hitUnit(s, o, Math.round(u.atk * 1.8), u);
                            o.stun = 1.8;
                            o.x += s.dashDir.x * 40;
                        }
                    }
                } else if (u.stun <= 0) {
                    const { vx, vy } = moveInput();
                    u.moving = vx !== 0 || vy !== 0;
                    u.dir = dirOf(vx, vy, u.dir);
                    const sp = 150 + Math.min(40, (stats.agi || 10) * 0.4);
                    u.x += vx * sp * dashBoost() * dt;
                    u.y += vy * sp * dashBoost() * dt;
                }
            } else if (u.stun <= 0) {
                const { foe, dist } = nearestFoe(s, u);
                if (!foe) { u.moving = false; continue; }
                const want = u.style === 'melee' ? 30 : 200;
                const dx = foe.x - u.x, dy = foe.y - u.y;
                if (dist > want + 6 || (u.style === 'ranged' && Math.abs(dy) > 60 && dist > 120)) {
                    const sp = u.team === 'opp' ? 95 + (team?.power || 1) * 8 : 110;
                    u.x += (dx / dist) * sp * dt;
                    u.y += (dy / dist) * sp * dt;
                    u.moving = true;
                } else if (u.style === 'ranged' && dist < 110) {
                    u.x -= (dx / dist) * 80 * dt;
                    u.y -= (dy / dist) * 40 * dt;
                    u.moving = true;
                } else {
                    u.moving = false;
                    if (u.atkCd <= 0) {
                        u.atkCd = u.style === 'melee' ? rand(0.8, 1.2) : rand(1.1, 1.5);
                        if (u.team === 'opp') u.atkCd *= 1.15 - (team?.power || 1) * 0.07;
                        attack(s, u, foe);
                    }
                }
                u.dir = dirOf(dx, Math.abs(dx) > Math.abs(dy) ? 0 : dy, u.dir);
            }
            u.x = clamp(u.x, ARENA.x0 + 10, ARENA.x1 - 10);
            u.y = clamp(u.y, ARENA.y0 + 30, ARENA.y1 - 6);
        }
        // 몸끼리 살짝 밀어내기
        for (let i = 0; i < s.units.length; i++) for (let j = i + 1; j < s.units.length; j++) {
            const a = s.units[i], b = s.units[j];
            if (a.down || b.down) continue;
            const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
            if (d > 0 && d < 22) { const push = (22 - d) / 2; a.x -= (dx / d) * push; a.y -= (dy / d) * push; b.x += (dx / d) * push; b.y += (dy / d) * push; }
        }
        // 투사체
        for (let i = s.shots.length - 1; i >= 0; i--) {
            const sh = s.shots[i];
            sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.life -= dt;
            let hit: Unit | null = null;
            for (const o of s.units) if (!o.down && o.team !== sh.team && Math.hypot(o.x - sh.x, o.y - 22 - sh.y) < 20) { hit = o; break; }
            if (hit) {
                const from = s.units.find(u => u.team === sh.team);
                if (sh.kind === 'fire') {
                    spawnBurst(particlesRef.current, sh.x, sh.y, 30, ['#a855f7', '#f97316', '#fde047'], 1);
                    s.units.forEach(o => { if (!o.down && o.team !== sh.team && Math.hypot(o.x - sh.x, o.y - 22 - sh.y) < 90) hitUnit(s, o, sh.dmg, from); });
                } else hitUnit(s, hit, sh.dmg, from);
                s.shots.splice(i, 1);
            } else if (sh.life <= 0 || sh.x < ARENA.x0 - 20 || sh.x > ARENA.x1 + 20) s.shots.splice(i, 1);
        }
        const ourAlive = s.units.filter(u => u.team === 'our' && !u.down);
        const oppAlive = s.units.filter(u => u.team === 'opp' && !u.down);
        if (oppAlive.length === 0) finishMatch(s, true);
        else if (ourAlive.length === 0) finishMatch(s, false);
        else if (s.left <= 0) {
            const ratio = (team: 'our' | 'opp') => {
                const us = s.units.filter(u => u.team === team);
                return us.reduce((a, u) => a + u.hp, 0) / us.reduce((a, u) => a + u.maxHp, 0);
            };
            finishMatch(s, ratio('our') >= ratio('opp'));
        }
    };

    const drawArena = (ctx: CanvasRenderingContext2D, t: number) => {
        const hasBg = drawSchoolEventBg(ctx, 'school_club_league.jpg', W, H);
        if (!hasBg) {
            // 체육관 벽 + 관중
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#334155';
            ctx.fillRect(0, 0, W, 130);
            for (let i = 0; i < 60; i++) {
                const x = 12 + ((i * 97) % (W - 24));
                const row = i % 3;
                const jump = Math.max(0, Math.sin(t * 5 + i)) * 3;
                ctx.fillStyle = i % 2 ? '#38bdf8' : '#f87171';
                ctx.beginPath(); ctx.arc(x, 40 + row * 26 - jump, 7, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fde2c4';
                ctx.beginPath(); ctx.arc(x, 32 + row * 26 - jump, 4, 0, Math.PI * 2); ctx.fill();
            }
        }
        // 양 학교 현수막
        const banner = (x: number, text: string, c: string) => {
            ctx.fillStyle = c;
            ctx.beginPath(); ctx.roundRect(x - 150, 112, 300, 30, 6); ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(text, x, 132);
        };
        banner(240, `🏫 ${ourSchool}`, '#1d4ed8');
        banner(720, `🏫 ${team?.schoolName || ''}`, '#b91c1c');
        if (hasBg) return;
        // 코트 바닥 (폴백 전용)
        ctx.fillStyle = '#b45309';
        ctx.fillRect(ARENA.x0, ARENA.y0, ARENA.x1 - ARENA.x0, ARENA.y1 - ARENA.y0);
        ctx.fillStyle = 'rgba(0,0,0,0.06)';
        for (let x = ARENA.x0; x < ARENA.x1; x += 30) ctx.fillRect(x, ARENA.y0, 1, ARENA.y1 - ARENA.y0);
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 3;
        ctx.strokeRect(ARENA.x0, ARENA.y0, ARENA.x1 - ARENA.x0, ARENA.y1 - ARENA.y0);
        ctx.beginPath(); ctx.moveTo(W / 2, ARENA.y0); ctx.lineTo(W / 2, ARENA.y1); ctx.stroke();
        ctx.beginPath(); ctx.arc(W / 2, (ARENA.y0 + ARENA.y1) / 2, 50, 0, Math.PI * 2); ctx.stroke();
    };

    const draw = (ctx: CanvasRenderingContext2D, s: Sim, t: number) => {
        drawArena(ctx, t);
        const sorted = [...s.units].sort((a, b) => a.y - b.y);
        for (const u of sorted) {
            const color = u.team === 'our' ? '#38bdf8' : '#f87171';
            ctx.save();
            if (u.down) ctx.globalAlpha = 0.35;
            // 발밑 팀 고리
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(u.x, u.y, 16, 6, 0, 0, Math.PI * 2); ctx.stroke();
            drawWithDash(ctx, u.x, u.y, () => drawChar(ctx, u.url, u.x, u.y, u.down ? 'down' : u.dir, walkFrame(u.moving, t + u.x * 0.01), {
                band: color, flash: u.hurt > 0, scale: u.captain && u.team === 'opp' ? 1.08 : 1
            }), u.isPlayer);
            ctx.restore();
            if (u.swing > 0 && !u.down) {
                const k = u.isPlayer && club === ClubType.MELEE && u.swing > 0.25 ? 1 : 0;
                ctx.strokeStyle = k ? 'rgba(249,115,22,0.8)' : 'rgba(255,255,255,0.8)';
                ctx.lineWidth = 4;
                if (k) { ctx.beginPath(); ctx.arc(u.x, u.y - 18, 100 * (1 - (u.swing - 0.25) / 0.25), 0, Math.PI * 2); ctx.stroke(); }
                else {
                    const f = facingVec(u);
                    const base = Math.atan2(f.y, f.x || (u.team === 'our' ? 1 : -1));
                    ctx.beginPath(); ctx.arc(u.x, u.y - 18, 30, base - 1, base + 1); ctx.stroke();
                }
            }
            if (u.stun > 0 && !u.down) { ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('💫', u.x, u.y - 58); }
            if (!u.down) {
                ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(u.x - 18, u.y - 54, 36, 5);
                ctx.fillStyle = u.team === 'our' ? '#22c55e' : '#ef4444'; ctx.fillRect(u.x - 17, u.y - 53, 34 * (u.hp / u.maxHp), 3);
                drawLabel(ctx, u.isPlayer ? `${u.name} (나)` : u.captain && u.team === 'opp' ? `👑 ${u.name}` : u.name, u.x, u.y - 60, u.isPlayer ? 'rgba(180,83,9,0.95)' : u.team === 'our' ? 'rgba(3,105,161,0.9)' : 'rgba(153,27,27,0.9)');
            }
        }
        if (s.buff > 0) {
            ctx.fillStyle = `rgba(250,204,21,${0.06 + 0.04 * Math.sin(t * 8)})`;
            ctx.fillRect(ARENA.x0, ARENA.y0, ARENA.x1 - ARENA.x0, ARENA.y1 - ARENA.y0);
        }
        for (const sh of s.shots) {
            if (sh.kind === 'arrow') {
                const a = Math.atan2(sh.vy, sh.vx);
                ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(a);
                ctx.fillStyle = sh.team === 'our' ? '#e0f2fe' : '#fecaca';
                ctx.fillRect(-10, -1, 18, 2);
                ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(4, -4); ctx.lineTo(4, 4); ctx.closePath(); ctx.fill();
                ctx.restore();
            } else {
                const r = sh.kind === 'fire' ? 11 : 6;
                const g = ctx.createRadialGradient(sh.x, sh.y, 1, sh.x, sh.y, r * 2);
                g.addColorStop(0, '#fff');
                g.addColorStop(0.4, sh.kind === 'fire' ? '#f97316' : '#c084fc');
                g.addColorStop(1, 'rgba(168,85,247,0)');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(sh.x, sh.y, r * 2, 0, Math.PI * 2); ctx.fill();
            }
        }
        // 상단 HUD: 시간 · 스킬 게이지
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.beginPath(); ctx.roundRect(W / 2 - 60, 150, 120, 28, 10); ctx.fill();
        ctx.fillStyle = s.left < 10 ? '#fca5a5' : '#fef3c7';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⏱ ${Math.ceil(s.left)}`, W / 2, 170);
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.beginPath(); ctx.roundRect(W / 2 - 130, ARENA.y1 + 10, 260, 22, 8); ctx.fill();
        ctx.fillStyle = s.skill >= 1 ? skillInfo.color : '#475569';
        ctx.fillRect(W / 2 - 126, ARENA.y1 + 14, 252 * s.skill, 14);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(s.skill >= 1 ? `${skillInfo.emoji} ${skillInfo.name} 준비! (Q)` : `${skillInfo.emoji} ${skillInfo.name} 충전 중`, W / 2, ARENA.y1 + 25);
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
    }, [playerUrl, round]);

    const stageLabel = LEAGUE_STAGES[round]?.label || '';
    const lastRound = round >= LEAGUE_STAGES.length - 1;
    const friendFrom = team?.members[0] || null;

    const afterResult = () => {
        if (won && !lastRound) { setRound(r => r + 1); setWon(null); setPhase('intro'); return; }
        setPhase('final');
    };

    return (
        <div className="fixed inset-0 z-[1080] bg-[#0b1220] flex flex-col">
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 bg-[#0c1324] border-b border-sky-400/20">
                <div className="flex items-center gap-1.5">
                    {LEAGUE_STAGES.map((st, i) => (
                        <span key={st.stage} className={`px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold border ${i === round ? 'bg-sky-500/25 border-sky-400 text-sky-100' : i < round ? 'bg-emerald-900/40 border-emerald-500/40 text-emerald-200' : 'bg-white/5 border-white/10 text-slate-400'}`}>
                            {st.label} · {bracket[i]?.city}
                        </span>
                    ))}
                </div>
                <span className="text-[10px] sm:text-[11px] font-bold text-amber-200">{club} 대표</span>
            </div>
            <div ref={wrapRef} className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
                <canvas ref={canvasRef} className="block rounded-lg shadow-2xl" />

                {phase === 'intro' && team && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-sky-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-sky-300">동아리 대항전 {stageLabel}</div>
                            <div className="text-lg font-black text-white">{ourSchool} <span className="text-slate-400">vs</span> {team.schoolName}</div>
                            <div className="text-xs text-slate-300">상대 대표: 👑 {team.members[0]?.name} · {team.members[1]?.name} · {team.members[2]?.name}</div>
                            <ul className="text-left text-xs text-slate-200 space-y-1.5">
                                <li>• 방향키 / D패드로 이동, Space / 확인 으로 {skillInfo.style === 'melee' ? '근접 공격' : '가까운 상대에게 사격'}</li>
                                <li>• 게이지가 차면 Q / 스킬 버튼: {skillInfo.emoji} <b>{skillInfo.name}</b> — {skillInfo.desc}</li>
                                <li>• 상대 셋을 모두 쓰러뜨리면 승리. {MATCH_TIME}초가 지나면 남은 체력 비율로 판정</li>
                                <li>• 동료: {partners.map(p => p.name).join(' · ')}</li>
                            </ul>
                            <button onClick={() => setPhase('countdown')} className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white font-black text-sm">
                                경기 시작! (Space)
                            </button>
                        </div>
                    </div>
                )}
                {phase === 'countdown' && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div key={countdown} className="text-7xl font-black text-sky-300 drop-shadow-[0_4px_0_rgba(0,0,0,0.6)] animate-pulse">{countdown}</div>
                    </div>
                )}
                {phase === 'result' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-sky-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-sky-300">{stageLabel} 결과</div>
                            <div className={`text-3xl font-black ${won ? 'text-amber-300' : 'text-slate-300'}`}>{won ? (lastRound ? '🏆 우승!' : '승리!') : '패배…'}</div>
                            <div className="text-xs text-slate-300">
                                {won ? (lastRound ? '결승에서 승리했습니다! 동아리 대항전 정상에 올랐습니다.' : `${team?.schoolName}을(를) 꺾고 ${LEAGUE_STAGES[round + 1]?.label}에 올랐습니다!`) : `${team?.schoolName}에 아쉽게 졌습니다.`}
                            </div>
                            <button onClick={afterResult} className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-sm">
                                {won && !lastRound ? `다음 경기: ${LEAGUE_STAGES[round + 1]?.label}` : '대항전 마무리'}
                            </button>
                        </div>
                    </div>
                )}
                {phase === 'final' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/55 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-amber-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-amber-300">경기 후 인사</div>
                            <div className="text-sm text-slate-200">
                                {team?.schoolName}의 주장 <b className="text-white">{friendFrom?.name}</b>이(가) 손을 내밀었습니다.
                                <br />"좋은 경기였어. 다음에 또 겨루자!"
                            </div>
                            <button
                                onClick={() => onFinish({ reached: LEAGUE_STAGES[round].stage, championship: Boolean(won && lastRound), friend: friendFrom })}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-sm"
                            >
                                🤝 악수하고 연락처 교환
                            </button>
                        </div>
                    </div>
                )}
                {(phase === 'play' || phase === 'countdown') && (
                    <>
                        <UnifiedCanvasDpad dpadDirRef={dpadDirRef} dpadVectorRef={dpadVectorRef} onInteract={interact} />
                        <button
                            onPointerDown={e => { e.preventDefault(); triggerSkill(); }}
                            className={`absolute bottom-4 right-4 w-20 h-20 rounded-full border-2 font-black text-xs shadow-lg select-none ${skillReady ? 'animate-pulse text-white' : 'text-slate-400 opacity-70'}`}
                            style={{ borderColor: skillInfo.color, background: skillReady ? `${skillInfo.color}cc` : 'rgba(15,23,42,0.85)', touchAction: 'none' }}
                        >
                            <div className="text-2xl">{skillInfo.emoji}</div>
                            스킬 (Q)
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};

export default ClubLeagueCanvas;
