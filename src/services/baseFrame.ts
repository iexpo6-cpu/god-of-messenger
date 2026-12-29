/**
 * 기지 그림(1024x1024, 27장 모두 같은 배치)을 조각내어 영지 크기만큼 이어 붙인다.
 * 그림을 늘리지 않으므로 200x200 영지에서도 깨지지 않는다.
 * 성벽은 걷는 영역 바깥 테두리에 놓여 올라갈 수 없다.
 */

/** 그림 1px 이 맵에서 차지하는 크기 */
const K = 2;
/** 모서리 조각 한 변 (그림 px) */
const C = 240;
/** 테두리 막힘 한 칸(px)과, 그 선에 맞출 그림의 성벽 밑단 위치 */
const EDGE = 48;
const WALL_NORTH = 195, WALL_SIDE = 140, WALL_SOUTH = 850;

/** 맵 바깥으로 성벽이 나가는 폭. 카메라가 여기까지 보여 준다 */
export const BASE_FRAME_MARGIN = {
    left: WALL_SIDE * K - EDGE,
    right: WALL_SIDE * K - EDGE,
    top: WALL_NORTH * K - EDGE,
    bottom: (1024 - WALL_SOUTH) * K - EDGE,
};

/** 모서리 탑과 성문 탑이 걷는 영역으로 올라온 칸 */
export const baseFrameSolidTiles = (cols: number, rows: number): [number, number][] => {
    const out: [number, number][] = [[1, 1], [cols - 2, 1]];
    for (let ty = rows - 4; ty <= rows - 2; ty++) out.push([1, ty], [cols - 2, ty]);
    const mid = (cols * EDGE) / 2;
    for (const [from, to] of [[mid - 200, mid - 97], [mid + 97, mid + 200]]) {
        for (let tx = Math.floor(from / EDGE); tx <= Math.floor(to / EDGE); tx++) out.push([tx, rows - 3], [tx, rows - 2]);
    }
    return out;
};

interface Box { x0: number; y0: number; x1: number; y1: number }

/** 남쪽 조각의 시작 줄 (성문 탑과 모서리 탑 지붕까지 담는다) */
const SOUTH_TOP = 734;
/** 반복 바닥 조각: 그림의 (GX,GY)에서 GW x GH, 가장자리 GM 만큼 섞어 이음새를 없앤다 */
const GX = 240, GY = 250, GW = 420, GH = 370, GM = 100;

const cache = new WeakMap<HTMLImageElement, { ground: HTMLCanvasElement; frame: HTMLCanvasElement }>();

const canvasOf = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
};

/** 그림 한 장에서 한 번만 만든다: 이음새 없는 바닥 조각과, 안쪽이 투명하게 바래는 테두리 */
const prepare = (img: HTMLImageElement) => {
    let made = cache.get(img);
    if (made) return made;

    const src = canvasOf(1024, 1024);
    src.getContext('2d')!.drawImage(img, 0, 0, 1024, 1024);
    const sd = src.getContext('2d')!.getImageData(0, 0, 1024, 1024).data;

    const ground = canvasOf(GW, GH);
    const gctx = ground.getContext('2d')!;
    const out = gctx.createImageData(GW, GH);
    for (let y = 0; y < GH; y++) {
        const wy = y < GM ? y / GM : 1;
        for (let x = 0; x < GW; x++) {
            const wx = x < GM ? x / GM : 1;
            const at = (dx: number, dy: number) => ((GY + y + dy) * 1024 + GX + x + dx) * 4;
            const o = (y * GW + x) * 4;
            for (let k = 0; k < 3; k++) {
                const here = sd[at(0, 0) + k] * wx + (wx < 1 ? sd[at(GW, 0) + k] * (1 - wx) : 0);
                const below = wy < 1 ? sd[at(0, GH) + k] * wx + (wx < 1 ? sd[at(GW, GH) + k] * (1 - wx) : 0) : 0;
                out.data[o + k] = here * wy + below * (1 - wy);
            }
            out.data[o + 3] = 255;
        }
    }
    gctx.putImageData(out, 0, 0);

    const frame = canvasOf(1024, 1024);
    const fctx = frame.getContext('2d')!;
    const fd = src.getContext('2d')!.getImageData(0, 0, 1024, 1024);
    for (let y = 0; y < 1024; y++) {
        for (let x = 0; x < 1024; x++) {
            const a = Math.max((C - x) / 65, (x - (1024 - C)) / 65, (C - y) / 35, (y - SOUTH_TOP) / 40);
            fd.data[(y * 1024 + x) * 4 + 3] = a <= 0 ? 0 : a >= 1 ? 255 : Math.round(a * 255);
        }
    }
    fctx.putImageData(fd, 0, 0);

    made = { ground, frame };
    cache.set(img, made);
    return made;
};

