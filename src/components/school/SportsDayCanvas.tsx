/**
 * 초급학교 가을 운동회 — 운동장 캔버스에서 직접 플레이하는 3종목
 *  1) 청백 이어달리기: ←→ 번갈아 연타로 달리고, 노란 바통 구역에서 Space/확인으로 바통 터치
 *  2) 박 터뜨리기: 운동장의 콩주머니를 걸어가 줍고, 우리 팀 박 주변 원 안에서 Space/확인으로 던지기
 *  3) 기마전: 상대 기마의 머리띠에 닿아서 빼앗기 (빨갛게 번쩍이며 돌진하는 상대와 부딪히면 내 머리띠를 뺏김)
 *
 * 점수 체계는 기존 운동회 창과 같다 (이어달리기·박 40/25/15, 기마전 40/25, 합계 85 이상 우승).
 */
import { dashBoost, dashInput, drawWithDash } from '../../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, SimpleStudent } from '../../types';
import {
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    SpriteDirection
} from '../../services/rpgSpriteManifest';
import { UnifiedCanvasDpad } from '../UnifiedCanvasDpad';
import { drawChar, drawLabel, drawSchoolEventBg, getSchoolEventAsset, walkFrame } from './schoolEventDraw';

export type SportsDayScores = { relay: number; gourd: number; spar: number };
type EventKey = keyof SportsDayScores;
type Phase = 'intro' | 'countdown' | 'play' | 'result' | 'final';
type Team = '청군' | '백군';

interface Props {
    character: Character;
    team: Team;
    partners: SimpleStudent[];
    /** 상대 팀으로 나올 반 친구들 (없으면 이름 없는 학생) */
    opponents: SimpleStudent[];
    rival?: SimpleStudent | null;
    onFinish: (scores: SportsDayScores) => void;
}

const W = 960;
const H = 600;
const TEAM_COLOR: Record<Team, string> = { 청군: '#38bdf8', 백군: '#f8fafc' };
const TEAM_DARK: Record<Team, string> = { 청군: '#0369a1', 백군: '#64748b' };

const EVENTS: Array<{ key: EventKey; no: number; title: string; emoji: string; rules: string[] }> = [
    {
        key: 'relay',
        no: 1,
        title: '청백 이어달리기',
        emoji: '🏃',
        rules: [
            '←→ (A·D) 키를 번갈아 빠르게 누르면 달립니다. (모바일: 확인 연타)',
            '노란 바통 구역에 들어가면 Space / 확인 으로 바통 터치!',
            '구역 가운데 ★에서 넘길수록 다음 주자가 빨라집니다.'
        ]
    },
    {
        key: 'gourd',
        no: 2,
        title: '박 터뜨리기',
        emoji: '🎯',
        rules: [
            '운동장에 떨어진 콩주머니 위로 걸어가면 줍습니다. (최대 3개)',
            '우리 팀 박 둘레의 원 안에서 Space / 확인 으로 던지세요.',
            '상대 팀보다 먼저 박을 터뜨리면 1등! (제한 25초)'
        ]
    },
    {
        key: 'spar',
        no: 3,
        title: '기마전 — 머리띠 뺏기',
        emoji: '🐎',
        rules: [
            '반 친구들이 기마가 되어 나를 태웁니다. 방향키로 이동!',
            '상대 기마에 닿으면 머리띠를 빼앗습니다.',
            '⚠ 빨갛게 번쩍인 뒤 돌진하는 상대와 부딪히면 내 머리띠를 뺏깁니다. (제한 30초)'
        ]
    }
];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

// ───────────────────────────── 그리기 도우미 ─────────────────────────────

