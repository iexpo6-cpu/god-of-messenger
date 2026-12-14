/**
 * 공격하는 순간의 무기 연출: 손에 쥔 무기(그림이 있는 종류만) + 4칸짜리 공격 효과.
 * 평소에는 무기를 들고 있지 않으므로 캐릭터 그림의 손 위치에 맞출 필요가 없다.
 * 주무기 종류로만 정하고 보조무기는 영향을 주지 않는다.
 */
import { getStageArt } from '../utils/stageCanvasKit';
import { COMBAT_STYLE_CONFIG } from '../constants';
import type { CombatStyle } from '../types';
import type { WeaponArt } from './weaponArtImport';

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

/**
 * 손에 쥐는 모습. 그림은 모두 날·총구가 위를 향한다.
 * swing 위에서 아래로 벤다 · thrust 내지른다 · aim 상대를 겨눈다 · bow 세워 든다 · float 앞에 띄운다
 */
type HeldMotion = 'swing' | 'thrust' | 'aim' | 'bow' | 'float';

const HELD: Record<WeaponFxKind, { motion: HeldMotion; length: number; reach?: number }> = {
    sword: { motion: 'swing', length: 52 },
    axe: { motion: 'swing', length: 48 },
    blunt: { motion: 'swing', length: 48 },
    spear: { motion: 'thrust', length: 68, reach: -30 },
    knuckle: { motion: 'thrust', length: 26, reach: 6 },
    bow: { motion: 'bow', length: 46 },
    crossbow: { motion: 'aim', length: 40, reach: 0 },
    thrown: { motion: 'aim', length: 28, reach: 10 },
    firearm: { motion: 'aim', length: 48, reach: -6 },
    heavy: { motion: 'aim', length: 46, reach: -8 },
    staff: { motion: 'aim', length: 54, reach: -14 },
    energy: { motion: 'aim', length: 46, reach: -6 },
    grimoire: { motion: 'float', length: 24 }
};

/** 손에 든 무기의 등급: 전투 계열 차수(1~4차) */
export const weaponGradeOf = (entity: any): number => COMBAT_STYLE_CONFIG[entity?.combatStyle as CombatStyle]?.tier || 1;

const heldUrl = (kind: WeaponFxKind, grade = 1) => `/assets/visuals/weapon_${kind}_${Math.max(1, Math.min(4, grade))}.webp`;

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
    color?: string;
}

const tinted = new Map<string, HTMLCanvasElement>();

/** 밝기는 두고 색만 입힌다 (검은 바탕은 검게 남는다) */
const fxImage = (kind: WeaponFxKind, color?: string): HTMLImageElement | HTMLCanvasElement | null => {
    const base = getStageArt(`/assets/visuals/wfx_${kind}.webp`);
    if (!base || !color) return base;
    const key = `${kind}|${color}`;
    let canvas = tinted.get(key);
    if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.width = base.width;
        canvas.height = base.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(base, 0, 0);
        ctx.globalCompositeOperation = 'color';
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // 색 고르기를 끄는 동안 캔버스가 쌓이지 않게
        if (tinted.size > 24) tinted.clear();
        tinted.set(key, canvas);
    }
    return canvas;
};

const IMPACT_MS = 300;
const MELEE_MS = 420;

const OFF_KEY = 'game_disable_weapon_fx';
/** 게임 설정의 '무기 이펙트 끄기'. 휘두르는 무기 그림과 베기·발사 효과를 빼고 인물 동작은 그대로 둔다 */
export const isWeaponFxOff = () => localStorage.getItem(OFF_KEY) === 'true';
export const setWeaponFxOff = (off: boolean) => localStorage.setItem(OFF_KEY, String(off));

/** 미리 받아 두기 */
export const loadWeaponFx = (kind: WeaponFxKind, grade = 1, art?: WeaponArt) => {
    getStageArt(`/assets/visuals/wfx_${kind}.webp`);
    getStageArt(art?.url || heldUrl(kind, grade));
};

