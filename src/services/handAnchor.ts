/**
 * 동작 그림에서 칸마다 손이 있는 곳을 찾는다. 모두 오른쪽을 보는 그림이라
 * 팔 높이에서 가장 앞(당기는 칸은 가장 뒤)에 나온 부분을 손으로 본다.
 * 기본 그림·올린 그림·파츠 조합 그림에 똑같이 쓰며, 그림마다 한 번만 계산한다.
 */

import type { PoseKind } from './poseImport';

/** 칸 안의 위치를 (칸 가로·세로에 대한) 비율로 */
export interface Hand { x: number; y: number }

const cache = new Map<string, Array<Hand | null>>();

/** 동작 순서(대기·당김·뻗음·마무리)마다 손이 있는 높이. 뻗은 팔은 어깨 높이까지 올라온다 */
const BANDS: Array<[number, number]> = [[0.52, 0.72], [0.48, 0.7], [0.43, 0.68], [0.48, 0.75]];

/**
 * 무기 종류별 동작은 칸마다 손이 있는 곳이 다르다. 검은 칼을 머리 뒤로 들고, 도끼는 머리 위로 든다.
 * 몸 높이에 대한 비율과, 가장 뒤(rear)를 손으로 볼지를 칸 순서마다 바꾼다.
 */
const KIND_SPOTS: Partial<Record<PoseKind, Partial<Record<number, { band: [number, number]; rear?: boolean }>>>> = {
    slash: { 1: { band: [0.08, 0.36], rear: true }, 2: { band: [0.5, 0.8] } },
    smash: { 1: { band: [0, 0.26] }, 2: { band: [0.5, 0.8] } },
    swing: { 2: { band: [0.35, 0.62] } }
};

const findHand = (data: Uint8ClampedArray, w: number, h: number, step: number, kind?: PoseKind): Hand | null => {
    const spot = kind ? KIND_SPOTS[kind]?.[step] : undefined;
    const rear = spot ? !!spot.rear : step === 1;
    const solid = (x: number, y: number) => data[(y * w + x) * 4 + 3] > 128;
    let top = -1;
    let bottom = -1;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (!solid(x, y)) continue;
            if (top < 0) top = y;
            bottom = y;
            break;
        }
    }
    if (top < 0) return null;
    const tall = bottom - top + 1;
    // 머리 아래, 치마·다리 위의 팔 높이
    const band = spot?.band || BANDS[step] || BANDS[0];
    const from = Math.round(top + tall * band[0]);
    const to = Math.round(top + tall * band[1]);
    let edge = rear ? w : -1;
    for (let y = from; y <= to; y++) {
        for (let x = 0; x < w; x++) {
            if (solid(x, y) && (rear ? x < edge : x > edge)) edge = x;
        }
    }
    if (edge < 0 || edge >= w) return null;
    const depth = Math.max(2, Math.round(tall * 0.07));
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let y = from; y <= to; y++) {
        for (let i = 0; i < depth; i++) {
            const x = rear ? edge + i : edge - i;
            if (x >= 0 && x < w && solid(x, y)) { sx += x; sy += y; n++; }
        }
    }
    return n ? { x: sx / n / w, y: sy / n / h } : null;
};

/**
 * url의 frame번째 칸의 손 위치. 그림을 읽을 수 없으면 null.
 * count는 띠의 칸 수, step은 공격 동작 안에서의 순서(1 = 팔을 뒤로 당기는 칸)
 */
export const handOf = (image: HTMLImageElement | HTMLCanvasElement, url: string, frame: number, count: number, step: number, kind?: PoseKind): Hand | null => {
    let hands = cache.get(url);
    if (!hands) {
        hands = [];
        cache.set(url, hands);
    }
    if (hands[frame] !== undefined) return hands[frame];
    const w = Math.round(image.width / count);
    const h = image.height;
    let hand: Hand | null = null;
    try {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(image, frame * w, 0, w, h, 0, 0, w, h);
        hand = findHand(ctx.getImageData(0, 0, w, h).data, w, h, step, kind);
    } catch {
        // 다른 곳에서 받아 온 그림은 화소를 읽을 수 없다
    }
    hands[frame] = hand;
    return hand;
};
