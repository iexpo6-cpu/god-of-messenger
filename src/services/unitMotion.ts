/**
 * 그림 한 장짜리 인물·몬스터에도 붙는 공격·피격 동작.
 * 발밑을 축으로 기울이고 늘였다 줄인다.
 */
import { parseRecolorUrl } from './spriteRecolorService';
import { MOTION_SHEETS } from './motionSheets';
import { MOTION_KIND_SHEETS } from './motionKindSheets';
import type { CustomPose, PoseKind } from './poseImport';
import type { HeldMotion, WeaponFxKind } from './weaponFxService';

export interface AttackMotion {
    start: number;
    /** 대상이 있는 방향 (라디안) */
    angle: number;
    ranged: boolean;
    /** 손에 든 무기의 움직임. 있으면 무기에 맞는 칸을 고른다 */
    style?: HeldMotion;
    /** 동작 칸을 넘기는 전체 시간. 없으면 ATTACK_MS */
    ms?: number;
    /** 든 무기 종류. 무기별 동작 그림이 있으면 그것을 쓴다 */
    weapon?: WeaponFxKind;
    /** 스킬 개조실에서 올린 시전 동작 띠. 있으면 무기 동작보다 우선한다 */
    castPose?: string;
    /** 올린 시전 동작의 칸 수 (없으면 4) */
    castFrames?: number;
}

/** 무기 종류에 맞는 공격 동작. 정해 둔 것이 없으면 기본 공격 그림을 쓴다 */
export const poseKindOf = (weapon?: WeaponFxKind): PoseKind | undefined => ({
    sword: 'slash', axe: 'smash', blunt: 'swing', spear: 'thrust', knuckle: 'thrust',
    bow: 'bow', crossbow: 'gun', firearm: 'gun', heavy: 'gun', energy: 'gun'
} as Partial<Record<WeaponFxKind, PoseKind>>)[weapon as WeaponFxKind];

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

export interface PoseFrame { /** 유저가 올린 그림 */ custom?: boolean; /** 무기까지 그려진 그림이라 게임 무기를 얹지 않는다 */ ownWeapon?: boolean;
    url: string;
    frame: number;
    count: number;
    flip: boolean;
    /** 공격 동작 중일 때만: 0 대기 · 1 당김 · 2 뻗음 · 3 마무리 */
    step?: number;
    /** 무기 종류별 그림을 쓰고 있을 때 그 종류 (손 위치 찾는 법이 종류마다 다르다) */
    kind?: PoseKind;
    /** 공격 동작의 진행 정도 0~1 */
    progress?: number;
}

/** 겨누거나 쏘는 무기는 팔을 뒤로 당기지 않고 바로 뻗어 버틴다 */
const attackStep = (a: number, style?: HeldMotion) => {
    if (style === 'aim' || style === 'bow' || style === 'float') return a < 0.15 ? 0 : 2;
    return a < 0.1 ? 0 : a < 0.33 ? 1 : a < 0.7 ? 2 : 3;
};

const POSE_SHEETS = new Set(MOTION_SHEETS);
const KIND_SHEETS = new Set(MOTION_KIND_SHEETS);
/** 색 바꾼 변형(_2, _g1, _g2)은 같은 모양의 기본 그림 동작을 쓴다 */
const kindSheetName = (name: string | undefined) => (name ? (KIND_SHEETS.has(name) ? name : KIND_SHEETS.has(name.replace(/_(2|g1|g2)$/, '')) ? name.replace(/_(2|g1|g2)$/, '') : undefined) : undefined);

/**
 * 지금 보여 줄 동작 칸. 동작 그림이 없거나 쉬는 중이면 null.
 * 모두 오른쪽을 보는 그림이다. 올린 그림은 공격·피격이 4칸씩, 기본 그림은 8칸 한 띠(0~3 공격, 4~7 피격).
 */
