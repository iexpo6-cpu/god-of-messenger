/**
 * 암시장 장면. 달밤의 뒷골목에서 복면 상인이 좌판을 벌이고, 실제로 파는 물건들이 진열대 위에 놓인다.
 * 물건을 누르면 고를 수 있고, 사면 상인이 한마디 한다.
 */
import React, { useMemo, useRef } from 'react';
import { Character } from '../../types';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { clamp01, drawGlow, drawStageBackdrop, drawStageBubble, drawStageGlow, drawStagePerson, drawStageText, getStageArt, StageView, useStageLoop } from '../../utils/stageCanvasKit';

export interface StallGood {
    index: number;
    name: string;
    image: string;
    soldOut: boolean;
    color: string;
}

interface Props {
    character: Character;
    goods: StallGood[];
    selected: number | null;
    /** 상인이 지금 하는 말. key가 바뀌면 새로 말한다 */
    talk: { key: number; text: string };
    onPick: (index: number) => void;
}

const COLS = 6;
export const STALL_SLOTS = COLS * 2;
const ROWS = [{ y: 520, gap: 104, size: 70 }, { y: 612, gap: 118, size: 82 }];
const IDLE = ['천천히 고르시오. 단, 소리는 낮추고.', '출처는 묻지 않는 게 이 바닥 예의요.', '경비가 오기 전에 정하는 게 좋을 거요.', '다음 달이면 물건이 싹 바뀐다오.'];

