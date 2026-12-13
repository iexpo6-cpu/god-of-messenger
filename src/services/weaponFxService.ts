/**
 * 공격하는 순간의 무기 연출: 손에 쥔 무기(그림이 있는 종류만) + 4칸짜리 공격 효과.
 * 평소에는 무기를 들고 있지 않으므로 캐릭터 그림의 손 위치에 맞출 필요가 없다.
 * 주무기 종류로만 정하고 보조무기는 영향을 주지 않는다.
 */
import { getStageArt } from '../utils/stageCanvasKit';

export type WeaponFxKind =
    | 'sword' | 'spear' | 'axe' | 'blunt' | 'knuckle'
    | 'bow' | 'crossbow' | 'thrown' | 'firearm' | 'heavy' | 'staff' | 'energy' | 'grimoire';

interface FxSpec {
    ranged: boolean;
    /** 효과 한 칸의 화면 크기 */
    size: number;
    /** 칸마다 기준점 (0~1). 근접은 타격 중심, 원거리는 앞머리 */
    anchor: Array<[number, number]>;
    /** 첫 칸이 총구·발사 섬광이라 쏘는 사람 쪽에 그리는가 */
    muzzle?: boolean;
}

const same = (x: number, y: number): Array<[number, number]> => [[x, y], [x, y], [x, y], [x, y]];
const shot = (...xs: number[]): Array<[number, number]> => xs.map(x => [x, 0.5]);

const SPECS: Record<WeaponFxKind, FxSpec> = {
    sword: { ranged: false, size: 112, anchor: same(0.62, 0.5) },
    spear: { ranged: false, size: 132, anchor: same(0.66, 0.5) },
    axe: { ranged: false, size: 118, anchor: same(0.5, 0.6) },
    blunt: { ranged: false, size: 124, anchor: same(0.49, 0.62) },
    knuckle: { ranged: false, size: 112, anchor: same(0.52, 0.5) },
    bow: { ranged: true, size: 128, anchor: shot(0.78, 0.79, 0.76, 0.66) },
    crossbow: { ranged: true, size: 128, anchor: shot(0.62, 0.82, 0.73, 0.66) },
    thrown: { ranged: true, size: 120, anchor: shot(0.66, 0.8, 0.79, 0.62) },
    firearm: { ranged: true, size: 128, anchor: shot(0.16, 0.84, 0.78, 0.66), muzzle: true },
    heavy: { ranged: true, size: 150, anchor: shot(0.49, 0.75, 0.68, 0.64) },
    staff: { ranged: true, size: 120, anchor: shot(0.5, 0.66, 0.5, 0.49) },
    energy: { ranged: true, size: 140, anchor: shot(0.23, 0.79, 0.78, 0.62), muzzle: true },
    grimoire: { ranged: true, size: 130, anchor: shot(0.52, 0.76, 0.73, 0.49) }
};

/** 손에 쥐는 모습. 그림이 있는 종류만 올린다 */
const HELD: Partial<Record<WeaponFxKind, { url: string; motion: 'swing' | 'thrust' | 'aim'; length: number }>> = {
    sword: { url: '/assets/visuals/weapon_sword.webp', motion: 'swing', length: 52 }
};

const BY_TYPE: Record<string, WeaponFxKind> = {
    Sword: 'sword', Spear: 'spear', Axe: 'axe', Blunt: 'blunt', Knuckle: 'knuckle',
    Bow: 'bow', Crossbow: 'crossbow', Thrown: 'thrown', Firearm: 'firearm', Heavy: 'heavy',
    Staff: 'staff', Energy: 'energy', Grimoire: 'grimoire'
};

/** 주무기가 없으면 맨주먹. 방패처럼 공격에 안 쓰는 종류는 null */
export const weaponFxKind = (entity: any): WeaponFxKind | null => {
    const type = entity?.equipment?.weapon?.weaponType;
    return type ? BY_TYPE[type] || null : 'knuckle';
};

