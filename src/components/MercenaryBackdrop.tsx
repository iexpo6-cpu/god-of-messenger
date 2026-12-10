/**
 * 용병 장면 전용 배경 — 주점 · 용병단 본부 · 연무장 · 거리 · 뒷골목 · 가도.
 * 벽·바닥·하늘은 저해상도 캔버스에 도트로 그려 확대하고, 소품은 기존 던전·전장 그림을 세워 둔다.
 * 인물의 발이 화면 아래에서 약 165px에 놓이므로, 벽과 바닥의 경계는 아래에서 204px로 고정한다.
 */
import React, { useEffect, useRef } from 'react';

export type MercBackdropVariant = 'merc_tavern' | 'merc_hq' | 'merc_yard' | 'merc_street' | 'merc_alley' | 'merc_road';

const PX = 3;
const FLOOR_H = 68; // × PX = 204px
const rawBase = (import.meta as any).env?.BASE_URL || './';
const PROPS = `${rawBase.endsWith('/') ? rawBase : `${rawBase}/`}assets/props/`;

type Ctx = CanvasRenderingContext2D;

/** 다시 그려도 같은 모양이 나오도록 씨앗이 고정된 난수 */
const seeded = (seed: number) => () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
};
const rect = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const pickFrom = (rnd: () => number, arr: string[]) => arr[Math.floor(rnd() * arr.length)];

// ───────────── 공통 재료 ─────────────
const plankFloor = (c: Ctx, w: number, f: number, rnd: () => number, tones: string[], gap: string) => {
    let y = f;
    let row = 0;
    while (y < f + FLOOR_H) {
        const h = 6 + row * 2;
        let x = -Math.floor(rnd() * 40);
        while (x < w) {
            const len = 46 + Math.floor(rnd() * 50);
            rect(c, pickFrom(rnd, tones), x, y, len, h);
            rect(c, 'rgba(255,220,170,0.07)', x, y, len, 1);
            rect(c, gap, x + len - 1, y, 1, h);
            if (rnd() < 0.5) rect(c, 'rgba(0,0,0,0.16)', x + 8 + rnd() * 24, y + h / 2, 9, 1);
            x += len;
        }
        rect(c, gap, 0, y + h - 1, w, 1);
        y += h;
        row++;
    }
};
const stoneFloor = (c: Ctx, w: number, f: number, rnd: () => number, tones: string[], gap: string) => {
    rect(c, gap, 0, f, w, FLOOR_H);
    let y = f;
    let row = 0;
    while (y < f + FLOOR_H) {
        const h = 6 + row * 2;
        let x = -Math.floor(rnd() * 16);
        while (x < w) {
            const len = 12 + row * 3 + Math.floor(rnd() * 8);
            rect(c, pickFrom(rnd, tones), x, y, len - 1, h - 1);
            rect(c, 'rgba(255,255,255,0.07)', x, y, len - 1, 1);
            x += len;
        }
        y += h;
        row++;
    }
};
const dirtFloor = (c: Ctx, w: number, f: number, rnd: () => number, base: string, specks: string[]) => {
    rect(c, base, 0, f, w, FLOOR_H);
    for (let i = 0; i < w * 1.3; i++) rect(c, pickFrom(rnd, specks), rnd() * w, f + rnd() * FLOOR_H, 1 + rnd() * 4, 1);
};
const bricks = (c: Ctx, x0: number, x1: number, top: number, bottom: number, rnd: () => number, tones: string[], gap: string) => {
    rect(c, gap, x0, top, x1 - x0, bottom - top);
    for (let y = bottom - 6, r = 0; y > top - 6; y -= 6, r++) {
        for (let x = x0 - (r % 2 ? 6 : 0); x < x1; x += 12) {
            const l = Math.max(x0, x);
            const len = Math.min(x1, x + 11) - l;
            if (len > 0) rect(c, pickFrom(rnd, tones), l, Math.max(top, y), len, 5);
        }
    }
};
const sky = (c: Ctx, w: number, f: number, stops: string[]) => {
    const g = c.createLinearGradient(0, Math.max(0, f - 230), 0, f);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    c.fillStyle = g;
    c.fillRect(0, 0, w, f);
};
const hills = (c: Ctx, w: number, f: number, color: string, height: number, wave: number, shift: number) => {
    for (let x = 0; x < w; x += 2) {
        const h = height + Math.sin((x + shift) / wave) * height * 0.35 + Math.sin((x + shift) / (wave * 0.37)) * height * 0.14;
        rect(c, color, x, f - h, 2, h);
    }
};
const cloud = (c: Ctx, x: number, y: number, s: number, color: string) => {
    rect(c, color, x, y, 34 * s, 5 * s);
    rect(c, color, x + 6 * s, y - 4 * s, 20 * s, 5 * s);
    rect(c, color, x + 12 * s, y - 7 * s, 9 * s, 4 * s);
};

