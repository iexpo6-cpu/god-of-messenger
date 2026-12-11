/**
 * 물자 교류소 창고 풍경. 상인 마차가 서 있고, 거래가 성사될 때마다 일꾼이 상자를 싣거나 내린다.
 * 거래를 막지 않고 창 위쪽에서 혼자 움직인다.
 */
import React, { useMemo, useRef } from 'react';
import { Character } from '../../types';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { clamp01, drawStageBubble, drawStagePerson, drawStageText, getStageArt, useStageLoop } from '../../utils/stageCanvasKit';

export interface TradeDeal {
    /** 거래마다 늘어나는 번호 */
    n: number;
    mode: 'buy' | 'sell';
    name: string;
    qty: number;
    gold: number;
}

const ZOOM = 2.2;
const HAUL_MS = 1700;
const GAP_MS = 420;
const IDLE = ['좋은 물건 많소! 천천히 보시오.', '먼 길 달려왔소. 값은 잘 쳐 드리지.', '마차 자리는 아직 넉넉하오.'];

const TradeStage: React.FC<{ character: Character; deal: TradeDeal | null }> = ({ character, deal }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const at = useRef({ n: 0, t: 0 });
    const loc = character.base?.location || character.currentLocation;
    const me = useMemo(() => resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url, [character, loc?.region, loc?.nation]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        const half = view.hw / ZOOM;
        ctx.save();
        ctx.translate(0, 720);
        ctx.scale(ZOOM, ZOOM);
        ctx.translate(0, -720);
        const art = getStageArt('scene_mil_depot.webp');
        if (art) {
            const w = Math.max(half * 2, 900);
            const h = (art.height / art.width) * w;
            // 그림 속 바닥이 시작되는 높이를 인물 발밑에 맞춘다
            const top = 600 - h * 0.72;
            ctx.drawImage(art, -w / 2, Math.max(720 - h, top), w, h);
        }
        ctx.fillStyle = 'rgba(30, 18, 6, 0.14)';
        ctx.fillRect(-half, 0, half * 2, 720);

        if (deal && at.current.n !== deal.n) at.current = { n: deal.n, t: now };
        const t = deal ? now - at.current.t : Infinity;
        const loads = deal ? Math.min(4, 1 + Math.floor(Math.log10(Math.max(1, deal.qty)) * 1.5)) : 0;
        const total = HAUL_MS + GAP_MS * Math.max(0, loads - 1);
        const busy = t < total;

        const wagonX = half * 0.62;
        const shelfX = -half * 0.86;
        const dockX = wagonX - 118;
        const wagon = getStageArt('city_tiles/interior_props/overland_obj_wagon.png');
        const crate = getStageArt('city_tiles/interior_props/crate.png');
        const jolt = busy && Math.floor(t / 210) % 2 ? 2 : 0;
        if (wagon) ctx.drawImage(wagon, wagonX - 100, 694 - 198 + jolt, 200, (wagon.height / wagon.width) * 200);

        drawStagePerson(ctx, me, -half * 0.12, 690, 'right', false, now, { size: 132 });
        drawStagePerson(ctx, getRpgSpriteUrlByKey('npc_civil_merchant'), half * 0.2, 690, 'left', false, now, { size: 132, lift: deal && t < 900 ? Math.abs(Math.sin(t * 0.008)) * 6 : 0 });

        // 상자를 나르는 일꾼
        const selling = deal?.mode === 'sell';
        const from = selling ? shelfX : dockX;
        const to = selling ? dockX : shelfX;
        if (busy) {
            for (let i = 0; i < loads; i++) {
                const q = clamp01((t - i * GAP_MS) / HAUL_MS);
                if (q <= 0 || q >= 1) continue;
                const x = from + (to - from) * q;
                const y = 706 - (i % 2) * 8;
                const fade = Math.min(1, q * 8, (1 - q) * 8);
                drawStagePerson(ctx, getRpgSpriteUrlByKey(i % 2 ? 'npc_farmer_female' : 'npc_farmer_male'), x, y, to > from ? 'right' : 'left', true, now + i * 90, { size: 124, alpha: fade });
                if (crate) {
                    ctx.save();
                    ctx.globalAlpha = fade;
                    const bob = Math.abs(Math.sin(now * 0.012 + i)) * 3;
                    ctx.drawImage(crate, x - 26, y - 148 - bob, 52, (crate.height / crate.width) * 52);
                    ctx.restore();
                }
            }
        }

        const small = { ...view, hw: half, top: 720 - 720 / ZOOM };
        const line = deal && t < total + 1400
            ? (selling ? `${deal.name} ${deal.qty.toLocaleString()}개, 잘 받았소!` : `${deal.name} ${deal.qty.toLocaleString()}개, 바로 내려 드리지!`)
            : IDLE[Math.floor(now / 6000) % IDLE.length];
        drawStageBubble(ctx, small, half * 0.2, 556, line, 29);
        if (deal && t < 1500) {
            const p = t / 1500;
            drawStageText(ctx, -half * 0.52, 536 - p * 26, `${selling ? '+' : '−'}${deal.gold.toLocaleString()} 골드`, { size: 34, color: selling ? '#ffe27a' : '#ffc4b4', alpha: 1 - p * p });
        }
        ctx.restore();
    });

    return (
        <div ref={boxRef} className="relative w-full h-28 sm:h-44 shrink-0 overflow-hidden border-b border-[#6b5a3c]">
            <canvas ref={canvasRef} className="block w-full h-full" />
        </div>
    );
};

export default TradeStage;
