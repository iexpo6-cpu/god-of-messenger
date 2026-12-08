// 구역(상업·거주) 거리의 빈 풀밭 소품과 남쪽 출구 돌 문.
// 나무·가로등은 도시 캔버스와 같은 문화권 그림을 쓰고, 벤치·화단·생울타리·문기둥은 캔버스 도형으로 그린다.

export type StreetDecorKind = 'tree' | 'lamp' | 'bench' | 'flowerbed';

export interface StreetDecor {
    kind: StreetDecorKind;
    tx: number;
    ty: number;
    w: number; // 가로 칸 수
}

/** 거리(24x14) 소품 배치. 건물(3~5행)·도로(6~8행)·광장 길(10~13열)·NPC 자리를 피한다 */
export function getStreetDecor(hasBackAlley: boolean): StreetDecor[] {
    const list: StreetDecor[] = [
        // 아래쪽 잔디밭
        { kind: 'tree', tx: 2, ty: 10, w: 1 },
        { kind: 'tree', tx: 6, ty: 12, w: 1 },
        { kind: 'tree', tx: 17, ty: 12, w: 1 },
        { kind: 'tree', tx: 21, ty: 10, w: 1 },
        { kind: 'lamp', tx: 9, ty: 9, w: 1 },
        { kind: 'lamp', tx: 14, ty: 9, w: 1 },
        { kind: 'bench', tx: 4, ty: 10, w: 2 },
        { kind: 'bench', tx: 18, ty: 10, w: 2 },
        { kind: 'flowerbed', tx: 7, ty: 11, w: 2 },
        { kind: 'flowerbed', tx: 15, ty: 11, w: 2 },
        // 위쪽 성벽 아래 (건물 사이 틈)
        { kind: 'tree', tx: 1, ty: 2, w: 1 },
        { kind: 'tree', tx: 12, ty: 2, w: 1 },
        { kind: 'tree', tx: 17, ty: 2, w: 1 },
        { kind: 'tree', tx: 22, ty: 2, w: 1 },
        // 거리 쪽 가로등 (건물 사이)
        { kind: 'lamp', tx: 6, ty: 5, w: 1 },
        { kind: 'lamp', tx: 12, ty: 5, w: 1 },
        { kind: 'lamp', tx: 17, ty: 5, w: 1 }
    ];
    // 골목 입구가 없는 상업지구는 6열 위쪽도 비어 있어서 나무 하나 더
    if (!hasBackAlley) list.push({ kind: 'tree', tx: 6, ty: 2, w: 1 });
    return list;
}

export function addStreetDecorSolids(set: Set<string>, decor: StreetDecor[]) {
    decor.forEach(d => {
        for (let i = 0; i < d.w; i++) set.add(`${d.tx + i},${d.ty}`);
    });
}

const usable = (img?: HTMLImageElement | null): img is HTMLImageElement => !!img && img.complete && img.naturalWidth > 0;

/** 소품의 발 밑 y (배우와 앞뒤 정렬용) */
export const decorBaseY = (d: StreetDecor, ts: number) => (d.ty + 1) * ts - 4;