export const isRangedWeaponFx = (kind: WeaponFxKind) => SPECS[kind].ranged;

/** 날아가는 시간 뒤에 맞는 장면이 이어진다 (근접은 flight 0) */
export interface WeaponFx {
    kind: WeaponFxKind;
    start: number;
    flight: number;
    from: { x: number; y: number };
    to: { x: number; y: number };
}

const IMPACT_MS = 300;
const MELEE_MS = 420;

/** 미리 받아 두기 */
export const loadWeaponFx = (kind: WeaponFxKind) => {
    getStageArt(`/assets/visuals/wfx_${kind}.webp`);
    const held = HELD[kind];
    if (held) getStageArt(held.url);
};

/** 효과 한 칸을 그린다. 다 끝났으면 false */
export const drawWeaponFx = (ctx: CanvasRenderingContext2D, fx: WeaponFx, now: number): boolean => {
    const t = now - fx.start;
    const spec = SPECS[fx.kind];
    const total = spec.ranged ? fx.flight + IMPACT_MS : MELEE_MS;
    if (t >= total) return false;
    const image = getStageArt(`/assets/visuals/wfx_${fx.kind}.webp`);
    if (!image || t < 0) return true;

    const angle = Math.atan2(fx.to.y - fx.from.y, fx.to.x - fx.from.x);
    let frame: number;
    let x = fx.to.x;
    let y = fx.to.y;
    if (!spec.ranged) {
        frame = Math.min(3, Math.floor((t / MELEE_MS) * 4));
    } else if (t < fx.flight) {
        const p = t / fx.flight;
        frame = p < 0.35 ? 0 : 1;
        const move = spec.muzzle ? (frame === 0 ? 0 : (p - 0.35) / 0.65) : p;
        // 쏘는 사람 몸 바깥에서 출발
        const sx = fx.from.x + Math.cos(angle) * 18;
        const sy = fx.from.y + Math.sin(angle) * 18;
        x = sx + (fx.to.x - sx) * move;
        y = sy + (fx.to.y - sy) * move;
    } else {
        frame = t - fx.flight < IMPACT_MS * 0.55 ? 2 : 3;
    }

    const c = image.height;
    const [ax, ay] = spec.anchor[frame];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // 왼쪽을 칠 때 그림이 거꾸로 서지 않게 뒤집는다
    if (Math.cos(angle) < -0.01) ctx.scale(1, -1);
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(image, frame * c, 0, c, c, -spec.size * ax, -spec.size * ay, spec.size, spec.size);
    ctx.restore();
    return true;
};

export const HELD_MS = 380;

export interface WeaponSwing {
    kind: WeaponFxKind;
    start: number;
    /** 대상이 있는 방향 (라디안) */
    angle: number;
}

/** (x, y)는 인물의 몸 가운데. 다 끝났으면 false */
export const drawHeldWeapon = (ctx: CanvasRenderingContext2D, swing: WeaponSwing, x: number, y: number, now: number): boolean => {
    const held = HELD[swing.kind];
    const t = (now - swing.start) / HELD_MS;
    if (!held || t >= 1) return false;
    const image = getStageArt(held.url);
    if (!image) return true;
    const side = Math.cos(swing.angle) < -0.01 ? -1 : 1;
    const ease = 1 - Math.pow(1 - Math.min(1, t / 0.6), 3);
    const length = held.length;
    const w = length * image.width / image.height;
    let turn = swing.angle;
    let reach = 10;
    // 칼은 위에서 아래로 베고, 창은 찌르고, 나머지는 겨눈다
    if (held.motion === 'swing') turn += side * (-2.1 + 3.0 * ease);
    else if (held.motion === 'thrust') reach = -length * 0.5 + 40 * Math.sin(Math.min(1, t / 0.7) * Math.PI);

    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
    ctx.rotate(turn + Math.PI / 2);
    ctx.drawImage(image, -w / 2, -reach - length, w, length);
    ctx.restore();
    return true;
};
