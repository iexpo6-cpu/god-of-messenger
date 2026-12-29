/**
 * 지도 이름표의 이모지 마크를 게임 전용 그림으로 바꿔 그린다.
 * 캔버스의 fillText 를 감싸서, 그림이 있는 마크만 그림으로 그리고 나머지 글자는 그대로 쓴다.
 * 그림이 아직 안 받아졌으면 원래 이모지가 그대로 보인다.
 */
import { MARK_CODES } from './markList';

const codes = new Set(MARK_CODES);
const images = new Map<string, HTMLImageElement>();
const MARK = /((?:[\u2600-\u27BF\u2B50]|[\uD83C-\uD83E][\uDC00-\uDFFF])\uFE0F?)/;

const markImage = (part: string): HTMLImageElement | null => {
    const code = part.codePointAt(0)!.toString(16);
    if (!codes.has(code)) return null;
    let img = images.get(code);
    if (!img) {
        img = new Image();
        img.src = `${(import.meta as any).env?.BASE_URL || './'}assets/visuals/marks/${code}.webp`;
        images.set(code, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
};

const installed = new WeakSet<CanvasRenderingContext2D>();

export const installMarkIcons = (ctx: CanvasRenderingContext2D) => {
    if (installed.has(ctx)) return;
    installed.add(ctx);
    const plain = ctx.fillText;
    ctx.fillText = function (this: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth?: number) {
        const str = String(text);
        const parts = str.split(MARK).filter(Boolean);
        if (!parts.some(p => MARK.test(p) && markImage(p))) {
            if (maxWidth === undefined) plain.call(this, str, x, y);
            else plain.call(this, str, x, y, maxWidth);
            return;
        }
        const widths = parts.map(p => this.measureText(p).width);
        const total = widths.reduce((a, b) => a + b, 0);
        const align = this.textAlign;
        let left = align === 'center' ? x - total / 2 : align === 'right' || align === 'end' ? x - total : x;
        const size = Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 12) * 1.35;
        const base = this.textBaseline;
        const middle = base === 'middle' ? y : base === 'top' || base === 'hanging' ? y + size * 0.37 : y - size * 0.26;
        const smooth = this.imageSmoothingEnabled;
        this.textAlign = 'left';
        this.imageSmoothingEnabled = true;
        parts.forEach((p, i) => {
            const img = MARK.test(p) ? markImage(p) : null;
            if (img) this.drawImage(img, left + widths[i] / 2 - size / 2, middle - size / 2, size, size);
            else plain.call(this, p, left, y);
            left += widths[i];
        });
        this.textAlign = align;
        this.imageSmoothingEnabled = smooth;
    };
};
