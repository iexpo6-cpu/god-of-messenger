/**
 * 캔버스 실내 바닥에 까는 카펫(러그). 반투명 색 사각형 대신 테두리·금색 선·무늬가 있는 불투명 카펫을 그린다.
 * 여러 사각형을 한 번에 넘기면 겹치는 부분이 한 장처럼 이어진다(십자 복도 등).
 */
export interface RugRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface RugPalette {
    border: string; // 바깥 테두리 (짙은 색)
    trim: string; // 테두리 안쪽 장식선 (보통 금색)
    body: string; // 카펫 바탕
    pattern: string; // 바탕 위 마름모 무늬
}

export const RUG_PALETTES = {
    crimson: { border: '#3f0d12', trim: '#d4a017', body: '#8b1e2b', pattern: 'rgba(240, 190, 90, 0.22)' },
    navy: { border: '#0b1530', trim: '#c9a227', body: '#1e3a6e', pattern: 'rgba(200, 220, 255, 0.16)' },
    royal: { border: '#2a0a3d', trim: '#e0b84a', body: '#5b1f7a', pattern: 'rgba(255, 220, 140, 0.18)' }
} satisfies Record<string, RugPalette>;

export const drawRugUnion = (ctx: CanvasRenderingContext2D, rects: RugRect[], palette: RugPalette, tile = 40): void => {
    const fillAll = (inset: number, color: string) => {
        ctx.fillStyle = color;
        rects.forEach(r => ctx.fillRect(r.x + inset, r.y + inset, r.w - inset * 2, r.h - inset * 2));
    };
    ctx.save();
    // 바닥에 살짝 그림자
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    rects.forEach(r => ctx.fillRect(r.x + 2, r.y + 3, r.w, r.h));
    fillAll(0, palette.border);
    fillAll(4, palette.trim);
    fillAll(6, palette.border);
    fillAll(8, palette.body);

    // 마름모 무늬 (카펫 안쪽에만)
    ctx.beginPath();
    rects.forEach(r => ctx.rect(r.x + 8, r.y + 8, r.w - 16, r.h - 16));
    ctx.clip();
    ctx.fillStyle = palette.pattern;
    const minX = Math.min(...rects.map(r => r.x));
    const minY = Math.min(...rects.map(r => r.y));
    const maxX = Math.max(...rects.map(r => r.x + r.w));
    const maxY = Math.max(...rects.map(r => r.y + r.h));
    const step = tile * 0.75;
    const s = tile * 0.14;
    for (let y = minY + step / 2; y < maxY; y += step) {
        for (let x = minX + step / 2; x < maxX; x += step) {
            ctx.beginPath();
            ctx.moveTo(x, y - s);
            ctx.lineTo(x + s, y);
            ctx.lineTo(x, y + s);
            ctx.lineTo(x - s, y);
            ctx.closePath();
            ctx.fill();
        }
    }
    ctx.restore();
};
