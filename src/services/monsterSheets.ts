/**
 * 몬스터 그림(imageUrl)별 동작 띠. public/assets/visuals/monster_motion/<그림 id>.webp
 * 12칸: 0~3 이동 · 4~7 공격 · 8~11 피격. 모두 오른쪽을 보는 그림이다.
 */
import { ATTACK_MS, HURT_MS, type AttackMotion } from './unitMotion';
import { MONSTER_SHEET_IDS } from './monsterSheetList';
import { getStageArt } from '../utils/stageCanvasKit';

const SHEETS = new Set(MONSTER_SHEET_IDS);
export const MONSTER_SHEET_FRAMES = 12;

/** i.ibb.co/<id>/파일 → <id> */
export const monsterSheetUrl = (imageUrl?: string): string | undefined => {
    const id = imageUrl?.match(/^https?:\/\/i\.ibb\.co\/([^\/]+)\//)?.[1];
    return id && SHEETS.has(id) ? `/assets/visuals/monster_motion/${id}.webp` : undefined;
};

/** 지도 위 몬스터마다 마지막 위치와 움직인 시각 */
const trail = new WeakMap<object, { x: number; y: number; at: number }>();

/**
 * 지도를 돌아다니는 몬스터를 동작 띠로 그린다. 위치가 바뀌는 동안은 걷고, 서 있으면 첫 칸.
 * 띠가 없거나 아직 못 받았으면 false (원래 그림을 그리면 된다)
 */
export const drawFieldMonsterSheet = (
    ctx: CanvasRenderingContext2D,
    imageUrl: string | undefined,
    mon: object,
    x: number,
    y: number, // 움직임을 판단하는 위치 (흔들림 제외)
    footY: number,
    size: number,
    faceLeft: boolean,
    hurt = false
): boolean => {
    const url = monsterSheetUrl(imageUrl);
    const art = url ? getStageArt(url) : null;
    if (!art) return false;
    const now = performance.now();
    const last = trail.get(mon);
    const moved = !!last && Math.hypot(x - last.x, y - last.y) > 0.05;
    const at = moved ? now : last?.at ?? -1000;
    trail.set(mon, { x, y, at });
    const frame = hurt ? 9 : now - at < 150 ? Math.floor(now / 130) % 4 : 0;
    const fw = art.width / MONSTER_SHEET_FRAMES;
    ctx.save();
    ctx.translate(x, footY);
    if (faceLeft) ctx.scale(-1, 1);
    ctx.drawImage(art, frame * fw, 0, fw, art.height, -size / 2, -size * 0.98, size, size);
    ctx.restore();
    return true;
};

/** 지금 보여 줄 칸. 쉬는 중이면 null */
export const monsterFrameOf = (
    now: number,
    attack?: AttackMotion,
    hurt?: { start: number; angle: number },
    walk?: { dx: number },
    faceLeft = false // 상대가 왼쪽에 있는가. 방향이 위아래뿐일 때 쓴다
): { frame: number; flip: boolean } | null => {
    const sideways = (x: number, byX: boolean) => (Math.abs(x) < 0.15 ? faceLeft : byX);
    const h = hurt ? (now - hurt.start) / HURT_MS : -1;
    // 맞는 쪽은 때린 사람을 보고 있다
    if (h >= 0 && h < 1) {
        const c = Math.cos(hurt!.angle);
        return { frame: 8 + (h < 0.25 ? 0 : h < 0.5 ? 1 : h < 0.8 ? 2 : 3), flip: sideways(c, c > 0) };
    }
    const a = attack ? (now - attack.start) / (attack.ms || ATTACK_MS) : -1;
    if (a >= 0 && a < 1) {
        const c = Math.cos(attack!.angle);
        return { frame: 4 + (a < 0.1 ? 0 : a < 0.33 ? 1 : a < 0.7 ? 2 : 3), flip: sideways(c, c < 0) };
    }
    if (walk) return { frame: Math.floor(now / 120) % 4, flip: walk.dx === 0 ? faceLeft : walk.dx < 0 };
    return null;
};