export const poseFrameOf = (
    spriteUrl: string | undefined,
    now: number,
    attack?: AttackMotion,
    hurt?: { start: number; angle: number },
    custom?: CustomPose
): PoseFrame | null => {
    // 색을 바꾼 그림은 기본 동작 그림을 같은 색으로 칠해 쓴다. 파츠를 조합한 그림(#)은 모양이 달라 쓰지 않는다
    const recolor = spriteUrl ? parseRecolorUrl(spriteUrl) : null;
    const plain = recolor ? recolor.baseUrl : spriteUrl;
    const tint = recolor ? spriteUrl!.slice(recolor.baseUrl.length) : '';
    const name = plain && !plain.startsWith('data:') && !plain.includes('#') ? plain.match(/\/([^\/?]+)\.png/)?.[1] : undefined;
    const base = name && POSE_SHEETS.has(name) ? `/assets/visuals/motion_${name}.webp${tint}` : undefined;
    const pick = (own: string | undefined, first: number, step: number, flip: boolean): PoseFrame | null =>
        own ? { url: own, frame: step, count: 4, flip, custom: true } : base ? { url: base, frame: first + step, count: 8, flip } : null;
    /** 올린 띠는 칸 수가 4~16. 4칸이면 원래 박자를 그대로 쓴다 */
    const spread = (frame: PoseFrame | null, key: string, t: number): PoseFrame | null => {
        const n = frame?.custom ? custom?.frames?.[key] || 4 : 4;
        return frame && n !== 4 ? { ...frame, count: n, frame: Math.min(n - 1, Math.floor(t * n)) } : frame;
    };
    const h = hurt ? (now - hurt.start) / HURT_MS : -1;
    // 맞는 쪽은 때린 사람을 보고 있다
    if (h >= 0 && h < 1) return spread(pick(custom?.hurt, 4, h < 0.25 ? 0 : h < 0.65 ? 1 : 2, Math.cos(hurt!.angle) > 0), 'hurt', h);
    const a = attack ? (now - attack.start) / (attack.ms || ATTACK_MS) : -1;
    if (a >= 0 && a < 1) {
        const step = attackStep(a, attack!.style);
        const kind = poseKindOf(attack!.weapon);
        const kindName = kind ? kindSheetName(name) : undefined;
        const own = kind && custom?.kinds?.[kind];
        const kindUrl = kind && kindName ? `/assets/visuals/motion_${kind}_${kindName}.webp${tint}` : undefined;
        const cast = attack!.castPose;
        const flipCast = Math.cos(attack!.angle) < -0.01;
        const frame = cast
            ? (() => { const n = Math.max(1, attack!.castFrames || 4); return { url: cast, frame: Math.min(n - 1, Math.floor(a * n)), count: n, flip: flipCast }; })()
            : pick(own || (attack!.ranged && (!attack!.weapon || attack!.weapon === 'grimoire' || attack!.weapon === 'staff') && custom?.cast) || custom?.attack || kindUrl, 0, step, flipCast);
        const usedKind = !cast && kind && (own || (!custom?.attack && kindUrl)) ? kind : undefined;
        // 이 무기 전용으로 올린 띠가 가장 먼저. 무기까지 그려져 있다
        const weaponStrip = attack!.weapon ? custom?.weapons?.[attack!.weapon] : undefined;
        if (weaponStrip) {
            const drawn: PoseFrame = { url: weaponStrip, frame: step, count: 4, flip: flipCast, custom: true, ownWeapon: true };
            return { ...spread(drawn, attack!.weapon!, a)!, step, progress: a };
        }
        const sized = cast || !custom?.attack || frame?.url !== custom.attack ? frame : spread(frame, 'attack', a);
        return sized && { ...sized, step, kind: usedKind, progress: a };
    }
    return null;
};

/** (x, foot)은 인물의 발밑. 호출한 쪽에서 save/restore 한다 */
export const applyUnitMotion = (
    ctx: CanvasRenderingContext2D,
    x: number,
    foot: number,
    now: number,
    attack?: AttackMotion,
    hurt?: { start: number; angle: number },
    reach = 1, // 움직이는 거리 배율 (큰 몸집일수록 크게)
    tilt = 1 // 기울기 배율 (큰 몸집은 덜 기운다)
) => {
    const a = attack ? attackPose(attack, now) : REST;
    const h = hurt ? hurtPose(hurt.start, hurt.angle, now) : REST;
    if (a === REST && h === REST) return;
    ctx.translate(x + (a.x + h.x) * reach, foot + (a.y + h.y) * reach);
    ctx.rotate((a.rot + h.rot) * tilt);
    ctx.scale(a.sx * h.sx, a.sy * h.sy);
    ctx.translate(-x, -foot);
};
