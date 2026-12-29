// 거주지구 '어두운 뒷골목' 전용 캔버스 그리기.
// 거리에서는 건물 대신 두 건물 사이로 난 좁은 골목 입구를,
// 안으로 들어가면 방이 아닌 좁고 구부러진 골목(막다른 곳에 정보상, 오른쪽 샛길 끝에 심야 암시장)을 그린다.
// 새 이미지 없이 기존 자갈/돌벽 타일 + 캔버스 도형만 쓴다.

/** 골목 안 걸을 수 있는 칸 (18x12 실내 격자 기준) */
export function isBackAlleyFloor(c: number, r: number): boolean {
    return (
        (c >= 7 && c <= 10 && r >= 2 && r <= 11) || // 큰 골목 (남쪽 끝이 거리로 나가는 길)
        (c >= 2 && c <= 6 && r >= 6 && r <= 8) || // 왼쪽 샛길 (막다른 곳)
        (c >= 11 && c <= 15 && r >= 3 && r <= 5) // 오른쪽 샛길 (암시장 문)
    );
}

const hash = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
};

const usable = (img?: HTMLImageElement | null): img is HTMLImageElement => !!img && img.complete && img.naturalWidth > 0;

const DARK_BRICKS = { mortar: '#2b2630', a: '#3a2f35', b: '#342b31', c: '#2f282e' };
const WARM_BRICKS = { mortar: '#3a2721', a: '#7a4e3c', b: '#6b4334', c: '#5c3a2e' };

function drawBricks(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    seed: number,
    pal: typeof DARK_BRICKS = DARK_BRICKS
) {
    ctx.fillStyle = pal.mortar;
    ctx.fillRect(x, y, w, h);
    const bh = 7;
    for (let row = 0; row * bh < h; row++) {
        const off = row % 2 === 0 ? 0 : 7;
        for (let bx = -off; bx < w; bx += 14) {
            const v = hash(seed + row, bx);
            ctx.fillStyle = v > 0.7 ? pal.a : v > 0.35 ? pal.b : pal.c;
            const sx = Math.max(x, x + bx + 1);
            const ex = Math.min(x + w, x + bx + 13);
            if (ex > sx) ctx.fillRect(sx, y + row * bh + 1, ex - sx, Math.min(bh - 1, h - row * bh - 1));
        }
    }
}

function drawRoof(ctx: CanvasRenderingContext2D, x: number, y: number, ts: number, c: number, r: number) {
    const block = Math.floor(c / 4) * 7 + Math.floor(r / 3);
    const v = hash(block, 3);
    ctx.fillStyle = v > 0.66 ? '#1c1f2a' : v > 0.33 ? '#191c26' : '#1f1d25';
    ctx.fillRect(x, y, ts, ts);
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let i = 6; i < ts; i += 8) {
        ctx.beginPath();
        ctx.moveTo(x, y + i);
        ctx.lineTo(x + ts, y + i);
        ctx.stroke();
    }
    // 지붕 위 잡동사니 (굴뚝·환기구)
    const d = hash(c, r);
    if (d > 0.9) {
        ctx.fillStyle = '#2a2d38';
        ctx.fillRect(x + 12, y + 10, 14, 16);
        ctx.fillStyle = '#111318';
        ctx.fillRect(x + 14, y + 12, 10, 4);
    } else if (d > 0.82) {
        ctx.fillStyle = '#262a33';
        ctx.fillRect(x + 8, y + 14, 22, 10);
        ctx.strokeStyle = '#3b404c';
        ctx.strokeRect(x + 8.5, y + 14.5, 21, 9);
    }
}

