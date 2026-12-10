/** 캔버스에 서 있는 '우연한 만남' 인물의 표시 (도시 캔버스의 보라색 표식과 같은 모양) */
import { getCachedRpgSpriteImage } from '../services/rpgSpriteManifest';

/** 머리 위 표식. (x, topY)는 표식의 가운데 위 */
export const drawEncounterBadge = (ctx: CanvasRenderingContext2D, x: number, topY: number) => {
    const text = '✨ 우연한 만남';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = 'rgba(88, 28, 135, 0.92)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, topY, w, 15, 4);
    ctx.fill();
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f3e8ff';
    ctx.fillText(text, x, topY + 11);
};

/** 제자리에 선 인물 한 명을 이름표·표식과 함께 그린다. (x, y)는 몸의 중심 */
export const drawEncounterNpc = (ctx: CanvasRenderingContext2D, spriteUrl: string, name: string, x: number, y: number) => {
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const sheet = getCachedRpgSpriteImage(spriteUrl);
    if (sheet && sheet.complete && sheet.naturalWidth > 0) {
        const fw = Math.floor(sheet.naturalWidth / 3);
        const fh = Math.floor(sheet.naturalHeight / 4);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sheet, fw, 0, fw, fh, x - 22, y - 34, 44, 48);
    } else {
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(x, y - 6, 11, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    const nw = ctx.measureText(name).width + 10;
    ctx.fillStyle = 'rgba(59, 7, 100, 0.88)';
    ctx.fillRect(x - nw / 2, y + 16, nw, 13);
    ctx.fillStyle = '#e9d5ff';
    ctx.fillText(name, x, y + 26);
    drawEncounterBadge(ctx, x, y - 54);
};
