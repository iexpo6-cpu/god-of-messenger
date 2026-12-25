/** 사건 장면 공용 도구: 인물·마수·소품을 모아 발 높이 순서로 그린다 */
import { drawIconProp, drawProp } from './props';
import { getFieldMonsterSprite, drawFieldMonsterSprite } from '../../../services/fieldMonsterSprite';
import { drawFieldMonsterSheet } from '../../../services/monsterSheets';
import { drawStagePerson, drawStageText, FigureOpts, STAGE_FONT, StageView } from '../../../utils/stageCanvasKit';
import type { SpriteDirection } from '../../../services/rpgSpriteManifest';

const SIZE = 128;
/** 동작 띠가 마지막 위치를 기억하는 열쇠 */
const beastMemory = {};

export const sceneKit = (ctx: CanvasRenderingContext2D, view: StageView, now: number) => {
    const list: { y: number; paint: () => void }[] = [];
    const spread = Math.min(1.7, (view.hw - 50) / 320);
    const add = (y: number, paint: () => void) => list.push({ y, paint });
    return {
        /** -320~320 기준 가로 위치를 화면 폭에 맞춰 넓힌다 */
        X: (x: number) => x * spread,
        add,
        person: (url: string, x: number, y: number, dir: SpriteDirection, walking = false, extra: Partial<FigureOpts> = {}) =>
            add(y, () => drawStagePerson(ctx, url, x, y, dir, walking, now, { size: SIZE, ...extra })),
        beast: (url: string, x: number, y: number, faceLeft: boolean, rot = 0, size = 92) =>
            add(y, () => {
                ctx.save();
                ctx.translate(x, y - (rot ? size * 0.3 : 0));
                ctx.rotate(rot);
                if (!drawFieldMonsterSheet(ctx, url, beastMemory, 0, -size / 2, 0, size, faceLeft)) {
                    const sprite = getFieldMonsterSprite(url, 420);
                    if (sprite) drawFieldMonsterSprite(ctx, sprite, 0, 6, size, faceLeft);
                }
                ctx.restore();
            }),
        /** 머리 위 표시. 늘 인물 앞에 그린다 */
        mark: (icon: string, x: number, y: number, size = 32) =>
            add(2000, () => {
                ctx.save();
                ctx.font = `${size}px ${STAGE_FONT}`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = '#fff';
                const at = y + Math.sin(now / 220 + x) * 4;
                if (!drawIconProp(ctx, icon, x, at, size)) ctx.fillText(icon, x, at);
                ctx.restore();
            }),
        /** 물건 그림: 아래 끝 bottom, 가로 width */
        prop: (id: string, x: number, bottom: number, width: number, floorY = bottom) =>
            add(floorY, () => drawProp(ctx, id, x, bottom, width)),
        box: (x: number, y: number, w: number, h: number, color = '#6b4326', floorY = y + h) =>
            add(floorY, () => {
                ctx.save();
                ctx.fillStyle = color;
                ctx.strokeStyle = '#2a1a0e';
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                ctx.roundRect(x - w / 2, y, w, h, 6);
                ctx.fill();
                ctx.stroke();
                ctx.restore();
            }),
        name: (text: string, x: number, y: number) => add(1999, () => drawStageText(ctx, x, y + 26, text, { size: 15, color: '#cfe5ff' })),
        flush: () => list.sort((a, b) => a.y - b.y).forEach(f => f.paint()),
    };
};
