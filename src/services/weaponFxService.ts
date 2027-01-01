/**
 * 공격하는 순간의 무기 연출: 손에 쥔 무기(그림이 있는 종류만) + 4칸짜리 공격 효과.
 * 평소에는 무기를 들고 있지 않으므로 캐릭터 그림의 손 위치에 맞출 필요가 없다.
 * 주무기 종류로만 정하고 보조무기는 영향을 주지 않는다.
 */
import { getStageArt } from '../utils/stageCanvasKit';
import { COMBAT_STYLE_CONFIG, COMBAT_STYLE_SPECIALTIES } from '../constants';
import { getWeaponTypeFromItem } from '../utils/weaponRequirements';
import type { CombatStyle } from '../types';
import type { WeaponArt } from './weaponArtImport';
import { drawFxCell, type FxArt } from './customFx';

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
export type HeldMotion = 'swing' | 'thrust' | 'aim' | 'bow' | 'float';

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
    Staff: 'staff', Energy: 'energy', Grimoire: 'grimoire', SubSword: 'sword', Orb: 'grimoire'
};

/** 주무기가 없으면 맨주먹. 방패처럼 공격에 안 쓰는 종류는 null */
export const weaponFxKind = (entity: any): WeaponFxKind | null => {
    const item = entity?.equipment?.weapon;
    if (!item) return 'knuckle';
    // 종류가 안 적힌 무기는 이름으로 알아낸다. 그래도 모르면 검으로 친다 (무기를 들고 주먹질하지 않게)
    const type = getWeaponTypeFromItem(item);
    return (type && BY_TYPE[type]) || 'sword';
};

/** 적은 장착 무기가 없는 경우가 많아, 그때는 전투 계열이 주로 쓰는 무기를 든다 */
export const enemyWeaponFxKind = (entity: any): WeaponFxKind | null => {
    if (entity?.equipment?.weapon) return weaponFxKind(entity);
    const type = COMBAT_STYLE_SPECIALTIES[entity?.combatStyle as CombatStyle]?.find(t => t !== 'Shield');
    return (type && BY_TYPE[type]) || null;
};

export const isRangedWeaponFx = (kind: WeaponFxKind) => SPECS[kind].ranged;

/** 날아가는 시간 뒤에 맞는 장면이 이어진다 (근접은 flight 0) */
export interface WeaponFx {
    /** at 이 이 인물 자리에 세운 좌표계의 값일 때 (기울인 시점) */
    frame?: { x: number; y: number; k: number };
    kind: WeaponFxKind;
    start: number;
    flight: number;
    from: { x: number; y: number };
    to: { x: number; y: number };
    color?: string;
    /** 개조실에서 올린 효과 그림. 있으면 기본 효과 대신 쓴다 */
    art?: FxArt;
    /** 쏜 사람. 손에 든 무기의 끝(총구·화살촉)을 from으로 삼을 때 찾는다 */
    owner?: string;
    /** from이 무기 끝에 맞춰졌다 */
    fromTip?: boolean;
    /** 근접: 손에 든 무기를 따라가는 효과 중심과 방향. 없으면 맞는 상대 자리에 그린다 */
    at?: { x: number; y: number; angle: number };
}

/** 근접 효과를 손에 든 무기에 붙인다. 찌르기는 무기 끝에, 베기·내려치기는 날 가운데에 */
/** 베기 효과가 시작하고 이만큼 지난 때의 칼 자리에 고정한다 (칼이 앞으로 나온 때) */
export const SLASH_PIN_MS = 110;
export const attachMeleeFx = (fx: WeaponFx, hand: { x: number; y: number }, tip: { x: number; y: number }, now: number) => {
    const thrust = HELD[fx.kind].motion === 'thrust';
    // 베기는 맞는 순간 칼 자리에 한 번만 붙인다 (따라가면 휘두르는 칼을 쓸며 움직인다)
    if (!thrust && (fx.at || now < fx.start + SLASH_PIN_MS)) return;
    const along = thrust ? 1 : 0.75;
    fx.at = {
        x: hand.x + (tip.x - hand.x) * along,
        y: hand.y + (tip.y - hand.y) * along,
        // 찌르기는 무기가 뻗은 방향, 베기는 상대를 향한 좌우 방향
        angle: thrust ? Math.atan2(tip.y - hand.y, tip.x - hand.x) : Math.atan2(0, fx.to.x - fx.from.x)
    };
};

