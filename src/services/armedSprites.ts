/**
 * 무기를 넣어 그린 인물 띠. 있으면 빈손 그림 + 무기 덧그리기 대신 쓴다.
 * 384x288 칸 9개: 서기, 준비, 당김, 타격, 복귀, 걷기 4칸. 모두 오른쪽을 보는 그림이다.
 */
import { ARMED_SPRITES } from '../data/armedSprites';
import { getStageArt } from '../utils/stageCanvasKit';
import type { WeaponFxKind } from './weaponFxService';

const CELL_W = 384;
const CELL_H = 288;

/** 지금 보여 줄 모습. progress 는 공격 동작의 진행률(0~1) */
export type ArmedPose = { kind: 'idle' } | { kind: 'walk'; step: number } | { kind: 'attack'; progress: number };

const cellOf = (pose: ArmedPose) => {
    if (pose.kind === 'walk') return 5 + (((pose.step % 4) + 4) % 4);
    // 서기 그림(0번)은 동작 시트라 걷기와 비율이 달라 튄다. 걷기 시트의 다리 모은 칸을 쓴다
    if (pose.kind === 'idle') return 6;
    const a = pose.progress;
    return a < 0.1 ? 1 : a < 0.33 ? 2 : a < 0.7 ? 3 : 4;
};

/** 이 인물·무기의 띠. 없거나 아직 받는 중이면 null */
export const armedArtOf = (spriteUrl: string | undefined, weapon: WeaponFxKind | null | undefined) => {
    // 색을 바꿨거나 파츠를 조합한 그림(#)은 원본과 달라 쓰지 않는다
    const name = spriteUrl && !spriteUrl.startsWith('data:') && !spriteUrl.includes('#') ? spriteUrl.match(/\/([^\/?]+)\.png/)?.[1] : undefined;
    if (!name || !weapon || !ARMED_SPRITES[name]?.includes(weapon)) return null;
    return getStageArt(`/assets/visuals/armed/${name}_${weapon}.webp`) || null;
};

/** 걷기 그림의 칸(한 변 size, 왼쪽 위 top, 가운데 x)에 맞춰 그린다 */
export const drawArmed = (ctx: CanvasRenderingContext2D, art: CanvasImageSource, pose: ArmedPose, centerX: number, top: number, size: number, faceLeft: boolean) => {
    ctx.save();
    ctx.translate(centerX, 0);
    if (faceLeft) ctx.scale(-1, 1);
    ctx.drawImage(art, cellOf(pose) * CELL_W, 0, CELL_W, CELL_H, -size, top - size * 0.5, size * 2, size * 1.5);
    ctx.restore();
};