export const drawBaseFrame = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, mapW: number, mapH: number, view: Box) => {
    const { ground, frame } = prepare(img);
    const X0 = -BASE_FRAME_MARGIN.left, Y0 = -BASE_FRAME_MARGIN.top;
    const X1 = mapW + BASE_FRAME_MARGIN.right, Y1 = mapH + BASE_FRAME_MARGIN.bottom;

    // 바닥: 늘리지 않고 같은 크기로 반복
    const tw = GW * K, th = GH * K;
    for (let y = Y0 + Math.max(0, Math.floor((view.y0 - Y0) / th)) * th; y < Math.min(Y1, view.y1); y += th) {
        for (let x = X0 + Math.max(0, Math.floor((view.x0 - X0) / tw)) * tw; x < Math.min(X1, view.x1); x += tw) {
            const w = Math.min(tw, X1 - x), h = Math.min(th, Y1 - y);
            ctx.drawImage(ground, 0, 0, w / K, h / K, x, y, w + 1, h + 1);
        }
    }

    /** 테두리의 (sx,sy,sw,sh)를 대상 네모에 반복해 채운다. 조각 수를 홀수로 맞춰 양 끝이 원본과 이어진다 */
    const fill = (sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number) => {
        if (w <= 0 || h <= 0 || x > view.x1 || y > view.y1 || x + w < view.x0 || y + h < view.y0) return;
        const odd = (len: number, unit: number) => Math.max(1, 2 * Math.round((len / unit - 1) / 2) + 1);
        const nx = odd(w, sw * K), ny = odd(h, sh * K);
        const pw = w / nx, ph = h / ny;
        const i0 = Math.max(0, Math.floor((view.x0 - x) / pw)), i1 = Math.min(nx - 1, Math.floor((view.x1 - x) / pw));
        const j0 = Math.max(0, Math.floor((view.y0 - y) / ph)), j1 = Math.min(ny - 1, Math.floor((view.y1 - y) / ph));
        for (let j = j0; j <= j1; j++) {
            for (let i = i0; i <= i1; i++) ctx.drawImage(frame, sx, sy, sw, sh, x + i * pw, y + j * ph, pw + 0.5, ph + 0.5);
        }
    };

    const c = C * K, far = 1024 - C;
    const southH = 1024 - SOUTH_TOP, southY = Y1 - southH * K;
    const inX = X0 + c, inY = Y0 + c, inW = X1 - X0 - 2 * c, sideH = southY - inY;
    // 북쪽 성벽, 좌우 성벽
    fill(C, 0, far - C, C, inX, Y0, inW, c);
    fill(0, C, C, SOUTH_TOP - C, X0, inY, c, sideH);
    fill(far, C, C, SOUTH_TOP - C, X1 - c, inY, c, sideH);
    // 남쪽: 성벽 - 성문(하나) - 성벽
    const gateL = 400, gateR = 624;
    const gx = mapW / 2 - ((gateR - gateL) / 2) * K, gw = (gateR - gateL) * K;
    fill(C, SOUTH_TOP, gateL - C, southH, inX, southY, gx - inX, southH * K);
    fill(gateR, SOUTH_TOP, far - gateR, southH, gx + gw, southY, X1 - c - (gx + gw), southH * K);
    fill(gateL, SOUTH_TOP, gateR - gateL, southH, gx, southY, gw, southH * K);
    // 모서리 탑
    fill(0, 0, C, C, X0, Y0, c, c);
    fill(far, 0, C, C, X1 - c, Y0, c, c);
    fill(0, SOUTH_TOP, C, southH, X0, southY, c, southH * K);
    fill(far, SOUTH_TOP, C, southH, X1 - c, southY, c, southH * K);
};
