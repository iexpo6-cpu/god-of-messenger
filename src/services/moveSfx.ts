/**
 * 돌진·순간이동 효과음 (WebAudio 합성, 배경 음악 음량을 따른다).
 * 소리 모양은 scheduleMoveSound 하나에 모여 있어 오프라인 렌더링으로도 그대로 들어 볼 수 있다.
 */
import { getStoredBgmVolume } from './bgmManager';

export type MoveSoundKind = 'dash' | 'blinkOut' | 'blinkIn';

/** 잡음을 걸러 훑는 바람 소리 */
const whoosh = (ctx: BaseAudioContext, out: AudioNode, t: number, dur: number, type: BiquadFilterType, from: number, to: number, peak: number, attack: number, q: number) => {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = buffer;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(out);
    src.start(t);
};

const tone = (ctx: BaseAudioContext, out: AudioNode, t: number, type: OscillatorType, from: number, to: number, dur: number, peak: number, attack = 0.015, detune = 0) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.05);
};

const irCache = new WeakMap<BaseAudioContext, AudioBuffer>();

/** 순간이동용 잔향 통로. 여기에 연결한 소리는 원음과 울림이 함께 난다. */
const hall = (ctx: BaseAudioContext, volume: number): AudioNode => {
    let ir = irCache.get(ctx);
    if (!ir) {
        const len = Math.ceil(ctx.sampleRate * 1.1);
        ir = ctx.createBuffer(2, len, ctx.sampleRate);
        for (let c = 0; c < 2; c++) {
            const d = ir.getChannelData(c);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
        }
        irCache.set(ctx, ir);
    }
    const input = ctx.createGain();
    const master = ctx.createGain();
    const conv = ctx.createConvolver();
    const wet = ctx.createGain();
    conv.buffer = ir;
    wet.gain.value = 0.55;
    master.gain.value = 0.9 * volume;
    input.connect(master);
    input.connect(conv).connect(wet).connect(master);
    master.connect(ctx.destination);
    return input;
};

export const scheduleMoveSound = (ctx: BaseAudioContext, kind: MoveSoundKind, t: number, volume: number) => {
    if (kind === 'dash') {
        // 발을 박차는 둔탁한 소리 + 스쳐 가는 바람
        tone(ctx, ctx.destination, t, 'sine', 160, 60, 0.09, 0.35 * volume);
        whoosh(ctx, ctx.destination, t, 0.26, 'bandpass', 500, 2600, 0.9 * volume, 0.08, 1.4);
    } else if (kind === 'blinkOut') {
        // 마법진이 열리며 빨려 올라간다
        const out = hall(ctx, volume);
        whoosh(ctx, out, t, 0.17, 'bandpass', 300, 6000, 0.7, 0.156, 2);
        [-12, 0, 12].forEach(cent => tone(ctx, out, t, 'sawtooth', 110, 660, 0.17, 0.07, 0.153, cent));
    } else {
        // 묵직하게 터지며 화음이 남는다
        const out = hall(ctx, volume);
        tone(ctx, out, t, 'sine', 180, 38, 0.45, 0.9, 0.005);
        whoosh(ctx, out, t, 0.3, 'lowpass', 7000, 250, 0.55, 0.003, 1);
        [523, 784, 1047, 1568].forEach((f, i) => {
            tone(ctx, out, t + i * 0.012, 'sine', f, f, 0.7, 0.09, 0.008, -6);
            tone(ctx, out, t + i * 0.012, 'sine', f, f, 0.7, 0.09, 0.008, 7);
        });
    }
};

let audioCtx: AudioContext | null = null;

export const playMoveSound = (kind: MoveSoundKind, delay = 0) => {
    try {
        const volume = getStoredBgmVolume() / 100;
        if (volume <= 0) return;
        if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        void audioCtx.resume();
        scheduleMoveSound(audioCtx, kind, audioCtx.currentTime + delay, volume);
    } catch {
        // 소리를 못 내도 이동은 계속
    }
};
