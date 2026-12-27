/**
 * 돌진·순간이동 효과음 (WebAudio 합성, 배경 음악 음량을 따른다).
 * 소리 모양은 scheduleMoveSound 하나에 모여 있어 오프라인 렌더링으로도 그대로 들어 볼 수 있다.
 */
import { getStoredBgmVolume } from './bgmManager';

export type MoveSoundKind = 'dash' | 'blinkOut' | 'blinkIn';

/** 잡음을 걸러 훑는 바람 소리 */
const whoosh = (ctx: BaseAudioContext, t: number, dur: number, from: number, to: number, vol: number) => {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    const band = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = buffer;
    band.type = 'bandpass';
    band.Q.value = 1.4;
    band.frequency.setValueAtTime(from, t);
    band.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(band).connect(gain).connect(ctx.destination);
    src.start(t);
};

const tone = (ctx: BaseAudioContext, t: number, type: OscillatorType, from: number, to: number, dur: number, vol: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
};

export const scheduleMoveSound = (ctx: BaseAudioContext, kind: MoveSoundKind, t: number, volume: number) => {
    if (kind === 'dash') {
        // 발을 박차는 둔탁한 소리 + 스쳐 가는 바람
        tone(ctx, t, 'sine', 160, 60, 0.09, 0.35 * volume);
        whoosh(ctx, t, 0.26, 500, 2600, 0.9 * volume);
    } else if (kind === 'blinkOut') {
        // 빨려 올라가며 사라진다
        tone(ctx, t, 'sine', 320, 1900, 0.16, 0.28 * volume);
        tone(ctx, t, 'triangle', 480, 2850, 0.16, 0.14 * volume);
        whoosh(ctx, t, 0.18, 900, 5000, 0.35 * volume);
    } else {
        // 툭 내려앉으며 반짝임이 흩어진다
        tone(ctx, t, 'sine', 1400, 220, 0.14, 0.3 * volume);
        [2093, 2637, 3136].forEach((f, i) => tone(ctx, t + 0.03 + i * 0.045, 'sine', f, f * 0.995, 0.22, 0.09 * volume));
        whoosh(ctx, t, 0.14, 4000, 700, 0.3 * volume);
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
