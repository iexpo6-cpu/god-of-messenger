/**
 * 전투 화면에서 매 프레임 같은 모양으로 다시 그리던 것(바닥, 이름표 글자)을 한 번 그려 두고 다시 쓴다.
 */

/** 전투 캔버스 해상도 상한. 고해상도 휴대폰·태블릿은 화소 수가 몇 배라 그대로 그리면 느리다 */
export const battlePixelRatio = (): number => {
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    return Math.min(window.devicePixelRatio || 1, touch ? 1.25 : 1.5);
};

const layers = new Map<string, HTMLCanvasElement>();

/** key가 같으면 처음 그려 둔 판(w×h)을 그대로 쓴다 */
export const cachedLayer = (key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement => {
    let layer = layers.get(key);
    if (!layer) {
        layer = document.createElement('canvas');
        layer.width = w;
        layer.height = h;
        paint(layer.getContext('2d')!);
        if (layers.size >= 4) layers.clear();
        layers.set(key, layer);
    }
    return layer;
};

export interface LabelStyle {
    font: string;
    fill: string;
    /** 글자 둘레선 */
    stroke?: string;
    lineWidth?: number;
    /** 오른쪽 아래로 1px 겹쳐 찍는 그림자 색 */
    shadow?: string;
}

interface Label { canvas: HTMLCanvasElement; w: number; h: number }

const labels = new Map<string, Label>();
const PAD = 4;

/** (x, y)가 글자의 가로 가운데·세로 가운데가 되게 찍는다 */
export const drawLabel = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, style: LabelStyle) => {
    // 카메라 확대 정도에 맞춰 그려 둔다 (조금씩 바뀔 때마다 새로 만들지 않게 0.25 단위)
    const scale = Math.max(1, Math.ceil(ctx.getTransform().a * 4) / 4);
    const key = `${scale}|${style.font}|${style.fill}|${style.stroke}|${style.shadow}|${text}`;
    let label = labels.get(key);
    if (!label) {
        const canvas = document.createElement('canvas');
        const c = canvas.getContext('2d')!;
        c.font = style.font;
        const w = Math.ceil(c.measureText(text).width) + PAD * 2;
        const h = Math.ceil((parseFloat(style.font.match(/([\d.]+)px/)?.[1] || '12')) * 1.6) + PAD * 2;
        canvas.width = Math.ceil(w * scale);
        canvas.height = Math.ceil(h * scale);
        c.scale(scale, scale);
        c.font = style.font;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        if (style.shadow) {
            c.fillStyle = style.shadow;
            c.fillText(text, w / 2 + 1, h / 2 + 1);
        }
        if (style.stroke) {
            c.strokeStyle = style.stroke;
            c.lineWidth = style.lineWidth || 2;
            c.strokeText(text, w / 2, h / 2);
        }
        c.fillStyle = style.fill;
        c.fillText(text, w / 2, h / 2);
        label = { canvas, w: canvas.width / scale, h: canvas.height / scale };
        // HP 숫자가 계속 바뀌므로 너무 쌓이면 비운다
        if (labels.size > 400) labels.clear();
        labels.set(key, label);
    }
    ctx.drawImage(label.canvas, x - label.w / 2, y - label.h / 2, label.w, label.h);
};