/** 바닥·벽·지붕 (배우보다 먼저) */
export function drawBackAlleyGround(
    ctx: CanvasRenderingContext2D,
    ts: number,
    cols: number,
    rows: number,
    cobbleImg?: HTMLImageElement | null,
    stoneWallImg?: HTMLImageElement | null
) {
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const x = c * ts;
            const y = r * ts;
            if (isBackAlleyFloor(c, r)) {
                if (usable(cobbleImg)) ctx.drawImage(cobbleImg, x, y, ts, ts);
                else {
                    ctx.fillStyle = (r + c) % 2 === 0 ? '#2a2c35' : '#26282f';
                    ctx.fillRect(x, y, ts, ts);
                }
                ctx.fillStyle = 'rgba(6, 8, 18, 0.42)';
                ctx.fillRect(x, y, ts, ts);
                continue;
            }
            const faceBelow = isBackAlleyFloor(c, r + 1);
            if (faceBelow) {
                // 골목 쪽으로 보이는 건물 벽면
                if (usable(stoneWallImg)) {
                    ctx.drawImage(stoneWallImg, x, y, ts, ts);
                    ctx.fillStyle = 'rgba(30, 20, 30, 0.45)';
                    ctx.fillRect(x, y, ts, ts);
                } else drawBricks(ctx, x, y, ts, ts, c * 13 + r);
                ctx.fillStyle = '#3d4250';
                ctx.fillRect(x, y, ts, 3);
                const g = ctx.createLinearGradient(0, y + ts - 10, 0, y + ts);
                g.addColorStop(0, 'rgba(0,0,0,0)');
                g.addColorStop(1, 'rgba(0,0,0,0.45)');
                ctx.fillStyle = g;
                ctx.fillRect(x, y + ts - 10, ts, 10);
            } else {
                drawRoof(ctx, x, y, ts, c, r);
            }
        }
    }

    // 골목 가장자리: 지붕 끝 테두리 + 바닥에 지는 그림자
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (!isBackAlleyFloor(c, r)) continue;
            const x = c * ts;
            const y = r * ts;
            if (!isBackAlleyFloor(c - 1, r) && c > 0) {
                const g = ctx.createLinearGradient(x, 0, x + 14, 0);
                g.addColorStop(0, 'rgba(0,0,0,0.55)');
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.fillRect(x, y, 14, ts);
                ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
                ctx.fillRect(x - 2, y, 2, ts);
            }
            if (!isBackAlleyFloor(c + 1, r) && c < cols - 1) {
                const g = ctx.createLinearGradient(x + ts - 8, 0, x + ts, 0);
                g.addColorStop(0, 'rgba(0,0,0,0)');
                g.addColorStop(1, 'rgba(0,0,0,0.4)');
                ctx.fillStyle = g;
                ctx.fillRect(x + ts - 8, y, 8, ts);
                ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
                ctx.fillRect(x + ts, y, 2, ts);
            }
            if (!isBackAlleyFloor(c, r - 1)) {
                const g = ctx.createLinearGradient(0, y, 0, y + 12);
                g.addColorStop(0, 'rgba(0,0,0,0.5)');
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.fillRect(x, y, ts, 12);
            }
        }
    }
}

function drawWindow(ctx: CanvasRenderingContext2D, x: number, y: number, lit: boolean, now: number, seed: number) {
    ctx.fillStyle = '#121218';
    ctx.fillRect(x - 1, y - 1, 12, 14);
    if (lit) {
        const f = 0.75 + 0.25 * Math.sin(now * 0.004 + seed) * Math.sin(now * 0.0017 + seed * 2);
        ctx.fillStyle = `rgba(251, 191, 36, ${0.55 * f})`;
    } else ctx.fillStyle = '#1c2230';
    ctx.fillRect(x, y, 10, 12);
    ctx.fillStyle = '#121218';
    ctx.fillRect(x + 4.5, y, 1, 12);
    ctx.fillRect(x, y + 5.5, 10, 1);
}

function drawPoster(ctx: CanvasRenderingContext2D, x: number, y: number, tilt: number, red: boolean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.fillStyle = '#d6c7a1';
    ctx.fillRect(-7, -9, 14, 18);
    ctx.fillStyle = 'rgba(60, 40, 20, 0.55)';
    ctx.fillRect(-5, -6, 10, 7);
    ctx.fillRect(-5, 3, 10, 1.5);
    ctx.fillRect(-5, 6, 7, 1.5);
    if (red) {
        ctx.strokeStyle = '#b91c1c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-6, -8);
        ctx.lineTo(6, 8);
        ctx.moveTo(6, -8);
        ctx.lineTo(-6, 8);
        ctx.stroke();
    }
    ctx.restore();
}

function drawCrate(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x + 2, y + s - 2, s, 5);
    ctx.fillStyle = '#5b4030';
    ctx.fillRect(x, y, s, s);
    ctx.strokeStyle = '#3a281d';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, s - 2, s - 2);
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 2);
    ctx.lineTo(x + s - 2, y + s - 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 1, y + 1, s - 2, 3);
}

