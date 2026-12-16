/**
 * 몬스터 그림(imageUrl)별 동작 띠. public/assets/visuals/monster_motion/<그림 id>.webp
 * 12칸: 0~3 이동 · 4~7 공격 · 8~11 피격. 모두 오른쪽을 보는 그림이다.
 */
import { ATTACK_MS, HURT_MS, type AttackMotion } from './unitMotion';
import { MONSTER_SHEET_IDS } from './monsterSheetList';

const SHEETS = new Set(MONSTER_SHEET_IDS);
export const MONSTER_SHEET_FRAMES = 12;

/** i.ibb.co/<id>/파일 → <id> */
export const monsterSheetUrl = (imageUrl?: string): string | undefined => {
    const id = imageUrl?.match(/^https?:\/\/i\.ibb\.co\/([^\/]+)\//)?.[1];
    return id && SHEETS.has(id) ? `/assets/visuals/monster_motion/${id}.webp` : undefined;
};

/** 지금 보여 줄 칸. 쉬는 중이면 null */
export const monsterFrameOf = (
    now: number,
    attack?: AttackMotion,
    hurt?: { start: number; angle: number },
    walk?: { dx: number }
): { frame: number; flip: boolean } | null => {
    const h = hurt ? (now - hurt.start) / HURT_MS : -1;
    // 맞는 쪽은 때린 사람을 보고 있다
    if (h >= 0 && h < 1) return { frame: 8 + (h < 0.25 ? 0 : h < 0.5 ? 1 : h < 0.8 ? 2 : 3), flip: Math.cos(hurt!.angle) > 0 };
    const a = attack ? (now - attack.start) / (attack.ms || ATTACK_MS) : -1;
    if (a >= 0 && a < 1) return { frame: 4 + (a < 0.1 ? 0 : a < 0.33 ? 1 : a < 0.7 ? 2 : 3), flip: Math.cos(attack!.angle) < -0.01 };
    if (walk) return { frame: Math.floor(now / 120) % 4, flip: walk.dx < 0 };
    return null;
};
