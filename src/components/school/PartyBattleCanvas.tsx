/**
 * 고급 레귤러스 학교 실전 과제 — 파티 실시간 전투 캔버스
 *  mode 'dungeon': 합동 던전 토벌 (방 3개 → 보스방, 방을 비우면 오른쪽 문이 열림)
 *  mode 'waves'  : 팀 전투 수행평가 (3웨이브, 리더 지시: 1 집중 / 2 방어 / 3 돌격)
 *  Space / 확인: 기본 공격 · Q / 스킬 버튼: 필살기
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, SimpleStudent } from '../../types';
import { loadRpgSpriteImage, resolveEntityRpgSprite, SpriteDirection } from '../../services/rpgSpriteManifest';
import { getMonsterInfo, getMonsterPoolForBand, NATION_THEMES } from '../../monsterfield';
import { drawFieldMonsterSprite, getFieldMonsterSprite } from '../../services/fieldMonsterSprite';
import type { DungeonOutcome, TeamBattleOutcome } from '../../services/highSchoolBattleService';
import { UnifiedCanvasDpad } from '../UnifiedCanvasDpad';
import { drawChar, drawLabel, Particle, Popup, spawnBurst, stepEffects, walkFrame } from './schoolEventDraw';

type Order = 'focus' | 'guard' | 'charge' | null;
type Role = 'tank' | 'ranged' | 'healer' | 'melee';

interface Props {
    character: Character;
    mode: 'dungeon' | 'waves';
    allies: Array<{ student: SimpleStudent; role: Role; tag?: string }>;
    /** waves 모드: 누가 리더인가 (player면 플레이어가 지시) */
    leader?: 'player' | 'npc';
    onFinishDungeon?: (o: DungeonOutcome) => void;
    onFinishWaves?: (o: TeamBattleOutcome) => void;
}

const W = 960;
const H = 600;
const AR = { x0: 70, y0: 170, x1: 890, y1: 560 };
const DUNGEON_TIME = 180;
const WAVES_TIME = 120;
const DOOR = { x: AR.x1 - 6, y: 365 };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

interface Unit {
    key: string;
    name: string;
    url: string; // RPG 스프라이트 또는 몬스터 그림
    monster: boolean;
    side: 'ally' | 'foe';
    role: Role;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    atk: number;
    speed: number;
    atkCd: number;
    healCd: number;
    dir: SpriteDirection;
    moving: boolean;
    hurt: number;
    down: boolean;
    isPlayer: boolean;
    boss: boolean;
    size: number;
    swing: number;
    tag?: string;
    slamCd: number;
}
interface Shot { x: number; y: number; vx: number; vy: number; side: 'ally' | 'foe'; dmg: number; life: number; kind: 'arrow' | 'orb' | 'heal' }
interface Slam { x: number; y: number; r: number; t: number; dmg: number }
interface Sim {
    t: number;
    left: number;
    units: Unit[];
    shots: Shot[];
    slams: Slam[];
    skill: number;
    stage: number; // 던전: 방 번호(0~3, 3=보스) / 웨이브: 0~2
    cleared: number;
    doorOpen: boolean;
    fade: number;
    bossDown: boolean;
    order: Order;
    orderT: number;
    focusKey: string | null;
    npcOrderCd: number;
    teamwork: number;
    bubble: { key: string; text: string; life: number } | null;
    over: boolean;
}

const ORDER_INFO: Record<Exclude<Order, null>, { label: string; emoji: string; desc: string; color: string }> = {
    focus: { label: '집중 공격', emoji: '🎯', desc: '표시한 적 하나를 다 같이 노린다', color: '#f87171' },
    guard: { label: '방어 진형', emoji: '🛡', desc: '리더 곁에 모여 받는 피해 감소', color: '#60a5fa' },
    charge: { label: '돌격', emoji: '⚔', desc: '공격 속도와 이동 속도 상승', color: '#fbbf24' }
};

