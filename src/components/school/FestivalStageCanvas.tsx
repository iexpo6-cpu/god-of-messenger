/**
 * 초급학교 가을 학예회 — 강당 무대 캔버스에서 직접 플레이
 *  - music (합창 & 악기 연주): 4줄 리듬게임 (←↓↑→ 또는 D F J K)
 *  - play  (영웅 연극): 조명이 비추는 자리로 걸어가 서고(블로킹), 대사를 골라 관객 반응 얻기 × 3막
 *  - magic (미니 신력 시연): 원소 순서를 기억해서 따라 누르기, 맞출 때마다 무대 불꽃
 *
 * 결과는 무대 완성도(0~100)로 돌려주고, 등급(S/A/B)·보상은 학예회 창이 정한다.
 */
import { dashBoost, dashInput, drawWithDash } from '../../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, SimpleStudent } from '../../types';
import { loadRpgSpriteImage, resolveEntityRpgSprite, SpriteDirection } from '../../services/rpgSpriteManifest';
import type { FestivalKind } from '../../services/elementaryEventService';
import { UnifiedCanvasDpad } from '../UnifiedCanvasDpad';
import { drawChar, drawLabel, drawSchoolEventBg, Particle, Popup, spawnBurst, stepEffects, walkFrame } from './schoolEventDraw';

interface Props {
    character: Character;
    kind: FestivalKind;
    partner: SimpleStudent | null;
    onFinish: (perf: number) => void;
}

type Phase = 'intro' | 'countdown' | 'play' | 'final';

const W = 960;
const H = 600;
const FLOOR_TOP = 300;
const FLOOR_BOTTOM = 478;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const KIND_INFO: Record<FestivalKind, { title: string; emoji: string; rules: string[] }> = {
    music: {
        title: '합창 & 악기 연주',
        emoji: '🎵',
        rules: [
            '음표가 아래 판정선에 닿을 때 해당 줄의 키를 누르세요.',
            '← ↓ ↑ → (또는 D F J K) · 모바일은 아래 4개 버튼',
            '콤보가 이어질수록 객석에서 야광봉이 올라옵니다!'
        ]
    },
    play: {
        title: '영웅 연극 「초대 신의 사자」',
        emoji: '🎭',
        rules: [
            '막마다 무대 바닥에 빛나는 자리가 나타납니다. 빨리 걸어가 서세요! (방향키 / D패드)',
            '자리에 서면 대사를 고릅니다. (클릭 또는 1·2·3 키)',
            '장면에 어울리는 대사일수록 객석 반응이 뜨거워집니다. 총 3막!'
        ]
    },
    magic: {
        title: '미니 신력 시연회',
        emoji: '✨',
        rules: [
            '네 원소 구슬이 빛나는 순서를 잘 기억하세요.',
            '같은 순서로 ← 불 · ↓ 물 · ↑ 바람 · → 빛 (또는 구슬 클릭)',
            '맞출 때마다 무대에 불꽃이 터집니다. 5라운드, 갈수록 길어져요!'
        ]
    }
};

// ── 리듬게임 설정
const LANE_KEYS: string[][] = [['ArrowLeft', 'd', 'D'], ['ArrowDown', 'f', 'F'], ['ArrowUp', 'j', 'J'], ['ArrowRight', 'k', 'K']];
const LANE_COLORS = ['#f472b6', '#38bdf8', '#34d399', '#fbbf24'];
const LANE_ARROWS = ['←', '↓', '↑', '→'];
const HW_X0 = 360;
const LANE_W = 60;
const NOTE_TOP = 128;
const JUDGE_Y = 430;
const TRAVEL = 1.6;
const BEAT = 0.6;

const buildChart = (): Array<{ time: number; lane: number; hit: boolean; judged: boolean }> => {
    const pattern = [0, 1, 2, 3, 2, 1, 0, 3, 1, 2, 0, 3, 3, 2, 1, 0];
    const notes: Array<{ time: number; lane: number; hit: boolean; judged: boolean }> = [];
    let k = 0;
    for (let b = 0; b < 34; b++) {
        const t = 2 + b * BEAT;
        notes.push({ time: t, lane: pattern[k++ % pattern.length], hit: false, judged: false });
        if (b % 4 === 3 && b > 6 && b < 32) notes.push({ time: t + BEAT / 2, lane: pattern[(k + 5) % pattern.length], hit: false, judged: false });
    }
    return notes;
};

// ── 연극 대본
type PlayScene = {
    title: string;
    narration: string;
    mark: { x: number; y: number };
    prompt: string;
    options: Array<{ text: string; score: number; react: 'cheer' | 'ok' | 'laugh' }>;
};
const buildPlayScenes = (partnerName: string): PlayScene[] => [
    {
        title: '1막 — 신탁을 받다',
        narration: '신전에 선 아이에게 하늘에서 빛의 신탁이 내려온다.',
        mark: { x: 480, y: 372 },
        prompt: '신탁을 받은 신의 사자의 첫 대사는?',
        options: [
            { text: '"이 빛이 닿는 곳까지, 제가 지키겠습니다!"', score: 60, react: 'cheer' },
            { text: '"음… 제가요? 정말 저요?"', score: 30, react: 'ok' },
            { text: '"배고픈데 밥부터 먹으면 안 돼요?"', score: 20, react: 'laugh' }
        ]
    },
    {
        title: '2막 — 쓰러진 동료',
        narration: `마물과의 싸움에서 동료(${partnerName})가 쓰러졌다.`,
        mark: { x: 612, y: 420 },
        prompt: '쓰러진 동료 곁에서 외칠 대사는?',
        options: [
            { text: '"일어나! 끝까지 함께 가자고 약속했잖아!"', score: 60, react: 'cheer' },
            { text: '"…잠깐만 쉬고 있어."', score: 30, react: 'ok' },
            { text: '"(대사를 까먹어서 눈만 깜빡인다)"', score: 15, react: 'laugh' }
        ]
    },
    {
        title: '3막 — 마왕과의 결전',
        narration: '골판지 마왕이 무대 위로 등장했다! 마지막 결전의 시간.',
        mark: { x: 560, y: 350 },
        prompt: '마지막 일격과 함께 외칠 대사는?',
        options: [
            { text: '"모두의 기도가 나의 검이 된다! 신성 일격!"', score: 60, react: 'cheer' },
            { text: '"에잇! 받아라!"', score: 30, react: 'ok' },
            { text: '"(소품 검이 휘어져 버렸다…)"', score: 20, react: 'laugh' }
        ]
    }
];

