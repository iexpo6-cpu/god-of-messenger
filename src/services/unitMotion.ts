/**
 * 그림 한 장짜리 인물·몬스터에도 붙는 공격·피격 동작.
 * 발밑을 축으로 기울이고 늘였다 줄인다.
 */

export interface AttackMotion {
    start: number;
    /** 대상이 있는 방향 (라디안) */
    angle: number;
    ranged: boolean;
}

export const ATTACK_MS = 430;
export const HURT_MS = 360;

interface Pose { x: number; y: number; rot: number; sx: number; sy: number }

const REST: Pose = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: Pose, b: Pose, t: number): Pose => ({
    x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), rot: mix(a.rot, b.rot, t), sx: mix(a.sx, b.sx, t), sy: mix(a.sy, b.sy, t)
});

/** 움츠렸다가(예비) → 뻗고(타격) → 제자리 */
const attackPose = (motion: AttackMotion, now: number): Pose => {
    const t = (now - motion.start) / ATTACK_MS;
    if (t < 0 || t >= 1) return REST;
    const cos = Math.cos(motion.angle);
    const sin = Math.sin(motion.angle);
    const lean = cos < 0 ? -1 : 1;
    const side = Math.abs(cos);
    const windup: Pose = { x: -cos * 7, y: -sin * 7, rot: -lean * side * 0.22, sx: 1.08, sy: 0.9 };
    const strike: Pose = motion.ranged
        // 쏘는 쪽은 반동으로 뒤로 젖힌다
        ? { x: -cos * 9, y: -sin * 9, rot: -lean * side * 0.16, sx: 0.95, sy: 1.07 }
        : { x: cos * 12, y: sin * 12, rot: lean * side * 0.34, sx: 0.92, sy: 1.12 };
    if (t < 0.28) return blend(REST, windup, Math.sin((t / 0.28) * Math.PI / 2));
    if (t < 0.45) return blend(windup, strike, (t - 0.28) / 0.17);
    if (t < 0.65) return strike;
    return blend(strike, REST, (t - 0.65) / 0.35);
};

/** 맞은 반대쪽으로 젖혀지며 눌렸다가 떨면서 돌아온다 */
const hurtPose = (start: number, angle: number, now: number): Pose => {
    const t = (now - start) / HURT_MS;
    if (t < 0 || t >= 1) return REST;
    const fade = 1 - t;
    const lean = Math.cos(angle) < 0 ? -1 : 1;
    const squash = Math.sin(Math.min(1, t * 2.2) * Math.PI);
    return {
        x: Math.sin(t * 46) * 4 * fade,
        y: 0,
        rot: lean * 0.36 * Math.sin(Math.min(1, t * 1.6) * Math.PI),
        sx: 1 + 0.16 * squash,
        sy: 1 - 0.16 * squash
    };
};

/** (x, foot)은 인물의 발밑. 호출한 쪽에서 save/restore 한다 */
export const applyUnitMotion = (
    ctx: CanvasRenderingContext2D,
    x: number,
    foot: number,
    now: number,
    attack?: AttackMotion,
    hurt?: { start: number; angle: number }
) => {
    const a = attack ? attackPose(attack, now) : REST;
    const h = hurt ? hurtPose(hurt.start, hurt.angle, now) : REST;
    if (a === REST && h === REST) return;
    ctx.translate(x + a.x + h.x, foot + a.y + h.y);
    ctx.rotate(a.rot + h.rot);
    ctx.scale(a.sx * h.sx, a.sy * h.sy);
    ctx.translate(-x, -foot);
};
