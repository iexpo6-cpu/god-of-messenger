/**
 * 올린 그림을 손에 든 무기 그림으로 바꾼다: 배경 지우기 → 칸 나누기 → 세우기 → 작게 줄이기.
 * 결과는 날·총구가 위를 향한 칸들을 가로로 이어 붙인 한 장(data URL)이다.
 */

export interface WeaponArt {
    url: string;
    /** 가로로 이어 붙인 칸 수. 2 이상이면 공격할 때 차례로 넘긴다 */
    frames: number;
    /** 손으로 쥐는 곳 (한 칸의 왼쪽 위에서부터의 비율). 없으면 그림에서 찾는다 */
    grip?: { x: number; y: number };
}

export interface WeaponArtOptions {
    /** 배경 지우기 강도 (색 차이 허용치) */
    tolerance: number;
    /** 칸 수. 0이면 자동 */
    frames: number;
    /** 시계 방향 90도 회전 횟수 */
    turns: number;
    flip: boolean;
    /** 원본에서 직접 뽑은 배경색. 있으면 자동 판단 대신 이 색들을 지운다 */
    colors?: Array<[number, number, number]>;
}

export const DEFAULT_WEAPON_ART_OPTIONS: WeaponArtOptions = { tolerance: 48, frames: 0, turns: 0, flip: false };

const MAX_SOURCE = 1600;
const FRAME_SIZE = 224;
const MAX_FRAMES = 8;

const makeCanvas = (w: number, h: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    return canvas;
};

/** 주소(장착 무기의 imageUrl 등)의 그림을 캔버스로 읽는다. 다른 사이트 그림은 허락하는 곳만 읽힌다 */
export const readImageUrl = (url: string): Promise<HTMLCanvasElement> =>
    new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const scale = Math.min(1, MAX_SOURCE / Math.max(img.width, img.height));
            const canvas = makeCanvas(img.width * scale, img.height * scale);
            canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas);
        };
        img.onerror = () => reject(new Error('그림을 읽지 못했습니다.'));
        img.src = url;
    });