const tinted = new Map<string, HTMLCanvasElement>();

/** 밝기는 두고 색만 입힌다 (검은 바탕은 검게 남는다) */
const fxImage = (kind: WeaponFxKind, color?: string, art?: FxArt): HTMLImageElement | HTMLCanvasElement | null => {
    const base = getStageArt(art?.url || `/assets/visuals/wfx_${kind}.webp`);
    if (!base || !color) return base;
    const key = `${art?.url || kind}|${color}`;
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
        // 투명한 그림은 색이 바탕까지 번지지 않게 원래 모양만 남긴다
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(base, 0, 0);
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

/**
 * 오른쪽을 향하게 그린 효과를 angle 방향으로 돌려 세운다.
 * 왼쪽이면 위아래는 두고 좌우만 뒤집어, 그림이 거꾸로 서지 않고 왼쪽을 본다.
 */
const faceTo = (ctx: CanvasRenderingContext2D, angle: number) => {
    if (Math.cos(angle) < -0.01) {
        ctx.scale(-1, 1);
        ctx.rotate(Math.PI - angle);
    } else ctx.rotate(angle);
};

/** 효과 한 칸을 그린다. 다 끝났으면 false */
export const drawWeaponFx = (ctx: CanvasRenderingContext2D, fx: WeaponFx, now: number): boolean => {
    const t = now - fx.start;
    const spec = SPECS[fx.kind];
    const total = spec.ranged ? fx.flight + IMPACT_MS : MELEE_MS;
    if (t >= total) return false;
    const image = fxImage(fx.kind, fx.color, fx.art);
    if (!image || t < 0) return true;

    const held = !spec.ranged ? fx.at : undefined;
    const angle = held ? held.angle : Math.atan2(fx.to.y - fx.from.y, fx.to.x - fx.from.x);
    let frame: number;
    let x = held ? held.x : fx.to.x;
    let y = held ? held.y : fx.to.y;
    if (!spec.ranged) {
        frame = Math.min(3, Math.floor((t / MELEE_MS) * 4));
    } else if (t < fx.flight) {
        const p = t / fx.flight;
        frame = p < 0.35 ? 0 : 1;
        // 올린 그림은 한 장일 수 있어 섬광을 기다리지 않고 바로 날아간다
        const move = spec.muzzle && !fx.art ? (frame === 0 ? 0 : (p - 0.35) / 0.65) : p;
        // 무기 끝에서, 끝을 모르면 쏘는 사람 몸 바깥에서 출발
        const sx = fx.fromTip ? fx.from.x : fx.from.x + Math.cos(angle) * 18;
        const sy = fx.fromTip ? fx.from.y : fx.from.y + Math.sin(angle) * 18;
        x = sx + (fx.to.x - sx) * move;
        y = sy + (fx.to.y - sy) * move;
    } else {
        frame = t - fx.flight < IMPACT_MS * 0.55 ? 2 : 3;
    }

    if (fx.art) {
        // 올린 그림: 근접은 처음부터 끝까지, 원거리는 네 단계(발사·비행·명중·사라짐)에 칸을 나눠 준다
        const step = spec.ranged ? Math.floor((frame * fx.art.frames) / 4) : Math.floor((t / MELEE_MS) * fx.art.frames);
        ctx.save();
        ctx.translate(x, y);
        faceTo(ctx, angle);
        drawFxCell(ctx, image, fx.art, step, 0, 0, spec.size * 0.75);
        ctx.restore();
        return true;
    }

    const c = image.height;
    const [ax, ay] = spec.anchor[frame];
    ctx.save();
    ctx.translate(x, y);
    faceTo(ctx, angle);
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
    /** 손에 붙여 그리기 시작했으면 동작 그림이 끝날 때 함께 사라진다 */
    inHand?: boolean;
}

/** 인물 그림에 무기를 그려 넣었으므로 기본 무기 그림은 덧대지 않는다. 유저가 올린 그림(art)만 그린다 (효과가 나갈 자리 계산은 그대로) */
const SHOW_WEAPON_IMAGE: boolean = false;

/** (x, y)는 인물의 몸 가운데. 다 끝났으면 false */
/** 공격 방향을 향해 캐릭터가 돌아서는 쪽 */
export const facingOf = (angle: number): 'up' | 'down' | 'left' | 'right' =>
    Math.abs(Math.sin(angle)) > Math.abs(Math.cos(angle))
        ? (Math.sin(angle) > 0 ? 'down' : 'up')
        : (Math.cos(angle) < 0 ? 'left' : 'right');

export const drawHeldWeapon = (ctx: CanvasRenderingContext2D, swing: WeaponSwing, x: number, y: number, now: number, ends?: { hand: { x: number; y: number }; tip: { x: number; y: number } }): boolean => {
    const held = HELD[swing.kind];
    // 그리기 좌표를 호출한 쪽의 좌표로 되돌려 무기 쥔 곳·끝을 알려 주기 위해
    const base = ctx.getTransform();
    const report = (hx: number, hy: number, tx: number, ty: number) => {
        if (!ends) return;
        const to = (lx: number, ly: number) => {
            const p = base.inverse().transformPoint(ctx.getTransform().transformPoint({ x: lx, y: ly }));
            return { x: p.x, y: p.y };
        };
        ends.hand = to(hx, hy);
        ends.tip = to(tx, ty);
    };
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
    const put = (dx: number, dy: number) => { if (SHOW_WEAPON_IMAGE || swing.art) ctx.drawImage(image, frame * fw, 0, fw, image.height, dx, dy, w, length); };
    const punch = Math.sin(moved * Math.PI);

    ctx.save();
    ctx.translate(vertical ? x + side * 19 : x, y);
    ctx.globalAlpha = t < 0.82 ? 1 : (1 - t) / 0.18;
    if (held.motion === 'float') {
        put(side * 16 - w / 2, -length - 2 - 5 * punch);
        report(side * 16, -5, side * 16, -length - 2 - 5 * punch);
    } else if (held.motion === 'bow') {
        // 활의 휜 쪽이 상대를 향하고 시위가 몸 쪽에 온다
        ctx.rotate(swing.angle);
        ctx.scale(-1, side);
        put(-14 - w / 2, -length / 2);
        report(-14, 0, -14, 0);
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
        report(0, -reach, 0, -reach - length);
    }
    ctx.restore();
    return true;
};

/** 유저가 직접 올린 그림(data 주소)은 그 그림의 동작만 보여 주고 게임 무기를 덧그리지 않는다 */
export const isUploadedSprite = (url?: string) => !!url && url.startsWith('data:');

export const heldMotionOf = (kind: WeaponFxKind): HeldMotion => HELD[kind].motion;
/** 무기를 든 공격은 동작 그림을 조금 더 길게 보여 준다 */
export const ARMED_ATTACK_MS = 520;
/** 시전 동작 시간. 8칸까지는 공격과 같고, 그보다 많으면 칸이 보이도록 늘린다 (최대 2초) */
export const castMotionMs = (frames: number) => (frames > 8 ? Math.min(2000, frames * 65) : ARMED_ATTACK_MS);

/** 그림 아래 끝에서 손으로 쥐는 곳까지 (길이에 대한 비율) */
const GRIP: Record<WeaponFxKind, number> = {
    sword: 0.14, axe: 0.16, blunt: 0.16, spear: 0.45, knuckle: 0.5,
    bow: 0.5, crossbow: 0.35, thrown: 0.5, firearm: 0.25, heavy: 0.3, staff: 0.35, energy: 0.25, grimoire: 0
};
const HAND_SCALE = 0.9;

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));