const BlackMarketStage: React.FC<Props> = ({ character, goods, selected, talk, onPick }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const viewRef = useRef<StageView | null>(null);
    const talkRef = useRef({ key: -1, at: 0 });
    const loc = character.currentLocation;
    const playerUrl = useMemo(() => resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url, [character, loc?.region, loc?.nation]);
    const shown = goods.slice(0, STALL_SLOTS);
    // 한 줄만으로 충분하면 앞줄에만 놓는다
    const place = (i: number, squeeze: number) => {
        const two = shown.length > COLS;
        const row = two ? Math.floor(i / COLS) : 1;
        const n = two ? (row === 0 ? COLS : shown.length - COLS) : shown.length;
        const col = two ? i % COLS : i;
        const r = ROWS[row];
        return { x: (col - (n - 1) / 2) * r.gap * squeeze, y: r.y, size: r.size * Math.min(1, squeeze * 1.12) };
    };

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        viewRef.current = view;
        if (talkRef.current.key !== talk.key) talkRef.current = { key: talk.key, at: now };
        const since = now - talkRef.current.at;
        const squeeze = Math.min(1, (view.hw - 50) / 345);
        drawStageBackdrop(ctx, view, 'scene_merc_alley.webp');
        drawStageGlow(ctx, view, 36, 41, 210, now, 1.1);
        drawStageGlow(ctx, view, 95, 47, 180, now, 0.8);

        // 망보는 사람과 쌓인 짐
        const crates = getStageArt('city_tiles/interior_props/interior_alley_crates.png');
        const side = Math.min(470, view.hw - 60);
        if (crates && view.hw > 440) ctx.drawImage(crates, side - 90, 392, 185, 185 * (crates.height / crates.width));
        drawStagePerson(ctx, getRpgSpriteUrlByKey('job_rogue_female'), -Math.min(300, view.hw - 150), 486, Math.sin(now * 0.0005) > 0 ? 'left' : 'down', false, now, { size: 122 });

        // 상인: 좌판 뒤에 서 있다 (발은 천에 가린다)
        const two = shown.length > COLS;
        const topY = two ? 462 : 540;
        const bob = since < 2600 ? Math.abs(Math.sin(since * 0.007)) * 6 : 0;
        drawGlow(ctx, 0, topY - 130, 260, now, 0.9);
        drawStagePerson(ctx, getRpgSpriteUrlByKey('job_rogue_male'), 0, topY + 24, 'down', false, now, { size: 208, lift: bob, noShadow: true });

        // 좌판: 보랏빛 천을 덮은 긴 탁자
        const topW = 322 * squeeze;
        const botW = 372 * squeeze;
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(0, 702, botW * 1.04, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        const cloth = ctx.createLinearGradient(0, topY, 0, 640);
        cloth.addColorStop(0, '#3a2148');
        cloth.addColorStop(1, '#5a3470');
        ctx.fillStyle = cloth;
        ctx.beginPath();
        ctx.moveTo(-topW, topY);
        ctx.lineTo(topW, topY);
        ctx.lineTo(botW, 640);
        ctx.lineTo(-botW, 640);
        ctx.closePath();
        ctx.fill();
        // 앞으로 늘어진 천과 주름
        const drape = ctx.createLinearGradient(0, 640, 0, 700);
        drape.addColorStop(0, '#472859');
        drape.addColorStop(1, '#24122e');
        ctx.fillStyle = drape;
        ctx.beginPath();
        ctx.moveTo(-botW, 640);
        ctx.lineTo(botW, 640);
        const folds = 12;
        for (let i = folds; i >= 0; i--) {
            const x = -botW + (i / folds) * botW * 2;
            ctx.quadraticCurveTo(x + botW / folds, 706, x, i % 2 ? 690 : 698);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(20, 8, 28, 0.5)';
        ctx.lineWidth = 3;
        for (let i = 1; i < folds; i++) {
            const x = -botW + (i / folds) * botW * 2;
            ctx.beginPath();
            ctx.moveTo(x, 644);
            ctx.lineTo(x + Math.sin(i * 2) * 5, 690);
            ctx.stroke();
        }
        ctx.strokeStyle = '#c9983f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-topW, topY);
        ctx.lineTo(-botW, 640);
        ctx.lineTo(botW, 640);
        ctx.lineTo(topW, topY);
        ctx.stroke();
        ctx.restore();

        shown.forEach((g, i) => {
            const p = place(i, squeeze);
            const on = g.index === selected;
            const lift = on ? 10 + Math.sin(now * 0.006) * 4 : 0;
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, p.size * 0.44, p.size * 0.13, 0, 0, Math.PI * 2);
            ctx.fill();
            if (on) drawGlow(ctx, p.x, p.y - p.size / 2, p.size, now, 1.5, '255, 214, 110');
            if (g.soldOut) {
                ctx.restore();
                drawStageText(ctx, p.x, p.y - 12, '품절', { size: 18, color: '#b9a9c4' });
                return;
            }
            const art = getStageArt(g.image);
            const k = p.size;
            const bx = p.x - k / 2;
            const by = p.y - k - lift;
            // 물건 그림은 네모난 것이 많아 액자처럼 세워 둔다
            ctx.fillStyle = '#1a1020';
            ctx.strokeStyle = g.color;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.roundRect(bx, by, k, k, 7);
            ctx.fill();
            ctx.stroke();
            if (art) {
                ctx.save();
                ctx.clip();
                const f = Math.min((k - 6) / art.width, (k - 6) / art.height);
                ctx.drawImage(art, p.x - (art.width * f) / 2, by + k / 2 - (art.height * f) / 2, art.width * f, art.height * f);
                ctx.restore();
            } else {
                const chest = getStageArt('city_tiles/interior_props/treasure_chest.png');
                if (chest) ctx.drawImage(chest, bx + 8, by + 8, k - 16, k - 16);
            }
            ctx.restore();
        });

        // 손님(플레이어)은 좌판 왼쪽 앞에
        const px = -Math.min(view.hw - 60, 452);
        drawStagePerson(ctx, playerUrl, px, 688, 'right', false, now, { size: 184 });

        const idle = Math.floor(since / 5200);
        const text = since < 4200 ? talk.text : since % 5200 < 3600 ? IDLE[(idle + talk.key) % IDLE.length] : '';
        if (text) {
            ctx.save();
            ctx.globalAlpha = clamp01(since / 160);
            drawStageBubble(ctx, view, 0, topY - 188, text, 23);
            ctx.restore();
        }
    });

    const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const view = viewRef.current;
        if (!view) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const s = (view.hw * 2) / rect.width;
        const x = (e.clientX - rect.left) * s - view.hw;
        const y = (e.clientY - rect.top) * s + view.top;
        const squeeze = Math.min(1, (view.hw - 50) / 345);
        for (let i = shown.length - 1; i >= 0; i--) {
            const p = place(i, squeeze);
            if (!shown[i].soldOut && Math.abs(x - p.x) < p.size * 0.6 && y > p.y - p.size * 1.15 && y < p.y + 10) {
                onPick(shown[i].index);
                return;
            }
        }
    };

    return (
        <div ref={boxRef} className="absolute inset-0">
            <canvas ref={canvasRef} onClick={handleClick} className="block w-full h-full cursor-pointer" aria-label="암시장 좌판" />
        </div>
    );
};

export default BlackMarketStage;
