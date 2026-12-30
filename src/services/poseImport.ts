import type { WeaponFxKind } from './weaponFxService';
/**
 * 사용자가 올린 동작 그림(가로 4칸, 또는 4칸×2줄)을 전투에서 쓰는 띠로 바꾼다.
 * 배경(왼쪽 위 색)을 지우고, 걷기 그림에 키·발 위치·머리 위치를 맞춘다.
 * 결과: 줄마다 384×192 칸 4개짜리 띠 하나
 */
/** 무기에 따라 고르는 공격 동작. 한 장(4칸×6줄)에 이 차례로 위에서부터 그린다 */
export const POSE_KINDS = ['thrust', 'slash', 'swing', 'smash', 'bow', 'gun'] as const;
export type PoseKind = typeof POSE_KINDS[number];
export const POSE_KIND_LABELS: Record<PoseKind, string> = { thrust: '찌르기', slash: '베기', swing: '휘두르기', smash: '내려찍기', bow: '활쏘기', gun: '총쏘기' };

export interface CustomPose { attack?: string; hurt?: string; /** 무기 없이 원거리 기술(마법)을 쓸 때의 시전 띠 */ cast?: string; /** 무기 종류별 공격 동작 띠. 없는 종류는 attack을 쓴다 */ kinds?: Partial<Record<PoseKind, string>>; /** 무기 하나마다 올린 띠 (무기까지 그려진 그림) */ weapons?: Partial<Record<WeaponFxKind, string>>; /** 띠마다 칸 수. 키는 attack·hurt·무기 종류. 없으면 4 */ frames?: Partial<Record<string, number>> }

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