export interface Grip { x: number; y: number }

const gripCache = new WeakMap<object, Grip>();

/** 그림 한 칸의 줄마다 불투명한 너비와 가운데를 잰다 */
const rowsOf = (image: HTMLImageElement | HTMLCanvasElement, frames: number) => {
    const w = Math.max(1, Math.round(image.width / frames));
    const h = image.height;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0, w, h, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    return Array.from({ length: h }, (_, y) => {
        let count = 0;
        let sum = 0;
        for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 128) { count++; sum += x; }
        return { width: count / w, center: count ? (sum / count + 0.5) / w : 0.5 };
    });
};

/**
 * 올린 무기 그림에서 손으로 쥘 곳을 고른다 (왼쪽 위에서부터의 비율).
 * 검은 날밑 아래 손잡이, 긴 자루 무기는 자루가 지나는 자리, 너클·마도서는 가운데.
 */
export const autoGrip = (image: HTMLImageElement | HTMLCanvasElement, frames: number, kind: WeaponFxKind): Grip => {
    const known = gripCache.get(image);
    if (known) return known;
    let grip: Grip = { x: 0.5, y: 1 - GRIP[kind] };
    try {
        if (kind === 'knuckle' || kind === 'grimoire') grip = { x: 0.5, y: 0.5 };
        else {
            const rows = rowsOf(image, frames);
            const h = rows.length;
            let y = grip.y;
            if (kind === 'sword') {
                // 아래쪽 절반에서 가장 넓은 줄이 날밑이다. 손잡이는 그 아래 가운데
                let guard = Math.floor(h / 2);
                for (let i = guard; i < h; i++) if (rows[i].width > rows[guard].width) guard = i;
                if (guard < h * 0.93) y = (guard + 1 + h) / 2 / h;
            }
            const from = Math.max(0, Math.floor((y - 0.06) * h));
            const near = rows.slice(from, Math.min(h, Math.ceil((y + 0.06) * h))).filter(r => r.width > 0);
            grip = { x: near.length ? near.reduce((sum, r) => sum + r.center, 0) / near.length : 0.5, y };
        }
    } catch {
        // 화소를 읽을 수 없는 그림은 종류별 기본 위치를 쓴다
    }
    gripCache.set(image, grip);
    return grip;
};