// ───────────── 소품(도트) ─────────────
const bottle = (c: Ctx, x: number, shelfY: number, color: string, h: number) => {
    rect(c, color, x, shelfY - h, 4, h);
    rect(c, color, x + 1, shelfY - h - 3, 2, 3);
    rect(c, 'rgba(255,255,255,0.4)', x, shelfY - h + 1, 1, h - 3);
};
const shelf = (c: Ctx, x: number, y: number, w: number, rnd: () => number) => {
    const glass = ['#2f7a55', '#9a5a20', '#8f2f35', '#c89a3c', '#3d5f8c'];
    for (let i = x + 3; i < x + w - 6; i += 6) if (rnd() < 0.82) bottle(c, i, y, pickFrom(rnd, glass), 7 + Math.floor(rnd() * 5));
    rect(c, '#7a4c28', x, y, w, 2);
    rect(c, '#2c180c', x, y + 2, w, 1);
};
const lantern = (c: Ctx, x: number, top: number, y: number) => {
    rect(c, '#1c120b', x, top, 1, y - top);
    rect(c, '#3a2614', x - 4, y, 9, 2);
    rect(c, '#ffd27a', x - 3, y + 2, 7, 7);
    rect(c, '#fff3c4', x - 1, y + 4, 3, 4);
    rect(c, '#3a2614', x - 4, y + 9, 9, 2);
    const g = c.createRadialGradient(x, y + 5, 2, x, y + 5, 58);
    g.addColorStop(0, 'rgba(255,190,90,0.5)');
    g.addColorStop(1, 'rgba(255,170,70,0)');
    c.fillStyle = g;
    c.fillRect(x - 58, y - 53, 116, 116);
};
const windowPane = (c: Ctx, x: number, y: number, glass: string, frame: string, w = 26, h = 32) => {
    rect(c, frame, x - 2, y - 2, w + 4, h + 4);
    rect(c, glass, x, y, w, h);
    rect(c, 'rgba(255,255,255,0.14)', x + 2, y + 2, 5, h - 6);
    rect(c, frame, x + w / 2 - 1, y, 2, h);
    rect(c, frame, x, y + h / 2 - 1, w, 2);
};
/** 용병단 깃발: 교차한 검 문양 */
const banner = (c: Ctx, x: number, y: number, cloth: string, shade: string) => {
    rect(c, '#b98a3c', x - 2, y - 2, 30, 2);
    rect(c, cloth, x, y, 26, 48);
    rect(c, shade, x, y, 3, 48);
    rect(c, shade, x + 23, y, 3, 48);
    for (let i = 0; i < 13; i++) {
        rect(c, cloth, x + i, y + 48, 1, 12 - i);
        rect(c, cloth, x + 25 - i, y + 48, 1, 12 - i);
    }
    for (let i = 0; i < 15; i++) {
        rect(c, '#e9d9a8', x + 5 + i, y + 12 + i, 2, 2);
        rect(c, '#e9d9a8', x + 19 - i, y + 12 + i, 2, 2);
    }
    rect(c, '#b98a3c', x + 4, y + 28, 7, 2);
    rect(c, '#b98a3c', x + 15, y + 28, 7, 2);
};
const dummy = (c: Ctx, x: number, f: number) => {
    rect(c, '#4a2f18', x - 1, f - 40, 3, 44);
    rect(c, '#4a2f18', x - 13, f - 28, 27, 3);
    rect(c, '#c79a4e', x - 6, f - 31, 13, 19);
    rect(c, '#a67a36', x - 6, f - 31, 2, 19);
    rect(c, '#7b2f28', x - 6, f - 23, 13, 2);
    rect(c, '#d7ad62', x - 4, f - 41, 9, 9);
    rect(c, '#8b5f2a', x - 4, f - 33, 9, 1);
};
const weaponRack = (c: Ctx, x: number, f: number) => {
    [6, 15, 24, 33].forEach((dx, i) => {
        rect(c, '#6b4424', x + dx, f - 42, 2, 40);
        if (i % 2) rect(c, '#cfd6dd', x + dx - 1, f - 52, 4, 10);
        else {
            rect(c, '#cfd6dd', x + dx - 1, f - 50, 4, 24);
            rect(c, '#b98a3c', x + dx - 3, f - 26, 8, 2);
        }
    });
    rect(c, '#5a3719', x, f - 34, 42, 3);
    rect(c, '#5a3719', x, f - 10, 42, 3);
    rect(c, '#3d2410', x, f - 38, 3, 40);
    rect(c, '#3d2410', x + 39, f - 38, 3, 40);
};
/** 반목조 집 정면 */
const house = (c: Ctx, x: number, f: number, w: number, h: number, wall: string, roof: string, lit: string, rnd: () => number) => {
    rect(c, wall, x, f - h, w, h);
    rect(c, '#3a2618', x, f - h, 3, h);
    rect(c, '#3a2618', x + w - 3, f - h, 3, h);
    for (let y = f - 34; y > f - h; y -= 34) rect(c, '#3a2618', x, y, w, 3);
    for (let i = 0; i < 26; i++) {
        rect(c, roof, x - 5 + i * 1.1, f - h - i, w + 10 - i * 2.2, 1);
        if (i % 5 === 0) rect(c, 'rgba(0,0,0,0.28)', x - 5 + i * 1.1, f - h - i, w + 10 - i * 2.2, 1);
    }
    for (let y = f - h + 9; y < f - 44; y += 34)
        for (let wx = x + 10; wx < x + w - 18; wx += 22) windowPane(c, wx, y, rnd() < 0.62 ? lit : '#1d2740', '#3a2618', 11, 14);
    const dx = x + w / 2 - 8;
    rect(c, '#2a1a0f', dx - 2, f - 29, 20, 29);
    rect(c, '#5f3b1f', dx, f - 27, 16, 27);
    rect(c, '#d8b25a', dx + 12, f - 14, 2, 2);
};