const PartyBattleCanvas: React.FC<Props> = ({ character, mode, allies, leader = 'player', onFinishDungeon, onFinishWaves }) => {
    const loc = character.currentLocation;
    const stats = (character.stats || {}) as any;
    const magic = (stats.int || 10) > (stats.str || 10);
    const playerLeads = mode === 'waves' && leader === 'player';
    const npcLeader = mode === 'waves' && leader === 'npc' ? allies[0] : null;

    const urlOf = useCallback((s: any) => resolveEntityRpgSprite(s, loc?.region, loc?.nation).url, [loc?.region, loc?.nation]);
    const playerUrl = useMemo(() => urlOf(character), [character, urlOf]);
    const pools = useMemo(() => {
        const theme = NATION_THEMES[loc?.city || ''] || NATION_THEMES[loc?.nation || ''] || NATION_THEMES[loc?.region || ''] || NATION_THEMES['default'];
        const toList = (band: string) => getMonsterPoolForBand(theme, band).map(e => {
            const name = typeof e === 'string' ? e : e.name;
            return { name, url: getMonsterInfo(name).visualUrl || '' };
        });
        const low = toList('beginner');
        const mid = toList('lower');
        const big = toList('intermediate');
        return { low: low.length ? low : mid, mid: mid.length ? mid : low, big: big.length ? big : mid };
    }, [loc?.city, loc?.nation, loc?.region]);

    useEffect(() => {
        [playerUrl, ...allies.map(a => urlOf(a.student))].forEach(u => u && loadRpgSpriteImage(u));
        [...pools.low, ...pools.mid, ...pools.big].forEach(m => getFieldMonsterSprite(m.url));
    }, [playerUrl, allies, urlOf, pools]);

    const [phase, setPhase] = useState<'intro' | 'countdown' | 'play' | 'final'>('intro');
    const [countdown, setCountdown] = useState(3);
    const [skillReady, setSkillReady] = useState(false);
    const [order, setOrderState] = useState<Order>(null);
    const [summary, setSummary] = useState<{ title: string; lines: string[] } | null>(null);
    const phaseRef = useRef(phase);
    phaseRef.current = phase;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const wrapRef = useRef<HTMLDivElement>(null);
    const keysRef = useRef<Set<string>>(new Set());
    const dpadDirRef = useRef<SpriteDirection | null>(null);
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const particlesRef = useRef<Particle[]>([]);
    const popupsRef = useRef<Popup[]>([]);
    const simRef = useRef<Sim | null>(null);
    const resultRef = useRef<DungeonOutcome | TeamBattleOutcome | null>(null);

    const popup = (x: number, y: number, text: string, c = '#fde047', size = 13) => popupsRef.current.push({ x, y, text, c, life: 1.1, size });

    const makeFoe = (m: { name: string; url: string }, x: number, y: number, tier: number, boss = false, ranged = false): Unit => ({
        key: `foe_${Math.random().toString(36).slice(2, 8)}`, name: boss ? `👹 ${m.name}` : m.name, url: m.url, monster: true, side: 'foe',
        role: ranged ? 'ranged' : 'melee', x, y,
        hp: boss ? 900 : 70 + tier * 30, maxHp: boss ? 900 : 70 + tier * 30,
        atk: boss ? 16 : 6 + tier * 2, speed: boss ? 55 : 70 + tier * 6, atkCd: rand(0.5, 1.5), healCd: 0,
        dir: 'left', moving: false, hurt: 0, down: false, isPlayer: false, boss, size: boss ? 110 : 48 + tier * 4, swing: 0, slamCd: 3, tag: undefined
    });

    const spawnStage = useCallback((s: Sim) => {
        const pick = (list: Array<{ name: string; url: string }>) => list[Math.floor(Math.random() * list.length)];
        const foes: Unit[] = [];
        if (mode === 'dungeon') {
            if (s.stage === 0) for (let i = 0; i < 3; i++) foes.push(makeFoe(pick(pools.low), rand(600, 820), rand(220, 520), 0));
            else if (s.stage === 1) for (let i = 0; i < 4; i++) foes.push(makeFoe(pick(pools.mid), rand(560, 820), rand(220, 520), 1, false, i === 3));
            else if (s.stage === 2) for (let i = 0; i < 5; i++) foes.push(makeFoe(pick(i < 2 ? pools.mid : pools.low), rand(520, 830), rand(220, 520), i < 2 ? 2 : 1, false, i % 2 === 1));
            else foes.push(makeFoe(pools.big[0], 720, 365, 3, true));
        } else {
            if (s.stage === 0) for (let i = 0; i < 4; i++) foes.push(makeFoe(pick(pools.low), rand(620, 830), rand(220, 520), 0, false, i === 3));
            else if (s.stage === 1) for (let i = 0; i < 5; i++) foes.push(makeFoe(pick(pools.mid), rand(600, 830), rand(220, 520), 1, false, i >= 3));
            else {
                for (let i = 0; i < 3; i++) foes.push(makeFoe(pick(pools.mid), rand(600, 830), rand(220, 520), 2, false, i === 2));
                const elite = makeFoe(pick(pools.big), 760, 365, 3);
                elite.hp = elite.maxHp = 320; elite.atk = 13; elite.size = 76; elite.name = `★ ${elite.name}`;
                foes.push(elite);
            }
        }
        s.units = [...s.units.filter(u => u.side === 'ally'), ...foes];
    }, [mode, pools]);

    // 시작 상태
    useEffect(() => {
        const atkP = 11 + Math.floor(Math.max(stats.str || 10, stats.int || 10) / 5);
        const hpP = 130 + Math.floor((stats.def || 10) / 2);
        const units: Unit[] = [{
            key: 'me', name: character.name || '나', url: playerUrl, monster: false, side: 'ally', role: magic ? 'ranged' : 'melee',
            x: 180, y: 365, hp: hpP, maxHp: hpP, atk: atkP, speed: 155 + Math.min(40, (stats.agi || 10) * 0.3), atkCd: 0, healCd: 0,
            dir: 'right', moving: false, hurt: 0, down: false, isPlayer: true, boss: false, size: 1, swing: 0, slamCd: 0
        }];
        allies.forEach((a, i) => {
            const lv = a.student.level || 35;
            const hp = a.role === 'tank' ? 170 : a.role === 'healer' ? 100 : 120;
            units.push({
                key: `ally${i}`, name: a.student.name, url: urlOf(a.student), monster: false, side: 'ally', role: a.role,
                x: 130 + (i % 2) * 40, y: 250 + i * 90, hp, maxHp: hp, atk: 7 + Math.floor(lv / 7) + (a.role === 'healer' ? -3 : 0), speed: 130,
                atkCd: rand(0.3, 1), healCd: 2, dir: 'right', moving: false, hurt: 0, down: false, isPlayer: false, boss: false, size: 1, swing: 0, slamCd: 0, tag: a.tag
            });
        });
        const s: Sim = {
            t: 0, left: mode === 'dungeon' ? DUNGEON_TIME : WAVES_TIME, units, shots: [], slams: [], skill: 0.3, stage: 0, cleared: 0,
            doorOpen: false, fade: 0, bossDown: false, order: null, orderT: 0, focusKey: null, npcOrderCd: 5, teamwork: 0, bubble: null, over: false
        };
        spawnStage(s);
        simRef.current = s;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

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

    const alliesAlive = (s: Sim) => s.units.filter(u => u.side === 'ally' && !u.isPlayer && !u.down).length;

    const finish = (s: Sim, knocked: boolean) => {
        if (s.over) return;
        s.over = true;
        if (mode === 'dungeon') {
            const o: DungeonOutcome = { roomsCleared: Math.min(3, s.cleared), bossDown: s.bossDown, survivors: alliesAlive(s), timeLeft: s.left, knockedOut: knocked };
            resultRef.current = o;
            setSummary({
                title: s.bossDown ? '🏆 던전 보스 토벌 성공!' : knocked ? '쓰러져서 교관에게 구조됨' : '⏱ 제한 시간 종료',
                lines: [`클리어한 방 ${Math.min(3, s.cleared)}/3`, `보스 ${s.bossDown ? '처치' : '미처치'}`, `살아남은 팀원 ${o.survivors}/${allies.length}`]
            });
        } else {
            const o: TeamBattleOutcome = { wavesCleared: s.cleared, survivors: alliesAlive(s), teamwork: Math.round(s.teamwork), knockedOut: knocked };
            resultRef.current = o;
            setSummary({
                title: s.cleared >= 3 ? '🏆 3웨이브 모두 격파!' : knocked ? '쓰러져서 평가 중단' : '⏱ 평가 시간 종료',
                lines: [`격파한 웨이브 ${s.cleared}/3`, `살아남은 팀원 ${o.survivors}/${allies.length}`, `팀워크 점수 ${Math.min(16, Math.round(s.teamwork))}/16`]
            });
        }
        window.setTimeout(() => setPhase('final'), 1300);
    };

    const hit = (s: Sim, u: Unit, dmg: number, from?: Unit) => {
        if (u.down) return;
        let d = dmg;
        if (u.side === 'ally' && s.order === 'guard') d = Math.round(d * 0.6);
        u.hp = Math.max(0, u.hp - d);
        u.hurt = 0.18;
        popup(u.x, u.y - (u.monster ? u.size + 8 : 52), `-${d}`, u.side === 'ally' ? '#fca5a5' : '#fde047');
        if (from?.side === 'ally') {
            s.skill = Math.min(1, s.skill + (from.isPlayer ? 0.06 : 0.02));
            // 지시 이행 점수 (NPC 리더의 집중 지시를 따름)
            if (from.isPlayer && !playerLeads && s.order === 'focus' && u.key === s.focusKey) s.teamwork += 0.8;
        }
        if (u.hp <= 0) {
            u.down = true;
            spawnBurst(particlesRef.current, u.x, u.y - 24, u.boss ? 60 : 14, u.side === 'foe' ? ['#fde047', '#fff', '#a3e635'] : ['#38bdf8', '#fff']);
            if (u.side === 'ally') popup(u.x, u.y - 70, u.isPlayer ? '전투 불능!' : `${u.name} 쓰러짐`, '#f8fafc');
            if (u.boss) { s.bossDown = true; popup(u.x, u.y - 130, '보스 토벌!', '#fde047', 22); }
        }
    };

    const nearest = (s: Sim, u: Unit, side: 'ally' | 'foe') => {
        let best: Unit | null = null, bd = Infinity;
        for (const o of s.units) {
            if (o.down || o.side !== side) continue;
            const d = Math.hypot(o.x - u.x, o.y - u.y);
            if (d < bd) { bd = d; best = o; }
        }
        return { t: best, d: bd };
    };
    const facing = (u: Unit) => ({ x: u.dir === 'left' ? -1 : u.dir === 'right' ? 1 : 0, y: u.dir === 'up' ? -1 : u.dir === 'down' ? 1 : 0 });
    const reachOf = (u: Unit) => (u.monster ? u.size * 0.45 + 18 : 36);

    const doAttack = (s: Sim, u: Unit, target: Unit | null) => {
        const mult = u.side === 'ally' && s.order === 'charge' ? 1.15 : 1;
        const dmg = Math.round(u.atk * mult * rand(0.85, 1.15));
        if (u.role === 'ranged' || (u.role === 'healer' && target)) {
            let vx: number, vy: number;
            if (target) { const d = Math.hypot(target.x - u.x, target.y - u.y) || 1; vx = (target.x - u.x) / d; vy = (target.y - 20 - (u.y - 22)) / d; }
            else { const f = facing(u); vx = f.x || 1; vy = f.y; }
            const kind: Shot['kind'] = u.isPlayer && magic ? 'orb' : u.monster ? 'orb' : 'arrow';
            s.shots.push({ x: u.x, y: u.y - 22, vx: vx * 430, vy: vy * 430, side: u.side, dmg, life: 0.9, kind });
        } else {
            u.swing = 0.25;
            const f = target ? { x: Math.sign(target.x - u.x) || 1, y: 0 } : facing(u);
            const cx = u.x + f.x * 30, cy = u.y - 16 + f.y * 26;
            for (const o of s.units) {
                if (o.down || o.side === u.side) continue;
                const rr = o.monster ? o.size * 0.4 + 30 : 40;
                if (Math.hypot(o.x - cx, o.y - (o.monster ? o.size * 0.3 : 16) - cy) < rr) hit(s, o, dmg, u);
            }
        }
    };

    const setOrder = useCallback((o: Exclude<Order, null>, byNpc = false) => {
        const s = simRef.current;
        if (!s || phaseRef.current !== 'play' || s.over) return;
        if (!byNpc && !playerLeads) return;
        s.order = o;
        s.orderT = 8;
        setOrderState(o);
        const leaderUnit = byNpc ? s.units.find(u => u.key === 'ally0') : s.units.find(u => u.isPlayer);
        if (o === 'focus') {
            const me = s.units.find(u => u.isPlayer)!;
            s.focusKey = nearest(s, byNpc && leaderUnit ? leaderUnit : me, 'foe').t?.key || null;
        } else s.focusKey = null;
        const lines: Record<string, string> = { focus: '저 녀석부터 집중 공격!', guard: '내 곁으로 모여! 방어 진형!', charge: '지금이다, 전원 돌격!' };
        if (leaderUnit) s.bubble = { key: leaderUnit.key, text: lines[o], life: 2.2 };
        if (playerLeads && !byNpc) s.teamwork += 2.5; // 상황에 맞춰 지시를 내림
    }, [playerLeads]);

    const triggerSkill = useCallback(() => {
        const s = simRef.current;
        if (!s || phaseRef.current !== 'play' || s.skill < 1 || s.over) return;
        const me = s.units.find(u => u.isPlayer)!;
        if (me.down) return;
        s.skill = 0;
        setSkillReady(false);
        if (magic) {
            const { t } = nearest(s, me, 'foe');
            const cx = t?.x ?? me.x + 120, cy = t?.y ?? me.y;
            popup(me.x, me.y - 80, '☄ 신력 폭발!', '#c084fc', 16);
            spawnBurst(particlesRef.current, cx, cy - 20, 40, ['#a855f7', '#f0abfc', '#fff'], 1.2);
            s.units.forEach(o => { if (!o.down && o.side === 'foe' && Math.hypot(o.x - cx, o.y - cy) < 110) hit(s, o, Math.round(me.atk * 2.6), me); });
        } else {
            me.swing = 0.5;
            popup(me.x, me.y - 80, '🌀 회전 베기!', '#f97316', 16);
            spawnBurst(particlesRef.current, me.x, me.y - 20, 30, ['#f97316', '#fde047', '#fff'], 1);
            s.units.forEach(o => { if (!o.down && o.side === 'foe' && Math.hypot(o.x - me.x, o.y - me.y) < 120 + (o.monster ? o.size * 0.3 : 0)) hit(s, o, Math.round(me.atk * 2.4), me); });
        }
    }, [magic]);

    const interact = useCallback(() => {
        if (phaseRef.current === 'intro') { setPhase('countdown'); return; }
        if (phaseRef.current !== 'play') return;
        const s = simRef.current;
        if (!s || s.over) return;
        const me = s.units.find(u => u.isPlayer)!;
        if (me.down || me.atkCd > 0) return;
        me.atkCd = me.role === 'ranged' ? 0.42 : 0.34;
        doAttack(s, me, me.role === 'ranged' ? nearest(s, me, 'foe').t : null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            if ([' ', 'Enter', 'e', 'E'].includes(e.key)) { e.preventDefault(); if (!e.repeat) interact(); return; }
            if ((e.key === 'q' || e.key === 'Q') && !e.repeat) { triggerSkill(); return; }
            if (playerLeads && !e.repeat && ['1', '2', '3'].includes(e.key)) { setOrder((['focus', 'guard', 'charge'] as const)[Number(e.key) - 1]); return; }
            if (e.key.startsWith('Arrow')) e.preventDefault();
            keysRef.current.add(e.key);
        };
        const up = (e: KeyboardEvent) => keysRef.current.delete(e.key);
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
    }, [interact, triggerSkill, setOrder, playerLeads]);

    const moveInput = () => {
        const k = keysRef.current;
        let vx = 0, vy = 0;
        if (k.has('ArrowLeft') || k.has('a') || k.has('A')) vx -= 1;
        if (k.has('ArrowRight') || k.has('d') || k.has('D')) vx += 1;
        if (k.has('ArrowUp') || k.has('w') || k.has('W')) vy -= 1;
        if (k.has('ArrowDown') || k.has('s') || k.has('S')) vy += 1;
        if (vx === 0 && vy === 0) { vx = dpadVectorRef.current.vx; vy = dpadVectorRef.current.vy; }
        const len = Math.hypot(vx, vy);
        return len > 0 ? { vx: vx / len, vy: vy / len } : { vx: 0, vy: 0 };
    };
    const dirOf = (vx: number, vy: number, prev: SpriteDirection): SpriteDirection =>
        vx === 0 && vy === 0 ? prev : Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';

    const update = (s: Sim, dt: number) => {
        s.t += dt;
        s.fade = Math.max(0, s.fade - dt);
        if (s.bubble) { s.bubble.life -= dt; if (s.bubble.life <= 0) s.bubble = null; }
        if (s.over) return;
        s.left = Math.max(0, s.left - dt);
        const wasReady = s.skill >= 1;
        s.skill = Math.min(1, s.skill + dt * 0.04);
        if (!wasReady && s.skill >= 1) setSkillReady(true);
        if (s.order) { s.orderT -= dt; if (s.orderT <= 0) { s.order = null; s.focusKey = null; setOrderState(null); } }
        const me = s.units.find(u => u.isPlayer)!;
        const leaderUnit = playerLeads ? me : s.units.find(u => u.key === 'ally0');

        // NPC 리더의 지시
        if (mode === 'waves' && !playerLeads) {
            s.npcOrderCd -= dt;
            if (s.npcOrderCd <= 0 && leaderUnit && !leaderUnit.down) {
                const lowHp = s.units.filter(u => u.side === 'ally' && !u.down && u.hp < u.maxHp * 0.45).length >= 2;
                setOrder(lowHp ? 'guard' : Math.random() < 0.55 ? 'focus' : 'charge', true);
                s.npcOrderCd = rand(9, 12);
            }
            // 방어 지시 중 리더 곁에 있으면 팀워크
            if (s.order === 'guard' && leaderUnit && Math.hypot(me.x - leaderUnit.x, me.y - leaderUnit.y) < 110) s.teamwork += dt * 0.6;
        }
        // 리더(플레이어)의 지시가 효과를 낼 때 팀워크
        if (playerLeads && s.order === 'guard') s.teamwork += dt * 0.15 * s.units.filter(u => u.side === 'ally' && !u.down && Math.hypot(u.x - me.x, u.y - me.y) < 120).length / 2;

        for (const u of s.units) {
            u.atkCd = Math.max(0, u.atkCd - dt);
            u.healCd = Math.max(0, u.healCd - dt);
            u.hurt = Math.max(0, u.hurt - dt);
            u.swing = Math.max(0, u.swing - dt);
            if (u.down) continue;
            if (u.isPlayer) {
                const { vx, vy } = moveInput();
                u.moving = vx !== 0 || vy !== 0;
                u.dir = dirOf(vx, vy, u.dir);
                const sp = u.speed * (s.order === 'charge' ? 1.15 : 1);
                u.x += vx * sp * dt;
                u.y += vy * sp * dt;
            } else if (u.side === 'ally') {
                // 치유사: 체력 낮은 아군 회복
                if (u.role === 'healer' && u.healCd <= 0) {
                    const weak = s.units.filter(o => o.side === 'ally' && !o.down && o.hp < o.maxHp * 0.65).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
                    if (weak) {
                        u.healCd = 3.2;
                        weak.hp = Math.min(weak.maxHp, weak.hp + 28);
                        popup(weak.x, weak.y - 60, '+28', '#86efac');
                        spawnBurst(particlesRef.current, weak.x, weak.y - 30, 10, ['#86efac', '#fff'], 0.5);
                        s.shots.push({ x: u.x, y: u.y - 22, vx: (weak.x - u.x) * 4, vy: (weak.y - u.y) * 4, side: 'ally', dmg: 0, life: 0.25, kind: 'heal' });
                    }
                }
                let target: Unit | null = null;
                if (s.order === 'focus' && s.focusKey) target = s.units.find(o => o.key === s.focusKey && !o.down) || null;
                if (!target) target = nearest(s, u, 'foe').t;
                let gx = u.x, gy = u.y;
                if (s.order === 'guard' && leaderUnit && !leaderUnit.down && leaderUnit !== u) {
                    const ang = Number(u.key.slice(-1)) * 2.1;
                    gx = leaderUnit.x + Math.cos(ang) * 50; gy = leaderUnit.y + Math.sin(ang) * 34;
                } else if (target) {
                    const d = Math.hypot(target.x - u.x, target.y - u.y);
                    const want = u.role === 'ranged' || u.role === 'healer' ? 200 : reachOf(target) - 4;
                    if (d > want) { gx = target.x; gy = target.y; }
                    else if ((u.role === 'ranged' || u.role === 'healer') && d < 110) { gx = u.x - (target.x - u.x); gy = u.y - (target.y - u.y) * 0.5; }
                } else if (mode === 'dungeon' && s.doorOpen) { gx = me.x - 50; gy = me.y; }
                const dx = gx - u.x, dy = gy - u.y, dl = Math.hypot(dx, dy);
                u.moving = dl > 8;
                if (u.moving) {
                    const sp = u.speed * (s.order === 'charge' ? 1.2 : 1);
                    u.x += (dx / dl) * sp * dt; u.y += (dy / dl) * sp * dt;
                    u.dir = dirOf(dx, Math.abs(dx) > Math.abs(dy) ? 0 : dy, u.dir);
                }
                if (target) {
                    const d = Math.hypot(target.x - u.x, target.y - u.y);
                    const inRange = u.role === 'ranged' || u.role === 'healer' ? d < 260 : d < reachOf(target) + 6;
                    if (inRange && u.atkCd <= 0) {
                        u.atkCd = (u.role === 'tank' ? 1.1 : u.role === 'healer' ? 1.6 : 0.9) * (s.order === 'charge' ? 0.65 : 1);
                        if (!(u.role === 'ranged' || u.role === 'healer')) u.dir = target.x < u.x ? 'left' : 'right';
                        doAttack(s, u, target);
                    }
                }
            } else {
                // 몬스터
                const { t: target, d } = nearest(s, u, 'ally');
                if (!target) { u.moving = false; continue; }
                if (u.boss) {
                    u.slamCd -= dt;
                    if (u.slamCd <= 0) {
                        u.slamCd = rand(3.2, 4.2);
                        s.slams.push({ x: target.x, y: target.y, r: 95, t: 1.1, dmg: 26 });
                        popup(u.x, u.y - u.size - 20, '쿵! 내려찍기', '#fca5a5', 15);
                    }
                }
                const want = u.role === 'ranged' ? 220 : reachOf(u) - 6;
                if (d > want) {
                    u.x += ((target.x - u.x) / d) * u.speed * dt;
                    u.y += ((target.y - u.y) / d) * u.speed * dt;
                    u.moving = true;
                } else u.moving = false;
                u.dir = target.x < u.x ? 'left' : 'right';
                if (d <= want + 8 && u.atkCd <= 0) {
                    u.atkCd = u.boss ? 1.3 : u.role === 'ranged' ? rand(1.6, 2.2) : rand(1.0, 1.5);
                    if (u.role === 'ranged') doAttack(s, u, target);
                    else { u.swing = 0.25; hit(s, target, Math.round(u.atk * rand(0.85, 1.15)), u); }
                }
            }
            const pad = u.monster ? u.size * 0.3 : 10;
            u.x = clamp(u.x, AR.x0 + pad, AR.x1 - pad);
            u.y = clamp(u.y, AR.y0 + 30, AR.y1 - 6);
        }
        // 겹침 밀어내기
        for (let i = 0; i < s.units.length; i++) for (let j = i + 1; j < s.units.length; j++) {
            const a = s.units[i], b = s.units[j];
            if (a.down || b.down) continue;
            const min = (a.monster ? a.size * 0.3 : 12) + (b.monster ? b.size * 0.3 : 12);
            const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
            if (d > 0 && d < min) {
                const push = (min - d) / 2;
                const wa = a.boss ? 0.1 : 1, wb = b.boss ? 0.1 : 1;
                a.x -= (dx / d) * push * wa; a.y -= (dy / d) * push * wa; b.x += (dx / d) * push * wb; b.y += (dy / d) * push * wb;
            }
        }
        // 투사체
        for (let i = s.shots.length - 1; i >= 0; i--) {
            const sh = s.shots[i];
            sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.life -= dt;
            if (sh.kind === 'heal') { if (sh.life <= 0) s.shots.splice(i, 1); continue; }
            let target: Unit | null = null;
            for (const o of s.units) {
                if (o.down || o.side === sh.side) continue;
                const cy = o.monster ? o.y - o.size * 0.4 : o.y - 22;
                if (Math.hypot(o.x - sh.x, cy - sh.y) < (o.monster ? o.size * 0.4 : 18)) { target = o; break; }
            }
            if (target) { hit(s, target, sh.dmg, s.units.find(u => u.side === sh.side && !u.down)); s.shots.splice(i, 1); }
            else if (sh.life <= 0) s.shots.splice(i, 1);
        }
        // 보스 내려찍기
        for (let i = s.slams.length - 1; i >= 0; i--) {
            const sl = s.slams[i];
            sl.t -= dt;
            if (sl.t <= 0) {
                spawnBurst(particlesRef.current, sl.x, sl.y, 26, ['#78716c', '#f87171', '#fde047'], 0.9);
                s.units.forEach(u => { if (!u.down && u.side === 'ally' && Math.hypot(u.x - sl.x, (u.y - sl.y) * 1.5) < sl.r) hit(s, u, sl.dmg); });
                s.slams.splice(i, 1);
            }
        }
        // 진행 판정
        if (me.down) { finish(s, true); return; }
        const foesLeft = s.units.filter(u => u.side === 'foe' && !u.down).length;
        if (foesLeft === 0 && !s.doorOpen) {
            s.cleared++;
            if (mode === 'dungeon') {
                if (s.stage >= 3) { finish(s, false); return; }
                s.doorOpen = true;
                popup(W / 2, 220, s.stage === 2 ? '보스방 문이 열렸다!' : '방 클리어! 오른쪽 문으로', '#a7f3d0', 18);
            } else {
                if (s.stage >= 2) { finish(s, false); return; }
                s.stage++;
                s.fade = 0.6;
                popup(W / 2, 220, `${s.stage + 1}웨이브 등장!`, '#fde047', 20);
                spawnStage(s);
            }
        }
        if (mode === 'dungeon' && s.doorOpen && Math.hypot(me.x - DOOR.x, me.y - DOOR.y) < 50) {
            s.stage++;
            s.doorOpen = false;
            s.fade = 0.8;
            s.slams = [];
            s.shots = [];
            s.units.filter(u => u.side === 'ally').forEach((u, i) => { u.x = 150 + (i % 2) * 40; u.y = u.isPlayer ? 365 : 250 + i * 70; });
            spawnStage(s);
            popup(W / 2, 220, s.stage === 3 ? '⚠ 보스방' : `${s.stage + 1}번째 방`, s.stage === 3 ? '#f87171' : '#e2e8f0', 20);
        }
        if (s.left <= 0) finish(s, false);
    };

    // ── 그리기
    const drawBackground = (ctx: CanvasRenderingContext2D, s: Sim, t: number) => {
        if (mode === 'dungeon') {
            ctx.fillStyle = '#0c0a09';
            ctx.fillRect(0, 0, W, H);
            // 벽
            ctx.fillStyle = '#292524';
            ctx.fillRect(AR.x0 - 30, 60, AR.x1 - AR.x0 + 60, AR.y0 - 50);
            for (let y = 70; y < AR.y0; y += 22) for (let x = AR.x0 - 30 + ((y / 22) % 2) * 22; x < AR.x1 + 30; x += 44) {
                ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.strokeRect(x, y, 44, 22);
            }
            // 바닥
            const boss = s.stage === 3;
            ctx.fillStyle = boss ? '#2a1b1b' : '#3f3a36';
            ctx.fillRect(AR.x0, AR.y0, AR.x1 - AR.x0, AR.y1 - AR.y0);
            ctx.strokeStyle = 'rgba(0,0,0,0.35)';
            for (let y = AR.y0; y < AR.y1; y += 40) for (let x = AR.x0; x < AR.x1; x += 40) ctx.strokeRect(x, y, 40, 40);
            if (boss) {
                ctx.strokeStyle = `rgba(239,68,68,${0.25 + 0.15 * Math.sin(t * 2)})`;
                ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(720, 365, 130, 0, Math.PI * 2); ctx.stroke();
                ctx.lineWidth = 1;
            }
            // 횃불
            [AR.x0 + 60, W / 2, AR.x1 - 60].forEach((x, i) => {
                ctx.fillStyle = '#78350f'; ctx.fillRect(x - 3, 110, 6, 26);
                const fl = Math.sin(t * 12 + i) * 3;
                const g = ctx.createRadialGradient(x, 104, 2, x, 104, 60);
                g.addColorStop(0, 'rgba(251,146,60,0.55)'); g.addColorStop(1, 'rgba(251,146,60,0)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, 104, 60, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.ellipse(x, 102 + fl * 0.3, 6, 10 + fl, 0, 0, Math.PI * 2); ctx.fill();
            });
            // 문
            ctx.fillStyle = s.doorOpen ? '#fde047' : '#1c1917';
            ctx.fillRect(AR.x1, DOOR.y - 50, 26, 100);
            ctx.strokeStyle = '#a16207'; ctx.lineWidth = 3; ctx.strokeRect(AR.x1, DOOR.y - 50, 26, 100); ctx.lineWidth = 1;
            if (s.doorOpen) {
                const g = ctx.createRadialGradient(AR.x1, DOOR.y, 4, AR.x1, DOOR.y, 90);
                g.addColorStop(0, `rgba(253,224,71,${0.45 + 0.2 * Math.sin(t * 6)})`); g.addColorStop(1, 'rgba(253,224,71,0)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(AR.x1, DOOR.y, 90, 0, Math.PI * 2); ctx.fill();
                drawLabel(ctx, s.stage === 2 ? '⚠ 보스방 →' : '다음 방 →', AR.x1 - 30, DOOR.y - 60, 'rgba(161,98,7,0.95)');
            }
            drawLabel(ctx, s.stage === 3 ? '레귤러스 저급 던전 · 보스방' : `레귤러스 저급 던전 · ${s.stage + 1}번째 방`, W / 2, 48, 'rgba(41,37,36,0.95)');
        } else {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(0, 0, W, H);
            // 관람석 + 교관석
            ctx.fillStyle = '#334155';
            ctx.fillRect(0, 40, W, 100);
            for (let i = 0; i < 46; i++) {
                const x = 14 + ((i * 113) % (W - 28)), row = i % 2;
                ctx.fillStyle = ['#fca5a5', '#93c5fd', '#fde68a', '#c4b5fd'][i % 4];
                ctx.beginPath(); ctx.arc(x, 78 + row * 30 - Math.max(0, Math.sin(t * 4 + i)) * 2, 7, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = '#7c2d12';
            ctx.beginPath(); ctx.roundRect(W / 2 - 170, 8, 340, 28, 6); ctx.fill();
            ctx.fillStyle = '#fef3c7'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('⚔ 레귤러스 고급학교 팀 전투 수행평가', W / 2, 27);
            ctx.fillStyle = '#a16207';
            ctx.fillRect(AR.x0, AR.y0, AR.x1 - AR.x0, AR.y1 - AR.y0);
            ctx.fillStyle = 'rgba(0,0,0,0.07)';
            for (let i = 0; i < 160; i++) ctx.fillRect(AR.x0 + ((i * 97) % (AR.x1 - AR.x0)), AR.y0 + ((i * 61) % (AR.y1 - AR.y0)), 3, 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3;
            ctx.strokeRect(AR.x0, AR.y0, AR.x1 - AR.x0, AR.y1 - AR.y0); ctx.lineWidth = 1;
            // 훈련용 나무 기둥
            [[AR.x0 + 20, AR.y0 + 20], [AR.x1 - 20, AR.y0 + 20], [AR.x0 + 20, AR.y1 - 10], [AR.x1 - 20, AR.y1 - 10]].forEach(([x, y]) => {
                ctx.fillStyle = '#713f12'; ctx.fillRect(x - 5, y - 30, 10, 34);
                ctx.fillStyle = '#ef4444'; ctx.fillRect(x - 6, y - 34, 12, 6);
            });
            drawLabel(ctx, `${s.stage + 1} / 3 웨이브`, W / 2, AR.y0 - 12, 'rgba(15,23,42,0.9)');
        }
    };

    const draw = (ctx: CanvasRenderingContext2D, s: Sim, t: number) => {
        drawBackground(ctx, s, t);
        // 내려찍기 예고
        for (const sl of s.slams) {
            const k = 1 - sl.t / 1.1;
            ctx.fillStyle = `rgba(239,68,68,${0.15 + 0.25 * k})`;
            ctx.beginPath(); ctx.ellipse(sl.x, sl.y, sl.r, sl.r / 1.5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(sl.x, sl.y, sl.r * k, (sl.r / 1.5) * k, 0, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
        }
        const sorted = [...s.units].sort((a, b) => a.y - b.y);
        for (const u of sorted) {
            ctx.save();
            if (u.down) ctx.globalAlpha = u.side === 'foe' ? 0 : 0.35;
            if (u.monster) {
                if (!u.down) {
                    ctx.fillStyle = 'rgba(0,0,0,0.3)';
                    ctx.beginPath(); ctx.ellipse(u.x, u.y, u.size * 0.35, u.size * 0.1, 0, 0, Math.PI * 2); ctx.fill();
                    if (s.focusKey === u.key) {
                        ctx.strokeStyle = `rgba(248,113,113,${0.6 + 0.4 * Math.sin(t * 8)})`; ctx.lineWidth = 3;
                        ctx.beginPath(); ctx.ellipse(u.x, u.y, u.size * 0.45, u.size * 0.15, 0, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
                        ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🎯', u.x, u.y - u.size - 22);
                    }
                    const spr = getFieldMonsterSprite(u.url);
                    const bob = Math.sin(t * 5 + u.x) * 1.5;
                    if (spr) drawFieldMonsterSprite(ctx, spr, u.x, u.y + bob, u.size, u.dir === 'left');
                    else { ctx.fillStyle = '#84cc16'; ctx.beginPath(); ctx.ellipse(u.x, u.y - u.size * 0.35, u.size * 0.35, u.size * 0.3, 0, 0, Math.PI * 2); ctx.fill(); }
                    if (u.hurt > 0) {
                        ctx.globalCompositeOperation = 'lighter';
                        ctx.fillStyle = 'rgba(255,255,255,0.3)';
                        ctx.beginPath(); ctx.arc(u.x, u.y - u.size * 0.45, u.size * 0.42, 0, Math.PI * 2); ctx.fill();
                        ctx.globalCompositeOperation = 'source-over';
                    }
                }
            } else {
                ctx.strokeStyle = u.isPlayer ? '#fbbf24' : '#38bdf8';
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.ellipse(u.x, u.y, 15, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
                drawChar(ctx, u.url, u.x, u.y, u.down ? 'down' : u.dir, walkFrame(u.moving, t + u.x * 0.01), { flash: u.hurt > 0 });
            }
            ctx.restore();
            if (u.down) continue;
            if (u.swing > 0) {
                const big = u.isPlayer && u.swing > 0.25;
                ctx.strokeStyle = big ? 'rgba(249,115,22,0.85)' : 'rgba(255,255,255,0.85)';
                ctx.lineWidth = 4;
                if (big) { ctx.beginPath(); ctx.arc(u.x, u.y - 18, 120 * (1 - (u.swing - 0.25) / 0.25), 0, Math.PI * 2); ctx.stroke(); }
                else if (!u.monster) {
                    const f = facing(u);
                    const base = Math.atan2(f.y, f.x || 1);
                    ctx.beginPath(); ctx.arc(u.x, u.y - 18, 30, base - 1, base + 1); ctx.stroke();
                } else {
                    ctx.beginPath(); ctx.arc(u.x + (u.dir === 'left' ? -1 : 1) * u.size * 0.35, u.y - u.size * 0.35, u.size * 0.3, -1, 1); ctx.stroke();
                }
                ctx.lineWidth = 1;
            }
            const top = u.monster ? u.y - u.size - 6 : u.y - 54;
            const bw = u.boss ? 120 : 36;
            ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(u.x - bw / 2, top, bw, u.boss ? 8 : 5);
            ctx.fillStyle = u.side === 'ally' ? '#22c55e' : '#ef4444'; ctx.fillRect(u.x - bw / 2 + 1, top + 1, (bw - 2) * (u.hp / u.maxHp), u.boss ? 6 : 3);
            if (!u.monster || u.boss) {
                const roleIcon = u.role === 'tank' ? '🛡' : u.role === 'healer' ? '✚' : u.role === 'ranged' ? '🏹' : '⚔';
                const label = u.isPlayer ? `${u.name}${playerLeads ? ' 👑' : ''}` : u.monster ? u.name : `${roleIcon} ${u.name}${u.tag ? ` ${u.tag}` : ''}`;
                drawLabel(ctx, label, u.x, top - 6, u.isPlayer ? 'rgba(180,83,9,0.95)' : u.monster ? 'rgba(127,29,29,0.92)' : 'rgba(3,105,161,0.88)');
            }
            if (s.bubble && s.bubble.key === u.key) {
                ctx.font = 'bold 12px sans-serif';
                const w = ctx.measureText(s.bubble.text).width + 16;
                const bx = clamp(u.x, w / 2 + 4, W - w / 2 - 4);
                ctx.fillStyle = 'rgba(255,255,255,0.96)';
                ctx.beginPath(); ctx.roundRect(bx - w / 2, top - 46, w, 24, 8); ctx.fill();
                ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center'; ctx.fillText(s.bubble.text, bx, top - 29);
            }
        }
        for (const sh of s.shots) {
            if (sh.kind === 'heal') {
                ctx.fillStyle = 'rgba(134,239,172,0.9)'; ctx.beginPath(); ctx.arc(sh.x, sh.y, 5, 0, Math.PI * 2); ctx.fill();
            } else if (sh.kind === 'arrow') {
                ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(Math.atan2(sh.vy, sh.vx));
                ctx.fillStyle = '#e0f2fe'; ctx.fillRect(-10, -1, 18, 2);
                ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(4, -4); ctx.lineTo(4, 4); ctx.closePath(); ctx.fill();
                ctx.restore();
            } else {
                const g = ctx.createRadialGradient(sh.x, sh.y, 1, sh.x, sh.y, 12);
                g.addColorStop(0, '#fff'); g.addColorStop(0.4, sh.side === 'ally' ? '#c084fc' : '#f87171'); g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sh.x, sh.y, 12, 0, Math.PI * 2); ctx.fill();
            }
        }
        // HUD
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.beginPath(); ctx.roundRect(W / 2 - 120, AR.y1 + 8, 240, 24, 8); ctx.fill();
        ctx.fillStyle = s.skill >= 1 ? (magic ? '#a855f7' : '#f97316') : '#475569';
        ctx.fillRect(W / 2 - 116, AR.y1 + 12, 232 * s.skill, 16);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(s.skill >= 1 ? `${magic ? '☄ 신력 폭발' : '🌀 회전 베기'} 준비! (Q)` : '필살기 충전 중', W / 2, AR.y1 + 24);
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.beginPath(); ctx.roundRect(AR.x1 - 120, AR.y1 + 8, 120, 24, 8); ctx.fill();
        ctx.fillStyle = s.left < 20 ? '#fca5a5' : '#fef3c7'; ctx.font = 'bold 13px sans-serif';
        ctx.fillText(`⏱ ${Math.ceil(s.left)}초`, AR.x1 - 60, AR.y1 + 25);
        if (s.order) {
            const oi = ORDER_INFO[s.order];
            drawLabel(ctx, `${oi.emoji} 지시: ${oi.label} (${Math.ceil(s.orderT)}초)`, W / 2, AR.y0 + 20, 'rgba(15,23,42,0.92)', oi.color);
        }
        if (s.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, s.fade / 0.6)})`; ctx.fillRect(0, 0, W, H); }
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
    }, [playerUrl]);

    const title = mode === 'dungeon' ? '🗝 합동 던전 토벌 (기말고사 과제)' : '⚔ 팀 전투 수행평가';

    return (
        <div className="fixed inset-0 z-[1080] bg-[#0b1220] flex flex-col">
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 bg-[#0c1324] border-b border-rose-400/20">
                <span className="text-[11px] sm:text-xs font-black text-rose-100">{title}</span>
                <span className="text-[10px] sm:text-[11px] font-bold text-sky-200">
                    {mode === 'waves' ? (playerLeads ? '👑 내가 리더' : `👑 리더: ${npcLeader?.student.name || '선배'}`) : `팀원 ${allies.length}명`}
                </span>
            </div>
            <div ref={wrapRef} className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
                <canvas ref={canvasRef} className="block rounded-lg shadow-2xl" />
                {phase === 'intro' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-rose-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-xl font-black text-white">{title}</div>
                            <ul className="text-left text-xs text-slate-200 space-y-1.5">
                                {mode === 'dungeon' ? (
                                    <>
                                        <li>• 방 3개의 마물을 모두 쓰러뜨리면 오른쪽 문이 열립니다. 마지막은 보스방! (제한 {DUNGEON_TIME}초)</li>
                                        <li>• ⚠ 보스가 빨간 원을 그리면 1초 뒤 내려찍습니다. 원 밖으로 피하세요.</li>
                                    </>
                                ) : playerLeads ? (
                                    <>
                                        <li>• 3학년 리더로서 후배들을 이끌고 3웨이브를 격파하세요. (제한 {WAVES_TIME}초)</li>
                                        <li>• 지시 (숫자키 / 버튼): 1 🎯 집중 공격 · 2 🛡 방어 진형 · 3 ⚔ 돌격 — 상황에 맞는 지시가 팀워크 점수!</li>
                                    </>
                                ) : (
                                    <>
                                        <li>• 3학년 선배 <b>{npcLeader?.student.name}</b>가 리더입니다. 3웨이브를 격파하세요. (제한 {WAVES_TIME}초)</li>
                                        <li>• 리더가 🎯 집중 지시를 하면 표시된 적을 때리고, 🛡 방어 지시엔 리더 곁에 붙으면 팀워크 점수!</li>
                                    </>
                                )}
                                <li>• 방향키 / D패드 이동 · Space / 확인 {magic ? '신력탄 (가까운 적 자동 조준)' : '근접 베기'} · Q 필살기</li>
                                <li>• 팀원: {allies.map(a => `${a.role === 'tank' ? '🛡' : a.role === 'healer' ? '✚' : a.role === 'ranged' ? '🏹' : '⚔'} ${a.student.name}`).join(' · ')}</li>
                            </ul>
                            <button onClick={() => setPhase('countdown')} className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-black text-sm">
                                {mode === 'dungeon' ? '던전 입장! (Space)' : '평가 시작! (Space)'}
                            </button>
                        </div>
                    </div>
                )}
                {phase === 'countdown' && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div key={countdown} className="text-7xl font-black text-rose-300 drop-shadow-[0_4px_0_rgba(0,0,0,0.6)] animate-pulse">{countdown}</div>
                    </div>
                )}
                {phase === 'final' && summary && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/55 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-amber-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-xl font-black text-amber-300">{summary.title}</div>
                            <div className="space-y-1 text-xs text-slate-200">{summary.lines.map((l, i) => <div key={i}>{l}</div>)}</div>
                            <button
                                onClick={() => {
                                    const r = resultRef.current;
                                    if (!r) return;
                                    if (mode === 'dungeon') onFinishDungeon?.(r as DungeonOutcome);
                                    else onFinishWaves?.(r as TeamBattleOutcome);
                                }}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-sm"
                            >
                                교관 평가 받기
                            </button>
                        </div>
                    </div>
                )}
                {(phase === 'play' || phase === 'countdown') && (
                    <>
                        <UnifiedCanvasDpad dpadDirRef={dpadDirRef} dpadVectorRef={dpadVectorRef} onInteract={interact} />
                        <div className="absolute bottom-4 right-4 flex flex-col items-end gap-2 select-none" style={{ touchAction: 'none' }}>
                            {playerLeads && (
                                <div className="flex gap-1.5">
                                    {(['focus', 'guard', 'charge'] as const).map((o, i) => (
                                        <button
                                            key={o}
                                            onPointerDown={e => { e.preventDefault(); setOrder(o); }}
                                            className={`w-14 h-14 rounded-xl border-2 text-[10px] font-black leading-tight ${order === o ? 'text-slate-950' : 'text-white'}`}
                                            style={{ borderColor: ORDER_INFO[o].color, background: order === o ? ORDER_INFO[o].color : 'rgba(15,23,42,0.88)' }}
                                            title={ORDER_INFO[o].desc}
                                        >
                                            <div className="text-lg">{ORDER_INFO[o].emoji}</div>{i + 1} {ORDER_INFO[o].label.split(' ')[0]}
                                        </button>
                                    ))}
                                </div>
                            )}
                            <button
                                onPointerDown={e => { e.preventDefault(); triggerSkill(); }}
                                className={`w-20 h-20 rounded-full border-2 font-black text-xs shadow-lg ${skillReady ? 'animate-pulse text-white' : 'text-slate-400 opacity-70'}`}
                                style={{ borderColor: magic ? '#a855f7' : '#f97316', background: skillReady ? (magic ? '#a855f7cc' : '#f97316cc') : 'rgba(15,23,42,0.85)' }}
                            >
                                <div className="text-2xl">{magic ? '☄' : '🌀'}</div>필살기 (Q)
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default PartyBattleCanvas;