/** 공통 운동장: 관중석, 만국기, 청·백 천막, 잔디 줄무늬 */
const drawSchoolField = (ctx: CanvasRenderingContext2D, t: number, team: Team) => {
    const hasBg = drawSchoolEventBg(ctx, 'school_sports_day.jpg', W, H);
    if (!hasBg) {
        // 잔디
        ctx.fillStyle = '#3f8f3a';
        ctx.fillRect(0, 0, W, H);
        for (let x = 0; x < W; x += 80) {
            ctx.fillStyle = 'rgba(255,255,255,0.045)';
            ctx.fillRect(x, 96, 40, H - 96);
        }
        // 관중석 (계단 + 응원하는 아이들)
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, 0, W, 70);
        for (let r = 0; r < 3; r++) {
            ctx.fillStyle = r % 2 === 0 ? '#64748b' : '#566173';
            ctx.fillRect(0, 8 + r * 20, W, 18);
        }
        const kidColors = ['#f87171', '#fbbf24', '#60a5fa', '#f1f5f9', '#a78bfa', '#34d399'];
        for (let i = 0; i < 70; i++) {
            const kx = 10 + ((i * 137) % (W - 20));
            const row = i % 3;
            const jump = Math.max(0, Math.sin(t * 6 + i * 1.7)) * 3;
            ctx.fillStyle = kidColors[i % kidColors.length];
            ctx.beginPath();
            ctx.arc(kx, 20 + row * 20 - jump, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fde2c4';
            ctx.beginPath();
            ctx.arc(kx, 14 + row * 20 - jump, 3.4, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, 68, W, 6);
        // 만국기 줄
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 8) {
            const y = 80 + Math.sin((x / W) * Math.PI * 4) * 6;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        const flags = ['#ef4444', '#38bdf8', '#facc15', '#f8fafc', '#22c55e', '#a855f7'];
        for (let i = 0, x = 12; x < W; x += 24, i++) {
            const y = 80 + Math.sin((x / W) * Math.PI * 4) * 6;
            const sway = Math.sin(t * 3 + i) * 1.5;
            ctx.fillStyle = flags[i % flags.length];
            ctx.beginPath();
            ctx.moveTo(x - 6, y);
            ctx.lineTo(x + 6, y);
            ctx.lineTo(x + sway, y + 12);
            ctx.closePath();
            ctx.fill();
        }
    }
    // 천막 배지 (청군 왼쪽, 백군 오른쪽)
    const tent = (x: number, tm: Team) => {
        const tentImg = getSchoolEventAsset(tm === '청군' ? 'sports_tent_blue.png' : 'sports_tent_white.png');
        if (tentImg) {
            const dh = 94;
            const dw = dh * (tentImg.naturalWidth / tentImg.naturalHeight);
            ctx.drawImage(tentImg, x + 75 - dw / 2, 138 - dh, dw, dh);
        } else {
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.fillRect(x + 4, 128, 150, 8);
            ctx.fillStyle = tm === '청군' ? '#0284c7' : '#e2e8f0';
            ctx.beginPath();
            ctx.moveTo(x, 104);
            ctx.lineTo(x + 150, 104);
            ctx.lineTo(x + 158, 120);
            ctx.lineTo(x - 8, 120);
            ctx.closePath();
            ctx.fill();
            for (let i = 0; i < 6; i++) {
                ctx.fillStyle = tm === '청군' ? (i % 2 ? '#0ea5e9' : '#0369a1') : (i % 2 ? '#f8fafc' : '#cbd5e1');
                ctx.fillRect(x - 8 + i * 27.6, 120, 13.8, 6);
            }
            ctx.fillStyle = '#78350f';
            ctx.fillRect(x, 120, 3, 14);
            ctx.fillRect(x + 147, 120, 3, 14);
        }
        drawLabel(ctx, tm === '청군' ? '🔵 청군 본부' : '⚪ 백군 본부', x + 75, 117, tm === '청군' ? 'rgba(3,105,161,0.9)' : 'rgba(71,85,105,0.9)');
        if (tm === team) drawLabel(ctx, '우리 팀', x + 75, 99, 'rgba(180,83,9,0.95)');
    };
    tent(30, '청군');
    tent(W - 180, '백군');
};

// ───────────────────────────── 종목별 상태 ─────────────────────────────

type Particle = { x: number; y: number; vx: number; vy: number; c: string; life: number; size: number };
type Popup = { x: number; y: number; text: string; c: string; life: number };

interface RelaySim {
    kind: 'relay';
    t: number;
    px: number;
    pv: number;
    lastMash: string;
    passed: boolean;
    passQ: number;
    fumble: number;
    runner2X: number;
    runner2V: number;
    opp1X: number;
    opp2X: number;
    oppPassed: boolean;
    ourDone: number | null;
    oppDone: number | null;
}

interface GourdActor {
    id: string;
    url: string;
    team: 'our' | 'opp';
    x: number;
    y: number;
    dir: SpriteDirection;
    moving: boolean;
    carry: number;
    cd: number;
    speed: number;
    hitP: number;
    dmg: number;
}
interface FlyingBag { x0: number; y0: number; x1: number; y1: number; t: number; dur: number; team: 'our' | 'opp'; hit: boolean; dmg: number }
interface GourdSim {
    kind: 'gourd';
    t: number;
    timeLeft: number;
    player: { x: number; y: number; dir: SpriteDirection; moving: boolean; carry: number; cd: number };
    bags: Array<{ x: number; y: number }>;
    flying: FlyingBag[];
    ai: GourdActor[];
    ourHp: number;
    oppHp: number;
    ourShake: number;
    oppShake: number;
    ourBurstAt: number | null;
    oppBurstAt: number | null;
    endAt: number | null;
}

interface SparEnemy {
    name: string;
    url: string;
    x: number;
    y: number;
    tx: number;
    ty: number;
    dir: SpriteDirection;
    state: 'wander' | 'tele' | 'dash' | 'out';
    timer: number;
    nextCharge: number;
    dvx: number;
    dvy: number;
    captain: boolean;
    alpha: number;
    carriers: [string, string];
}
interface SparSim {
    kind: 'spar';
    t: number;
    timeLeft: number;
    player: { x: number; y: number; dir: SpriteDirection; moving: boolean; alive: boolean };
    enemies: SparEnemy[];
    stolen: number;
    endAt: number | null;
    flyBands: Array<{ x: number; y: number; t: number }>;
}

type Sim = RelaySim | GourdSim | SparSim;

// 이어달리기 배치
const R_START = 130;
const R_ZONE: [number, number] = [500, 590];
const R_FINISH = 900;
const R_LANE_OUR = 382;
const R_LANE_OPP = 462;

// 박 터뜨리기 배치
const G_ARENA = { x0: 150, y0: 190, x1: 810, y1: 560 };
const G_CIRCLE = 118;

// 기마전 배치
const S_CX = 480;
const S_CY = 370;
const S_RX = 400;
const S_RY = 190;

const SportsDayCanvas: React.FC<Props> = ({ character, team, partners, opponents, rival, onFinish }) => {
    const oppTeam: Team = team === '청군' ? '백군' : '청군';
    const ourColor = TEAM_COLOR[team];
    const oppColor = TEAM_COLOR[oppTeam];
    const loc = character.currentLocation;
    const stats = character.stats || ({} as any);
    const agi = stats.agi || 10;
    const str = stats.str || 10;
    const ctrl = stats.ctrl || 10;
    const def = stats.def || 10;

    // 등장인물 스프라이트
    const playerUrl = useMemo(() => resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url, [character, loc?.region, loc?.nation]);
    const partnerActors = useMemo(() => {
        const list = partners.slice(0, 2).map(p => ({ name: p.name, url: resolveEntityRpgSprite(p as any, loc?.region, loc?.nation).url }));
        while (list.length < 2) {
            const i = list.length;
            list.push({ name: `${team} 친구`, url: resolveEntityRpgSprite({ id: `sd_ally_${i}`, name: `${team} 친구 ${i + 1}`, gender: i % 2 ? '여성' : '남성' } as any, loc?.region, loc?.nation).url });
        }
        return list;
    }, [partners, team, loc?.region, loc?.nation]);
    const oppActors = useMemo(() => {
        const list = opponents.slice(0, 4).map(p => ({ name: p.name, url: resolveEntityRpgSprite(p as any, loc?.region, loc?.nation).url }));
        while (list.length < 4) {
            const i = list.length;
            list.push({ name: `${oppTeam} ${i + 1}번`, url: resolveEntityRpgSprite({ id: `sd_opp_${i}`, name: `${oppTeam} 학생 ${i + 1}`, gender: i % 2 ? '남성' : '여성' } as any, loc?.region, loc?.nation).url });
        }
        return list;
    }, [opponents, oppTeam, loc?.region, loc?.nation]);
    const captain = useMemo(
        () => (rival ? { name: rival.name, url: resolveEntityRpgSprite(rival as any, loc?.region, loc?.nation).url } : oppActors[3]),
        [rival, oppActors, loc?.region, loc?.nation]
    );

    useEffect(() => {
        [playerUrl, ...partnerActors.map(a => a.url), ...oppActors.map(a => a.url), captain.url].forEach(u => u && loadRpgSpriteImage(u));
    }, [playerUrl, partnerActors, oppActors, captain]);

    // 진행 상태
    const [eventIdx, setEventIdx] = useState(0);
    const [phase, setPhase] = useState<Phase>('intro');
    const [countdown, setCountdown] = useState(3);
    const [resultText, setResultText] = useState('');
    const [scores, setScores] = useState<SportsDayScores>({ relay: 0, gourd: 0, spar: 0 });
    const phaseRef = useRef<Phase>('intro');
    phaseRef.current = phase;
    const ev = EVENTS[eventIdx];

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const wrapRef = useRef<HTMLDivElement>(null);
    const simRef = useRef<Sim | null>(null);
    const keysRef = useRef<Set<string>>(new Set());
    const dpadDirRef = useRef<SpriteDirection | null>(null);
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const particlesRef = useRef<Particle[]>([]);
    const popupsRef = useRef<Popup[]>([]);
    const finishedRef = useRef(false);

    const burst = (x: number, y: number, n: number, colors: string[]) => {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = rand(80, 260);
            particlesRef.current.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, c: colors[i % colors.length], life: rand(1, 1.8), size: rand(2.5, 5) });
        }
    };
    const popup = (x: number, y: number, text: string, c = '#fde047') => popupsRef.current.push({ x, y, text, c, life: 1.2 });

    // ── 종목 시작 상태 만들기
    const makeSim = useCallback((key: EventKey): Sim => {
        if (key === 'relay') {
            return {
                kind: 'relay', t: 0, px: R_START, pv: 0, lastMash: '', passed: false, passQ: 0, fumble: 0,
                runner2X: (R_ZONE[0] + R_ZONE[1]) / 2, runner2V: 0, opp1X: R_START, opp2X: (R_ZONE[0] + R_ZONE[1]) / 2, oppPassed: false, ourDone: null, oppDone: null
            };
        }
        if (key === 'gourd') {
            const bags: Array<{ x: number; y: number }> = [];
            for (let i = 0; i < 16; i++) bags.push({ x: rand(G_ARENA.x0 + 20, G_ARENA.x1 - 20), y: rand(G_ARENA.y0 + 150, G_ARENA.y1 - 10) });
            const ai: GourdActor[] = [];
            partnerActors.forEach((p, i) => ai.push({
                id: `ally${i}`, url: p.url, team: 'our', x: 300 + i * 40, y: 470, dir: 'up', moving: false, carry: 0, cd: 0,
                speed: 72, hitP: 0.5, dmg: 6
            }));
            oppActors.slice(0, 3).forEach((p, i) => ai.push({
                id: `opp${i}`, url: p.url, team: 'opp', x: 600 + i * 40, y: 470, dir: 'up', moving: false, carry: 0, cd: 0,
                speed: 78, hitP: 0.55, dmg: 7
            }));
            return {
                kind: 'gourd', t: 0, timeLeft: 25,
                player: { x: 330, y: 500, dir: 'up', moving: false, carry: 0, cd: 0 },
                bags, flying: [], ai, ourHp: 100, oppHp: 100, ourShake: 0, oppShake: 0, ourBurstAt: null, oppBurstAt: null, endAt: null
            };
        }
        const enemies: SparEnemy[] = [];
        const opp3 = oppActors.slice(0, 3);
        const spots = [[700, 260], [780, 400], [640, 500], [600, 330]];
        [...opp3, captain].forEach((o, i) => enemies.push({
            name: o.name, url: o.url, x: spots[i][0], y: spots[i][1], tx: spots[i][0], ty: spots[i][1], dir: 'left',
            state: 'wander', timer: 0, nextCharge: rand(3.4, 5) + i * 0.6, dvx: 0, dvy: 0, captain: i === 3, alpha: 1,
            carriers: [oppActors[(i + 1) % 4].url, oppActors[(i + 2) % 4].url]
        }));
        return {
            kind: 'spar', t: 0, timeLeft: 30,
            player: { x: 240, y: 380, dir: 'right', moving: false, alive: true },
            enemies, stolen: 0, endAt: null, flyBands: []
        };
    }, [partnerActors, oppActors, captain]);

    // 종목이 바뀌면 시작 상태 준비 (소개 화면 뒤에 정지 화면으로 보임)
    //  - 종목(eventIdx)이 바뀔 때만 초기화한다. 부모가 다시 그려져 학생 목록 배열이 새로 만들어져도
    //    (렉·자동 저장 등) 경기 도중 출발선으로 되돌아가지 않게 makeSim은 ref로 참조한다.
    const makeSimRef = useRef(makeSim);
    makeSimRef.current = makeSim;
    useEffect(() => {
        simRef.current = makeSimRef.current(EVENTS[eventIdx].key);
        particlesRef.current = [];
        popupsRef.current = [];
        finishedRef.current = false;
    }, [eventIdx]);

    // 카운트다운
    useEffect(() => {
        if (phase !== 'countdown') return;
        setCountdown(3);
        let n = 3;
        const id = window.setInterval(() => {
            n -= 1;
            if (n <= 0) {
                window.clearInterval(id);
                setPhase('play');
            } else setCountdown(n);
        }, 700);
        return () => window.clearInterval(id);
    }, [phase]);

    const finishEvent = useCallback((key: EventKey, pts: number, text: string) => {
        if (finishedRef.current) return;
        finishedRef.current = true;
        setScores(s => ({ ...s, [key]: pts }));
        setResultText(text);
        window.setTimeout(() => setPhase('result'), 900);
    }, []);

    // ── 입력: 이어달리기 연타 / 던지기 / 바통 터치
    const interact = useCallback(() => {
        if (phaseRef.current === 'intro') { setPhase('countdown'); return; }
        if (phaseRef.current !== 'play') return;
        const sim = simRef.current;
        if (!sim) return;
        if (sim.kind === 'relay') {
            if (sim.passed) return;
            if (sim.px >= R_ZONE[0] && sim.px <= R_ZONE[1]) {
                const mid = (R_ZONE[0] + R_ZONE[1]) / 2;
                sim.passQ = clamp(1 - Math.abs(sim.px - mid) / ((R_ZONE[1] - R_ZONE[0]) / 2), 0, 1);
                sim.passed = true;
                sim.runner2X = Math.max(sim.runner2X, sim.px + 14);
                sim.runner2V = 120;
                popup(sim.px, R_LANE_OUR - 52, sim.passQ > 0.75 ? '완벽한 바통 터치!' : sim.passQ > 0.4 ? '바통 터치!' : '아슬아슬…', sim.passQ > 0.75 ? '#fde047' : '#e2e8f0');
                if (sim.passQ > 0.75) burst(sim.px, R_LANE_OUR - 30, 18, ['#fde047', '#fff', ourColor]);
            } else {
                // 모바일: 확인 연타로 달리기
                sim.pv = Math.min(195, sim.pv + 34 * (1 + Math.min(0.4, agi / 250)));
            }
            return;
        }
        if (sim.kind === 'gourd') {
            const p = sim.player;
            const pole = { x: 330, y: 300 };
            const d = Math.hypot(p.x - pole.x, p.y - pole.y);
            if (p.carry <= 0) { popup(p.x, p.y - 56, '콩주머니가 없어요', '#fca5a5'); return; }
            if (d > G_CIRCLE) { popup(p.x, p.y - 56, '원 안에서 던지세요', '#fca5a5'); return; }
            if (p.cd > 0) return;
            p.carry -= 1;
            p.cd = 0.22;
            const hitP = clamp(0.5 + ctrl / 150, 0.5, 0.92);
            sim.flying.push({ x0: p.x, y0: p.y - 30, x1: pole.x + rand(-10, 10), y1: pole.y - 92 + rand(-6, 6), t: 0, dur: 0.55, team: 'our', hit: Math.random() < hitP, dmg: 6 + Math.floor((str + ctrl) / 8) });
        }
    }, [agi, ctrl, str, ourColor]);

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            const k = e.key;
            if ([' ', 'Enter', 'e', 'E'].includes(k)) {
                e.preventDefault();
                if (!e.repeat) interact();
                return;
            }
            keysRef.current.add(k);
            if (k.startsWith('Arrow')) e.preventDefault();
            const sim = simRef.current;
            if (phaseRef.current === 'play' && sim?.kind === 'relay' && !e.repeat && !sim.passed) {
                const side = k === 'ArrowLeft' || k === 'a' || k === 'A' ? 'L' : k === 'ArrowRight' || k === 'd' || k === 'D' ? 'R' : '';
                if (side && side !== sim.lastMash) {
                    sim.lastMash = side;
                    sim.pv = Math.min(195, sim.pv + 30 * (1 + Math.min(0.4, agi / 250)));
                }
            }
        };
        const up = (e: KeyboardEvent) => keysRef.current.delete(e.key);
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
        };
    }, [interact, agi]);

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
        vx === 0 && vy === 0 ? prev : Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : (vy < 0 ? 'up' : 'down');

    // ── 종목별 업데이트
    const updateRelay = (s: RelaySim, dt: number) => {
        s.t += dt;
        // 1주자 (나)
        if (!s.passed) {
            s.pv = Math.max(0, s.pv * (1 - 1.5 * dt));
            s.px += s.pv * dt;
            if (s.px > R_ZONE[1]) {
                // 구역을 지나쳐 버림 → 허둥지둥 늦은 터치
                s.passed = true;
                s.passQ = 0;
                s.fumble = 0.6;
                s.runner2X = Math.max(s.runner2X, s.px + 14);
                s.runner2V = 0;
                popup(s.px, R_LANE_OUR - 52, '앗, 바통을 놓칠 뻔!', '#fca5a5');
            }
        } else {
            s.pv = Math.max(0, s.pv - 260 * dt);
            s.px += s.pv * dt;
            if (s.fumble > 0) s.fumble -= dt;
            else if (s.ourDone === null) {
                const target = 130 + 62 * s.passQ;
                s.runner2V = Math.min(target, s.runner2V + 260 * dt);
                s.runner2X += s.runner2V * dt;
                if (s.runner2X >= R_FINISH) { s.runner2X = R_FINISH; s.ourDone = s.t; burst(R_FINISH, R_LANE_OUR - 20, 30, [ourColor, '#fde047', '#fff']); }
            }
        }
        // 상대 팀
        if (!s.oppPassed) {
            s.opp1X += (134 + Math.sin(s.t * 2.3) * 8) * dt;
            if (s.opp1X >= (R_ZONE[0] + R_ZONE[1]) / 2) s.oppPassed = true;
        } else {
            s.opp1X += 25 * dt;
            if (s.oppDone === null) {
                s.opp2X = Math.max(s.opp2X, (R_ZONE[0] + R_ZONE[1]) / 2);
                s.opp2X += 160 * dt;
                if (s.opp2X >= R_FINISH) { s.opp2X = R_FINISH; s.oppDone = s.t; }
            }
        }
        if (s.ourDone !== null && s.oppDone !== null) {
            const gap = s.ourDone - s.oppDone;
            const pts = gap < 0 ? 40 : gap < 1.0 ? 25 : 15;
            finishEvent('relay', pts,
                pts >= 40 ? `${team} 1위로 결승선 통과! (+40점)` : pts >= 25 ? `아깝게 2위! 간발의 차이였습니다. (+25점)` : `끝까지 완주했습니다! (+15점)`);
        }
    };

    const ourPole = { x: 330, y: 300 };
    const oppPole = { x: 630, y: 300 };

    const updateGourd = (s: GourdSim, dt: number) => {
        s.t += dt;
        if (s.endAt === null) s.timeLeft = Math.max(0, s.timeLeft - dt);
        s.ourShake = Math.max(0, s.ourShake - dt);
        s.oppShake = Math.max(0, s.oppShake - dt);
        const p = s.player;
        p.cd = Math.max(0, p.cd - dt);
        if (s.endAt === null) {
            const { vx, vy } = moveInput();
            p.moving = vx !== 0 || vy !== 0;
            p.dir = dirOf(vx, vy, p.dir);
            p.x = clamp(p.x + vx * 135 * dashBoost() * dt, G_ARENA.x0, G_ARENA.x1);
            p.y = clamp(p.y + vy * 135 * dashBoost() * dt, G_ARENA.y0 + 40, G_ARENA.y1);
            // 줍기
            if (p.carry < 3) {
                for (let i = s.bags.length - 1; i >= 0; i--) {
                    const b = s.bags[i];
                    if (Math.hypot(b.x - p.x, b.y - p.y) < 22) {
                        s.bags.splice(i, 1);
                        p.carry++;
                        popup(p.x, p.y - 56, `+1 (${p.carry}/3)`, '#fde047');
                        if (p.carry >= 3) break;
                    }
                }
            }
            // AI
            for (const a of s.ai) {
                a.cd = Math.max(0, a.cd - dt);
                const pole = a.team === 'our' ? ourPole : oppPole;
                let tx = a.x, ty = a.y;
                if (a.carry < 2 && s.bags.length > 0 && !(a.carry > 0 && Math.hypot(a.x - pole.x, a.y - pole.y) < G_CIRCLE)) {
                    let best = s.bags[0], bd = Infinity;
                    for (const b of s.bags) { const d = Math.hypot(b.x - a.x, b.y - a.y); if (d < bd) { bd = d; best = b; } }
                    tx = best.x; ty = best.y;
                    if (bd < 16) { s.bags.splice(s.bags.indexOf(best), 1); a.carry++; }
                } else if (a.carry > 0) {
                    const d = Math.hypot(a.x - pole.x, a.y - pole.y);
                    if (d > G_CIRCLE - 20) { tx = pole.x + (a.x - pole.x) / d * (G_CIRCLE - 30); ty = pole.y + (a.y - pole.y) / d * (G_CIRCLE - 30); }
                    else if (a.cd <= 0) {
                        a.carry--;
                        a.cd = 0.7;
                        s.flying.push({ x0: a.x, y0: a.y - 30, x1: pole.x + rand(-10, 10), y1: pole.y - 92 + rand(-6, 6), t: 0, dur: 0.6, team: a.team, hit: Math.random() < a.hitP, dmg: a.dmg });
                    }
                }
                const dx = tx - a.x, dy = ty - a.y, dl = Math.hypot(dx, dy);
                a.moving = dl > 3;
                if (a.moving) {
                    a.x += (dx / dl) * a.speed * dt;
                    a.y += (dy / dl) * a.speed * dt;
                    a.dir = dirOf(dx, dy, a.dir);
                }
            }
        }
        // 날아가는 콩주머니
        for (let i = s.flying.length - 1; i >= 0; i--) {
            const f = s.flying[i];
            f.t += dt;
            if (f.t < f.dur) continue;
            s.flying.splice(i, 1);
            const pole = f.team === 'our' ? ourPole : oppPole;
            if (f.hit && s.endAt === null) {
                if (f.team === 'our' && s.ourBurstAt === null) {
                    s.ourHp = Math.max(0, s.ourHp - f.dmg);
                    s.ourShake = 0.25;
                    if (s.ourHp <= 0) { s.ourBurstAt = s.t; burst(pole.x, pole.y - 92, 60, ['#f87171', '#fde047', '#60a5fa', '#34d399', '#fff']); }
                } else if (f.team === 'opp' && s.oppBurstAt === null) {
                    s.oppHp = Math.max(0, s.oppHp - f.dmg);
                    s.oppShake = 0.25;
                    if (s.oppHp <= 0) { s.oppBurstAt = s.t; burst(pole.x, pole.y - 92, 60, ['#f87171', '#fde047', '#60a5fa', '#34d399', '#fff']); }
                }
            }
            // 떨어진 콩주머니는 장대 근처 바닥으로
            const a = Math.random() * Math.PI * 2;
            const r = rand(60, 130);
            s.bags.push({ x: clamp(pole.x + Math.cos(a) * r, G_ARENA.x0, G_ARENA.x1), y: clamp(pole.y + 40 + Math.abs(Math.sin(a)) * r, G_ARENA.y0 + 120, G_ARENA.y1) });
        }
        if (s.endAt === null && (s.ourBurstAt !== null || s.oppBurstAt !== null || s.timeLeft <= 0)) {
            s.endAt = s.t;
            const pts = s.ourBurstAt !== null ? 40 : s.ourHp <= 35 ? 25 : 15;
            finishEvent('gourd', pts,
                pts >= 40 ? '우리 박이 먼저 화려하게 터졌습니다! 색종이가 쏟아집니다! (+40점)'
                    : pts >= 25 ? `박에 큰 금이 갔지만 아깝게 터지지 않았습니다! (+25점)`
                        : `상대 팀 박이 먼저 터졌습니다… 다음 종목에서 만회하자! (+15점)`);
        }
    };

    const insideArena = (x: number, y: number, pad = 0) => ((x - S_CX) / (S_RX - pad)) ** 2 + ((y - S_CY) / (S_RY - pad)) ** 2 <= 1;

    const updateSpar = (s: SparSim, dt: number) => {
        s.t += dt;
        if (s.endAt === null) s.timeLeft = Math.max(0, s.timeLeft - dt);
        const p = s.player;
        const speed = Math.min(178, 118 + partners.length * 12 + agi * 0.4);
        const reach = Math.min(38, 28 + str / 12);
        if (s.endAt === null && p.alive) {
            const { vx, vy } = moveInput();
            p.moving = vx !== 0 || vy !== 0;
            p.dir = dirOf(vx, vy, p.dir);
            const nx = p.x + vx * speed * dt;
            const ny = p.y + vy * speed * dt;
            if (insideArena(nx, ny, 24)) { p.x = nx; p.y = ny; }
            else if (insideArena(nx, p.y, 24)) p.x = nx;
            else if (insideArena(p.x, ny, 24)) p.y = ny;
        }
        for (const e of s.enemies) {
            if (e.state === 'out') {
                // 머리띠를 뺏기면 경기장 밖으로 걸어 나감
                const d = Math.hypot(e.x - S_CX, e.y - S_CY) || 1;
                e.x += ((e.x - S_CX) / d) * 60 * dt;
                e.y += ((e.y - S_CY) / d) * 60 * dt;
                e.alpha = Math.max(0.35, e.alpha - dt * 0.5);
                continue;
            }
            if (s.endAt !== null) continue;
            const dToP = Math.hypot(p.x - e.x, p.y - e.y);
            if (e.state === 'wander') {
                e.nextCharge -= dt;
                const dx = e.tx - e.x, dy = e.ty - e.y, dl = Math.hypot(dx, dy);
                if (dl < 6) {
                    // 다음 목표: 가끔은 나를 쫓아오고, 아니면 아무 데나
                    if (Math.random() < 0.45) { e.tx = p.x + rand(-60, 60); e.ty = p.y + rand(-40, 40); }
                    else { const a = Math.random() * Math.PI * 2; e.tx = S_CX + Math.cos(a) * S_RX * rand(0.2, 0.8); e.ty = S_CY + Math.sin(a) * S_RY * rand(0.2, 0.8); }
                } else {
                    const sp = e.captain ? 84 : 70;
                    e.x += (dx / dl) * sp * dt;
                    e.y += (dy / dl) * sp * dt;
                    e.dir = dirOf(dx, dy, e.dir);
                }
                if (e.nextCharge <= 0 && dToP < 280 && p.alive) { e.state = 'tele'; e.timer = 0.8; }
            } else if (e.state === 'tele') {
                e.timer -= dt;
                e.dir = dirOf(p.x - e.x, p.y - e.y, e.dir);
                if (e.timer <= 0) {
                    const dl = dToP || 1;
                    e.dvx = (p.x - e.x) / dl;
                    e.dvy = (p.y - e.y) / dl;
                    e.state = 'dash';
                    e.timer = 0.85;
                }
            } else if (e.state === 'dash') {
                e.timer -= dt;
                const nx = e.x + e.dvx * 210 * dt;
                const ny = e.y + e.dvy * 210 * dt;
                if (insideArena(nx, ny, 20)) { e.x = nx; e.y = ny; } else e.timer = 0;
                if (e.timer <= 0) {
                    e.state = 'wander';
                    e.nextCharge = e.captain ? rand(2.2, 3.4) : rand(3, 5);
                    e.tx = e.x; e.ty = e.y;
                }
            }
            // 부딪힘
            if (p.alive && Math.hypot(p.x - e.x, p.y - e.y) < reach) {
                if (e.state === 'dash') {
                    p.alive = false;
                    popup(p.x, p.y - 70, '머리띠를 뺏겼다!', '#fca5a5');
                    burst(p.x, p.y - 50, 16, [ourColor, '#fff']);
                } else {
                    e.state = 'out';
                    s.stolen++;
                    s.flyBands.push({ x: e.x, y: e.y - 48, t: 0 });
                    popup(e.x, e.y - 70, e.captain ? '대장 머리띠 획득!' : '머리띠 획득!', '#fde047');
                    burst(e.x, e.y - 50, e.captain ? 30 : 16, [oppColor, '#fde047', '#fff']);
                }
            }
        }
        for (const b of s.flyBands) b.t += dt;
        s.flyBands = s.flyBands.filter(b => b.t < 0.8);
        if (s.endAt === null && (!p.alive || s.stolen >= s.enemies.length || s.timeLeft <= 0)) {
            s.endAt = s.t;
            const pts = s.stolen >= 3 && p.alive ? 40 : 25;
            finishEvent('spar', pts,
                pts >= 40
                    ? `머리띠 ${s.stolen}개 획득! ${team} 기마대가 운동장을 휩쓸었습니다! (+40점)`
                    : !p.alive
                        ? `머리띠 ${s.stolen}개를 뺏고 장렬히 퇴장했습니다! (+25점)`
                        : `머리띠 ${s.stolen}개 획득! 끝까지 버텨냈습니다! (+25점)`);
        }
    };

    // ── 종목별 그리기
    const drawRelay = (ctx: CanvasRenderingContext2D, s: RelaySim) => {
        // 트랙
        ctx.fillStyle = '#c47a43';
        ctx.fillRect(40, 330, W - 80, 170);
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        for (let x = 40; x < W - 40; x += 6) ctx.fillRect(x, 330 + ((x * 7) % 170), 2, 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2;
        [330, 418, 500].forEach(y => { ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(W - 40, y); ctx.stroke(); });
        // 출발선
        ctx.fillStyle = '#fff';
        ctx.fillRect(R_START - 2, 330, 4, 170);
        drawLabel(ctx, '출발', R_START, 322, 'rgba(15,23,42,0.85)');
        // 바통 구역
        ctx.fillStyle = 'rgba(250,204,21,0.28)';
        ctx.fillRect(R_ZONE[0], 330, R_ZONE[1] - R_ZONE[0], 170);
        ctx.strokeStyle = '#facc15';
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(R_ZONE[0], 330, R_ZONE[1] - R_ZONE[0], 170);
        ctx.setLineDash([]);
        const mid = (R_ZONE[0] + R_ZONE[1]) / 2;
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', mid, 345);
        drawLabel(ctx, '바통 구역', mid, 322, 'rgba(161,98,7,0.92)');
        // 결승선 (체크무늬 + 테이프)
        for (let y = 330; y < 500; y += 8) {
            ctx.fillStyle = ((y - 330) / 8) % 2 ? '#111827' : '#f8fafc';
            ctx.fillRect(R_FINISH - 4, y, 4, 8);
            ctx.fillStyle = ((y - 330) / 8) % 2 ? '#f8fafc' : '#111827';
            ctx.fillRect(R_FINISH, y, 4, 8);
        }
        drawLabel(ctx, '결승', R_FINISH, 322, 'rgba(15,23,42,0.85)');
        if (s.ourDone === null && s.oppDone === null) {
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(R_FINISH + 2, 336);
            ctx.lineTo(R_FINISH + 2, 494);
            ctx.stroke();
        }
        // 레인 표시
        drawLabel(ctx, `${team}`, 70, R_LANE_OUR - 4, TEAM_DARK[team]);
        drawLabel(ctx, `${oppTeam}`, 70, R_LANE_OPP - 4, TEAM_DARK[oppTeam]);

        const feetOur = R_LANE_OUR + 22;
        const feetOpp = R_LANE_OPP + 22;
        // 상대 팀 주자
        const oppRun2 = s.oppPassed && s.oppDone === null;
        drawChar(ctx, oppActors[1].url, s.opp2X, feetOpp, s.oppPassed ? 'right' : 'left', walkFrame(oppRun2, s.t * 1.4), { band: oppColor });
        drawChar(ctx, oppActors[0].url, s.opp1X, feetOpp, 'right', walkFrame(!s.oppPassed, s.t * 1.4), { band: oppColor, alpha: s.oppPassed ? 0.75 : 1 });
        // 우리 팀 2주자 (바통 구역 끝에서 기다림)
        const partner = partnerActors[0];
        const p2Moving = s.passed && s.fumble <= 0 && s.ourDone === null;
        drawChar(ctx, partner.url, s.runner2X, feetOur, s.passed ? 'right' : 'left', walkFrame(p2Moving, s.t * 1.5), { band: ourColor });
        if (!s.passed) drawLabel(ctx, partner.name, s.runner2X, feetOur - 52, 'rgba(15,23,42,0.8)');
        // 나 (1주자)
        drawChar(ctx, playerUrl, s.px, feetOur, 'right', [0, 1, 2, 1][Math.floor(s.px / 14) % 4], { band: ourColor });
        drawLabel(ctx, character.name || '나', s.px, feetOur - 52, 'rgba(180,83,9,0.95)');
        // 바통
        const bx = s.passed ? s.runner2X + 9 : s.px + 9;
        const batonImg = getSchoolEventAsset('sports_baton.png');
        if (batonImg) {
            ctx.drawImage(batonImg, bx - 9, feetOur - 26, 18, 18);
        } else {
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(bx - 2, feetOur - 22, 4, 11);
        }
        // 구역 안일 때 크게 안내
        if (!s.passed && s.px >= R_ZONE[0] - 40 && s.px <= R_ZONE[1]) {
            const inZone = s.px >= R_ZONE[0];
            ctx.font = 'bold 22px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = inZone ? '#fde047' : 'rgba(253,224,71,0.6)';
            ctx.fillText(inZone ? 'Space / 확인 → 바통 터치!' : '곧 바통 구역!', W / 2, 290);
        }
        // 속도 막대
        if (!s.passed) {
            ctx.fillStyle = 'rgba(15,23,42,0.85)';
            ctx.beginPath(); ctx.roundRect(W / 2 - 160, 540, 320, 18, 9); ctx.fill();
            const r = s.pv / 195;
            const g = ctx.createLinearGradient(W / 2 - 156, 0, W / 2 + 156, 0);
            g.addColorStop(0, '#22c55e'); g.addColorStop(0.7, '#facc15'); g.addColorStop(1, '#ef4444');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.roundRect(W / 2 - 156, 543, 312 * r, 12, 6); ctx.fill();
            drawLabel(ctx, '←→ 번갈아 연타!', W / 2, 532, 'rgba(15,23,42,0.85)');
        }
    };

    const drawGourdPole = (ctx: CanvasRenderingContext2D, pole: { x: number; y: number }, hp: number, color: Team, shake: number, burstAt: number | null, t: number) => {
        const sx = shake > 0 ? Math.sin(t * 80) * 3 : 0;
        // 던지기 원
        ctx.strokeStyle = color === team ? 'rgba(253,224,71,0.85)' : 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.ellipse(pole.x, pole.y + 20, G_CIRCLE, G_CIRCLE * 0.62, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        const gourdFile =
            burstAt === null
                ? (color === '청군' ? 'sports_gourd_blue.png' : 'sports_gourd_white.png')
                : (color === '청군' ? 'sports_gourd_blue_burst.png' : 'sports_gourd_white_burst.png');
        const gourdImg = getSchoolEventAsset(gourdFile);
        const gx = pole.x + sx;
        const gy = pole.y - 96;
        if (gourdImg) {
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.beginPath(); ctx.ellipse(pole.x, pole.y + 4, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
            const dh = 138;
            const dw = dh * (gourdImg.naturalWidth / gourdImg.naturalHeight);
            ctx.drawImage(gourdImg, gx - dw * 0.42, pole.y + 8 - dh, dw, dh);
            if (burstAt === null) {
                ctx.fillStyle = 'rgba(15,23,42,0.85)';
                ctx.fillRect(pole.x - 30, gy - 44, 60, 8);
                ctx.fillStyle = color === team ? '#facc15' : '#f87171';
                ctx.fillRect(pole.x - 29, gy - 43, 58 * (hp / 100), 6);
            }
        } else {
            // 장대 (폴백)
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath(); ctx.ellipse(pole.x, pole.y + 4, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#92400e';
            ctx.fillRect(pole.x - 3, pole.y - 80, 6, 84);
            if (burstAt === null) {
                ctx.fillStyle = TEAM_COLOR[color];
                ctx.beginPath(); ctx.arc(gx, gy, 22, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = TEAM_DARK[color];
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(gx, gy - 22); ctx.lineTo(gx, gy + 22); ctx.stroke();
                ctx.beginPath(); ctx.ellipse(gx, gy, 10, 22, 0, 0, Math.PI * 2); ctx.stroke();
                if (hp < 70) {
                    ctx.strokeStyle = '#1f2937';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.moveTo(gx - 14, gy - 6); ctx.lineTo(gx - 4, gy + 2); ctx.lineTo(gx - 10, gy + 10); ctx.stroke();
                }
                if (hp < 40) {
                    ctx.beginPath(); ctx.moveTo(gx + 12, gy - 12); ctx.lineTo(gx + 4, gy - 2); ctx.lineTo(gx + 14, gy + 6); ctx.stroke();
                }
                ctx.fillStyle = 'rgba(15,23,42,0.85)';
                ctx.fillRect(pole.x - 30, gy - 40, 60, 8);
                ctx.fillStyle = color === team ? '#facc15' : '#f87171';
                ctx.fillRect(pole.x - 29, gy - 39, 58 * (hp / 100), 6);
            } else {
                const open = Math.min(1, (t - burstAt) * 3);
                ctx.fillStyle = TEAM_COLOR[color];
                ctx.beginPath(); ctx.arc(gx - 6 * open, gy, 22, Math.PI / 2, Math.PI * 1.5); ctx.fill();
                ctx.beginPath(); ctx.arc(gx + 6 * open, gy, 22, -Math.PI / 2, Math.PI / 2); ctx.fill();
                const bannerH = 54 * open;
                ctx.fillStyle = '#fff7ed';
                ctx.fillRect(gx - 14, gy + 4, 28, bannerH);
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = 2;
                ctx.strokeRect(gx - 14, gy + 4, 28, bannerH);
                if (open >= 1) {
                    ctx.fillStyle = '#dc2626';
                    ctx.font = 'bold 12px sans-serif';
                    ctx.textAlign = 'center';
                    ['축', '승', '리'].forEach((c, i) => ctx.fillText(c, gx, gy + 20 + i * 15));
                }
            }
        }
        drawLabel(ctx, color === team ? `우리 박 (${color})` : `${color} 박`, pole.x, pole.y + 26, color === team ? 'rgba(161,98,7,0.92)' : 'rgba(15,23,42,0.8)');
    };

    const drawGourd = (ctx: CanvasRenderingContext2D, s: GourdSim) => {
        ctx.fillStyle = '#c99060';
        ctx.beginPath();
        ctx.roundRect(G_ARENA.x0 - 20, G_ARENA.y0 - 10, G_ARENA.x1 - G_ARENA.x0 + 40, G_ARENA.y1 - G_ARENA.y0 + 30, 30);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W / 2 - 15, G_ARENA.y0); ctx.lineTo(W / 2 - 15, G_ARENA.y1 + 10); ctx.stroke();
        drawGourdPole(ctx, ourPole, s.ourHp, team, s.ourShake, s.ourBurstAt, s.t);
        drawGourdPole(ctx, oppPole, s.oppHp, oppTeam, s.oppShake, s.oppBurstAt, s.t);
        // 바닥의 콩주머니
        const bagImg = getSchoolEventAsset('sports_beanbag.png');
        for (const b of s.bags) {
            if (bagImg) {
                ctx.drawImage(bagImg, b.x - 9, b.y - 8, 18, 16);
            } else {
                ctx.fillStyle = '#b91c1c';
                ctx.beginPath(); ctx.ellipse(b.x, b.y, 6, 4.5, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fca5a5';
                ctx.fillRect(b.x - 1, b.y - 4, 2, 2);
            }
        }
        // 사람 (y 순서)
        const p = s.player;
        const actors: Array<{ y: number; draw: () => void }> = s.ai.map(a => ({
            y: a.y,
            draw: () => {
                drawChar(ctx, a.url, a.x, a.y, a.dir, walkFrame(a.moving, s.t + a.x * 0.01), { band: a.team === 'our' ? ourColor : oppColor });
                if (a.carry > 0) { ctx.fillStyle = '#b91c1c'; ctx.beginPath(); ctx.arc(a.x + 12, a.y - 22, 4, 0, Math.PI * 2); ctx.fill(); }
            }
        }));
        actors.push({
            y: p.y,
            draw: () => {
                drawWithDash(ctx, p.x, p.y, () => drawChar(ctx, playerUrl, p.x, p.y, p.dir, walkFrame(p.moving, s.t), { band: ourColor }));
                drawLabel(ctx, `${character.name || '나'}  🎒${p.carry}/3`, p.x, p.y - 52, 'rgba(180,83,9,0.95)');
                const d = Math.hypot(p.x - ourPole.x, p.y - ourPole.y);
                if (p.carry > 0 && d <= G_CIRCLE) drawLabel(ctx, 'Space / 확인 → 던지기!', p.x, p.y - 70, 'rgba(22,101,52,0.95)');
            }
        });
        actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());
        // 날아가는 콩주머니 (포물선)
        for (const f of s.flying) {
            const k = f.t / f.dur;
            const x = f.x0 + (f.x1 - f.x0) * k;
            const y = f.y0 + (f.y1 - f.y0) * k - Math.sin(k * Math.PI) * 70;
            if (bagImg) {
                ctx.drawImage(bagImg, x - 8, y - 7, 16, 14);
            } else {
                ctx.fillStyle = '#b91c1c';
                ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
            }
        }
        // 남은 시간
        drawTimer(ctx, s.timeLeft, 25);
    };

    const drawTimer = (ctx: CanvasRenderingContext2D, left: number, total: number) => {
        const x = W / 2;
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.beginPath(); ctx.roundRect(x - 54, 140, 108, 30, 10); ctx.fill();
        ctx.strokeStyle = left < 6 ? '#f87171' : '#fde047';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = left < 6 ? '#fca5a5' : '#fef3c7';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⏱ ${left.toFixed(1)}초`, x, 161);
        ctx.fillStyle = left < 6 ? '#f87171' : '#facc15';
        ctx.fillRect(x - 50, 166, 100 * (left / total), 2);
    };

    const drawSpar = (ctx: CanvasRenderingContext2D, s: SparSim) => {
        ctx.fillStyle = '#c99060';
        ctx.beginPath(); ctx.ellipse(S_CX, S_CY, S_RX, S_RY, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(S_CX, S_CY, 60, 30, 0, 0, Math.PI * 2); ctx.stroke();
        const p = s.player;
        type D = { y: number; draw: () => void };
        const list: D[] = [];
        for (const e of s.enemies) {
            list.push({
                y: e.y,
                draw: () => {
                    const moving = e.state === 'wander' || e.state === 'dash';
                    const fr = walkFrame(moving, s.t * (e.state === 'dash' ? 2 : 1) + e.x * 0.01);
                    // 기마 (아래 두 명)
                    drawChar(ctx, e.carriers[0], e.x - 11, e.y + 4, e.dir, fr, { scale: 0.78, alpha: e.alpha });
                    drawChar(ctx, e.carriers[1], e.x + 11, e.y + 4, e.dir, fr, { scale: 0.78, alpha: e.alpha, shadow: false });
                    drawChar(ctx, e.url, e.x, e.y, e.dir, 1, {
                        scale: e.captain ? 1.12 : 1, lift: 16, shadow: false, alpha: e.alpha,
                        band: e.state === 'out' ? undefined : oppColor, flash: e.state === 'tele' && Math.floor(s.t * 14) % 2 === 0
                    });
                    if (e.state === 'tele') {
                        ctx.fillStyle = '#ef4444';
                        ctx.font = 'bold 20px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText('!', e.x, e.y - 72);
                    }
                    if (e.state !== 'out') drawLabel(ctx, e.captain ? `👑 ${e.name}` : e.name, e.x, e.y - (e.captain ? 80 : 74), e.captain ? 'rgba(127,29,29,0.92)' : 'rgba(15,23,42,0.8)');
                    if (e.state === 'dash') {
                        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
                        ctx.lineWidth = 2;
                        for (let i = 0; i < 3; i++) {
                            ctx.beginPath();
                            ctx.moveTo(e.x - e.dvx * (24 + i * 8), e.y - 30 + i * 8 - e.dvy * 24);
                            ctx.lineTo(e.x - e.dvx * (44 + i * 8), e.y - 30 + i * 8 - e.dvy * 44);
                            ctx.stroke();
                        }
                    }
                }
            });
        }
        list.push({
            y: p.y,
            draw: () => {
                const fr = walkFrame(p.moving, s.t);
                drawChar(ctx, partnerActors[0].url, p.x - 11, p.y + 4, p.dir, fr, { scale: 0.78 });
                drawChar(ctx, partnerActors[1].url, p.x + 11, p.y + 4, p.dir, fr, { scale: 0.78, shadow: false });
                drawChar(ctx, playerUrl, p.x, p.y, p.dir, 1, { lift: 16, shadow: false, band: p.alive ? ourColor : undefined, alpha: p.alive ? 1 : 0.7 });
                drawLabel(ctx, character.name || '나', p.x, p.y - 74, 'rgba(180,83,9,0.95)');
            }
        });
        list.sort((a, b) => a.y - b.y).forEach(d => d.draw());
        // 날아오는 머리띠
        for (const b of s.flyBands) {
            const k = b.t / 0.8;
            const x = b.x + (p.x - b.x) * k;
            const y = b.y + (p.y - 60 - b.y) * k - Math.sin(k * Math.PI) * 40;
            ctx.fillStyle = oppColor;
            ctx.save(); ctx.translate(x, y); ctx.rotate(k * 8); ctx.fillRect(-9, -2, 18, 4); ctx.restore();
        }
        drawTimer(ctx, s.timeLeft, 30);
        // 획득 수
        drawLabel(ctx, `획득한 머리띠 ${s.stolen} / ${s.enemies.length}`, W / 2, 196, 'rgba(161,98,7,0.95)');
        if (!p.alive) {
            ctx.fillStyle = 'rgba(15,23,42,0.5)';
            ctx.fillRect(0, 0, W, H);
        }
    };

    // ── 메인 루프
    useEffect(() => {
        const canvas = canvasRef.current;
        const wrap = wrapRef.current;
        if (!canvas || !wrap) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        let raf = 0;
        let last = performance.now();
        let scale = 1;
        const resize = () => {
            const r = wrap.getBoundingClientRect();
            scale = Math.min(r.width / W, r.height / H);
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
            const t = now / 1000;
            const sim = simRef.current;
            if (sim && phaseRef.current === 'play') {
                if (sim.kind === 'relay') updateRelay(sim, dt);
                else if (sim.kind === 'gourd') updateGourd(sim, dt);
                else updateSpar(sim, dt);
            }
            drawSchoolField(ctx, t, team);
            if (sim) {
                if (sim.kind === 'relay') drawRelay(ctx, sim);
                else if (sim.kind === 'gourd') drawGourd(ctx, sim);
                else drawSpar(ctx, sim);
            }
            // 색종이·글자
            const ps = particlesRef.current;
            for (let i = ps.length - 1; i >= 0; i--) {
                const q = ps[i];
                q.life -= dt;
                if (q.life <= 0) { ps.splice(i, 1); continue; }
                q.vy += 320 * dt;
                q.x += q.vx * dt;
                q.y += q.vy * dt;
                ctx.globalAlpha = Math.min(1, q.life);
                ctx.fillStyle = q.c;
                ctx.fillRect(q.x, q.y, q.size, q.size * 0.6);
            }
            ctx.globalAlpha = 1;
            const pp = popupsRef.current;
            for (let i = pp.length - 1; i >= 0; i--) {
                const q = pp[i];
                q.life -= dt;
                if (q.life <= 0) { pp.splice(i, 1); continue; }
                q.y -= 26 * dt;
                ctx.globalAlpha = Math.min(1, q.life * 1.5);
                ctx.font = 'bold 14px sans-serif';
                ctx.textAlign = 'center';
                ctx.lineWidth = 3;
                ctx.strokeStyle = 'rgba(15,23,42,0.9)';
                ctx.strokeText(q.text, q.x, q.y);
                ctx.fillStyle = q.c;
                ctx.fillText(q.text, q.x, q.y);
            }
            ctx.globalAlpha = 1;
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => {
            cancelAnimationFrame(raf);
            ro.disconnect();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [team, playerUrl, partnerActors, oppActors]);

    const total = scores.relay + scores.gourd + scores.spar;
    const goNext = () => {
        if (eventIdx < EVENTS.length - 1) {
            setEventIdx(i => i + 1);
            setPhase('intro');
        } else setPhase('final');
    };

    return (
        <div className="fixed inset-0 z-[1080] bg-[#0b1220] flex flex-col">
            {/* 상단: 종목 진행 + 점수 */}
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 bg-[#0c1324] border-b border-amber-400/20">
                <div className="flex items-center gap-1.5">
                    {EVENTS.map((e, i) => (
                        <span
                            key={e.key}
                            className={`px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold border ${
                                i === eventIdx ? 'bg-amber-500/25 border-amber-400 text-amber-100' : i < eventIdx ? 'bg-emerald-900/40 border-emerald-500/40 text-emerald-200' : 'bg-white/5 border-white/10 text-slate-400'
                            }`}
                        >
                            {e.emoji} {e.no}. {e.title.split(' —')[0]} {i < eventIdx || (i === eventIdx && (phase === 'result' || phase === 'final')) ? `${scores[e.key]}점` : ''}
                        </span>
                    ))}
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black border" style={{ borderColor: ourColor, color: ourColor }}>
                    {team} 합계 {total}점
                </span>
            </div>

            <div ref={wrapRef} className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
                <canvas ref={canvasRef} onPointerDown={() => { if (phaseRef.current === 'play') interact(); }} className="block rounded-lg shadow-2xl" />

                {phase === 'intro' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-amber-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-amber-300">제 {ev.no} 종목</div>
                            <div className="text-xl font-black text-white">{ev.emoji} {ev.title}</div>
                            <ul className="text-left text-xs text-slate-200 space-y-1.5">
                                {ev.rules.map((r, i) => <li key={i} className="flex gap-1.5"><span className="text-amber-300">•</span><span>{r}</span></li>)}
                            </ul>
                            <button
                                onClick={() => setPhase('countdown')}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm"
                            >
                                준비 완료! (Space)
                            </button>
                        </div>
                    </div>
                )}

                {phase === 'countdown' && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div key={countdown} className="text-7xl font-black text-amber-300 drop-shadow-[0_4px_0_rgba(0,0,0,0.6)] animate-pulse">{countdown}</div>
                    </div>
                )}

                {phase === 'result' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-emerald-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-emerald-300">제 {ev.no} 종목 결과</div>
                            <div className="text-4xl font-black text-amber-300">+{scores[ev.key]}점</div>
                            <div className="text-xs text-slate-200">{resultText}</div>
                            <button onClick={goNext} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm">
                                {eventIdx < EVENTS.length - 1 ? `다음 종목: ${EVENTS[eventIdx + 1].emoji} ${EVENTS[eventIdx + 1].title}` : '최종 결과 보기'}
                            </button>
                        </div>
                    </div>
                )}

                {phase === 'final' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-amber-400/50 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-amber-300">가을 대운동회 최종 집계</div>
                            <div className="grid grid-cols-3 gap-2 text-xs">
                                {EVENTS.map(e => (
                                    <div key={e.key} className="p-2 rounded-xl bg-white/5 border border-white/10">
                                        <div className="text-slate-400">{e.emoji} {e.title.split(' —')[0]}</div>
                                        <div className="text-lg font-black text-white">{scores[e.key]}</div>
                                    </div>
                                ))}
                            </div>
                            <div className="text-2xl font-black" style={{ color: ourColor }}>{team} {total}점</div>
                            <div className={`text-sm font-black ${total >= 85 ? 'text-amber-300' : 'text-slate-300'}`}>
                                {total >= 85 ? '🏆 우승!' : '🥈 준우승 (우승 기준 85점)'}
                            </div>
                            <button
                                onClick={() => onFinish(scores)}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-sm"
                            >
                                🏅 시상식으로
                            </button>
                        </div>
                    </div>
                )}

                {(phase === 'play' || phase === 'countdown') && ev.key !== 'relay' && (
                    <UnifiedCanvasDpad dpadDirRef={dpadDirRef} dpadVectorRef={dpadVectorRef} onInteract={interact} />
                )}
                {(phase === 'play' || phase === 'countdown') && ev.key === 'relay' && (
                    <button
                        onPointerDown={e => { e.stopPropagation(); interact(); }}
                        className="absolute bottom-4 left-4 w-28 h-28 rounded-2xl bg-amber-600/90 active:bg-amber-500 active:scale-95 border border-amber-300 text-white font-black text-sm shadow-lg select-none"
                        style={{ touchAction: 'none' }}
                    >
                        달려!<br /><span className="text-[10px] font-bold">(구역에선 바통)</span>
                    </button>
                )}
            </div>
        </div>
    );
};

export default SportsDayCanvas;