// ───────────── 장소별 그림 ─────────────
const PAINT: Record<MercBackdropVariant, (c: Ctx, w: number, f: number, rnd: () => number) => void> = {
    merc_tavern: (c, w, f, rnd) => {
        const top = Math.max(0, f - 165);
        rect(c, '#140b06', 0, 0, w, f);
        for (let x = 0; x < w; x += 15) {
            rect(c, pickFrom(rnd, ['#4a2d18', '#523219', '#452915']), x, top, 14, f - top);
            rect(c, '#2a170b', x + 14, top, 1, f - top);
        }
        rect(c, '#2a170b', 0, f - 34, w, 34);
        for (let x = 0; x < w; x += 24) rect(c, '#3b2212', x + 2, f - 30, 20, 26);
        rect(c, '#6a4222', 0, f - 37, w, 3);
        for (let x = 20; x < w + 30; x += 120) rect(c, '#2e1a0d', x, top, 8, f - top);
        rect(c, '#2e1a0d', 0, top, w, 9);
        rect(c, '#6a4222', 0, top + 9, w, 1);
        const mid = w / 2;
        shelf(c, mid + 8, f - 76, 70, rnd);
        shelf(c, mid + 8, f - 54, 70, rnd);
        windowPane(c, mid - 50, f - 92, '#22345c', '#2a170b', 28, 36);
        if (w > 260) {
            shelf(c, mid + 112, f - 70, 50, rnd);
            windowPane(c, mid - 150, f - 92, '#22345c', '#2a170b', 28, 36);
        }
        plankFloor(c, w, f, rnd, ['#6b4323', '#75492a', '#613b1e'], '#2f1a0c');
        [mid - 82, mid + 96, mid - 4].forEach((x, i) => lantern(c, x, top, f - 118 + (i % 2) * 8));
    },
    merc_hq: (c, w, f, rnd) => {
        const top = Math.max(0, f - 175);
        rect(c, '#0d0d12', 0, 0, w, f);
        bricks(c, 0, w, top, f, rnd, ['#4d4a50', '#55525a', '#474349', '#514c50'], '#2f2d33');
        rect(c, '#3a2616', 0, f - 8, w, 8);
        rect(c, '#5d3d22', 0, f - 9, w, 1);
        rect(c, '#2b1a0e', 0, top, w, 12);
        rect(c, '#5d3d22', 0, top + 12, w, 1);
        const mid = w / 2;
        banner(c, mid - 13, f - 112, '#8c1f28', '#661219');
        [-108, 82, -206, 180].forEach(dx => {
            const x = mid + dx;
            if (x > 4 && x < w - 30) banner(c, x, f - 112, '#28406e', '#1a2c50');
        });
        [mid - 58, mid + 32].forEach(x => windowPane(c, x, f - 104, '#f3c877', '#241a14', 22, 40));
        plankFloor(c, w, f, rnd, ['#5a3a22', '#634128', '#52341d'], '#28170b');
        rect(c, '#6e1720', w * 0.1, f + 8, w * 0.8, 24);
        rect(c, '#c79a44', w * 0.1, f + 10, w * 0.8, 1);
        rect(c, '#c79a44', w * 0.1, f + 29, w * 0.8, 1);
    },
    merc_yard: (c, w, f, rnd) => {
        sky(c, w, f, ['#2f6fa8', '#69a9d2', '#f0d9a6']);
        cloud(c, w * 0.12, f - 150, 1.3, 'rgba(255,255,255,0.75)');
        cloud(c, w * 0.62, f - 176, 1.7, 'rgba(255,255,255,0.65)');
        cloud(c, w * 0.42, f - 122, 0.8, 'rgba(255,255,255,0.55)');
        hills(c, w, f, '#6d93a8', 70, 60, 20);
        hills(c, w, f, '#4c7a5c', 48, 38, 90);
        for (let x = 0; x < w; x += 8) {
            const h = 30 + ((x / 8) % 3) * 2;
            rect(c, pickFrom(rnd, ['#7a5230', '#6e4828', '#855a35']), x, f - h, 7, h);
            rect(c, '#9d7046', x + 1, f - h, 1, h);
            rect(c, '#7a5230', x + 2, f - h - 3, 3, 3);
            rect(c, '#38210f', x + 7, f - h, 1, h);
        }
        rect(c, '#553517', 0, f - 22, w, 3);
        dirtFloor(c, w, f, rnd, '#b08552', ['#9c7243', '#c39a66', '#8d6538']);
        dummy(c, w / 2 + 4, f + 2);
        if (w > 200) dummy(c, w / 2 - 78, f + 2);
        weaponRack(c, w / 2 + 34, f + 2);
    },
    merc_street: (c, w, f, rnd) => {
        sky(c, w, f, ['#2c2450', '#8a4668', '#f2a55e']);
        hills(c, w, f, '#4a2f52', 92, 22, 14);
        const walls = ['#c9a87c', '#b7926a', '#d0b48c', '#a98a70'];
        const roofs = ['#8a3b2e', '#4b4a66', '#7a4a2a'];
        const n = Math.ceil(w / 78) + 1;
        const off = (w - n * 78) / 2;
        for (let i = 0; i < n; i++) house(c, off + i * 78 + 2, f, 72, 78 + Math.floor(rnd() * 3) * 16, walls[i % 4], roofs[i % 3], '#ffd98a', rnd);
        rect(c, 'rgba(70,24,50,0.28)', 0, 0, w, f);
        stoneFloor(c, w, f, rnd, ['#7d6f6c', '#877873', '#726562'], '#4b4043');
    },
    merc_alley: (c, w, f, rnd) => {
        sky(c, w, f, ['#060a18', '#0d1730', '#1c2b4c']);
        for (let i = 0; i < 50; i++) rect(c, 'rgba(220,230,255,0.7)', rnd() * w, rnd() * Math.max(1, f - 60), 1, 1);
        const mid = w / 2;
        const gap = Math.min(34, w * 0.14);
        const mx = mid - 8;
        rect(c, '#e8ecf5', mx, f - 160, 14, 10);
        rect(c, '#e8ecf5', mx + 2, f - 162, 10, 14);
        rect(c, '#101a30', mid - gap, f - 60, gap * 2, 60);
        windowPane(c, mid - 6, f - 44, '#c98a3a', '#0a0f1c', 10, 12);
        const tones = ['#2a2f42', '#30364b', '#252a3b', '#2d3346'];
        bricks(c, 0, mid - gap, Math.max(0, f - 260), f, rnd, tones, '#161a27');
        bricks(c, mid + gap, w, Math.max(0, f - 260), f, rnd, tones, '#161a27');
        rect(c, '#12151f', mid - gap - 3, 0, 3, f);
        rect(c, '#12151f', mid + gap, 0, 3, f);
        [mid - gap - 62, mid + gap + 36].forEach((x, i) => windowPane(c, x, f - 108, i ? '#d59a45' : '#141a2a', '#0c0f18', 22, 26));
        rect(c, '#0c0f18', mid + gap + 78, f - 46, 26, 46);
        rect(c, '#3c2a1c', mid + gap + 81, f - 43, 20, 43);
        lantern(c, mid - gap - 18, f - 96, f - 84);
        stoneFloor(c, w, f, rnd, ['#2b3145', '#323950', '#262b3d'], '#12151f');
        rect(c, 'rgba(120,160,230,0.16)', mid - 60, f + 18, 70, 3);
        rect(c, 'rgba(120,160,230,0.12)', mid + 20, f + 34, 90, 4);
    },
    merc_road: (c, w, f, rnd) => {
        sky(c, w, f, ['#3c4a5c', '#76889a', '#c8c3ae']);
        cloud(c, w * 0.06, f - 168, 2.2, 'rgba(52,62,78,0.7)');
        cloud(c, w * 0.5, f - 150, 2.6, 'rgba(60,70,88,0.6)');
        cloud(c, w * 0.8, f - 184, 2, 'rgba(48,58,72,0.7)');
        hills(c, w, f, '#6f7f86', 84, 44, 10);
        hills(c, w, f, '#4c6154', 52, 30, 70);
        for (let x = -4; x < w; x += 13) {
            const h = 34 + Math.floor(rnd() * 22);
            for (let i = 0; i < h; i += 2) {
                const half = 1 + ((i % 12) + i * 0.35) * 0.42;
                rect(c, i % 12 < 5 ? '#2f4a3a' : '#263d30', x + 6 - half, f - h + i, half * 2, 2);
            }
        }
        dirtFloor(c, w, f, rnd, '#7a6647', ['#6a573b', '#8c7755', '#5d4c33']);
        for (let i = 0; i < w / 3; i++) rect(c, pickFrom(rnd, ['#4f6b3c', '#5f7c46']), rnd() * w, f + rnd() * 7, 2, 2 + rnd() * 3);
    },
};

