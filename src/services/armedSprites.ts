/**
 * 무기를 넣어 그린 인물 띠. 있으면 빈손 그림 + 무기 덧그리기 대신 쓴다.
 * 384x288 칸 9개: 서기, 준비, 당김, 타격, 복귀, 걷기 4칸. 모두 오른쪽을 보는 그림이다.
 * 파일은 인물당 2장(무기 6줄씩)이고, 여기서 무기 한 줄을 잘라 띠로 쓴다.
 */
import { ARMED_SPRITES } from '../data/armedSprites';
import { getStageArt } from '../utils/stageCanvasKit';
import { applyRecolorToImageData, parseRecolorUrl } from './spriteRecolorService';
import type { WeaponFxKind } from './weaponFxService';

const CELL_W = 384;
const CELL_H = 288;
/** 묶음 시트의 줄 순서. scripts/armed_pack.py 의 SETS 와 같아야 한다 */
const ARMED_ROWS: Record<'a' | 'b', string[]> = {
    a: ['sword', 'spear', 'axe', 'blunt', 'staff', 'grimoire'],
    b: ['bow', 'crossbow', 'thrown', 'firearm', 'heavy', 'energy']
};
const strips = new Map<string, HTMLCanvasElement>();

/** 지금 보여 줄 모습. progress 는 공격 동작의 진행률(0~1) */
export type ArmedPose = { kind: 'idle' } | { kind: 'walk'; step: number } | { kind: 'attack'; progress: number };

const cellOf = (pose: ArmedPose) => {
    if (pose.kind === 'walk') return 5 + (((pose.step % 4) + 4) % 4);
    // 서 있을 때는 살짝 앞을 보는 서기 칸, 걸을 때만 옆모습 걷기 칸
    if (pose.kind === 'idle') return 0;
    const a = pose.progress;
    return a < 0.1 ? 1 : a < 0.33 ? 2 : a < 0.7 ? 3 : 4;
};

/**
 * 이 인물·무기의 띠. 없거나 아직 받는 중이면 null.
 * userWeaponArt(개조실에서 올린 무기 그림)가 있으면 null: 띠에는 무기가 그려져 있어, 빈손 그림에 올린 무기를 쥐여야 한다.
 */
export const armedArtOf = (spriteUrl: string | undefined, weapon: WeaponFxKind | null | undefined, userWeaponArt?: unknown) => {
    if (userWeaponArt) return null;
    // 색을 바꾼 그림은 같은 색으로 칠해 쓴다. 파츠를 조합한 그림(#)은 모양이 달라 쓰지 않는다
    const recolor = spriteUrl ? parseRecolorUrl(spriteUrl) : null;
    const plain = recolor ? recolor.baseUrl : spriteUrl;
    const name = plain && !plain.startsWith('data:') && !plain.includes('#') ? plain.match(/\/([^\/?]+)\.png/)?.[1] : undefined;
    if (!name || !weapon || !ARMED_SPRITES[name]?.includes(weapon)) return null;
    const key = `${name}|${weapon}|${recolor ? spriteUrl!.slice(recolor.baseUrl.length) : ''}`;
    const hit = strips.get(key);
    if (hit) return hit;
    const group = ARMED_ROWS.a.includes(weapon) ? 'a' : 'b';
    const sheet = getStageArt(`/assets/visuals/armed/${name}_${group}.webp`);
    if (!sheet) return null;
    const strip = document.createElement('canvas');
    strip.width = sheet.naturalWidth;
    strip.height = CELL_H;
    const ctx = strip.getContext('2d')!;
    ctx.drawImage(sheet, 0, ARMED_ROWS[group].indexOf(weapon) * CELL_H, strip.width, CELL_H, 0, 0, strip.width, CELL_H);
    // 색은 잘라 낸 한 줄에만 칠한다
    if (recolor) {
        const data = ctx.getImageData(0, 0, strip.width, CELL_H);
        applyRecolorToImageData(data, recolor.rules);
        ctx.putImageData(data, 0, 0);
    }
    strips.set(key, strip);
    return strip;
};

/** 걷기 그림의 칸(한 변 size, 왼쪽 위 top, 가운데 x)에 맞춰 그린다 */
export const drawArmed = (ctx: CanvasRenderingContext2D, art: CanvasImageSource, pose: ArmedPose, centerX: number, top: number, size: number, faceLeft: boolean) => {
    ctx.save();
    ctx.translate(centerX, 0);
    if (faceLeft) ctx.scale(-1, 1);
    ctx.drawImage(art, cellOf(pose) * CELL_W, 0, CELL_W, CELL_H, -size, top - size * 0.5, size * 2, size * 1.5);
    ctx.restore();
};
