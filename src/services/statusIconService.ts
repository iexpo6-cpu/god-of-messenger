/** 상태이상·버프 아이콘. status_icons.webp는 5칸 × 4줄 */
import { getStageArt } from '../utils/stageCanvasKit';

const ATLAS = '/assets/visuals/status_icons.webp';
const COLS = 5;

/** 앞에 있는 것부터 맞춰 본다. 순서는 그림의 칸 순서와 무관 */
const RULES: Array<[RegExp, number]> = [
    [/화상/, 0], [/감전|마비/, 1], [/빙결|동결/, 2], [/출혈/, 3], [/저주/, 18], [/암흑|실명/, 4],
    [/공포/, 5], [/속박/, 6], [/혼란/, 7], [/소멸/, 8], [/흡정/, 9],
    [/파열/, 10], [/월침/, 11], [/월암/, 12], [/냉기/, 13], [/중독|맹독/, 14],
    [/기절|스턴|수면/, 15], [/방어|쉴드|보호/, 16], [/악마/, 17]
];

export const POWER_UP_ICON = 19;
const CURSE_ICON = 18;

export const statusIconIndex = (name: string, isBuff = false): number =>
    RULES.find(([pattern]) => pattern.test(name))?.[1] ?? (isBuff ? POWER_UP_ICON : CURSE_ICON);

export const loadStatusIcons = () => { getStageArt(ATLAS); };

/** (x, y)가 가운데. 그림을 아직 못 받았으면 false */
export const drawStatusIcon = (ctx: CanvasRenderingContext2D, index: number, x: number, y: number, size: number): boolean => {
    const atlas = getStageArt(ATLAS);
    if (!atlas) return false;
    const cell = atlas.width / COLS;
    ctx.drawImage(atlas, (index % COLS) * cell, Math.floor(index / COLS) * cell, cell, cell, x - size / 2, y - size / 2, size, size);
    return true;
};