/** 파일을 캔버스로 읽는다 */
export const readImageFile = async (file: File): Promise<HTMLCanvasElement> => {
    const url = URL.createObjectURL(file);
    try {
        return await readImageUrl(url);
    } finally {
        URL.revokeObjectURL(url);
    }
};
/** 배경이 있으면 지운다. 색을 뽑지 않았다면 이미 투명한 그림은 그대로 둔다 */
export const removeBackground = (source: HTMLCanvasElement, tolerance: number, picked: Array<[number, number, number]> = []): HTMLCanvasElement => {
    const w = source.width;
    const h = source.height;
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(source, 0, 0);
    const image = ctx.getImageData(0, 0, w, h);
    const d = image.data;

    const border: number[] = [];
    for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
    for (let y = 1; y < h - 1; y++) border.push(y * w, y * w + w - 1);
    if (!picked.length && border.filter(p => d[p * 4 + 3] < 16).length > border.length * 0.3) return canvas;

    // 테두리에서 많이 나오는 색 (바둑판 무늬처럼 두세 색인 배경도 잡는다)
    const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
    for (const p of border) {
        const r = d[p * 4], g = d[p * 4 + 1], b = d[p * 4 + 2];
        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        const bin = bins.get(key) || { n: 0, r: 0, g: 0, b: 0 };
        bin.n++; bin.r += r; bin.g += g; bin.b += b;
        bins.set(key, bin);
    }
    const colors: number[][] = picked.length ? picked : [...bins.values()].sort((a, b) => b.n - a.n).slice(0, 3)
        .filter((c, i) => i === 0 || c.n > border.length * 0.1)
        .map(c => [c.r / c.n, c.g / c.n, c.b / c.n]);
    const distance = (p: number) => Math.min(...colors.map(([r, g, b]) => Math.hypot(d[p * 4] - r, d[p * 4 + 1] - g, d[p * 4 + 2] - b)));

    const cleared = new Uint8Array(w * h);
    const [br, bg, bb] = colors[0];
    // 자홍·초록 같은 선명한 단색 배경은 안쪽에 갇힌 구멍까지 지운다
    const chroma = Math.max(br, bg, bb) - Math.min(br, bg, bb) > 150;
    // 직접 뽑은 색은 안쪽에 갇힌 곳까지 어디서든 지운다
    if (chroma || picked.length) {
        const limit = chroma ? tolerance * 2 : tolerance;
        for (let p = 0; p < w * h; p++) if (distance(p) <= limit) cleared[p] = 1;
    }
    const stack: number[] = [];
    const visit = (p: number) => {
        if (cleared[p] === 2 || (cleared[p] === 0 && distance(p) > tolerance)) return;
        cleared[p] = 2;
        stack.push(p);
    };
    border.forEach(visit);
    while (stack.length) {
        const p = stack.pop()!;
        const x = p % w;
        if (x > 0) visit(p - 1);
        if (x < w - 1) visit(p + 1);
        if (p >= w) visit(p - w);
        if (p < w * (h - 1)) visit(p + w);
    }

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const p = y * w + x;
            if (cleared[p]) { d[p * 4 + 3] = 0; continue; }
            const edge = (x > 0 && cleared[p - 1]) || (x < w - 1 && cleared[p + 1]) || (y > 0 && cleared[p - w]) || (y < h - 1 && cleared[p + w]);
            if (!edge) continue;
            // 가장자리는 배경색과 가까운 만큼 옅게, 번진 자홍·초록빛은 걷어낸다
            d[p * 4 + 3] = Math.round(d[p * 4 + 3] * Math.min(1, Math.max(0.25, (distance(p) - tolerance) / tolerance)));
            if (chroma) {
                const rgb = [d[p * 4], d[p * 4 + 1], d[p * 4 + 2]];
                const base = [br, bg, bb];
                const low = Math.min(...rgb.filter((_, i) => base[i] < 128), 255);
                rgb.forEach((v, i) => { if (base[i] >= 128) d[p * 4 + i] = Math.min(v, low); });
            }
        }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
};

interface Box { x: number; y: number; w: number; h: number }

const alphaOf = (canvas: HTMLCanvasElement) => canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height).data;

const boxWithin = (d: Uint8ClampedArray, width: number, height: number, x0: number, x1: number): Box | null => {
    let left = x1, right = -1, top = height, bottom = -1;
    for (let y = 0; y < height; y++) {
        for (let x = x0; x < x1; x++) {
            if (d[(y * width + x) * 4 + 3] <= 24) continue;
            if (x < left) left = x;
            if (x > right) right = x;
            if (y < top) top = y;
            bottom = y;
        }
    }
    return right < 0 ? null : { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
};

/** 빈 세로줄로 나뉜 덩어리들. 부스러기(작은 것)는 버린다 */
const columnRuns = (d: Uint8ClampedArray, width: number, height: number) => {
    const runs: Array<{ x0: number; x1: number; mass: number }> = [];
    let start = -1;
    let mass = 0;
    for (let x = 0; x <= width; x++) {
        let count = 0;
        if (x < width) for (let y = 0; y < height; y++) if (d[(y * width + x) * 4 + 3] > 128) count++;
        if (count > 1) {
            if (start < 0) { start = x; mass = 0; }
            mass += count;
        } else if (start >= 0) {
            runs.push({ x0: start, x1: x, mass });
            start = -1;
        }
    }
    const biggest = Math.max(0, ...runs.map(r => r.mass));
    return runs.filter(r => r.mass >= biggest * 0.15);
};

/** 길쭉한 그림이 비스듬하거나 누워 있으면 세우는 데 필요한 회전각 (오른쪽·오른쪽 위를 향하던 끝이 위로 간다) */
const uprightAngle = (d: Uint8ClampedArray, width: number, box: Box): number => {
    let n = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
    for (let y = box.y; y < box.y + box.h; y++) {
        for (let x = box.x; x < box.x + box.w; x++) {
            if (d[(y * width + x) * 4 + 3] <= 128) continue;
            n++;
            mx += x; my += y; xx += x * x; yy += y * y; xy += x * y;
        }
    }
    if (n < 16) return 0;
    mx /= n; my /= n;
    const a = xx / n - mx * mx, b = xy / n - mx * my, c = yy / n - my * my;
    const spread = Math.hypot((a - c) / 2, b);
    const long = (a + c) / 2 + spread, short = (a + c) / 2 - spread;
    if (long < short * 4) return 0;
    let axis = 0.5 * Math.atan2(2 * b, a - c);
    // 긴 축 방향을 오른쪽 절반으로 맞춘 뒤 위(-90도)까지 돌린다
    if (Math.cos(axis) < 0) axis += Math.PI;
    let turn = -Math.PI / 2 - axis;
    while (turn <= -Math.PI) turn += Math.PI * 2;
    if (turn < -Math.PI * 0.6) turn += Math.PI;
    return Math.abs(turn) < 0.14 ? 0 : turn;
};

const rotated = (source: HTMLCanvasElement, box: Box, angle: number, flip: boolean): HTMLCanvasElement => {
    const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle));
    const canvas = makeCanvas(box.w * cos + box.h * sin, box.w * sin + box.h * cos);
    const ctx = canvas.getContext('2d')!;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    if (flip) ctx.scale(-1, 1);
    ctx.rotate(angle);
    ctx.drawImage(source, box.x, box.y, box.w, box.h, -box.w / 2, -box.h / 2, box.w, box.h);
    return canvas;
};