/** 검·도끼·둔기·지팡이가 거꾸로 서 있으면 true (검은 날밑이 아래, 나머지는 머리가 위여야 한다) */
export const isUpsideDown = (image: HTMLImageElement | HTMLCanvasElement, frames: number, kind: WeaponFxKind): boolean => {
    if (!['sword', 'axe', 'blunt', 'staff'].includes(kind)) return false;
    const rows = rowsOf(image, frames);
    const widths = rows.map(r => r.width);
    const widest = widths.indexOf(Math.max(...widths));
    const median = [...widths].sort((a, b) => a - b)[Math.floor(widths.length / 2)];
    // 한눈에 넓은 부분이 있을 때만 판단한다
    if (widths[widest] < median * 1.8) return false;
    return kind === 'sword' ? widest < rows.length * 0.4 : widest > rows.length * 0.6;
};

/** 활에 메긴 화살. pull만큼 뒤로 당겨져 있다 */
const drawNockedArrow = (ctx: CanvasRenderingContext2D, pull: number) => {
    const tail = -pull;
    const tip = tail + 26;
    ctx.fillStyle = '#3b2a1a';
    ctx.fillRect(tail - 1, -2, tip - tail + 1, 3);
    ctx.fillStyle = '#d9b77c';
    ctx.fillRect(tail, -1, tip - tail, 1);
    ctx.fillStyle = '#eef2f7';
    ctx.beginPath(); ctx.moveTo(tip + 5, -0.5); ctx.lineTo(tip, -3.5); ctx.lineTo(tip, 2.5); ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(tail, -3, 5, 2);
    ctx.fillRect(tail, 0, 5, 2);
};

