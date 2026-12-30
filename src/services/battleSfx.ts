/**
 * 전투 타격·스킬 효과음 (효과음 음량을 따른다).
 * 무기 소리는 녹음 파일(public/assets/audio/sfx, Pixabay 콘텐츠 라이선스)을 쓰고, 나머지와 파일을 못 읽었을 때는 WebAudio 합성음을 낸다.
 * STYLE 'A' 는 묵직한 타격감, 'B' 는 날카롭고 짧은 소리. 소리 모양은 scheduleBattleSound 에 모여 있다.
 */
import { getStoredSfxVolume } from './sfxVolume';
import type { WeaponFxKind } from './weaponFxService';

export type BattleSound =
    | 'slash' | 'axe' | 'pierce' | 'blunt' | 'arrow' | 'gun' | 'magic'
    | 'hit' | 'crit' | 'miss' | 'heal' | 'shield' | 'down';
export type BattleStyle = 'A' | 'B';
const STYLE: BattleStyle = 'A';

const noise = (ctx: BaseAudioContext, out: AudioNode, t: number, dur: number, type: BiquadFilterType, from: number, to: number, peak: number, attack: number, q = 1) => {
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

const tone = (ctx: BaseAudioContext, out: AudioNode, t: number, type: OscillatorType, from: number, to: number, dur: number, peak: number, attack = 0.004) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.05);
};

export const scheduleBattleSound = (ctx: BaseAudioContext, sound: BattleSound, t: number, volume: number, style: BattleStyle = STYLE) => {
    const out = ctx.createGain();
    out.gain.value = volume * 0.8;
    out.connect(ctx.destination);
    const heavy = style === 'A';
    // 묵직한 쪽은 낮고 길게, 날카로운 쪽은 높고 짧게
    const len = heavy ? 1 : 0.65;
    const pitch = heavy ? 1 : 1.7;
    const n = (dur: number, type: BiquadFilterType, from: number, to: number, peak: number, attack: number, q = 1, at = 0) =>
        noise(ctx, out, t + at, dur * len, type, from * pitch, to * pitch, peak, Math.min(attack, dur * len * 0.9), q);
    const o = (type: OscillatorType, from: number, to: number, dur: number, peak: number, attack = 0.004, at = 0) =>
        tone(ctx, out, t + at, type, from * pitch, to * pitch, dur * len, peak, attack);

    switch (sound) {
        case 'axe': // 녹음 파일을 못 읽었을 때는 검과 같은 합성음
        case 'slash': // 칼바람 + 금속 스침
            n(0.2, 'bandpass', 900, 4200, 0.8, 0.07, 1.6);
            o('triangle', 2600, 1800, 0.12, 0.1, 0.004, 0.06);
            break;
        case 'pierce':
            n(0.13, 'bandpass', 2200, 5200, 0.7, 0.05, 4);
            o('sine', 500, 1100, 0.09, 0.15);
            break;
        case 'blunt':
            n(0.16, 'lowpass', 700, 200, 0.6, 0.06);
            o('sine', 140, 70, 0.16, 0.5, 0.03);
            break;
        case 'arrow': // 시위 튕김 + 날아가는 소리
            o('triangle', 320, 110, 0.12, 0.45);
            n(0.22, 'highpass', 1500, 3500, 0.35, 0.09);
            break;
        case 'gun':
            n(0.18, 'lowpass', 6000, 300, 1, 0.002);
            o('square', 180, 50, 0.1, 0.25, 0.002);
            break;
        case 'magic':
            n(0.3, 'bandpass', 500, 3500, 0.35, 0.2, 3);
            [392, 587, 784].forEach((f, i) => o('sine', f, f * 1.5, 0.34, 0.14, 0.03, i * 0.035));
            break;
        case 'hit':
            o('sine', 170, 55, 0.18, 0.8);
            n(0.1, 'lowpass', 2600, 400, 0.65, 0.002);
            break;
        case 'crit': // 더 큰 타격에 쨍한 울림
            o('sine', 220, 36, 0.4, 1);
            n(0.22, 'lowpass', 5000, 300, 0.9, 0.002);
            [1568, 2093].forEach(f => o('triangle', f, f * 0.98, 0.35, 0.16, 0.004, 0.02));
            break;
        case 'miss':
            n(0.2, 'bandpass', 2400, 600, 0.4, 0.08, 2);
            break;
        case 'heal':
            [659, 880, 1319].forEach((f, i) => o('sine', f, f * 1.003, 0.4, 0.2, 0.02, i * 0.07));
            break;
        case 'shield':
            o('triangle', 620, 580, 0.28, 0.3);
            o('sine', 1240, 1180, 0.22, 0.18);
            n(0.05, 'highpass', 3000, 3000, 0.3, 0.002);
            break;
        case 'down': // 쓰러짐: 내려앉는 저음
            o('sawtooth', 220, 45, 0.5, 0.25, 0.02);
            o('sine', 110, 32, 0.55, 0.7, 0.02, 0.05);
            break;
    }
};