const trimmed = (canvas: HTMLCanvasElement) => boxWithin(alphaOf(canvas), canvas.width, canvas.height, 0, canvas.width);

/** upright: 길쭉한 무기는 알아서 세운다 (책처럼 넓은 것은 끈다) */
export const convertWeaponArt = (source: HTMLCanvasElement, options: WeaponArtOptions, upright = true): WeaponArt => {
    const clean = removeBackground(source, options.tolerance, options.colors);
    const { width, height } = clean;
    const data = alphaOf(clean);
    const runs = columnRuns(data, width, height);
    if (!runs.length) throw new Error('지우고 남은 그림이 없습니다. 배경 지우기 강도를 낮춰 보세요.');

    const count = options.frames || Math.min(MAX_FRAMES, runs.length);
    const spans = count === 1
        ? [{ x0: 0, x1: width }]
        : runs.length === count
            ? runs
            : Array.from({ length: count }, (_, i) => ({ x0: Math.round(width * i / count), x1: Math.round(width * (i + 1) / count) }));
    const boxes = spans.map(s => boxWithin(data, width, height, s.x0, s.x1)).filter((b): b is Box => !!b);
    if (!boxes.length) throw new Error('지우고 남은 그림이 없습니다. 배경 지우기 강도를 낮춰 보세요.');

    // 칸마다 각도가 흔들리지 않게 첫 칸 기준으로 모두 같이 돌린다
    const angle = (upright ? uprightAngle(data, width, boxes[0]) : 0) + options.turns * Math.PI / 2;
    const frames = boxes.map(box => {
        const turned = rotated(clean, box, angle, options.flip);
        return { canvas: turned, box: trimmed(turned)! };
    }).filter(f => !!f.box);

    const fw = Math.max(...frames.map(f => f.box.w));
    const fh = Math.max(...frames.map(f => f.box.h));
    const scale = Math.min(1, FRAME_SIZE / Math.max(fw, fh));
    const w = Math.max(1, Math.round(fw * scale));
    const h = Math.max(1, Math.round(fh * scale));
    const sheet = makeCanvas(w * frames.length, h);
    const ctx = sheet.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    // 손잡이(아래)를 맞춰 이어 붙인다
    frames.forEach(({ canvas, box }, i) => {
        const dw = box.w * scale, dh = box.h * scale;
        ctx.drawImage(canvas, box.x, box.y, box.w, box.h, i * w + (w - dw) / 2, h - dh, dw, dh);
    });
    return { url: sheet.toDataURL('image/webp', 0.9), frames: frames.length };
};