export const convertPoseSheet = async (sourceUrl: string, rows: number, walkSheet: HTMLImageElement, cols = 4, count?: number): Promise<string[]> => {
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
    const cw = Math.floor(src.width / cols);
    const ch = Math.floor(src.height / rows);
    // count 를 주면 격자의 앞에서부터 count 칸만 읽어 한 줄 띠로 만든다
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (count && r * cols + c >= count) continue;
            // 생성 그림 오른쪽 아래의 반짝임 표시는 잘라 낸다
            const last = r === rows - 1 && c === cols - 1;
            const box = solidBox(sctx, { x: c * cw, y: r * ch, w: last ? Math.floor(cw * 0.84) : cw, h: ch });
            if (!box || box.h < ch * 0.2) throw new Error(`${r * cols + c + 1}번째 칸에서 인물을 찾지 못했습니다. 배경이 한 가지 색인지, ${rows === 1 ? `가로 ${cols}칸` : `${cols}칸×${rows}줄`}인지 확인해 주세요.`);
            boxes.push(box);
        }
    }

    // 첫 칸(준비 자세)의 키를 걷기 그림 키에 맞춘다
    const scale = side.h / boxes[0].h;
    const strips: string[] = [];
    const perStrip = count || cols;
    for (let r = 0; r < (count ? 1 : rows); r++) {
        const out = makeCanvas(POSE_CELL_W * perStrip, POSE_CELL_H);
        const octx = out.getContext('2d')!;
        octx.imageSmoothingQuality = 'high';
        for (let c = 0; c < perStrip; c++) {
            const b = boxes[r * cols + c];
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

const SIX = '(row 1 THRUST: both hands gripping a long spear, wind-up crouch, lunging thrust with both arms fully extended forward, recover), (row 2 SLASH: one hand gripping a sword, raise the right hand up behind the shoulder, diagonal downward cut with the arm extended, recover), (row 3 SWING: both hands gripping a weapon, twist the torso far back so both fists wrap behind the back, then both arms sweep forward horizontally at shoulder height in a wide arc, recover), (row 4 SMASH: both hands gripping a weapon, raise both arms high overhead, then slam down forward with the whole body leaning, recover), (row 5 BOW: left arm straight forward holding a bow, right hand pulls the string to the chest, release with the right hand snapping back, recover), (row 6 GUN: both hands gripping a gun, aim with both arms extended forward, firing recoil with arms kicking up and the body leaning back, recover)';

/** 시전 동작은 가로·세로 칸 수를 직접 고른다. 띠 그림이 너무 길어지지 않게 모두 40칸까지 */
export const CAST_MAX_COLS = 8, CAST_MAX_ROWS = 6, CAST_MAX_FRAMES = 40;

const CAST_ACTS = [
    { id: 'cast_magic', label: '마법·기운 시전 (두 손 모아 쏘기)', act: 'ready stance, charging up with both hands gathered at the chest, casting the skill at full release with both arms thrust forward, afterglow pose' },
    { id: 'cast_sky', label: '하늘 가리키기 (소환·강림)', act: 'ready stance, right hand raised toward the sky, both arms thrown wide open with the head tilted up, hand slammed down pointing forward' },
    { id: 'cast_roar', label: '기합 외치기 (버프·강화)', act: 'ready stance, crouching with both fists clenched at the sides, standing tall with the chest out and fists raised while shouting, confident hero pose' },
    { id: 'cast_charge', label: '돌진 일격 (필살기)', act: 'ready stance, deep crouch leaning forward, leaping forward in the air with the right arm fully extended, landing with the follow-through' }
];

/** 스킬 시전 동작 추천 프롬프트. 고른 격자(가로×세로)에 맞춰 문장이 바뀐다 */
export const castPosePrompts = (cols: number, rows: number) => {
    const n = cols * rows;
    const grid = rows === 1
        ? `exactly ${n} poses of equal cells in one horizontal row`
        : `exactly ${n} poses in a strict grid of ${cols} columns and ${rows} rows of equal cells, read left to right then top to bottom`;
    const shape = cols === rows ? ' The whole image is square.' : cols > rows ? ' The whole image is wider than it is tall.' : ' The whole image is taller than it is wide.';
    return CAST_ACTS.map(p => ({
        id: p.id,
        label: p.label,
        text: `${COMMON} A skill-casting animation with ${grid}.${shape} The motion goes through these key poses in order: ${p.act}. Add in-between poses so the movement is smooth across all ${n} cells, and fill every cell. ${TAIL}`
    }));
};

export const POSE_PROMPTS = [
    { id: 'six', label: '무기별 6동작 한 장 (4칸×6줄, 비율 3:4)', text: `${COMMON} An action pose sprite sheet in a strict grid of 4 columns and 6 rows, every cell the same size with no gaps, lines, text or shadows. Each row is one attack, columns left to right: (1) ready, (2) wind-up, (3) strike, (4) recovery. Rows from top: ${SIX}. ${TAIL}`.replace('Background one flat', 'The same character in every cell, same scale. Background one flat') },
    { id: 'both', label: '공격+피격 한 장 (추천)', text: `${COMMON} An action pose sprite sheet in a strict grid of 4 columns and 2 rows. Row 1 attack sequence: ${ATTACK}. Row 2 getting hit sequence: ${HURT}. ${TAIL}` },
    { id: 'attack', label: '공격만', text: `${COMMON} An attack animation strip with exactly 4 poses in one horizontal row: ${ATTACK}. ${TAIL}` },
    { id: 'hurt', label: '피격만', text: `${COMMON} A getting-hit animation strip with exactly 4 poses in one horizontal row: ${HURT}. ${TAIL}` }
];

/** 칸 수에 맞는 격자. 한 줄이 너무 길면 생성 도구가 칸을 지키지 못해 나눠 그린다 */
export const poseGridOf = (n: number) => {
    const cols = n <= 4 ? n : n <= 6 || n === 9 ? 3 : 4;
    return { cols, rows: Math.ceil(n / cols) };
};

const gridText = (n: number) => {
    const { cols, rows } = poseGridOf(n);
    const empty = cols * rows - n;
    return rows === 1
        ? `exactly ${n} poses of equal cells in one horizontal row`
        : `exactly ${n} poses in a strict grid of ${cols} columns and ${rows} rows of equal cells, read left to right then top to bottom${empty ? ` (leave the last ${empty} cell(s) empty)` : ''}`;
};

const SIDE = 'All poses seen from the side facing RIGHT, same size, feet on the same baseline, not touching each other. Background one flat solid pure magenta (#FF00FF), no shadow, no floor, no effects, no text, no numbers, no border.';

export const attackPrompt = (n: number) => `${COMMON} A smooth attack animation with ${gridText(n)}: ready stance, wind-up with the right arm pulled back, lunging strike with the arm fully extended, follow-through, with in-between poses to fill all ${n}. The hands are empty, no weapon. ${SIDE}`;
export const hurtPrompt = (n: number) => `${COMMON} A smooth getting-hit animation with ${gridText(n)}: flinch, head and body knocked backward, stumbling, kneeling exhausted, with in-between poses to fill all ${n}. The hands are empty, no weapon. ${SIDE}`;

/** 무기마다 한 장씩 올리는 동작 (너클은 맨손이라 공격 그림을 쓴다) */
export const WEAPON_POSES: { kind: WeaponFxKind; label: string; act: string }[] = [
    { kind: 'sword', label: '검', act: 'a sword held in one hand: raise it behind the shoulder, diagonal downward slash, recover' },
    { kind: 'spear', label: '창', act: 'a long spear held in both hands: pull back, lunging thrust with both arms extended, recover' },
    { kind: 'axe', label: '도끼', act: 'a battle axe: heave it overhead, chop straight down with the whole body, recover' },
    { kind: 'blunt', label: '둔기', act: 'a heavy mace: swing it back, smash downward, recover' },
    { kind: 'bow', label: '활', act: 'a bow: nock the arrow, draw the string to the cheek, release, lower the bow' },
    { kind: 'crossbow', label: '석궁', act: 'a crossbow held in both hands: raise, aim, fire with a small recoil, lower' },
    { kind: 'thrown', label: '투척', act: 'a throwing knife: pull the arm far back, whip it forward and let the knife go, follow through' },
    { kind: 'firearm', label: '총', act: 'a gun held in both hands: aim with arms extended, fire with the arms kicking up, recover' },
    { kind: 'heavy', label: '중화기', act: 'a heavy cannon braced at the hip: plant the feet, fire with a strong backward recoil, recover' },
    { kind: 'staff', label: '지팡이', act: 'a magic staff: raise it, gather power at its tip, thrust it forward to cast, recover' },
    { kind: 'energy', label: '에너지', act: 'a glowing energy blade or gauntlet: charge it, release a forward strike, recover' },
    { kind: 'grimoire', label: '마도서', act: 'an open spellbook: hold it open, read while the free hand gathers power, thrust the free hand forward, recover' }
];

export const weaponPrompt = (kind: WeaponFxKind, n: number) => `${COMMON} A smooth attack animation with ${gridText(n)}, the character using ${WEAPON_POSES.find(w => w.kind === kind)!.act}, with in-between poses to fill all ${n}. The same weapon is drawn in the hands in every pose. ${SIDE}`;