interface PropSpec {
    src: string;
    /** 화면 가로 중앙에서 떨어진 거리(px) — 넓은 화면 전용 소품 */
    dx?: number;
    /** 화면 너비에 대한 위치(%) — 인물(28·56·62·72%)과 겹치지 않는 자리 */
    pct?: number;
    size: number;
    /** 바닥에서의 높이(px, 화면 아래 기준) */
    bottom?: number;
    flip?: boolean;
    /** 좁은 화면에서는 숨긴다 */
    wide?: boolean;
    glow?: boolean;
}

const SCENE_PROPS: Record<MercBackdropVariant, PropSpec[]> = {
    merc_tavern: [
        { src: 'dungeon/barrel_crates', pct: 42, size: 104 },
        { src: 'dungeon/barrel_crates', dx: 420, size: 128, flip: true, wide: true },
        { src: 'dungeon/barrel_crates', dx: -440, size: 104, wide: true },
    ],
    merc_hq: [
        { src: 'dungeon/wall_torch', pct: 42, size: 96, glow: true },
        { src: 'dungeon/wall_torch', pct: 86, size: 96, glow: true },
        { src: 'dungeon/arcane_bookshelf', dx: -400, size: 168, wide: true },
        { src: 'srpg/chest', dx: 590, size: 108, wide: true },
    ],
    merc_yard: [
        { src: 'srpg/ally_camp', dx: -380, size: 188, wide: true },
        { src: 'srpg/fort', dx: 430, size: 220, flip: true, wide: true },
    ],
    merc_street: [
        { src: 'dungeon/barrel_crates', pct: 42, size: 92 },
        { src: 'dungeon/wall_torch', pct: 86, size: 92, glow: true },
        { src: 'dungeon/wall_torch', dx: -440, size: 100, glow: true, wide: true },
    ],
    merc_alley: [
        { src: 'dungeon/barrel_crates', pct: 86, size: 104, flip: true },
        { src: 'dungeon/barrel_crates', dx: -440, size: 124, wide: true },
    ],
    merc_road: [
        { src: 'srpg/barricade', pct: 85, size: 150 },
        { src: 'srpg/forest', dx: -400, size: 220, wide: true },
        { src: 'dungeon/campfire_rest', dx: -90, size: 104, wide: true, glow: true },
    ],
};