// ── 신력 시연 설정
const ORBS = [
    { name: '불', color: '#f97316', key: '←', x: 330, y: 226 },
    { name: '물', color: '#38bdf8', key: '↓', x: 430, y: 186 },
    { name: '바람', color: '#34d399', key: '↑', x: 530, y: 186 },
    { name: '빛', color: '#fde047', key: '→', x: 630, y: 226 }
];
const MAGIC_ROUNDS = [3, 4, 5, 6, 7];

interface MusicSim {
    kind: 'music';
    t: number;
    notes: Array<{ time: number; lane: number; hit: boolean; judged: boolean }>;
    score: number;
    combo: number;
    maxCombo: number;
    judge: { text: string; c: string; life: number } | null;
    laneFlash: number[];
    hype: number;
    done: boolean;
}
interface PlaySim {
    kind: 'play';
    t: number;
    scene: number;
    stage: 'narration' | 'blocking' | 'choice' | 'react';
    timer: number;
    total: number;
    player: { x: number; y: number; dir: SpriteDirection; moving: boolean };
    lastReact: 'cheer' | 'ok' | 'laugh' | null;
    options: PlayScene['options'];
    done: boolean;
}
interface MagicSim {
    kind: 'magic';
    t: number;
    round: number;
    seq: number[];
    stage: 'show' | 'input' | 'pause';
    showIdx: number;
    timer: number;
    inputIdx: number;
    glow: number[];
    okSteps: number;
    fail: boolean;
    done: boolean;
}
type Sim = MusicSim | PlaySim | MagicSim;

let audioCtx: AudioContext | null = null;
const LANE_FREQ = [523.25, 587.33, 659.25, 783.99];
const playTone = (freq: number, dur = 0.14, vol = 0.05) => {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const ctx = audioCtx!;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.value = freq;
        g.gain.setValueAtTime(vol, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
        o.connect(g).connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + dur + 0.02);
    } catch {
        // 소리를 못 내도 게임은 계속
    }
};