/** 효과 한 칸을 그린다. 다 끝났으면 false */
export const drawWeaponFx = (ctx: CanvasRenderingContext2D, fx: WeaponFx, now: number): boolean => {
    const t = now - fx.start;
    const spec = SPECS[fx.kind];
    const total = spec.ranged ? fx.flight + IMPACT_MS : MELEE_MS;
    if (t >= total) return false;
    const image = fxImage(fx.kind, fx.color);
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

export const HELD_MS = 850;
/** 휘두르고 내지르는 동작 자체는 빠르게 끝내고, 남은 시간은 쥐고 있는다 */
const MOVE_MS = 260;
const HELD_SCALE = 1.35;
/** 올린 그림이 여러 칸일 때 한 칸을 보여 주는 시간 */
const FRAME_MS = 90;

export interface WeaponSwing {
    kind: WeaponFxKind;
    grade?: number;
    /** 개조실에서 올린 그림. 있으면 등급 그림 대신 쓴다 */
    art?: WeaponArt;
    start: number;
    /** 대상이 있는 방향 (라디안) */
    angle: number;
}

/** (x, y)는 인물의 몸 가운데. 다 끝났으면 false */
/** 공격 방향을 향해 캐릭터가 돌아서는 쪽 */
export const facingOf = (angle: number): 'up' | 'down' | 'left' | 'right' =>
    Math.abs(Math.sin(angle)) > Math.abs(Math.cos(angle))
        ? (Math.sin(angle) > 0 ? 'down' : 'up')
        : (Math.cos(angle) < 0 ? 'left' : 'right');

export const drawHeldWeapon = (ctx: CanvasRenderingContext2D, swing: WeaponSwing, x: number, y: number, now: number): boolean => {
    const held = HELD[swing.kind];
    const t = (now - swing.start) / HELD_MS;
    if (t >= 1) return false;
    const image = getStageArt(swing.art?.url || heldUrl(swing.kind, swing.grade));
    if (!image) return true;
    const face = facingOf(swing.angle);
    // 앞·뒤를 볼 때는 몸에 가리지 않게 손이 있는 옆으로 뺀다 (앞모습은 화면 왼쪽, 뒷모습은 오른쪽)
    const vertical = face === 'up' || face === 'down';
    const side = face === 'left' || face === 'down' ? -1 : 1;
    const moved = Math.min(1, (now - swing.start) / MOVE_MS);
    const ease = 1 - Math.pow(1 - moved, 3);
    const length = held.length * HELD_SCALE;
    const frames = swing.art?.frames || 1;
    const fw = image.width / frames;
    const frame = Math.floor((now - swing.start) / FRAME_MS) % frames;
    // 넓적한 그림을 올려도 화면을 덮지 않게
    const w = Math.min(length * 1.6, length * fw / image.height);
    const put = (dx: number, dy: number) => ctx.drawImage(image, frame * fw, 0, fw, image.height, dx, dy, w, length);
    const punch = Math.sin(moved * Math.PI);

    ctx.save();
    ctx.translate(vertical ? x + side * 19 : x, y);
    ctx.globalAlpha = t < 0.82 ? 1 : (1 - t) / 0.18;
    if (held.motion === 'float') {
        put(side * 16 - w / 2, -length - 2 - 5 * punch);
    } else if (held.motion === 'bow') {
        // 활의 휜 쪽이 상대를 향하고 시위가 몸 쪽에 온다
        ctx.rotate(swing.angle);
        ctx.scale(-1, side);
        put(-14 - w / 2, -length / 2);
    } else {
        let turn = swing.angle;
        let reach = held.reach ?? 10;
        if (held.motion === 'swing') {
            // 앞: 머리 위에서 발치로 내려치고, 뒤: 아래에서 위로 올려친다
            if (face === 'down') turn = -Math.PI / 2 - 0.5 - 2.6 * ease;
            else if (face === 'up') turn = 0.9 - 2.2 * ease;
            else turn += side * (-2.1 + 3.0 * ease);
        }
        else if (held.motion === 'thrust') reach += 24 * punch;
        ctx.rotate(turn + Math.PI / 2);
        // 왼쪽을 겨눌 때 총 손잡이가 위로 가지 않게 뒤집는다
        if (side < 0) ctx.scale(-1, 1);
        put(-w / 2, -reach - length);
    }
    ctx.restore();
    return true;
};