function drawBarrel(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3324';
    ctx.fillRect(x - 9, y - 10, 18, 22);
    ctx.fillStyle = '#2a2d33';
    ctx.fillRect(x - 9, y - 6, 18, 2);
    ctx.fillRect(x - 9, y + 6, 18, 2);
    ctx.fillStyle = '#5e4330';
    ctx.beginPath();
    ctx.ellipse(x, y - 10, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
}

function drawTrash(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 7, 13, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.ellipse(x - 4, y, 8, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 5, y + 2, 7, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x - 6, y - 4, 3, 2);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(x + 9, y + 5, 4, 2);
}

function drawPuddle(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, now: number) {
    ctx.fillStyle = 'rgba(30, 41, 70, 0.65)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    const s = 0.5 + 0.5 * Math.sin(now * 0.002 + x);
    ctx.strokeStyle = `rgba(148, 163, 184, ${0.18 + 0.15 * s})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.2, y - ry * 0.2, rx * 0.5, ry * 0.35, 0, Math.PI, Math.PI * 1.9);
    ctx.stroke();
}

/** 바닥에 놓인 소품 (배우보다 먼저) */
export function drawBackAlleyProps(
    ctx: CanvasRenderingContext2D,
    ts: number,
    now: number,
    nightMarketOpen: boolean,
    cratesImg?: HTMLImageElement | null
) {
    // 큰 골목 가운데 배수로 + 철 격자
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(9 * ts - 3, 2.6 * ts, 6, 8.4 * ts);
    [4, 7, 10].forEach(ty => {
        const gx = 9 * ts - 9;
        const gy = ty * ts;
        ctx.fillStyle = '#1a1d24';
        ctx.fillRect(gx, gy, 18, 12);
        ctx.strokeStyle = '#4b5563';
        ctx.lineWidth = 1;
        ctx.strokeRect(gx + 0.5, gy + 0.5, 17, 11);
        for (let i = 3; i < 18; i += 4) {
            ctx.beginPath();
            ctx.moveTo(gx + i, gy + 1);
            ctx.lineTo(gx + i, gy + 11);
            ctx.stroke();
        }
    });

    drawPuddle(ctx, 8.0 * ts, 6.6 * ts, 15, 6, now);
    drawPuddle(ctx, 10.1 * ts, 9.4 * ts, 12, 5, now);
    drawPuddle(ctx, 4.2 * ts, 7.7 * ts, 13, 5, now);
    drawPuddle(ctx, 13.0 * ts, 4.7 * ts, 10, 4, now);

    // 막다른 벽(정보상 뒤): 수배 전단·낙서·창문
    drawPoster(ctx, 7.4 * ts, 1.45 * ts, -0.08, true);
    drawPoster(ctx, 7.9 * ts, 1.55 * ts, 0.1, false);
    drawPoster(ctx, 10.5 * ts, 1.45 * ts, 0.06, true);
    ctx.save();
    ctx.font = 'bold 13px serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(220, 38, 38, 0.55)';
    ctx.fillText('👁', 9.3 * ts, 1.62 * ts);
    ctx.restore();
    drawWindow(ctx, 2.6 * ts, 5.25 * ts, true, now, 1);
    drawWindow(ctx, 5.6 * ts, 5.25 * ts, false, now, 2);
    drawWindow(ctx, 11.6 * ts, 2.25 * ts, true, now, 3);

    // 왼쪽 샛길 뒷문 + 작은 등
    ctx.fillStyle = '#2b1d14';
    ctx.fillRect(4.1 * ts, 5.15 * ts, 18, ts * 0.85);
    ctx.strokeStyle = '#151009';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(4.1 * ts, 5.15 * ts, 18, ts * 0.85);
    ctx.fillStyle = '#a3a3a3';
    ctx.fillRect(4.1 * ts + 13, 5.55 * ts, 2, 3);

    // 오른쪽 샛길 끝: 암시장 문 (열리면 보라 휘장, 닫히면 셔터)
    const doorX = 14.15 * ts;
    const doorY = 2.15 * ts;
    if (nightMarketOpen) {
        const pulse = 0.6 + 0.4 * Math.sin(now * 0.005);
        ctx.fillStyle = '#2e1065';
        ctx.fillRect(doorX, doorY, ts * 1.1, ts * 0.85);
        ctx.fillStyle = `rgba(168, 85, 247, ${0.55 * pulse})`;
        for (let i = 0; i < 4; i++) ctx.fillRect(doorX + 3 + i * 11, doorY + 2, 6, ts * 0.85 - 2);
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(doorX, doorY, ts * 1.1, ts * 0.85);
    } else {
        ctx.fillStyle = '#374151';
        ctx.fillRect(doorX, doorY, ts * 1.1, ts * 0.85);
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 1;
        for (let i = 4; i < ts * 0.85; i += 4) {
            ctx.beginPath();
            ctx.moveTo(doorX, doorY + i);
            ctx.lineTo(doorX + ts * 1.1, doorY + i);
            ctx.stroke();
        }
        ctx.fillStyle = '#b45309';
        ctx.fillRect(doorX + ts * 0.5, doorY + ts * 0.62, 5, 6);
    }

    // 정보상 옆 작은 탁자와 촛불
    const tx = 9.9 * ts;
    const ty = 2.55 * ts;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(tx - 12, ty + 10, 26, 5);
    ctx.fillStyle = '#4a3324';
    ctx.fillRect(tx - 12, ty - 2, 24, 12);
    ctx.fillStyle = '#5e4330';
    ctx.fillRect(tx - 12, ty - 4, 24, 4);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(tx + 3, ty - 11, 3, 7);
    const fl = 0.8 + 0.2 * Math.sin(now * 0.02);
    ctx.fillStyle = `rgba(253, 186, 116, ${fl})`;
    ctx.beginPath();
    ctx.ellipse(tx + 4.5, ty - 13, 2, 3.2 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
    // 탁자 위 카드
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(tx - 9, ty - 3, 5, 3);
    ctx.fillRect(tx - 3, ty - 3, 5, 3);

    // 상자·통·쓰레기
    if (usable(cratesImg)) {
        const s = Math.min((ts * 1.7) / cratesImg.naturalWidth, (ts * 1.5) / cratesImg.naturalHeight);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(cratesImg, 2.05 * ts, 6.0 * ts, cratesImg.naturalWidth * s, cratesImg.naturalHeight * s);
    } else {
        drawCrate(ctx, 2.1 * ts, 6.1 * ts, 22);
        drawCrate(ctx, 2.1 * ts + 22, 6.25 * ts, 18);
        drawCrate(ctx, 2.2 * ts + 4, 6.1 * ts - 16, 16);
    }
    drawCrate(ctx, 7.05 * ts, 2.15 * ts, 20);
    drawCrate(ctx, 7.05 * ts + 4, 2.15 * ts - 14, 15);
    drawBarrel(ctx, 10.7 * ts, 6.2 * ts);
    drawBarrel(ctx, 15.6 * ts, 5.4 * ts);
    drawTrash(ctx, 7.35 * ts, 9.2 * ts);
    drawTrash(ctx, 10.65 * ts, 10.4 * ts);
    drawCrate(ctx, 6.1 * ts, 8.35 * ts, 16);
}

/** 등·빨래 그림 (scripts/blend_city/cut_alley.py 가 시트에서 잘라 만든다) */
const props = new Map<string, HTMLImageElement>();
const prop = (name: string): HTMLImageElement | null => {
    let img = props.get(name);
    if (!img) {
        img = new Image();
        img.src = `${(import.meta as any).env?.BASE_URL || './'}assets/visuals/alley/${name}.webp`;
        props.set(name, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
};

/** 벨트 시점은 바닥이 눌려 있으므로, (x, y) 를 기준으로 세워서 그린다 */
const upright = (ctx: CanvasRenderingContext2D, x: number, y: number, flat: number, draw: () => void) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 1 / flat);
    ctx.imageSmoothingEnabled = true;
    draw();
    ctx.restore();
};

function drawLantern(ctx: CanvasRenderingContext2D, x: number, y: number, now: number, seed: number, flat = 1) {
    const img = prop('lantern');
    if (!img) return;
    const h = 30;
    const w = (h * img.naturalWidth) / img.naturalHeight;
    upright(ctx, x, y - 8, flat, () => {
        ctx.rotate(Math.sin(now * 0.0016 + seed) * 0.07);
        ctx.drawImage(img, -w / 2, -4, w, h);
    });
}

function drawLaundryLine(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, now: number, seed: number, flat = 1) {
    const sag = 10;
    ctx.strokeStyle = 'rgba(148, 130, 110, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.quadraticCurveTo((x1 + x2) / 2, y + sag * 2, x2, y);
    ctx.stroke();
    const n = Math.floor((x2 - x1) / 28);
    for (let i = 1; i < n; i++) {
        const t = i / n;
        const img = prop(`cloth${(i + seed) % 6}`);
        if (!img) continue;
        const s = Math.min(22 / img.naturalWidth, 22 / img.naturalHeight);
        upright(ctx, x1 + (x2 - x1) * t, y + sag * 4 * t * (1 - t), flat, () => {
            ctx.rotate(Math.sin(now * 0.002 + i + seed) * 0.05);
            ctx.drawImage(img, (-img.naturalWidth * s) / 2, -2, img.naturalWidth * s, img.naturalHeight * s);
        });
    }
}

/** 머리 위(빨래줄·등) + 골목의 어둠. 배우를 그린 뒤 호출 */
export function drawBackAlleyOverhead(
    ctx: CanvasRenderingContext2D,
    ts: number,
    mapW: number,
    mapH: number,
    now: number,
    playerX: number,
    playerY: number,
    flat = 1
) {
    drawLaundryLine(ctx, 7 * ts, 11 * ts, 4.3 * ts, now, 0, flat);
    drawLaundryLine(ctx, 7 * ts, 11 * ts, 7.3 * ts, now, 3, flat);
    drawLaundryLine(ctx, 2 * ts, 6 * ts, 5.2 * ts, now, 1, flat);

    const lanterns: Array<[number, number]> = [
        [7.2 * ts, 3.6 * ts],
        [10.8 * ts, 7.0 * ts],
        [3.0 * ts, 6.2 * ts],
        [13.4 * ts, 3.2 * ts]
    ];
    lanterns.forEach(([lx, ly], i) => drawLantern(ctx, lx, ly - 14, now, i, flat));

    // 골목 전체를 어둡게, 플레이어 주변만 조금 밝게
    const g = ctx.createRadialGradient(playerX, playerY - 6, 40, playerX, playerY - 6, 300);
    g.addColorStop(0, 'rgba(3, 5, 14, 0)');
    g.addColorStop(1, 'rgba(3, 5, 14, 0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, -mapH, mapW, mapH * 2); // 벨트 시점은 지도 위 하늘까지 덮는다

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    lanterns.forEach(([lx, ly], i) => {
        const f = 0.85 + 0.15 * Math.sin(now * 0.006 + i * 2);
        const lg = ctx.createRadialGradient(lx, ly + 8, 2, lx, ly + 8, 70);
        lg.addColorStop(0, `rgba(239, 68, 68, ${0.32 * f})`);
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly + 8, 70, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.restore();

    // 배수 격자에서 피어오르는 김
    ctx.save();
    for (let i = 0; i < 6; i++) {
        const t = ((now * 0.00025 + i / 6) % 1);
        const sx = 9 * ts + Math.sin(now * 0.001 + i * 1.3) * 8;
        const sy = 7.2 * ts - t * 50;
        ctx.fillStyle = `rgba(203, 213, 225, ${0.12 * (1 - t)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 6 + t * 12, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

/**
 * 거리에서 보이는 골목 입구 (건물 대신). bx..bx+bw, by..by+bh 칸을 차지.
 * 바깥 성벽에 붙여 그리며, 골목은 성벽(mouthTop부터)을 뚫고 안쪽으로 이어진다.
 */
export function drawBackAlleyStreetMouth(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    bw: number,
    bh: number,
    ts: number,
    now: number,
    mouthTop: number = by - 14
) {
    const mx = bx + bw / 2;
    const half = ts * 0.75;
    const top = Math.min(by - 14, mouthTop);
    const roofTop = by - 6; // 건물 지붕은 성벽 바로 아래에 붙인다
    const bottom = by + bh;
    const faceTop = bottom - ts * 1.7;

    // 골목 안쪽 (깊어질수록 어둡게)
    const deep = ctx.createLinearGradient(0, top, 0, bottom);
    deep.addColorStop(0, '#020308');
    deep.addColorStop(0.55, '#0b0d14');
    deep.addColorStop(1, '#22242c');
    ctx.fillStyle = deep;
    ctx.fillRect(mx - half, top, half * 2, bottom - top);
    // 자갈 몇 개
    ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
    for (let i = 0; i < 9; i++) {
        const sx = mx - half + 6 + hash(i, 1) * (half * 2 - 12);
        const sy = faceTop + ts * 0.5 + hash(i, 2) * (bottom - faceTop - ts * 0.6);
        ctx.fillRect(sx, sy, 5, 3);
    }
    // 저 안쪽에 흔들리는 붉은 불빛
    const fl = 0.7 + 0.3 * Math.sin(now * 0.005);
    const ly = faceTop - ts * 0.9;
    const rg = ctx.createRadialGradient(mx + 6, ly, 1, mx + 6, ly, 30);
    rg.addColorStop(0, `rgba(239, 68, 68, ${0.55 * fl})`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(mx - half, ly - 30, half * 2, 60);
    ctx.fillStyle = `rgba(248, 113, 113, ${0.9 * fl})`;
    ctx.beginPath();
    ctx.arc(mx + 6, ly, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // 성벽을 뚫고 지나가는 자리: 양옆 성벽 단면
    if (mouthTop < by - 14) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.fillRect(mx - half - 2, mouthTop, 2, ts);
        ctx.fillRect(mx + half, mouthTop, 2, ts);
    }

    // 양옆 건물 (지붕 + 거리 쪽 벽면)
    const drawBlock = (x1: number, x2: number, seed: number, side: 'l' | 'r') => {
        const w = x2 - x1;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(x1 + 3, bottom - 2, w, 6);
        // 기와 지붕 (줄마다 반 칸씩 엇갈린 기와)
        ctx.fillStyle = '#2f3547';
        ctx.fillRect(x1, roofTop, w, faceTop - roofTop);
        for (let y = roofTop, row = 0; y < faceTop - 4; y += 6, row++) {
            for (let tx = x1 + (row % 2 ? 0 : -5); tx < x2; tx += 10) {
                const sx = Math.max(x1, tx);
                const ex = Math.min(x2, tx + 9);
                if (ex <= sx) continue;
                ctx.fillStyle = hash(seed + row, tx) > 0.5 ? '#454e66' : '#3c4459';
                ctx.fillRect(sx, y, ex - sx, 5);
                ctx.fillStyle = 'rgba(255,255,255,0.08)';
                ctx.fillRect(sx, y, ex - sx, 1);
            }
        }
        // 처마
        ctx.fillStyle = '#1e2230';
        ctx.fillRect(x1 - 2, faceTop - 5, w + 4, 5);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.fillRect(x1 - 2, faceTop - 5, w + 4, 1);
        drawBricks(ctx, x1, faceTop, w, bottom - faceTop, seed, WARM_BRICKS);
        // 아래쪽 이끼·때
        const grime = ctx.createLinearGradient(0, bottom - 14, 0, bottom);
        grime.addColorStop(0, 'rgba(20, 30, 20, 0)');
        grime.addColorStop(1, 'rgba(20, 30, 20, 0.45)');
        ctx.fillStyle = grime;
        ctx.fillRect(x1, bottom - 14, w, 14);
        // 골목 쪽 모서리 그림자
        const ex = side === 'l' ? x2 - 10 : x1;
        const eg = ctx.createLinearGradient(ex, 0, ex + 10, 0);
        eg.addColorStop(0, side === 'l' ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.55)');
        eg.addColorStop(1, side === 'l' ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0)');
        ctx.fillStyle = eg;
        ctx.fillRect(ex, faceTop, 10, bottom - faceTop);
        // 판자 댄 창문 하나
        const wx = x1 + w / 2 - 8;
        const wy = faceTop + 10;
        ctx.fillStyle = '#121218';
        ctx.fillRect(wx, wy, 16, 18);
        ctx.fillStyle = '#5b4030';
        ctx.save();
        ctx.translate(wx + 8, wy + 9);
        ctx.rotate(side === 'l' ? 0.35 : -0.35);
        ctx.fillRect(-11, -2, 22, 4);
        ctx.restore();
    };
    drawBlock(bx - 4, mx - half, 11, 'l');
    drawBlock(mx + half, bx + bw + 4, 23, 'r');

    // 입구를 가로지르는 빨래줄과 홍등
    drawLaundryLine(ctx, mx - half - 2, mx + half + 2, faceTop - ts * 0.2, now, 2);
    drawLantern(ctx, mx - half + 6, faceTop + ts * 0.05, now, 5);

    // 입구 앞 상자·쓰레기·물웅덩이
    drawCrate(ctx, mx - half - 26, bottom - 18, 18);
    drawCrate(ctx, mx - half - 20, bottom - 32, 14);
    drawTrash(ctx, mx + half + 14, bottom - 4);
    drawPuddle(ctx, mx - 4, bottom + 8, 14, 5, now);

    // 벽에 붙은 수배 전단
    drawPoster(ctx, mx + half + 12, faceTop + 14, 0.08, true);
}