let audioCtx: AudioContext | null = null;
const lastAt: Partial<Record<BattleSound, number>> = {};

/** 녹음 파일이 있는 소리. 여러 개면 번갈아 섞어 낸다 */
const SAMPLE_FILES: Partial<Record<BattleSound, string[]>> = {
    slash: ['slash'],
    axe: ['axe'],
    pierce: ['pierce'],
    blunt: ['blunt'],
    arrow: ['arrow'],
    gun: ['gun_a', 'gun_b'],
    magic: ['magic']
};
/** 녹음 소리의 최대 크기 (효과음 음량 100 기준) */
const SAMPLE_PEAK = 0.3;
/** 긴 파일은 여기서 잦아들게 끊는다 (초) */
const SAMPLE_MAX = 1.2;
interface Sample { buffer: AudioBuffer; start: number; gain: number }
const samples: Record<string, Sample> = {};
let samplesRequested = false;
let lastSampleAt = -10000;

const loadSamples = (ctx: AudioContext) => {
    if (samplesRequested) return;
    samplesRequested = true;
    const base = (import.meta as any).env?.BASE_URL || '/';
    const prefix = `${base.endsWith('/') ? base : `${base}/`}assets/audio/sfx/`;
    for (const name of Object.values(SAMPLE_FILES).flat()) {
        void fetch(`${prefix}${name}.mp3`)
            .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
            .then(data => ctx.decodeAudioData(data))
            .then(buffer => {
                const data = buffer.getChannelData(0);
                let peak = 0;
                for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
                // 파일마다 다른 크기를 맞추고, 앞의 빈 구간은 건너뛰어 누르자마자 들리게 한다
                let first = 0;
                while (first < data.length && Math.abs(data[first]) < peak * 0.08) first++;
                samples[name] = { buffer, start: Math.max(0, first / buffer.sampleRate - 0.01), gain: peak > 0 ? Math.min(1.5, SAMPLE_PEAK / peak) : 1 };
            })
            .catch(() => {});
    }
};

const playSample = (ctx: AudioContext, sound: BattleSound, volume: number) => {
    const ready = (SAMPLE_FILES[sound] || []).map(n => samples[n]).filter(Boolean);
    if (ready.length === 0) return false;
    const s = ready[Math.floor(Math.random() * ready.length)];
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    const dur = Math.min(SAMPLE_MAX, s.buffer.duration - s.start);
    src.buffer = s.buffer;
    gain.gain.setValueAtTime(volume * s.gain, t);
    gain.gain.setValueAtTime(volume * s.gain, t + dur * 0.75);
    gain.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(gain).connect(ctx.destination);
    src.start(t, s.start, dur);
    return true;
};
export const playBattleSfx = (sound: BattleSound) => {
    try {
        const volume = getStoredSfxVolume() / 100;
        if (volume <= 0) return;
        // 범위 공격처럼 같은 소리가 한꺼번에 몰리면 한 번만 낸다
        const now = performance.now();
        if (now - (lastAt[sound] ?? -1000) < 80) return;
        lastAt[sound] = now;
        if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        void audioCtx.resume();
        loadSamples(audioCtx);
        // 녹음한 무기 소리에 타격이 이미 들어 있어, 바로 뒤의 합성 '퍽'은 겹쳐 내지 않는다
        if (sound === 'hit' && now - lastSampleAt < 1500) return;
        if (playSample(audioCtx, sound, volume)) { lastSampleAt = now; return; }
        scheduleBattleSound(audioCtx, sound, audioCtx.currentTime, volume);
    } catch {
        // 소리를 못 내도 전투는 계속
    }
};

/** 전투에 들어갈 때 녹음 파일을 미리 읽어 첫 타격부터 들리게 한다 */
export const preloadBattleSfx = () => {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        loadSamples(audioCtx);
    } catch {
        // 못 읽으면 합성음으로 낸다
    }
};

/** 전투 숫자·문구에 맞는 소리. 안내 문구는 쓰러짐만 소리를 낸다. */
export const playFloatSfx = (kind: string, text: string) => {
    if (kind === 'dmg') playBattleSfx('hit');
    else if (kind === 'crit' || kind === 'miss' || kind === 'heal' || kind === 'shield') playBattleSfx(kind);
    else if (text.startsWith('💀') && /처치|쓰러짐/.test(text)) playBattleSfx('down');
};

export const attackSoundOf = (weapon: WeaponFxKind | null, hasSkill: boolean, ranged: boolean): BattleSound => {
    switch (weapon) {
        case 'sword': return 'slash';
        case 'axe': return 'axe';
        case 'spear': return 'pierce';
        case 'blunt': case 'knuckle': return 'blunt';
        case 'bow': case 'crossbow': case 'thrown': return 'arrow';
        case 'firearm': case 'heavy': return 'gun';
        case 'staff': case 'energy': case 'grimoire': return 'magic';
        default: return hasSkill ? 'magic' : ranged ? 'arrow' : 'slash';
    }
};