const FestivalStageCanvas: React.FC<Props> = ({ character, kind, partner, onFinish }) => {
    const info = KIND_INFO[kind];
    const loc = character.currentLocation;
    const stats = character.stats || ({} as any);
    const int = stats.int || 10;

    const playerUrl = useMemo(() => resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url, [character, loc?.region, loc?.nation]);
    const partnerName = partner?.name || '반 친구';
    const partnerUrl = useMemo(
        () => resolveEntityRpgSprite((partner || { id: 'fest_partner', name: '반 친구', gender: '여성' }) as any, loc?.region, loc?.nation).url,
        [partner, loc?.region, loc?.nation]
    );
    useEffect(() => {
        [playerUrl, partnerUrl].forEach(u => u && loadRpgSpriteImage(u));
    }, [playerUrl, partnerUrl]);
    const playScenes = useMemo(() => buildPlayScenes(partnerName), [partnerName]);

    const [phase, setPhase] = useState<Phase>('intro');
    const [countdown, setCountdown] = useState(3);
    const [perf, setPerf] = useState(0);
    const [hud, setHud] = useState<{ choice: PlayScene['options'] | null; prompt: string; title: string; timer: number }>({ choice: null, prompt: '', title: '', timer: 0 });
    const phaseRef = useRef<Phase>('intro');
    phaseRef.current = phase;

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const wrapRef = useRef<HTMLDivElement>(null);
    const scaleRef = useRef(1);
    const simRef = useRef<Sim | null>(null);
    const keysRef = useRef<Set<string>>(new Set());
    const dpadDirRef = useRef<SpriteDirection | null>(null);
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const particlesRef = useRef<Particle[]>([]);
    const popupsRef = useRef<Popup[]>([]);
    const finishedRef = useRef(false);

    const popup = (x: number, y: number, text: string, c = '#fde047', size = 14) => popupsRef.current.push({ x, y, text, c, life: 1.2, size });

    // 시작 상태
    useEffect(() => {
        if (kind === 'music') {
            simRef.current = { kind: 'music', t: 0, notes: buildChart(), score: 0, combo: 0, maxCombo: 0, judge: null, laneFlash: [0, 0, 0, 0], hype: 0, done: false };
        } else if (kind === 'play') {
            simRef.current = {
                kind: 'play', t: 0, scene: 0, stage: 'narration', timer: 2.4, total: 0,
                player: { x: 300, y: 440, dir: 'right', moving: false }, lastReact: null, options: [], done: false
            };
        } else {
            simRef.current = { kind: 'magic', t: 0, round: 0, seq: [], stage: 'pause', showIdx: 0, timer: 1.0, inputIdx: 0, glow: [0, 0, 0, 0], okSteps: 0, fail: false, done: false };
        }
    }, [kind]);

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

    const finish = useCallback((p: number) => {
        if (finishedRef.current) return;
        finishedRef.current = true;
        const v = Math.round(clamp(p, 0, 100));
        setPerf(v);
        window.setTimeout(() => setPhase('final'), 1200);
    }, []);

    // ── 리듬게임 입력
    const hitLane = useCallback((lane: number) => {
        const s = simRef.current;
        if (!s || s.kind !== 'music' || phaseRef.current !== 'play') return;
        s.laneFlash[lane] = 0.15;
        let best: MusicSim['notes'][number] | null = null;
        let bd = Infinity;
        for (const n of s.notes) {
            if (n.judged || n.lane !== lane) continue;
            const d = Math.abs(n.time - s.t);
            if (d < bd) { bd = d; best = n; }
        }
        if (!best || bd > 0.18) return;
        best.judged = true;
        best.hit = true;
        const perfect = bd <= 0.07;
        s.score += perfect ? 100 : 60;
        s.combo += 1;
        s.maxCombo = Math.max(s.maxCombo, s.combo);
        s.hype = Math.min(1, s.hype + (perfect ? 0.08 : 0.04));
        s.judge = perfect ? { text: 'PERFECT', c: '#fde047', life: 0.5 } : { text: 'GOOD', c: '#7dd3fc', life: 0.5 };
        playTone(LANE_FREQ[lane]);
        const lx = HW_X0 + lane * LANE_W + LANE_W / 2;
        spawnBurst(particlesRef.current, lx, JUDGE_Y, perfect ? 10 : 5, [LANE_COLORS[lane], '#fff'], 0.6);
    }, []);

    // ── 신력 시연 입력
    const pressOrb = useCallback((i: number) => {
        const s = simRef.current;
        if (!s || s.kind !== 'magic' || phaseRef.current !== 'play' || s.stage !== 'input') return;
        s.glow[i] = 0.3;
        playTone(LANE_FREQ[i], 0.18, 0.06);
        if (s.seq[s.inputIdx] === i) {
            s.inputIdx++;
            spawnBurst(particlesRef.current, ORBS[i].x, ORBS[i].y, 8, [ORBS[i].color, '#fff'], 0.5);
            if (s.inputIdx >= s.seq.length) {
                s.okSteps += s.seq.length;
                s.stage = 'pause';
                s.timer = 1.4;
                // 큰 불꽃놀이
                for (let k = 0; k < 4; k++) spawnBurst(particlesRef.current, rand(260, 700), rand(120, 220), 26, [ORBS[k].color, '#fff', '#fde047'], 1.1);
                popup(480, 150, `${s.round + 1}라운드 성공!`, '#fde047', 20);
                [0, 2, 3].forEach((k, j) => window.setTimeout(() => playTone(LANE_FREQ[k] * 1.5, 0.2, 0.05), j * 110));
            }
        } else {
            s.fail = true;
            s.stage = 'pause';
            s.timer = 1.4;
            popup(480, 150, '피식… 신력이 흩어졌다', '#cbd5e1', 18);
            for (let k = 0; k < 14; k++) particlesRef.current.push({ x: 480 + rand(-30, 30), y: 300, vx: rand(-30, 30), vy: rand(-80, -30), c: 'rgba(148,163,184,0.8)', life: 1.2, size: 6, gravity: -10 });
        }
    }, []);

    // ── 연극 대사 고르기
    const chooseLine = useCallback((idx: number) => {
        const s = simRef.current;
        if (!s || s.kind !== 'play' || s.stage !== 'choice' || phaseRef.current !== 'play') return;
        const opt = s.options[idx];
        if (!opt) return;
        s.total += opt.score;
        s.lastReact = opt.react;
        s.stage = 'react';
        s.timer = 2.2;
        setHud(h => ({ ...h, choice: null }));
        if (opt.react === 'cheer') {
            popup(s.player.x, s.player.y - 70, '👏 기립박수!', '#fde047', 18);
            spawnBurst(particlesRef.current, s.player.x, s.player.y - 60, 30, ['#fde047', '#f472b6', '#fff'], 1);
        } else if (opt.react === 'laugh') {
            popup(s.player.x, s.player.y - 70, 'ㅋㅋㅋ 객석 폭소', '#fda4af', 16);
        } else {
            popup(s.player.x, s.player.y - 70, '짝짝짝', '#e2e8f0', 15);
        }
    }, []);

    const interact = useCallback(() => {
        if (phaseRef.current === 'intro') setPhase('countdown');
    }, []);

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            const k = e.key;
            if (phaseRef.current === 'intro' && (k === ' ' || k === 'Enter')) { e.preventDefault(); interact(); return; }
            if (k.startsWith('Arrow') || k === ' ') e.preventDefault();
            keysRef.current.add(k);
            if (e.repeat) return;
            const lane = LANE_KEYS.findIndex(ks => ks.includes(k));
            if (kind === 'music' && lane >= 0) hitLane(lane);
            if (kind === 'magic' && lane >= 0) pressOrb(lane);
            if (kind === 'play' && ['1', '2', '3'].includes(k)) chooseLine(Number(k) - 1);
        };
        const up = (e: KeyboardEvent) => keysRef.current.delete(e.key);
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
        };
    }, [kind, hitLane, pressOrb, chooseLine, interact]);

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

    // ── 업데이트
    const updateMusic = (s: MusicSim, dt: number) => {
        s.t += dt;
        for (let i = 0; i < 4; i++) s.laneFlash[i] = Math.max(0, s.laneFlash[i] - dt);
        if (s.judge) { s.judge.life -= dt; if (s.judge.life <= 0) s.judge = null; }
        s.hype = Math.max(0, s.hype - dt * 0.05);
        for (const n of s.notes) {
            if (!n.judged && s.t - n.time > 0.18) {
                n.judged = true;
                s.combo = 0;
                s.hype = Math.max(0, s.hype - 0.1);
                s.judge = { text: 'MISS', c: '#f87171', life: 0.5 };
            }
        }
        const last = s.notes[s.notes.length - 1].time;
        if (!s.done && s.t > last + 1.0) {
            s.done = true;
            const p = (s.score / (s.notes.length * 100)) * 100;
            popup(480, 220, `최대 콤보 ${s.maxCombo}`, '#fde047', 20);
            for (let k = 0; k < 5; k++) spawnBurst(particlesRef.current, rand(200, 760), rand(100, 260), 24, LANE_COLORS, 1.1);
            finish(p);
        }
    };

    const updatePlay = (s: PlaySim, dt: number) => {
        s.t += dt;
        const sc = playScenes[s.scene];
        const p = s.player;
        if (s.stage === 'narration') {
            s.timer -= dt;
            if (s.timer <= 0) { s.stage = 'blocking'; s.timer = 6; }
        } else if (s.stage === 'blocking') {
            s.timer -= dt;
            const { vx, vy } = moveInput();
            p.moving = vx !== 0 || vy !== 0;
            if (p.moving) p.dir = Math.abs(vx) >= Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';
            p.x = clamp(p.x + vx * 150 * dashBoost() * dt, 180, 780);
            p.y = clamp(p.y + vy * 150 * dashBoost() * dt, FLOOR_TOP + 40, FLOOR_BOTTOM - 8);
            const reached = Math.hypot(p.x - sc.mark.x, (p.y - sc.mark.y) * 1.6) < 32;
            if (reached || s.timer <= 0) {
                const pts = reached ? Math.round(40 * clamp(s.timer / 6 + 0.35, 0, 1)) : 0;
                s.total += pts;
                popup(p.x, p.y - 64, reached ? `자리 잡기 +${pts}` : '자리를 놓쳤다…', reached ? '#a7f3d0' : '#fca5a5');
                p.moving = false;
                p.dir = 'down';
                s.stage = 'choice';
                s.timer = 9;
                s.options = [...sc.options].sort(() => Math.random() - 0.5);
                setHud({ choice: s.options, prompt: sc.prompt, title: sc.title, timer: 9 });
            }
        } else if (s.stage === 'choice') {
            s.timer -= dt;
            if (s.timer <= 0) {
                s.total += 10;
                s.lastReact = 'ok';
                s.stage = 'react';
                s.timer = 1.8;
                setHud(h => ({ ...h, choice: null }));
                popup(p.x, p.y - 70, '(머뭇머뭇…)', '#cbd5e1');
            }
        } else if (s.stage === 'react') {
            s.timer -= dt;
            if (s.lastReact === 'cheer' && Math.random() < dt * 6) spawnBurst(particlesRef.current, rand(120, 840), rand(500, 560), 3, ['#fde047', '#f472b6'], 0.7);
            if (s.timer <= 0) {
                if (s.scene < playScenes.length - 1) {
                    s.scene++;
                    s.stage = 'narration';
                    s.timer = 2.4;
                    s.lastReact = null;
                } else if (!s.done) {
                    s.done = true;
                    for (let k = 0; k < 5; k++) spawnBurst(particlesRef.current, rand(200, 760), rand(120, 260), 24, ['#fde047', '#f472b6', '#fff'], 1.1);
                    finish((s.total / (playScenes.length * 100)) * 100);
                }
            }
        }
    };

    const updateMagic = (s: MagicSim, dt: number) => {
        s.t += dt;
        for (let i = 0; i < 4; i++) s.glow[i] = Math.max(0, s.glow[i] - dt);
        const stepDur = 0.5 + Math.min(0.3, int / 100);
        if (s.stage === 'pause') {
            s.timer -= dt;
            if (s.timer <= 0) {
                if (s.seq.length > 0) s.round++;
                if (s.round >= MAGIC_ROUNDS.length) {
                    if (!s.done) {
                        s.done = true;
                        const total = MAGIC_ROUNDS.reduce((a, b) => a + b, 0);
                        finish((s.okSteps / total) * 100);
                    }
                    return;
                }
                const len = MAGIC_ROUNDS[s.round];
                s.seq = Array.from({ length: len }, () => Math.floor(Math.random() * 4));
                s.stage = 'show';
                s.showIdx = 0;
                s.timer = stepDur;
                s.inputIdx = 0;
                s.fail = false;
                s.glow[s.seq[0]] = stepDur * 0.8;
                playTone(LANE_FREQ[s.seq[0]], 0.2, 0.05);
            }
        } else if (s.stage === 'show') {
            s.timer -= dt;
            if (s.timer <= 0) {
                s.showIdx++;
                if (s.showIdx >= s.seq.length) {
                    s.stage = 'input';
                } else {
                    s.timer = stepDur;
                    s.glow[s.seq[s.showIdx]] = stepDur * 0.8;
                    playTone(LANE_FREQ[s.seq[s.showIdx]], 0.2, 0.05);
                }
            }
        }
    };

    // ── 그리기: 강당 무대
    const drawStage = (ctx: CanvasRenderingContext2D, t: number, hype: number, spotTargets: Array<{ x: number; y: number; c?: string }>) => {
        const hasBg = drawSchoolEventBg(ctx, 'school_festival_stage.jpg', W, H);
        if (!hasBg) {
            ctx.fillStyle = '#140b16';
            ctx.fillRect(0, 0, W, H);
            // 무대 뒷벽 + 현수막
            const wall = ctx.createLinearGradient(0, 40, 0, FLOOR_TOP);
            wall.addColorStop(0, '#1e1030');
            wall.addColorStop(1, '#2d1b3d');
            ctx.fillStyle = wall;
            ctx.fillRect(110, 40, W - 220, FLOOR_TOP - 40);
            for (let i = 0; i < 26; i++) {
                const sx = 130 + ((i * 97) % (W - 260));
                const sy = 60 + ((i * 53) % 200);
                ctx.fillStyle = `rgba(253,230,138,${0.25 + 0.25 * Math.sin(t * 2 + i)})`;
                ctx.fillRect(sx, sy, 2, 2);
            }
            // 원목 마루 (원근)
            ctx.fillStyle = '#8a5a2b';
            ctx.beginPath();
            ctx.moveTo(110, FLOOR_TOP); ctx.lineTo(W - 110, FLOOR_TOP); ctx.lineTo(W - 40, FLOOR_BOTTOM); ctx.lineTo(40, FLOOR_BOTTOM); ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(60,30,10,0.45)';
            ctx.lineWidth = 1;
            for (let i = 1; i < 8; i++) {
                const y = FLOOR_TOP + ((FLOOR_BOTTOM - FLOOR_TOP) * i) / 8;
                const inset = 110 - (70 * i) / 8;
                ctx.beginPath(); ctx.moveTo(inset, y); ctx.lineTo(W - inset, y); ctx.stroke();
            }
            // 무대 앞턱 + 풋라이트
            ctx.fillStyle = '#3b2413';
            ctx.fillRect(30, FLOOR_BOTTOM, W - 60, 16);
            for (let i = 0; i < 12; i++) {
                const fx = 70 + i * ((W - 140) / 11);
                const g = ctx.createRadialGradient(fx, FLOOR_BOTTOM + 4, 1, fx, FLOOR_BOTTOM - 10, 34);
                g.addColorStop(0, 'rgba(254,240,138,0.55)');
                g.addColorStop(1, 'rgba(254,240,138,0)');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.ellipse(fx, FLOOR_BOTTOM - 6, 34, 18, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fef08a';
                ctx.fillRect(fx - 4, FLOOR_BOTTOM + 3, 8, 4);
            }
        }
        ctx.fillStyle = 'rgba(124, 45, 18, 0.92)';
        ctx.beginPath(); ctx.roundRect(W / 2 - 170, 58, 340, 34, 6); ctx.fill();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.font = 'bold 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🍂 초급학교 ${character.schoolData?.grade || 1}학년 가을 학예회 🍂`, W / 2, 81);
        // 스포트라이트 원뿔
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        spotTargets.forEach((sp, i) => {
            const srcX = i % 2 === 0 ? 220 : W - 220;
            const g = ctx.createLinearGradient(srcX, 30, sp.x, sp.y);
            g.addColorStop(0, sp.c || 'rgba(255,250,220,0.32)');
            g.addColorStop(1, 'rgba(255,250,220,0.06)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(srcX - 8, 30); ctx.lineTo(srcX + 8, 30); ctx.lineTo(sp.x + 46, sp.y); ctx.lineTo(sp.x - 46, sp.y); ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(255,250,220,0.18)';
            ctx.beginPath(); ctx.ellipse(sp.x, sp.y, 46, 14, 0, 0, Math.PI * 2); ctx.fill();
        });
        ctx.restore();
        if (hasBg) return;
        // 커튼 (좌우 + 위 장식 - 폴백 전용)
        const curtain = (x0: number, w: number, left: boolean) => {
            const folds = 6;
            for (let i = 0; i < folds; i++) {
                const fx = x0 + (w / folds) * i;
                const g = ctx.createLinearGradient(fx, 0, fx + w / folds, 0);
                g.addColorStop(0, '#7f1d1d'); g.addColorStop(0.5, '#b91c1c'); g.addColorStop(1, '#7f1d1d');
                ctx.fillStyle = g;
                const sway = Math.sin(t * 0.8 + i) * 2;
                ctx.beginPath();
                ctx.moveTo(fx, 30);
                ctx.lineTo(fx + w / folds, 30);
                ctx.lineTo(fx + w / folds + sway, FLOOR_BOTTOM + 16);
                ctx.lineTo(fx + sway, FLOOR_BOTTOM + 16);
                ctx.closePath();
                ctx.fill();
            }
            // 묶은 끈
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(left ? x0 + w - 24 : x0 + 4, 300, 20, 6);
        };
        curtain(0, 120, true);
        curtain(W - 120, 120, false);
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(0, 0, W, 34);
        for (let i = 0; i < 24; i++) {
            ctx.fillStyle = '#b91c1c';
            ctx.beginPath(); ctx.arc(20 + i * 40, 34, 20, 0, Math.PI); ctx.fill();
        }
        ctx.fillStyle = '#fbbf24';
        for (let x = 0; x < W; x += 8) ctx.fillRect(x, 50 + Math.sin(x * 0.2) * 1, 4, 6);
        // 객석 (머리 실루엣 + 야광봉)
        ctx.fillStyle = '#0b0710';
        ctx.fillRect(0, FLOOR_BOTTOM + 16, W, H - FLOOR_BOTTOM - 16);
        const sticks = ['#f472b6', '#38bdf8', '#34d399', '#fbbf24'];
        for (let r = 0; r < 3; r++) {
            for (let i = 0; i < 22; i++) {
                const hx = 24 + i * 44 + (r % 2) * 22;
                const bob = Math.max(0, Math.sin(t * 6 + i * 0.9 + r)) * (2 + hype * 5);
                const hy = FLOOR_BOTTOM + 44 + r * 30 - bob;
                if (hype > 0.25 && (i + r) % 3 === 0) {
                    ctx.strokeStyle = sticks[(i + r) % 4];
                    ctx.lineWidth = 3;
                    const sw = Math.sin(t * 5 + i) * 0.5;
                    ctx.beginPath(); ctx.moveTo(hx + 8, hy); ctx.lineTo(hx + 8 + sw * 14, hy - 22); ctx.stroke();
                }
                ctx.fillStyle = r === 2 ? '#1c1424' : '#251a30';
                ctx.beginPath(); ctx.arc(hx, hy, 11, 0, Math.PI * 2); ctx.fill();
                ctx.fillRect(hx - 15, hy + 8, 30, 20);
            }
        }
    };

    const drawMusic = (ctx: CanvasRenderingContext2D, s: MusicSim) => {
        const sing = s.combo > 0 && Math.floor(s.t / BEAT) % 2 === 0;
        drawChar(ctx, playerUrl, 230, 440, 'down', 1, { lift: sing ? 3 : 0 });
        drawLabel(ctx, character.name || '나', 230, 384, 'rgba(180,83,9,0.95)');
        drawChar(ctx, partnerUrl, 730, 440, 'down', 1, { lift: !sing && s.combo > 0 ? 3 : 0 });
        drawLabel(ctx, partnerName, 730, 384, 'rgba(15,23,42,0.85)');
        // 노래하는 음표
        if (s.combo > 0) {
            ctx.font = 'bold 18px sans-serif';
            ctx.fillStyle = '#fde047';
            ctx.textAlign = 'center';
            const k = (s.t % 1.2) / 1.2;
            ctx.globalAlpha = 1 - k;
            ctx.fillText('♪', 250 + k * 20, 390 - k * 40);
            ctx.fillText('♫', 710 - k * 20, 390 - k * 40);
            ctx.globalAlpha = 1;
        }
        // 음표 판 (반투명)
        ctx.fillStyle = 'rgba(10,6,20,0.72)';
        ctx.beginPath(); ctx.roundRect(HW_X0 - 8, NOTE_TOP - 10, LANE_W * 4 + 16, JUDGE_Y - NOTE_TOP + 50, 10); ctx.fill();
        for (let i = 0; i < 4; i++) {
            const lx = HW_X0 + i * LANE_W;
            if (s.laneFlash[i] > 0) {
                ctx.fillStyle = `${LANE_COLORS[i]}33`;
                ctx.fillRect(lx + 2, NOTE_TOP, LANE_W - 4, JUDGE_Y - NOTE_TOP);
            }
            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.beginPath(); ctx.moveTo(lx, NOTE_TOP); ctx.lineTo(lx, JUDGE_Y + 30); ctx.stroke();
            // 판정 버튼
            ctx.fillStyle = s.laneFlash[i] > 0 ? LANE_COLORS[i] : 'rgba(255,255,255,0.12)';
            ctx.beginPath(); ctx.roundRect(lx + 6, JUDGE_Y - 12, LANE_W - 12, 24, 8); ctx.fill();
            ctx.strokeStyle = LANE_COLORS[i]; ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = s.laneFlash[i] > 0 ? '#0b0710' : LANE_COLORS[i];
            ctx.font = 'bold 15px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(LANE_ARROWS[i], lx + LANE_W / 2, JUDGE_Y + 6);
        }
        // 음표
        for (const n of s.notes) {
            if (n.judged) continue;
            const k = 1 - (n.time - s.t) / TRAVEL;
            if (k < 0 || k > 1.15) continue;
            const y = NOTE_TOP + (JUDGE_Y - NOTE_TOP) * k;
            const x = HW_X0 + n.lane * LANE_W + LANE_W / 2;
            ctx.fillStyle = LANE_COLORS[n.lane];
            ctx.beginPath(); ctx.ellipse(x, y, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.beginPath(); ctx.ellipse(x - 5, y - 2, 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        }
        // 판정·콤보
        if (s.judge) {
            ctx.globalAlpha = Math.min(1, s.judge.life * 3);
            ctx.font = 'bold 26px sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(15,23,42,0.9)';
            ctx.strokeText(s.judge.text, W / 2, 250);
            ctx.fillStyle = s.judge.c;
            ctx.fillText(s.judge.text, W / 2, 250);
            ctx.globalAlpha = 1;
        }
        if (s.combo >= 3) drawLabel(ctx, `${s.combo} COMBO`, W / 2, 282, 'rgba(126,34,206,0.9)');
        // 진행 막대
        const last = s.notes[s.notes.length - 1].time + 1;
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.fillRect(HW_X0, NOTE_TOP - 22, LANE_W * 4, 4);
        ctx.fillStyle = '#f472b6';
        ctx.fillRect(HW_X0, NOTE_TOP - 22, LANE_W * 4 * clamp(s.t / last, 0, 1), 4);
    };

    const drawPlay = (ctx: CanvasRenderingContext2D, s: PlaySim) => {
        const sc = playScenes[s.scene];
        // 장면 소품
        if (s.scene === 0) {
            // 신전 기둥 + 하늘의 빛
            [260, 700].forEach(x => {
                ctx.fillStyle = '#e7e5e4';
                ctx.fillRect(x - 14, 160, 28, 150);
                ctx.fillStyle = '#d6d3d1';
                ctx.fillRect(x - 20, 150, 40, 12);
            });
            if (s.stage !== 'narration') {
                const g = ctx.createLinearGradient(480, 60, 480, 380);
                g.addColorStop(0, 'rgba(253,224,71,0.45)');
                g.addColorStop(1, 'rgba(253,224,71,0)');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.moveTo(460, 60); ctx.lineTo(500, 60); ctx.lineTo(540, 380); ctx.lineTo(420, 380); ctx.closePath(); ctx.fill();
            }
        } else if (s.scene === 2) {
            // 골판지 마왕
            const bx = 700, by = 410;
            ctx.fillStyle = '#a16207';
            ctx.fillRect(bx - 4, by - 10, 8, 12);
            ctx.fillStyle = '#1f2937';
            ctx.beginPath(); ctx.moveTo(bx - 38, by); ctx.lineTo(bx, by - 120); ctx.lineTo(bx + 38, by); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#4c1d95';
            ctx.beginPath(); ctx.arc(bx, by - 120, 22, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath(); ctx.moveTo(bx - 18, by - 134); ctx.lineTo(bx - 28, by - 160); ctx.lineTo(bx - 8, by - 140); ctx.fill();
            ctx.beginPath(); ctx.moveTo(bx + 18, by - 134); ctx.lineTo(bx + 28, by - 160); ctx.lineTo(bx + 8, by - 140); ctx.fill();
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(bx - 11, by - 124, 6, 4);
            ctx.fillRect(bx + 5, by - 124, 6, 4);
            drawLabel(ctx, '골판지 마왕', bx, by + 18, 'rgba(76,29,149,0.9)');
        }
        // 빛나는 자리
        if (s.stage === 'blocking') {
            const pulse = 0.6 + 0.4 * Math.sin(s.t * 6);
            ctx.strokeStyle = `rgba(253,224,71,${pulse})`;
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(sc.mark.x, sc.mark.y, 28, 10, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = `rgba(253,224,71,${0.2 * pulse})`;
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 16px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('▼', sc.mark.x, sc.mark.y - 26 + Math.sin(s.t * 6) * 3);
        }
        // 동료 (2막은 쓰러져 있음)
        if (s.scene === 1) {
            ctx.save();
            ctx.translate(660, 420);
            if (!(s.stage === 'react' && s.lastReact === 'cheer')) ctx.rotate(-Math.PI / 2);
            drawChar(ctx, partnerUrl, 0, s.stage === 'react' && s.lastReact === 'cheer' ? 0 : 12, 'down', 1, { shadow: false });
            ctx.restore();
            drawLabel(ctx, partnerName, 660, 372, 'rgba(15,23,42,0.85)');
        } else {
            drawChar(ctx, partnerUrl, s.scene === 0 ? 640 : 420, 446, s.scene === 0 ? 'left' : 'right', 1);
            drawLabel(ctx, partnerName, s.scene === 0 ? 640 : 420, 392, 'rgba(15,23,42,0.85)');
        }
        const p = s.player;
        drawWithDash(ctx, p.x, p.y, () => drawChar(ctx, playerUrl, p.x, p.y, p.dir, walkFrame(p.moving, s.t), { lift: s.stage === 'react' && s.lastReact === 'cheer' ? Math.abs(Math.sin(s.t * 8)) * 6 : 0 }));
        drawLabel(ctx, character.name || '나', p.x, p.y - 56, 'rgba(180,83,9,0.95)');
        // 막 제목·해설
        ctx.fillStyle = 'rgba(10,6,20,0.78)';
        ctx.beginPath(); ctx.roundRect(W / 2 - 250, 104, 500, 50, 10); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sc.title, W / 2, 124);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '12px sans-serif';
        ctx.fillText(s.stage === 'blocking' ? `빛나는 자리로 이동! (${Math.max(0, s.timer).toFixed(1)}초)` : sc.narration, W / 2, 144);
        // 객석 반응 게이지
        const ratio = s.total / (playScenes.length * 100);
        ctx.fillStyle = 'rgba(10,6,20,0.8)';
        ctx.beginPath(); ctx.roundRect(W - 230, 186, 120, 16, 8); ctx.fill();
        ctx.fillStyle = '#f472b6';
        ctx.beginPath(); ctx.roundRect(W - 228, 188, 116 * clamp(ratio, 0, 1), 12, 6); ctx.fill();
        drawLabel(ctx, '객석 반응', W - 170, 180, 'rgba(126,34,206,0.9)');
    };

    const drawMagic = (ctx: CanvasRenderingContext2D, s: MagicSim) => {
        const casting = s.stage === 'input' || s.stage === 'show';
        drawChar(ctx, playerUrl, 480, 446, 'up', 1, { lift: casting ? 2 : 0 });
        drawLabel(ctx, character.name || '나', 480, 390, 'rgba(180,83,9,0.95)');
        drawChar(ctx, partnerUrl, 720, 446, 'left', 1);
        drawLabel(ctx, `조수 ${partnerName}`, 720, 390, 'rgba(15,23,42,0.85)');
        ORBS.forEach((o, i) => {
            const g = s.glow[i] > 0;
            const bob = Math.sin(s.t * 2 + i) * 4;
            const r = g ? 30 : 22;
            const halo = ctx.createRadialGradient(o.x, o.y + bob, 2, o.x, o.y + bob, r * 2.2);
            halo.addColorStop(0, `${o.color}${g ? 'cc' : '44'}`);
            halo.addColorStop(1, `${o.color}00`);
            ctx.fillStyle = halo;
            ctx.beginPath(); ctx.arc(o.x, o.y + bob, r * 2.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = g ? '#fff' : o.color;
            ctx.beginPath(); ctx.arc(o.x, o.y + bob, r * 0.7, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = o.color; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(o.x, o.y + bob, r * 0.7, 0, Math.PI * 2); ctx.stroke();
            drawLabel(ctx, `${o.key} ${o.name}`, o.x, o.y + 44, 'rgba(10,6,20,0.85)', o.color);
            // 시전 줄기
            if (g && s.stage === 'input') {
                ctx.strokeStyle = `${o.color}aa`;
                ctx.lineWidth = 3;
                ctx.beginPath(); ctx.moveTo(480, 410); ctx.quadraticCurveTo(480, o.y + 80, o.x, o.y + bob); ctx.stroke();
            }
        });
        // 안내
        const roundLabel = `${Math.min(s.round + 1, MAGIC_ROUNDS.length)} / ${MAGIC_ROUNDS.length} 라운드`;
        ctx.fillStyle = 'rgba(10,6,20,0.78)';
        ctx.beginPath(); ctx.roundRect(W / 2 - 170, 104, 340, 44, 10); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(roundLabel, W / 2, 122);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '12px sans-serif';
        ctx.fillText(
            s.stage === 'show' ? '👀 빛나는 순서를 기억하세요…' : s.stage === 'input' ? `✋ 같은 순서로! (${s.inputIdx} / ${s.seq.length})` : s.fail ? '다음 라운드 준비…' : '준비…',
            W / 2,
            140
        );
        // 입력 진행 점
        if (s.stage === 'input') {
            for (let i = 0; i < s.seq.length; i++) {
                ctx.fillStyle = i < s.inputIdx ? ORBS[s.seq[i]].color : 'rgba(255,255,255,0.25)';
                ctx.beginPath(); ctx.arc(W / 2 - (s.seq.length - 1) * 9 + i * 18, 290, 5, 0, Math.PI * 2); ctx.fill();
            }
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
        let hudTick = 0;
        const resize = () => {
            const r = wrap.getBoundingClientRect();
            const scale = Math.min(r.width / W, r.height / H);
            scaleRef.current = scale;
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
            const s = simRef.current;
            if (s && phaseRef.current === 'play') {
                if (s.kind === 'music') updateMusic(s, dt);
                else if (s.kind === 'play') updatePlay(s, dt);
                else updateMagic(s, dt);
            }
            let hype = 0.2;
            let spots: Array<{ x: number; y: number; c?: string }> = [];
            if (s?.kind === 'music') { hype = s.hype; spots = [{ x: 230, y: 440 }, { x: 730, y: 440 }]; }
            else if (s?.kind === 'play') { hype = s.lastReact === 'cheer' ? 0.9 : s.total / 300; spots = [{ x: s.player.x, y: s.player.y }]; }
            else if (s?.kind === 'magic') { hype = s.okSteps / 25; spots = [{ x: 480, y: 446 }, { x: 720, y: 446, c: 'rgba(196,181,253,0.25)' }]; }
            drawStage(ctx, t, hype, spots);
            if (s) {
                if (s.kind === 'music') drawMusic(ctx, s);
                else if (s.kind === 'play') drawPlay(ctx, s);
                else drawMagic(ctx, s);
            }
            stepEffects(ctx, particlesRef.current, popupsRef.current, dt);
            // 연극 대사 제한 시간 표시 갱신
            hudTick += dt;
            if (hudTick > 0.2 && s?.kind === 'play' && s.stage === 'choice') {
                hudTick = 0;
                const left = s.timer;
                setHud(h => (h.choice ? { ...h, timer: left } : h));
            }
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => {
            cancelAnimationFrame(raf);
            ro.disconnect();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kind, playerUrl, partnerUrl]);

    const onCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (kind !== 'magic' || phaseRef.current !== 'play') return;
        const rect = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - rect.left) / scaleRef.current;
        const y = (e.clientY - rect.top) / scaleRef.current;
        const i = ORBS.findIndex(o => Math.hypot(o.x - x, o.y - y) < 40);
        if (i >= 0) pressOrb(i);
    };

    const grade = perf >= 85 ? '대성공' : perf >= 60 ? '성공' : '무사히 마침';

    return (
        <div className="fixed inset-0 z-[1080] bg-[#0b0710] flex flex-col">
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 bg-[#160c1c] border-b border-purple-400/25">
                <span className="text-[11px] sm:text-xs font-black text-purple-100">{info.emoji} 학예회 무대 · {info.title}</span>
                {partner && <span className="text-[10px] sm:text-[11px] font-bold text-amber-200">함께 서는 친구: {partner.name}</span>}
            </div>
            <div ref={wrapRef} className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
                <canvas ref={canvasRef} onPointerDown={onCanvasPointer} className="block rounded-lg shadow-2xl" />

                {phase === 'intro' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-4">
                        <div className="w-full max-w-md bg-[#160c1c]/95 border border-purple-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-purple-300">막이 오르기 직전</div>
                            <div className="text-xl font-black text-white">{info.emoji} {info.title}</div>
                            <ul className="text-left text-xs text-slate-200 space-y-1.5">
                                {info.rules.map((r, i) => <li key={i} className="flex gap-1.5"><span className="text-purple-300">•</span><span>{r}</span></li>)}
                            </ul>
                            <button onClick={() => setPhase('countdown')} className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-400 hover:to-pink-400 text-white font-black text-sm">
                                🎬 막을 올린다! (Space)
                            </button>
                        </div>
                    </div>
                )}

                {phase === 'countdown' && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div key={countdown} className="text-7xl font-black text-pink-300 drop-shadow-[0_4px_0_rgba(0,0,0,0.6)] animate-pulse">{countdown}</div>
                    </div>
                )}

                {phase === 'play' && kind === 'play' && hud.choice && (
                    <div className="absolute inset-x-0 bottom-3 flex justify-center px-3">
                        <div className="w-full max-w-xl bg-[#160c1c]/95 border border-amber-400/40 rounded-2xl p-3 shadow-2xl space-y-2">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-black text-amber-200">🎭 {hud.prompt}</span>
                                <span className="font-bold text-slate-300">{Math.max(0, hud.timer).toFixed(0)}초</span>
                            </div>
                            {hud.choice.map((o, i) => (
                                <button key={i} onClick={() => chooseLine(i)} className="w-full text-left px-3 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-amber-500/15 hover:border-amber-400/60 text-xs text-slate-100">
                                    <span className="font-black text-amber-300 mr-1.5">{i + 1}</span>{o.text}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {phase === 'final' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-4">
                        <div className="w-full max-w-md bg-[#160c1c]/95 border border-pink-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-pink-300">무대 종료 · 커튼콜</div>
                            <div className="text-4xl font-black text-amber-300">{perf}%</div>
                            <div className="text-sm font-black text-white">무대 완성도 — {grade}!</div>
                            <div className="text-[11px] text-slate-400">능력치와 함께 선 친구와의 호흡이 최종 등급에 더해집니다.</div>
                            <button onClick={() => onFinish(perf)} className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white font-black text-sm">
                                👏 커튼콜 & 인사하기
                            </button>
                        </div>
                    </div>
                )}

                {(phase === 'play' || phase === 'countdown') && kind === 'play' && (
                    <UnifiedCanvasDpad dpadDirRef={dpadDirRef} dpadVectorRef={dpadVectorRef} onInteract={() => {}} />
                )}
                {(phase === 'play' || phase === 'countdown') && kind !== 'play' && (
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2 select-none" style={{ touchAction: 'none' }}>
                        {[0, 1, 2, 3].map(i => (
                            <button
                                key={i}
                                onPointerDown={e => { e.preventDefault(); if (kind === 'music') hitLane(i); else pressOrb(i); }}
                                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 font-black text-xl active:scale-95"
                                style={{ borderColor: kind === 'music' ? LANE_COLORS[i] : ORBS[i].color, color: kind === 'music' ? LANE_COLORS[i] : ORBS[i].color, background: 'rgba(15,10,25,0.85)' }}
                            >
                                {LANE_ARROWS[i]}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default FestivalStageCanvas;