/**
 * 동작 그림의 손에 무기를 쥐여 그린다. 인물이 오른쪽을 본다고 보고 그린 뒤 flip이면 통째로 뒤집는다.
 * progress는 공격 동작 진행 정도(0~1)로, 동작 칸이 넘어가는 시점과 같다.
 * 돌려주는 값은 무기 끝(총구·화살촉·칼끝)의 자리.
 */
export const drawHandWeapon = (ctx: CanvasRenderingContext2D, swing: WeaponSwing, hand: { x: number; y: number }, flip: boolean, progress: number, now: number): { x: number; y: number } | null => {
    const held = HELD[swing.kind];
    const image = getStageArt(swing.art?.url || heldUrl(swing.kind, swing.grade));
    if (!image) return null;
    const length = held.length * HAND_SCALE;
    const frames = swing.art?.frames || 1;
    const fw = image.width / frames;
    const cell = Math.floor((now - swing.start) / FRAME_MS) % frames;
    const w = Math.min(length * 1.6, length * fw / image.height);
    // 올린 그림은 직접 고른 손잡이, 없으면 그림에서 찾은 손잡이를 쥔다
    const grip = swing.art ? swing.art.grip || autoGrip(image, frames, swing.kind) : { x: 0.5, y: 1 - GRIP[swing.kind] };
    const put = (dx: number, dy: number) => { if (SHOW_WEAPON_IMAGE || swing.art) ctx.drawImage(image, cell * fw, 0, fw, image.height, dx, dy, w, length); };
    // 상대가 위나 아래에 있으면 그쪽으로 기울인다
    const tilt = Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(swing.angle), Math.abs(Math.cos(swing.angle)))));

    /** 손 기준 좌표(turn만큼 돌린)를 화면 좌표로 */
    const at = (lx: number, ly: number, turn: number, shift = 0) => ({
        x: hand.x + (flip ? -1 : 1) * (lx * Math.cos(turn) - ly * Math.sin(turn) + shift),
        y: hand.y + lx * Math.sin(turn) + ly * Math.cos(turn)
    });
    let tip = at(0, 0, 0);

    ctx.save();
    ctx.translate(hand.x, hand.y);
    if (flip) ctx.scale(-1, 1);
    ctx.globalAlpha = progress < 0.85 ? 1 : (1 - progress) / 0.15;

    if (held.motion === 'float') {
        // 얼굴을 가리지 않게 손 앞쪽에 띄운다
        put(-w / 2 + 14, -length - 2 - 4 * Math.sin(progress * Math.PI));
        tip = at(14 + w / 2, -length / 2 - 2, 0);
    } else if (held.motion === 'bow') {
        ctx.rotate(tilt);
        ctx.save();
        ctx.scale(-1, 1);
        put(-w * grip.x, -length * grip.y);
        ctx.restore();
        // 놓기 전까지 화살을 메기고 뒤로 당긴다
        if (SHOW_WEAPON_IMAGE && progress < 0.35) drawNockedArrow(ctx, lerp(4, 15, progress / 0.28));
        tip = at(18, 0, tilt);
    } else {
        // 그림은 날·총구가 위(0)를 향한다. 시계 방향이 +
        let turn: number;
        // 옆으로 쓸 때 무기가 화면 쪽으로 향하며 짧아 보이는 정도
        let reach = 1;
        if (held.motion === 'swing' && swing.kind === 'blunt') {
            // 휘두르기: 몸 뒤로 수평하게 젖혔다가 옆으로 크게 쓸어 앞으로 내보낸다
            if (progress < 0.1) turn = 0.9;
            else if (progress < 0.33) turn = lerp(0.9, -1.45, (progress - 0.1) / 0.18);
            else if (progress < 0.62) {
                const s = (progress - 0.33) / 0.29;
                turn = lerp(-1.45, 1.55, s);
                reach = 1 - 0.5 * Math.sin(s * Math.PI);
            } else turn = lerp(1.55, 1.8, (progress - 0.62) / 0.38);
            turn += tilt * 0.5;
        } else if (held.motion === 'swing') {
            // 세워 들기 → 머리 뒤로 젖히기 → 앞으로 내려치기
            if (progress < 0.1) turn = 0.35;
            else if (progress < 0.33) turn = lerp(0.35, -1.25, (progress - 0.1) / 0.12);
            else if (progress < 0.7) turn = lerp(-0.5, 1.95, (progress - 0.33) / 0.14);
            else turn = lerp(1.95, 2.25, (progress - 0.7) / 0.3);
            turn += tilt * 0.6;
        } else if (held.motion === 'thrust') {
            turn = Math.PI / 2 + tilt;
        } else {
            // 겨누기: 쏘는 순간 총구가 살짝 들린다
            const kick = progress > 0.3 && progress < 0.55 ? Math.sin(((progress - 0.3) / 0.25) * Math.PI) : 0;
            const base = swing.kind === 'staff' ? 0.6 : Math.PI / 2;
            turn = base + tilt - kick * 0.22;
            ctx.translate(-kick * 3, 0);
        }
        ctx.rotate(turn);
        ctx.scale(1, reach);
        put(-w * grip.x, -length * grip.y);
        tip = at(w * (0.5 - grip.x), -length * grip.y * reach, turn);
    }
    ctx.restore();
    return tip;
};

