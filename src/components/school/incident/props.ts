/** 장면 소품 그림 (assets/visuals/props). 감정 표시 이모지는 그대로 두고, 물건만 그림으로 바꾼다 */
import { getStageArt } from '../../../utils/stageCanvasKit';

export const PROP_BY_ICON: Record<string, string> = {
    '👛': 'wallet', '💰': 'coin_pouch', '🔮': 'orb', '🕯️': 'candle', '📜': 'scroll',
    '📄': 'exam_paper', '📝': 'exam_paper', '✏️': 'quill', '🛡️': 'shield', '🍬': 'candy',
    '🏵': 'jegi', '🍲': 'stew_pot', '🫙': 'jar',
};

/** 가로 width, 아래 끝 bottom에 맞춰 그린다. 그림을 아직 불러오는 중이면 그리지 않는다 */
export const drawProp = (ctx: CanvasRenderingContext2D, id: string, x: number, bottom: number, width: number) => {
    const img = getStageArt(`props/${id}.webp`);
    if (!img) return;
    const h = width * img.height / img.width;
    ctx.drawImage(img, x - width / 2, bottom - h, width, h);
};

/** 이모지 자리(가운데 x, y · 글자 크기 size)에 물건 그림을 그린다. 그림이 없는 이모지면 false */
export const drawIconProp = (ctx: CanvasRenderingContext2D, icon: string, x: number, y: number, size: number) => {
    const id = PROP_BY_ICON[icon];
    if (!id) return false;
    const img = getStageArt(`props/${id}.webp`);
    if (!img) return true;
    const scale = size * 1.7 / Math.max(img.width, img.height);
    ctx.drawImage(img, x - img.width * scale / 2, y - img.height * scale / 2, img.width * scale, img.height * scale);
    return true;
};