export function drawStreetDecor(
    ctx: CanvasRenderingContext2D,
    d: StreetDecor,
    ts: number,
    now: number,
    isNight: boolean,
    treeImg?: HTMLImageElement | null,
    lampImg?: HTMLImageElement | null
) {
    const x = d.tx * ts;
    const y = d.ty * ts;
    const cx = x + (d.w * ts) / 2;
    const by = y + ts;
    if (d.kind === 'tree') {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(cx, by - 5, 15, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        if (usable(treeImg)) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(treeImg, cx - 28, by - 58, 56, 56);
        } else {
            ctx.fillStyle = '#5b3a24';
            ctx.fillRect(cx - 5, by - 22, 10, 18);
            ctx.fillStyle = '#2f6b2a';
            ctx.beginPath();
            ctx.arc(cx, by - 32, 17, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#3f8a36';
            ctx.beginPath();
            ctx.arc(cx - 5, by - 37, 9, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (d.kind === 'lamp') {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.ellipse(cx, by - 4, 8, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        if (usable(lampImg)) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(lampImg, cx - 16, by - 46, 32, 44);
        } else {
            ctx.fillStyle = '#1f2937';
            ctx.fillRect(cx - 2, by - 34, 4, 31);
            ctx.fillRect(cx - 5, by - 5, 10, 3);
            ctx.fillStyle = isNight ? '#fde68a' : '#e2e8f0';
            ctx.fillRect(cx - 5, by - 42, 10, 9);
            ctx.fillStyle = '#111827';
            ctx.fillRect(cx - 6, by - 44, 12, 3);
        }
        if (isNight) {
            const f = 0.85 + 0.15 * Math.sin(now * 0.004 + d.tx);
            const g = ctx.createRadialGradient(cx, by - 38, 2, cx, by - 38, 46);
            g.addColorStop(0, `rgba(253, 224, 71, ${0.35 * f})`);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, by - 38, 46, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (d.kind === 'bench') {
        const w = d.w * ts - 12;
        const bx = x + 6;
        const sy = y + ts * 0.45;
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(bx + 2, sy + 16, w, 5);
        // 다리
        ctx.fillStyle = '#374151';
        ctx.fillRect(bx + 4, sy + 8, 4, 10);
        ctx.fillRect(bx + w - 8, sy + 8, 4, 10);
        // 등받이
        ctx.fillStyle = '#6b4a2f';
        ctx.fillRect(bx, sy - 10, w, 4);
        ctx.fillRect(bx, sy - 4, w, 4);
        ctx.fillStyle = '#374151';
        ctx.fillRect(bx + 4, sy - 12, 3, 14);
        ctx.fillRect(bx + w - 7, sy - 12, 3, 14);
        // 앉는 판
        ctx.fillStyle = '#8b5e3c';
        ctx.fillRect(bx, sy + 2, w, 7);
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.fillRect(bx, sy + 2, w, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(bx, sy + 5, w, 1);
    } else if (d.kind === 'flowerbed') {
        const w = d.w * ts - 6;
        const fx = x + 3;
        const fy = y + 8;
        const h = ts - 12;
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(fx + 2, fy + h, w, 4);
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(fx, fy, w, h);
        ctx.fillStyle = '#6b7280';
        ctx.fillRect(fx, fy + h - 3, w, 3);
        ctx.fillStyle = '#5b3a24';
        ctx.fillRect(fx + 3, fy + 3, w - 6, h - 7);
        const colors = ['#f472b6', '#fde047', '#f87171', '#c084fc', '#fb923c'];
        for (let i = 0; i < Math.floor(w / 7); i++) {
            const px = fx + 6 + i * 7;
            const py = fy + 6 + ((i * 5) % 3) * 5;
            ctx.fillStyle = '#4d7c0f';
            ctx.fillRect(px, py + 2, 2, 4);
            ctx.fillStyle = colors[(i + d.tx) % colors.length];
            ctx.fillRect(px - 1, py, 4, 3);
        }
    }
}

/** 성벽 바로 아래 생울타리 (skipFrom~skipTo 열은 건너뜀) */
export function drawStreetHedge(ctx: CanvasRenderingContext2D, ts: number, cols: number, skip?: [number, number]) {
    for (let c = 1; c < cols - 1; c++) {
        if (skip && c >= skip[0] && c <= skip[1]) continue;
        const x = c * ts;
        const y = ts;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, y + 14, ts, 4);
        ctx.fillStyle = '#2d5a27';
        ctx.fillRect(x, y, ts, 14);
        ctx.fillStyle = '#3b7a33';
        for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.arc(x + 5 + i * 10, y + 3, 6, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x, y, ts, 2);
    }
}

/**
 * 실내 남쪽 출구: 노란 칸 대신 바깥 빛이 들어오는 문틀 (나무 문설주·인방 + 돌 문지방).
 * c0~c1 열이 출구, 바닥은 이미 깔려 있다고 본다.
 */
export function drawIndoorExit(ctx: CanvasRenderingContext2D, ts: number, rows: number, c0: number, c1: number, frame: string = '#4a3222') {
    const y = (rows - 1) * ts;
    const gx = c0 * ts;
    const gw = (c1 - c0 + 1) * ts;
    // 문밖에서 들어오는 햇빛
    const light = ctx.createLinearGradient(0, y + ts, 0, y - ts * 1.2);
    light.addColorStop(0, 'rgba(254, 243, 199, 0.32)');
    light.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = light;
    ctx.fillRect(gx, y - ts * 1.2, gw, ts * 2.2);
    // 돌 문지방
    ctx.fillStyle = '#4b4338';
    ctx.fillRect(gx, y + ts - 8, gw, 8);
    ctx.fillStyle = '#a8a092';
    ctx.fillRect(gx, y + ts - 10, gw, 2);
    // 문설주
    [gx - 6, gx + gw - 2].forEach(px => {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(px + 8, y, 4, ts);
        ctx.fillStyle = frame;
        ctx.fillRect(px, y - 6, 8, ts + 6);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(px + 1, y - 6, 2, ts + 6);
    });
}

/** 남쪽 출구: 노란 칸 대신 돌 문턱 + 양쪽 문기둥 (c0~c1 열이 출구) */
export function drawStreetGate(
    ctx: CanvasRenderingContext2D,
    ts: number,
    rows: number,
    c0: number,
    c1: number,
    roadImg: HTMLImageElement | null | undefined,
    isNight: boolean,
    now: number,
    paintFloor: boolean = true // 바닥이 이미 깔려 있으면(타일맵 등) false
) {
    const y = (rows - 1) * ts;
    if (paintFloor) {
        for (let c = c0; c <= c1; c++) {
            const x = c * ts;
            if (usable(roadImg)) ctx.drawImage(roadImg, x, y, ts, ts);
            else {
                ctx.fillStyle = '#64748b';
                ctx.fillRect(x, y, ts, ts);
            }
        }
    }
    const gx = c0 * ts;
    const gw = (c1 - c0 + 1) * ts;
    // 돌 문턱
    ctx.fillStyle = '#4b4338';
    ctx.fillRect(gx, y + ts - 8, gw, 8);
    ctx.fillStyle = '#a8a092';
    ctx.fillRect(gx, y + ts - 10, gw, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(gx, y, gw, 4);

    const pillar = (px: number) => {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(px - 12, y + ts - 4, 26, 5);
        ctx.fillStyle = '#6b6457';
        ctx.fillRect(px - 11, y - 18, 22, ts + 14);
        ctx.fillStyle = '#857d6e';
        ctx.fillRect(px - 11, y - 18, 22, 5);
        ctx.fillStyle = '#4b4338';
        ctx.fillRect(px - 11, y + ts - 8, 22, 4);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
            ctx.beginPath();
            ctx.moveTo(px - 11, y - 18 + i * 13);
            ctx.lineTo(px + 11, y - 18 + i * 13);
            ctx.stroke();
        }
        // 기둥 위 등
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(px - 6, y - 30, 12, 12);
        const f = 0.8 + 0.2 * Math.sin(now * 0.005 + px);
        ctx.fillStyle = isNight ? `rgba(253, 224, 71, ${f})` : '#fef3c7';
        ctx.fillRect(px - 4, y - 28, 8, 8);
        if (isNight) {
            const g = ctx.createRadialGradient(px, y - 24, 2, px, y - 24, 40);
            g.addColorStop(0, `rgba(253, 224, 71, ${0.3 * f})`);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(px, y - 24, 40, 0, Math.PI * 2);
            ctx.fill();
        }
    };
    pillar(gx - 2);
    pillar(gx + gw + 2);
}