const MercenaryBackdrop: React.FC<{ variant: MercBackdropVariant }> = ({ variant }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const paint = () => {
            const box = boxRef.current;
            const canvas = canvasRef.current;
            const c = canvas?.getContext('2d');
            if (!box || !canvas || !c) return;
            const w = Math.max(1, Math.ceil(box.clientWidth / PX));
            const h = Math.max(1, Math.ceil(box.clientHeight / PX));
            if (canvas.width === w && canvas.height === h && canvas.dataset.v === variant) return;
            canvas.width = w;
            canvas.height = h;
            canvas.dataset.v = variant;
            // 칸 수를 올림했으므로 크기를 맞춰 아래쪽 기준으로 붙인다
            canvas.style.width = `${w * PX}px`;
            canvas.style.height = `${h * PX}px`;
            c.clearRect(0, 0, w, h);
            PAINT[variant](c, w, h - FLOOR_H, seeded(7919));
        };
        paint();
        window.addEventListener('resize', paint);
        return () => window.removeEventListener('resize', paint);
    }, [variant]);

    return (
        <div ref={boxRef} className="absolute inset-0 overflow-hidden pointer-events-none select-none bg-[#0b0d14]">
            <canvas ref={canvasRef} className="absolute left-0 bottom-0 max-w-none" style={{ imageRendering: 'pixelated' }} />
            {SCENE_PROPS[variant].map((p, i) => (
                <div
                    key={i}
                    className={`absolute ${p.wide ? 'hidden lg:block' : ''}`}
                    style={{ left: p.pct !== undefined ? `${p.pct}%` : `calc(50% + ${p.dx || 0}px)`, bottom: p.bottom ?? 186, width: p.size, transform: 'translateX(-50%)' }}
                >
                    {p.glow && (
                        <div
                            className="absolute left-1/2 top-[20%] w-[260px] h-[260px] -translate-x-1/2 -translate-y-1/2 animate-pulse"
                            style={{ background: 'radial-gradient(circle, rgba(255,176,80,0.36), rgba(255,150,60,0) 68%)' }}
                        />
                    )}
                    <img src={`${PROPS}${p.src}.png`} alt="" draggable={false} className="relative w-full h-auto" style={p.flip ? { transform: 'scaleX(-1)' } : undefined} />
                </div>
            ))}
            {/* 위쪽과 대사창 뒤를 어둡게 눌러 인물이 도드라지게 */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-[150px] bg-gradient-to-t from-black/65 to-transparent" />
        </div>
    );
};

export default MercenaryBackdrop;
