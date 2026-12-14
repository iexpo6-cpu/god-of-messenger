/**
 * 사용자가 올린 동작 그림(가로 4칸, 또는 4칸×2줄)을 전투에서 쓰는 띠로 바꾼다.
 * 배경(왼쪽 위 색)을 지우고, 걷기 그림에 키·발 위치·머리 위치를 맞춘다.
 * 결과: 줄마다 384×192 칸 4개짜리 띠 하나
 */
export interface CustomPose { attack?: string; hurt?: string }

export const POSE_CELL_W = 384;
export const POSE_CELL_H = 192;

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('그림을 읽지 못했습니다.'));
    img.src = src;
});

const makeCanvas = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
};

/** 배경색과 가까운 점을 투명하게 */
const removeBackground = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const data = ctx.getImageData(0, 0, w, h);
    const d = data.data;
    if (d[3] < 16) return; // 이미 투명한 그림
    const [kr, kg, kb] = [d[0], d[1], d[2]];
    const magenta = kr > 200 && kb > 200 && kg < 80;
    for (let i = 0; i < d.length; i += 4) {
        const dist = Math.hypot(d[i] - kr, d[i + 1] - kg, d[i + 2] - kb);
        // 마젠타 배경은 가장자리에 남는 분홍빛까지 지운다
        const pink = magenta ? Math.min(d[i], d[i + 2]) - d[i + 1] : 0;
        if (dist <= 90 || pink > 150) d[i + 3] = 0;
    }
    ctx.putImageData(data, 0, 0);
};

interface Box { x: number; y: number; w: number; h: number }

/** 불투명한 점을 감싸는 상자. 위에서부터 part 비율만 볼 수도 있다 */
const solidBox = (ctx: CanvasRenderingContext2D, area: Box): Box | null => {
    const d = ctx.getImageData(area.x, area.y, area.w, area.h).data;
    let x0 = area.w, y0 = area.h, x1 = -1, y1 = -1;
    for (let y = 0; y < area.h; y++) {
        for (let x = 0; x < area.w; x++) {
            if (d[(y * area.w + x) * 4 + 3] <= 128) continue;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
        }
    }
    return x1 < 0 ? null : { x: area.x + x0, y: area.y + y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
};

const headCenter = (ctx: CanvasRenderingContext2D, box: Box) => {
    const head = solidBox(ctx, { ...box, h: Math.max(1, Math.round(box.h / 3)) })!;
    return head.x + head.w / 2;
};

export const convertPoseSheet = async (sourceUrl: string, rows: 1 | 2, walkSheet: HTMLImageElement): Promise<string[]> => {
    const img = await loadImage(sourceUrl);
    const shrink = Math.min(1, 1600 / img.width);
    const src = makeCanvas(Math.round(img.width * shrink), Math.round(img.height * shrink));
    const sctx = src.getContext('2d', { willReadFrequently: true })!;
    sctx.drawImage(img, 0, 0, src.width, src.height);
    removeBackground(sctx, src.width, src.height);

    // 걷기 그림의 오른쪽 옆모습(셋째 줄 가운데 칸)이 기준
    const fw = walkSheet.naturalWidth / 3;
    const fh = walkSheet.naturalHeight / 4;
    const K = POSE_CELL_H / fh;
    const ref = makeCanvas(Math.round(fw * K), POSE_CELL_H);
    const rctx = ref.getContext('2d', { willReadFrequently: true })!;
    rctx.imageSmoothingEnabled = false;
    rctx.drawImage(walkSheet, fw, fh * 2, fw, fh, 0, 0, ref.width, ref.height);
    const side = solidBox(rctx, { x: 0, y: 0, w: ref.width, h: ref.height });
    if (!side) throw new Error('지금 쓰는 스프라이트를 읽지 못했습니다.');
    const headOffset = headCenter(rctx, side) - ref.width / 2;

    const boxes: Box[] = [];
    const cw = Math.floor(src.width / 4);
    const ch = Math.floor(src.height / rows);
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 4; c++) {
            // 생성 그림 오른쪽 아래의 반짝임 표시는 잘라 낸다
            const last = r === rows - 1 && c === 3;
            const box = solidBox(sctx, { x: c * cw, y: r * ch, w: last ? Math.floor(cw * 0.84) : cw, h: ch });
            if (!box || box.h < ch * 0.2) throw new Error(`${r * 4 + c + 1}번째 칸에서 인물을 찾지 못했습니다. 배경이 한 가지 색인지, ${rows === 2 ? '4칸×2줄' : '가로 4칸'}인지 확인해 주세요.`);
            boxes.push(box);
        }
    }

    // 첫 칸(준비 자세)의 키를 걷기 그림 키에 맞춘다
    const scale = side.h / boxes[0].h;
    const strips: string[] = [];
    for (let r = 0; r < rows; r++) {
        const out = makeCanvas(POSE_CELL_W * 4, POSE_CELL_H);
        const octx = out.getContext('2d')!;
        octx.imageSmoothingQuality = 'high';
        for (let c = 0; c < 4; c++) {
            const b = boxes[r * 4 + c];
            const w = b.w * scale;
            const h = b.h * scale;
            const x = c * POSE_CELL_W + POSE_CELL_W / 2 + headOffset - (headCenter(sctx, b) - b.x) * scale;
            octx.save();
            octx.beginPath();
            octx.rect(c * POSE_CELL_W, 0, POSE_CELL_W, POSE_CELL_H);
            octx.clip();
            octx.drawImage(src, b.x, b.y, b.w, b.h, Math.round(x), Math.round(side.y + side.h - h), Math.round(w), Math.round(h));
            octx.restore();
        }
        strips.push(out.toDataURL('image/webp', 0.92));
    }
    return strips;
};

/** 그림 생성 도구에 첨부할 참고 그림: 걷기 그림을 크게 키워 마젠타 바탕에 얹는다 */
export const buildPoseReference = (walkSheet: HTMLImageElement): string => {
    const k = Math.max(1, Math.round(768 / walkSheet.naturalHeight));
    const c = makeCanvas(walkSheet.naturalWidth * k, walkSheet.naturalHeight * k);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(walkSheet, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
};

const COMMON = 'The attached image is my game character sprite sheet (chibi RPG style). Create an image of EXACTLY THE SAME character - same face, same hair color and style, same clothes and colors, same proportions and art style.';
const TAIL = 'All poses seen from the side facing RIGHT, same size, feet on the same baseline, not touching each other. The hands are empty, no weapon. Background one flat solid pure magenta (#FF00FF), no shadow, no floor, no effects, no text, no numbers, no border.';
const ATTACK = '(1) ready stance, (2) wind-up with right arm pulled back, (3) lunging strike with arm fully extended forward, (4) follow-through';
const HURT = '(1) flinch, (2) head and body knocked backward, (3) stumbling, (4) kneeling exhausted';

export const POSE_PROMPTS = [
    { id: 'both', label: '공격+피격 한 장 (추천)', text: `${COMMON} An action pose sprite sheet in a strict grid of 4 columns and 2 rows. Row 1 attack sequence: ${ATTACK}. Row 2 getting hit sequence: ${HURT}. ${TAIL}` },
    { id: 'attack', label: '공격만', text: `${COMMON} An attack animation strip with exactly 4 poses in one horizontal row: ${ATTACK}. ${TAIL}` },
    { id: 'hurt', label: '피격만', text: `${COMMON} A getting-hit animation strip with exactly 4 poses in one horizontal row: ${HURT}. ${TAIL}` }
];