/** 쉬는 자세에서 무기를 기울이는 각도 (0 = 날·총구가 위, 시계 방향이 +) */
const REST_TURN: Record<WeaponFxKind, number> = {
    sword: 0.75, axe: 0.55, blunt: 0.55, spear: 0.12, knuckle: 0, bow: 0, crossbow: 1.95,
    thrown: 0.75, firearm: 1.95, heavy: 1.85, staff: 0.1, energy: 1.9, grimoire: 0
};

/**
 * 옆을 보는 걷기 그림에서 손이 있는 곳 (칸 왼쪽 위 기준, size = 칸 크기).
 * 걷기 그림은 모두 같은 비율의 도트라 자리를 하나로 둔다.
 */
export const restHandOf = (left: number, top: number, size: number, faceLeft: boolean) =>
    ({ x: left + size * (faceLeft ? 0.43 : 0.57), y: top + size * 0.7 });

/** 걷기 그림의 손에 무기를 쥐여 그린다. 맨손(너클)은 그릴 것이 없다 */
export const drawRestWeapon = (
    ctx: CanvasRenderingContext2D, kind: WeaponFxKind, grade: number, art: WeaponArt | undefined,
    hand: { x: number; y: number }, size: number, faceLeft: boolean, now: number
) => {
    if (kind === 'knuckle' || !(SHOW_WEAPON_IMAGE || art)) return;
    const image = getStageArt(art?.url || heldUrl(kind, grade));
    if (!image) return;
    // 걷기 그림이 작으면 무기도 함께 줄인다
    const length = HELD[kind].length * HAND_SCALE * Math.min(1, size / 80);
    const frames = art?.frames || 1;
    const fw = image.width / frames;
    const cell = Math.floor(now / FRAME_MS) % frames;
    const w = Math.min(length * 1.6, length * fw / image.height);
    const grip = art ? art.grip || autoGrip(image, frames, kind) : { x: 0.5, y: 1 - GRIP[kind] };
    ctx.save();
    ctx.translate(hand.x, hand.y);
    if (faceLeft) ctx.scale(-1, 1);
    if (kind === 'grimoire') {
        // 책은 손 앞에 띄운다
        ctx.drawImage(image, cell * fw, 0, fw, image.height, 4, -length * 0.8 - 2 * Math.sin(now / 320), w, length);
    } else {
        ctx.rotate(REST_TURN[kind]);
        if (kind === 'bow') ctx.scale(-1, 1);
        ctx.drawImage(image, cell * fw, 0, fw, image.height, -w * grip.x, -length * grip.y, w, length);
    }
    ctx.restore();
};
