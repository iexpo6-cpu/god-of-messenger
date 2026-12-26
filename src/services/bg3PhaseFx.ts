/**
 * 보스 해방 순간의 전장 연출: 바닥 균열·충격파·색 물듦(캔버스)과 효과음(WebAudio 합성, 배경 음악 음량을 따른다).
 * 균열과 색은 전투가 끝날 때까지 남는다.
 */
import { getStoredBgmVolume } from './bgmManager';

type Line = { x: number; y: number }[];

export interface Bg3PhaseScar {
    x: number;
    y: number;
    color: string;
    phase: number;
    at: number;
    cracks: Line[];
}

const GROW_MS = 700;
const WAVE_MS = 900;

/** 보스 발밑에서 뻗는 갈라진 금. 단계가 높을수록 많고 길다 */
export const makeBossPhaseScar = (x: number, y: number, color: string, phase: number): Bg3PhaseScar => {
    const cracks: Line[] = [];
    const arms = 5 + phase * 2;
    const reach = 90 + phase * 70;
    const walk = (sx: number, sy: number, angle: number, length: number, branch: boolean) => {
        const line: Line = [{ x: sx, y: sy }];
        let cx = sx, cy = sy, a = angle;
        for (let i = 0; i < 6; i++) {
            a += (Math.random() - 0.5) * 0.9;
            cx += Math.cos(a) * (length / 6);
            cy += Math.sin(a) * (length / 6) * 0.6; // 비스듬히 내려다보는 바닥
            line.push({ x: cx, y: cy });
            if (branch && i === 2) walk(cx, cy, a + (Math.random() < 0.5 ? 0.9 : -0.9), length * 0.45, false);
        }
        cracks.push(line);
    };
    for (let i = 0; i < arms; i++) {
        walk(x, y, (i / arms) * Math.PI * 2 + Math.random() * 0.4, reach * (0.7 + Math.random() * 0.6), true);
    }
    return { x, y, color, phase, at: performance.now(), cracks };
};

/** 바닥 그림 위, 유닛 아래에 그린다 */
export const drawBossPhaseScars = (ctx: CanvasRenderingContext2D, scars: Bg3PhaseScar[], arenaW: number, arenaH: number, now: number) => {
    if (scars.length === 0) return;
    const last = scars[scars.length - 1];
    ctx.save();

    // 전장 색 물듦: 터지는 순간 진하게, 그 뒤로는 은은하게 숨 쉬듯
    const burst = Math.max(0, 1 - (now - last.at) / 1200);
    const base = 0.1 + (last.phase - 2) * 0.08 + Math.sin(now * 0.002) * 0.025;
    ctx.globalAlpha = Math.min(0.5, base + burst * 0.3);
    ctx.fillStyle = last.color === '#ffffff' ? '#fde68a' : last.color;
    ctx.fillRect(0, 0, arenaW, arenaH);

    scars.forEach(scar => {
        const grow = Math.min(1, (now - scar.at) / GROW_MS);
        ctx.beginPath();
        scar.cracks.forEach(line => {
            const count = grow * (line.length - 1);
            ctx.moveTo(line[0].x, line[0].y);
            for (let i = 1; i <= Math.ceil(count); i++) {
                const a = line[i - 1], b = line[i], f = Math.min(1, count - (i - 1));
                ctx.lineTo(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
            }
        });
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = 0.35 + Math.sin(now * 0.004) * 0.12;
        ctx.strokeStyle = scar.color;
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#05030a';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = scar.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const wave = (now - scar.at) / WAVE_MS;
        if (wave < 1) {
            ctx.globalAlpha = (1 - wave) * 0.9;
            ctx.strokeStyle = scar.color;
            ctx.lineWidth = 18 * (1 - wave) + 2;
            ctx.beginPath();
            ctx.ellipse(scar.x, scar.y, 40 + wave * 620, (40 + wave * 620) * 0.6, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    });
    ctx.restore();
};

let audioCtx: AudioContext | null = null;

/** 낮게 울리는 굉음 + 치솟는 소리 + 갈라지는 파열음 */
export const playBossPhaseSound = (phase: number) => {
    const volume = getStoredBgmVolume() / 100;
    if (volume <= 0) return;
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const ctx = audioCtx!;
        void ctx.resume();
        const t = ctx.currentTime;
        const tone = (type: OscillatorType, from: number, to: number, start: number, dur: number, vol: number) => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = type;
            o.frequency.setValueAtTime(from, t + start);
            o.frequency.exponentialRampToValueAtTime(to, t + start + dur);
            g.gain.setValueAtTime(0.0001, t + start);
            g.gain.exponentialRampToValueAtTime(vol * volume, t + start + 0.04);
            g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur);
            o.connect(g).connect(ctx.destination);
            o.start(t + start);
            o.stop(t + start + dur + 0.05);
        };
        tone('sine', 120, 32, 0, 1.2, 0.5);
        tone('sawtooth', 110, phase >= 3 ? 880 : 520, 0.1, 0.9, 0.08);
        if (phase >= 3) tone('square', 55, 40, 0.5, 1.1, 0.12);

        const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
        const src = ctx.createBufferSource();
        const low = ctx.createBiquadFilter();
        const g = ctx.createGain();
        low.type = 'lowpass';
        low.frequency.value = 1400;
        g.gain.value = 0.35 * volume;
        src.buffer = noise;
        src.connect(low).connect(g).connect(ctx.destination);
        src.start(t);
    } catch {
        // 소리를 못 내도 전투는 계속
    }
};
